// Writes the reading content migration from src/content/reading.
//   pnpm reading:build [output.sql]
// Each content release gets a new migration file name so Supabase applies it once.
import { writeFileSync } from "node:fs";
import { allReadingTests } from "@/content/reading";
import { readingTestsToSql } from "@/domain/reading/to-sql";

const out = process.argv[2] ?? "supabase/migrations/20261216100100_reading_content.sql";
writeFileSync(out, readingTestsToSql(allReadingTests, "published"));
console.log(`Wrote ${allReadingTests.length} reading test(s) to ${out}`);
