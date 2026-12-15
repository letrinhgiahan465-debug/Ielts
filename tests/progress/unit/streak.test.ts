import { describe, expect, it } from "vitest";

import { computeStreak } from "@/domain/progress/streak";
import { toLocalDate } from "@/domain/progress/time";

describe("computeStreak", () => {
  it("is zero with no activity", () => {
    expect(computeStreak([], "2026-12-09")).toEqual({ current: 0, longest: 0, activeToday: false, atRisk: false, lastActiveDate: null });
  });

  it("counts consecutive days ending today", () => {
    const s = computeStreak(["2026-12-07", "2026-12-08", "2026-12-09"], "2026-12-09");
    expect(s).toMatchObject({ current: 3, longest: 3, activeToday: true, atRisk: false });
  });

  it("keeps the streak alive but at risk when last active yesterday", () => {
    const s = computeStreak(["2026-12-07", "2026-12-08"], "2026-12-09");
    expect(s).toMatchObject({ current: 2, activeToday: false, atRisk: true });
  });

  it("breaks after a full missed day", () => {
    const s = computeStreak(["2026-12-06", "2026-12-07"], "2026-12-09");
    expect(s).toMatchObject({ current: 0, longest: 2, atRisk: false });
  });

  it("tracks the longest run separately from the current one", () => {
    const s = computeStreak(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-12-08", "2026-12-09"], "2026-12-09");
    expect(s).toMatchObject({ current: 2, longest: 4 });
  });

  it("ignores duplicates and unsorted input", () => {
    const s = computeStreak(["2026-12-09", "2026-12-08", "2026-12-09", "2026-12-08"], "2026-12-09");
    expect(s).toMatchObject({ current: 2, longest: 2 });
  });

  it("ignores dates after today (timezone moved west)", () => {
    const s = computeStreak(["2026-12-08", "2026-12-09", "2026-12-10"], "2026-12-09");
    expect(s).toMatchObject({ current: 2, activeToday: true, lastActiveDate: "2026-12-09" });
  });

  it("counts across month and year boundaries", () => {
    const s = computeStreak(["2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-01");
    expect(s.current).toBe(3);
  });

  it("uses the learner's local day: 23:30 and 00:30 Bangkok are two different days", () => {
    // 16:30Z = 23:30 Bangkok on the 8th; 17:30Z = 00:30 Bangkok on the 9th.
    const dates = ["2026-12-08T16:30:00Z", "2026-12-08T17:30:00Z"].map((t) => toLocalDate(t, "Asia/Bangkok"));
    expect(computeStreak(dates, "2026-12-09").current).toBe(2);
    // The same two instants are one UTC day, which would wrongly give 1.
    const utc = ["2026-12-08T16:30:00Z", "2026-12-08T17:30:00Z"].map((t) => toLocalDate(t, "UTC"));
    expect(computeStreak(utc, "2026-12-08").current).toBe(1);
  });

  it("is not broken by a DST night (local date arithmetic)", () => {
    const s = computeStreak(["2026-03-07", "2026-03-08", "2026-03-09"], "2026-03-09");
    expect(s.current).toBe(3);
  });
});
