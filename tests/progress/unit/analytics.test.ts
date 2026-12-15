import { describe, expect, it } from "vitest";

import { accuracyOf, computeAnalytics, findWeakAreas, wilsonBound } from "@/domain/progress/analytics";
import type { SkillDailyRow } from "@/domain/progress/snapshot";

import { day, makeSnapshot } from "../support/snapshot-factory";

const TODAY = "2026-12-09";
const skillRow = (localDate: string, skill: SkillDailyRow["skill"], gradedAttempts: number, correct: number, activities = gradedAttempts): SkillDailyRow =>
  ({ localDate, skill, gradedAttempts, correct, activities, studySeconds: 60 });

describe("accuracy helpers", () => {
  it("hides accuracy below the minimum sample", () => {
    expect(accuracyOf(4, 4).accuracy).toBeNull();
    expect(accuracyOf(5, 4).accuracy).toBeCloseTo(0.8);
    expect(accuracyOf(0, 0).accuracy).toBeNull();
  });

  it("Wilson bounds widen with fewer attempts", () => {
    expect(wilsonBound(0, 2, "upper")).toBeGreaterThan(wilsonBound(15, 60, "upper"));
    expect(wilsonBound(0, 0, "lower")).toBe(0);
    expect(wilsonBound(10, 10, "upper")).toBeLessThanOrEqual(1);
  });
});

describe("computeAnalytics", () => {
  it("returns an honest empty state", () => {
    const a = computeAnalytics(makeSnapshot(), TODAY);
    expect(a.hasAnyActivity).toBe(false);
    expect(a.last7Days).toHaveLength(7);
    expect(a.last7Days.every((d) => d.xp === 0)).toBe(true);
    expect(a.exerciseAccuracy.accuracy).toBeNull();
    expect(a.skills.find((s) => s.skill === "speaking")?.assessable).toBe(false);
  });

  it("aggregates study time, daily and weekly activity", () => {
    const snap = makeSnapshot({
      activeDates: ["2026-12-07", "2026-12-08", "2026-12-09"],
      daily: [
        day("2026-11-30", { xp: 10, learningXp: 10, studySeconds: 600 }),
        day("2026-12-07", { xp: 40, learningXp: 30, studySeconds: 1200 }),
        day("2026-12-08", { xp: 20, learningXp: 20, studySeconds: 600 }),
        day("2026-12-09", { xp: 35, learningXp: 25, studySeconds: 900 }),
      ],
      totals: { ...makeSnapshot().totals, studySeconds: 3300 },
    });
    const a = computeAnalytics(snap, TODAY);
    expect(a.studyTime.totalMinutes).toBe(55);
    expect(a.studyTime.last7DaysMinutes).toBe(45);
    expect(a.todayXp).toBe(35);
    expect(a.todayLearningXp).toBe(25);
    // Goal uses learning XP only: 30 met on the 7th, 25 not met today even though total XP is 35.
    expect(a.last7Days.find((d) => d.date === "2026-12-07")?.goalMet).toBe(true);
    expect(a.last7Days.find((d) => d.date === TODAY)?.goalMet).toBe(false);
    const thisWeek = a.last8Weeks.at(-1)!;
    expect(thisWeek).toMatchObject({ weekStart: "2026-12-07", xp: 95, activeDays: 3 });
    expect(a.last8Weeks.at(-2)).toMatchObject({ weekStart: "2026-11-30", xp: 10, activeDays: 1 });
    expect(a.streak.current).toBe(3);
  });

  it("computes per-skill accuracy, recent window and trend", () => {
    const snap = makeSnapshot({
      activeDates: [TODAY],
      skillsDaily: [skillRow("2026-11-20", "listening", 20, 10), skillRow("2026-12-05", "listening", 20, 18)],
      skillsTotal: [{ skill: "listening", activities: 40, gradedAttempts: 40, correct: 28, studySeconds: 120 }],
    });
    const listening = computeAnalytics(snap, TODAY).skills.find((s) => s.skill === "listening")!;
    expect(listening.allTime.accuracy).toBeCloseTo(0.7);
    expect(listening.recent.accuracy).toBeCloseTo(0.9);
    expect(listening.previous.accuracy).toBeCloseTo(0.5);
    expect(listening.trend).toBe("up");
    expect(listening.lastPracticed).toBe("2026-12-05");
  });

  it("never reports accuracy for speaking, even if data claims some", () => {
    const snap = makeSnapshot({
      activeDates: [TODAY],
      skillsDaily: [skillRow(TODAY, "speaking", 10, 10)],
      skillsTotal: [{ skill: "speaking", activities: 10, gradedAttempts: 10, correct: 10, studySeconds: 300 }],
    });
    const a = computeAnalytics(snap, TODAY);
    const speaking = a.skills.find((s) => s.skill === "speaking")!;
    expect(speaking.allTime.accuracy).toBeNull();
    expect(speaking.activities).toBe(10);
    expect(a.exerciseAccuracy.attempts).toBe(0);
  });

  it("reports finished practice per skill", () => {
    const snap = makeSnapshot({ totals: { ...makeSnapshot().totals, listeningSections: 5, writingTasks: 3, examsCompleted: 1 } });
    expect(computeAnalytics(snap, TODAY).completion).toMatchObject({ listeningSections: 5, readingSections: 0, writingTasks: 3, examsCompleted: 1 });
  });
});

describe("findWeakAreas", () => {
  it("requires a minimum sample and accuracy under 70%", () => {
    const snap = makeSnapshot({
      skillsDaily: [
        skillRow(TODAY, "grammar", 9, 0), // too few attempts
        skillRow(TODAY, "reading", 20, 15), // 75%: not weak
        skillRow(TODAY, "listening", 20, 10), // 50%: weak
      ],
    });
    expect(findWeakAreas(snap, TODAY).map((w) => w.key)).toEqual(["listening"]);
  });

  it("ignores skill data older than 28 days", () => {
    const snap = makeSnapshot({ skillsDaily: [skillRow("2026-11-01", "listening", 50, 10)] });
    expect(findWeakAreas(snap, TODAY)).toEqual([]);
  });

  it("ranks the more certain weakness first", () => {
    const snap = makeSnapshot({
      tagsRecent: [
        { tag: "le_particle", skill: "grammar", gradedAttempts: 6, correct: 3, lastSeen: TODAY },
        { tag: "shi_de", skill: "grammar", gradedAttempts: 40, correct: 16, lastSeen: TODAY },
        { tag: "tone3", skill: "speaking", gradedAttempts: 40, correct: 0, lastSeen: TODAY },
      ],
    });
    const weak = findWeakAreas(snap, TODAY);
    expect(weak.map((w) => w.key)).toEqual(["shi_de", "le_particle"]);
  });
});
