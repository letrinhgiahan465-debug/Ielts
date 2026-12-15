// Writes the writing prompts migration from src/content/writing.
//   pnpm writing:build [output.sql]
// Each content release gets a new migration file name so Supabase applies it once.
import { writeFileSync } from "node:fs";
import { WRITING_PROMPTS } from "@/content/writing/prompts";
import { writingPromptsToSql } from "@/domain/writing/to-sql";

const out = process.argv[2] ?? "supabase/migrations/20261216130100_writing_content.sql";
writeFileSync(out, writingPromptsToSql(WRITING_PROMPTS, "published"));
console.log(`Wrote ${WRITING_PROMPTS.length} writing prompt(s) to ${out}`);
