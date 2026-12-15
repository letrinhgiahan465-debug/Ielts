import { describe, expect, it } from "vitest";
import { DAILY_GOALS, daysUntilExam, formatBand, isBand, isDailyGoalMinutes, isExamType, isTargetBand, xpForMinutes } from "./goals";

describe("daily goals", () => {
  it("maps each minute choice to an XP target the progress module accepts (10..500)", () => {
    for (const g of DAILY_GOALS) {
      expect(xpForMinutes(g.minutes)).toBe(g.xp);
      expect(g.xp).toBeGreaterThanOrEqual(10);
      expect(g.xp).toBeLessThanOrEqual(500);
    }
  });
  it("rejects minutes that are not offered", () => {
    expect(isDailyGoalMinutes(7)).toBe(false);
    expect(isDailyGoalMinutes(30)).toBe(true);
  });
});

describe("IELTS bands", () => {
  it("accepts only 0 to 9 in half steps", () => {
    expect(isBand(8)).toBe(true);
    expect(isBand(6.5)).toBe(true);
    expect(isBand(0)).toBe(true);
    expect(isBand(6.25)).toBe(false);
    expect(isBand(9.5)).toBe(false);
    expect(isBand(-0.5)).toBe(false);
    expect(isBand(Number.NaN)).toBe(false);
    expect(isBand("8")).toBe(false);
  });
  it("needs a target of at least 4.0", () => {
    expect(isTargetBand(3.5)).toBe(false);
    expect(isTargetBand(4)).toBe(true);
    expect(isTargetBand(9)).toBe(true);
  });
  it("formats with one decimal like an IELTS report", () => {
    expect(formatBand(8)).toBe("8.0");
    expect(formatBand(6.5)).toBe("6.5");
  });
});

describe("exam type and date", () => {
  it("knows both modules", () => {
    expect(isExamType("academic")).toBe(true);
    expect(isExamType("general_training")).toBe(true);
    expect(isExamType("ukvi")).toBe(false);
  });
  it("counts days to the exam and ignores past dates", () => {
    expect(daysUntilExam("2027-01-15", "2026-12-15")).toBe(31);
    expect(daysUntilExam("2026-12-15", "2026-12-15")).toBe(0);
    expect(daysUntilExam("2026-12-01", "2026-12-15")).toBeNull();
    expect(daysUntilExam(null, "2026-12-15")).toBeNull();
  });
});
