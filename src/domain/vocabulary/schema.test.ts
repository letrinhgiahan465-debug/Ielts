import { describe, expect, it } from "vitest";
import { vocabularyTopics } from "@/content/vocabulary/topics";
import { topicsToSql, validateTopics } from "./schema";

describe("vocabulary content", () => {
  it("is valid", () => {
    expect(validateTopics(vocabularyTopics)).toEqual([]);
  });

  it("flags duplicates and examples that do not use the word", () => {
    const bad = structuredClone(vocabularyTopics.slice(0, 1));
    bad[0]!.words.push({ ...bad[0]!.words[0]!, exampleEn: "Nothing here." });
    expect(validateTopics(bad).join()).toMatch(/duplicate word fluctuate/);
    expect(validateTopics(bad).join()).toMatch(/does not use the word/);
  });

  it("escapes quotes in generated SQL", () => {
    expect(topicsToSql(vocabularyTopics, "draft")).toContain("country''s energy");
  });
});
