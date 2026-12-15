import { describe, expect, it } from "vitest";

import { allReadingTests } from "@/content/reading";
import { questionsOf, validateReadingTest } from "./schema";
import { readingTestsToSql } from "./to-sql";

describe("authored reading tests", () => {
  it.each(allReadingTests.map((t) => [t.slug, t] as const))("%s is valid", (_slug, test) => {
    expect(validateReadingTest(test)).toEqual([]);
  });

  it.each(allReadingTests.map((t) => [t.slug, t] as const))("%s: completion answers appear word for word in the passage", (_slug, test) => {
    const text = test.body.passages.flatMap((p) => p.paragraphs.map((x) => x.text)).join(" ").toLowerCase();
    for (const { group, question } of questionsOf(test.body)) {
      if (group.type !== "completion") continue;
      for (const a of test.answerKey[question.key]!.accept) expect(text, question.key).toContain(a.toLowerCase());
    }
  });

  it("has unique slugs and is labelled as original or simulated", () => {
    expect(new Set(allReadingTests.map((t) => t.slug)).size).toBe(allReadingTests.length);
    for (const t of allReadingTests) expect(["original", "simulated_exam"]).toContain(t.sourceType);
  });
});

describe("validateReadingTest", () => {
  const base = allReadingTests[0]!;
  const clone = () => structuredClone(base);

  it("flags an answer that is not an option", () => {
    const t = clone();
    t.answerKey.q10!.accept = ["Z"];
    expect(validateReadingTest(t)).toContain("question q10: answer is not an option id");
  });

  it("flags a completion answer over the word limit", () => {
    const t = clone();
    t.answerKey.q12!.accept = ["a very hot kiln"];
    expect(validateReadingTest(t).join()).toMatch(/over the word limit/);
  });

  it("flags a missing answer and wrong TFNG values", () => {
    const t = clone();
    delete t.answerKey.q5;
    t.answerKey.q6!.accept = ["YES"];
    expect(validateReadingTest(t)).toEqual(expect.arrayContaining(["question q5: no answer", "question q6: answer must be one of TRUE, FALSE, NOT GIVEN"]));
  });

  it("flags question numbers out of order", () => {
    const t = clone();
    t.body.groups[1]!.questions[0]!.number = 7;
    expect(validateReadingTest(t).join()).toMatch(/expected number 5/);
  });
});

describe("readingTestsToSql", () => {
  it("escapes quotes and refuses invalid tests", () => {
    const t = structuredClone(allReadingTests[0]!);
    t.title = "Bob's test";
    expect(readingTestsToSql([t], "draft")).toContain("'Bob''s test'");
    t.answerKey.q1!.accept = ["nope"];
    expect(() => readingTestsToSql([t], "draft")).toThrow(/q1/);
  });
});
