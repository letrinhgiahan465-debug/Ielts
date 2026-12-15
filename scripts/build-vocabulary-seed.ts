// Writes the vocabulary content migration from src/content/vocabulary.
//   pnpm vocabulary:build [output.sql]
import { writeFileSync } from "node:fs";
import { vocabularyTopics } from "@/content/vocabulary/topics";
import { topicsToSql } from "@/domain/vocabulary/schema";

const out = process.argv[2] ?? "supabase/migrations/20261216110100_vocabulary_content.sql";
writeFileSync(out, topicsToSql(vocabularyTopics, "published"));
console.log(`Wrote ${vocabularyTopics.length} topic(s) to ${out}`);
