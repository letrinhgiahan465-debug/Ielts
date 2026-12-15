// Writes a reading content migration from src/content/reading.
//   pnpm reading:build [output.sql] [--only slug,slug]
// Each content release gets a new migration file name so Supabase applies it once.
// With --only, the file holds just the named tests (new releases); without it, every test.
import { writeFileSync } from "node:fs";
import { allReadingTests } from "@/content/reading";
import { readingTestsToSql } from "@/domain/reading/to-sql";

const args = process.argv.slice(2);
const onlyIndex = args.indexOf("--only");
const only = onlyIndex >= 0 ? new Set((args[onlyIndex + 1] ?? "").split(",").filter(Boolean)) : null;
const positional = args.filter((_, i) => onlyIndex < 0 || (i !== onlyIndex && i !== onlyIndex + 1));
const out = positional[0] ?? "supabase/migrations/20261216100100_reading_content.sql";

const tests = only ? allReadingTests.filter((t) => only.has(t.slug)) : allReadingTests;
if (only && tests.length !== only.size) throw new Error(`unknown slug in --only: ${[...only].join(", ")}`);
writeFileSync(out, readingTestsToSql(tests, "published"));
console.log(`Wrote ${tests.length} reading test(s) to ${out}`);
