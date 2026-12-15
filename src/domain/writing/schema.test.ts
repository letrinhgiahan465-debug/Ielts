import { describe, expect, it } from "vitest";
import { WRITING_PROMPTS } from "@/content/writing/prompts";
import { countWords, meanBand, minWordsFor, normaliseFeedback, validateWritingPrompt, type AiFeedback } from "./schema";

describe("countWords", () => {
  it("counts whitespace-separated tokens like the database does", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("The graph shows\ntwo  lines.")).toBe(5);
    expect(countWords(" well-known 25% rise ")).toBe(3);
  });
});

describe("meanBand", () => {
  it("rounds the mean to the nearest half band, halves and quarters going up", () => {
    expect(meanBand([6, 6, 6, 6.5])).toBe(6);
    expect(meanBand([6, 6, 6.5, 6.5])).toBe(6.5);
    expect(meanBand([6.5, 6.5, 6.5, 6])).toBe(6.5);
    expect(meanBand([7, 7, 6.5, 6.5])).toBe(7);
    expect(meanBand([8, 8, 8, 7])).toBe(8);
  });
});

describe("Writing prompts", () => {
  it("all pass validation and have unique slugs", () => {
    for (const p of WRITING_PROMPTS) expect(validateWritingPrompt(p), p.slug).toEqual([]);
    expect(new Set(WRITING_PROMPTS.map((p) => p.slug)).size).toBe(WRITING_PROMPTS.length);
  });

  it("give Task 1 a chart and Task 2 none", () => {
    for (const p of WRITING_PROMPTS) expect(Boolean(p.visual), p.slug).toBe(p.task === 1);
    expect(minWordsFor(1)).toBe(150);
    expect(minWordsFor(2)).toBe(250);
  });

  it("reports a Task 2 prompt that carries a chart", () => {
    const t1 = WRITING_PROMPTS.find((p) => p.task === 1)!;
    const bad = { ...WRITING_PROMPTS.find((p) => p.task === 2)!, visual: t1.visual };
    expect(validateWritingPrompt(bad).length).toBeGreaterThan(0);
  });
});

describe("normaliseFeedback", () => {
  const crit = (band: number) => ({ band, summary: "ok", strengths: ["a", "b", "c", "d"], improvements: ["x"] });
  const raw: AiFeedback = {
    task: crit(6.6), coherence: crit(11), lexical: crit(-2), grammar: crit(Number.NaN),
    overall_comment: "x".repeat(2000),
    corrections: Array.from({ length: 12 }, () => ({ original: "a", improved: "b", reason: "c" })),
    next_steps: ["1", "2", "3", "4"],
    off_topic: false,
  };

  it("clamps bands to whole numbers 0 to 9", () => {
    const f = normaliseFeedback(raw);
    expect([f.task.band, f.coherence.band, f.lexical.band, f.grammar.band]).toEqual([7, 9, 0, 0]);
  });

  it("trims lists and long text", () => {
    const f = normaliseFeedback(raw);
    expect(f.task.strengths).toHaveLength(3);
    expect(f.corrections).toHaveLength(8);
    expect(f.next_steps).toHaveLength(3);
    expect(f.overall_comment.length).toBe(1200);
  });
});
