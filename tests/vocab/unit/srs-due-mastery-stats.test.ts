import { describe, expect, it } from "vitest";
import {
  checkReviewable,
  fillDailySeries,
  isDifficult,
  masteryLevel,
  queueWindow,
  summarizeRetention,
  type DailyReviewAggregate,
} from "@/domain/srs";

const VN = "Asia/Ho_Chi_Minh";
const NOW = new Date("2026-12-09T05:00:00Z"); // 12:00 in Hà Nội
const window = queueWindow(NOW, VN);
const MIN = 60_000;

describe("which cards may be answered now", () => {
  it("allows day-interval cards due any time before tonight's rollover", () => {
    const tonight = new Date("2026-12-09T20:00:00Z"); // 03:00 local, before 04:00
    expect(checkReviewable({ state: "review", dueAt: tonight }, window, { newRemaining: 0 })).toEqual({ ok: true });
  });

  it("refuses day-interval cards due tomorrow (no early rating to inflate progress)", () => {
    const tomorrow = new Date("2026-12-09T21:00:00Z"); // 04:00 local
    expect(checkReviewable({ state: "review", dueAt: tomorrow }, window, { newRemaining: 5 })).toEqual({
      ok: false,
      reason: "not_due",
    });
  });

  it("allows learning steps due within 20 minutes, not later", () => {
    const soon = new Date(NOW.getTime() + 15 * MIN);
    const later = new Date(NOW.getTime() + 25 * MIN);
    expect(checkReviewable({ state: "learning", dueAt: soon }, window, { newRemaining: 0 }).ok).toBe(true);
    expect(checkReviewable({ state: "relearning", dueAt: later }, window, { newRemaining: 0 }).ok).toBe(false);
  });

  it("enforces the daily new-word limit", () => {
    expect(checkReviewable({ state: "new", dueAt: NOW }, window, { newRemaining: 1 }).ok).toBe(true);
    expect(checkReviewable({ state: "new", dueAt: NOW }, window, { newRemaining: 0 })).toEqual({
      ok: false,
      reason: "new_limit_reached",
    });
  });
});

/** Shared with supabase/tests/vocabulary_srs.test.sql so SQL and TypeScript agree. */
export const MASTERY_CASES = [
  { state: "new", stability: 0, expected: "not_started" },
  { state: "learning", stability: 2.3, expected: "learning" },
  { state: "relearning", stability: 30, expected: "learning" },
  { state: "review", stability: 3, expected: "familiar" },
  { state: "review", stability: 6.99, expected: "familiar" },
  { state: "review", stability: 7, expected: "known" },
  { state: "review", stability: 20.9, expected: "known" },
  { state: "review", stability: 21, expected: "mastered" },
] as const;

describe("mastery levels", () => {
  it.each(MASTERY_CASES)("$state with stability $stability is $expected", ({ state, stability, expected }) => {
    expect(masteryLevel({ state, stability })).toBe(expected);
  });

  it("a word not in the learner's queue is not started", () => {
    expect(masteryLevel(null)).toBe("not_started");
  });
});

describe("difficult words", () => {
  it("flags 3 or more lapses", () => {
    expect(isDifficult({ lapses: 3, difficulty: 4, reps: 10 })).toBe(true);
    expect(isDifficult({ lapses: 2, difficulty: 4, reps: 10 })).toBe(false);
  });

  it("flags high FSRS difficulty only after at least 3 answers", () => {
    expect(isDifficult({ lapses: 0, difficulty: 8.5, reps: 3 })).toBe(true);
    expect(isDifficult({ lapses: 0, difficulty: 8.5, reps: 2 })).toBe(false);
  });
});

describe("retention statistics", () => {
  const day = (studyDate: string, over: Partial<DailyReviewAggregate> = {}): DailyReviewAggregate => ({
    studyDate,
    reviews: 10,
    passed: 8,
    matureReviews: 5,
    maturePassed: 4,
    newIntroduced: 3,
    answerMs: 120_000,
    ...over,
  });

  it("computes true retention from graduated reviews only", () => {
    const s = summarizeRetention([day("2026-12-08"), day("2026-12-09", { matureReviews: 5, maturePassed: 5 })], "2026-12-03", "2026-12-09");
    expect(s.reviews).toBe(20);
    expect(s.matureReviews).toBe(10);
    expect(s.retention).toBeCloseTo(0.9);
    expect(s.accuracy).toBeCloseTo(0.8);
    expect(s.minutes).toBe(4);
  });

  it("ignores days outside the window and reports null when there is no data", () => {
    const s = summarizeRetention([day("2026-11-01")], "2026-12-03", "2026-12-09");
    expect(s.reviews).toBe(0);
    expect(s.retention).toBeNull();
    expect(s.accuracy).toBeNull();
  });

  it("fills missing days with zeros for charts", () => {
    const series = fillDailySeries([day("2026-12-08")], "2026-12-07", "2026-12-09");
    expect(series.map((d) => d.studyDate)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(series[0]?.reviews).toBe(0);
    expect(series[1]?.reviews).toBe(10);
  });
});
