import { describe, expect, it } from "vitest";

import { levelFromXp, MAX_LEVEL, xpToReachLevel } from "@/domain/progress/levels";

describe("levels", () => {
  it("has the documented thresholds", () => {
    expect([1, 2, 3, 4, 5].map(xpToReachLevel)).toEqual([0, 100, 250, 450, 700]);
  });

  it("puts boundary XP in the higher level", () => {
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100)).toMatchObject({ level: 2, xpIntoLevel: 0, xpForNextLevel: 150 });
    expect(levelFromXp(249).level).toBe(2);
    expect(levelFromXp(250).level).toBe(3);
  });

  it("reports fractional progress", () => {
    expect(levelFromXp(175).fraction).toBeCloseTo(0.5);
  });

  it("treats invalid or negative XP as zero", () => {
    expect(levelFromXp(-50)).toMatchObject({ level: 1, xpIntoLevel: 0 });
    expect(levelFromXp(Number.NaN).level).toBe(1);
  });

  it("caps at the max level", () => {
    const p = levelFromXp(10_000_000);
    expect(p).toMatchObject({ level: MAX_LEVEL, isMaxLevel: true, fraction: 1, xpForNextLevel: 0 });
  });

  it("rejects invalid level numbers", () => {
    expect(() => xpToReachLevel(0)).toThrow(RangeError);
  });
});
