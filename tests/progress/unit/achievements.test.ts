import { describe, expect, it } from "vitest";

import {
  achievementStatuses,
  evaluateCondition,
  InvalidConditionError,
  newlyEarnedAchievements,
  parseCondition,
  type AchievementDefinition,
  type LearnerStats,
} from "@/domain/progress/achievements";

const stats = (o: Partial<LearnerStats> = {}): LearnerStats => ({
  listeningSections: 0, readingSections: 0, writingTasks: 0, examsCompleted: 0,
  longestStreak: 0, activeDays: 0, totalXp: 0, studyMinutes: 0, vocabMastered: 0, vocabReviews: 0,
  skillCorrect: {}, skillAttempts: {}, speakingAttempts: 0, questsCompleted: 0, ...o,
});

const def = (code: string, condition: AchievementDefinition["condition"], sortOrder = 0): AchievementDefinition => ({
  code, category: "practice", tier: "bronze", title: { vi: code, en: code }, description: { vi: "", en: "" },
  icon: "star", condition, xpReward: 10, sortOrder,
});

describe("parseCondition", () => {
  it("accepts every documented kind", () => {
    expect(parseCondition({ kind: "streak_days", days: 7 })).toEqual({ kind: "streak_days", days: 7 });
    expect(parseCondition({ kind: "skill_accuracy", skill: "listening", min_accuracy: 0.8, min_attempts: 50 })).toMatchObject({ kind: "skill_accuracy" });
    expect(parseCondition({ kind: "skill_correct", skill: "grammar", count: 100 })).toMatchObject({ skill: "grammar" });
  });

  it("drops unknown extra keys", () => {
    expect(parseCondition({ kind: "total_xp", xp: 10, evil: true })).toEqual({ kind: "total_xp", xp: 10 });
  });

  it.each([
    [null],
    [[]],
    [{ kind: "nope", count: 1 }],
    [{ kind: "writing_tasks" }],
    [{ kind: "writing_tasks", count: 0 }],
    [{ kind: "writing_tasks", count: 1.5 }],
    [{ kind: "lessons_completed", count: 1 }],
    [{ kind: "streak_days", count: 7 }],
    [{ kind: "skill_accuracy", skill: "speaking", min_accuracy: 0.8, min_attempts: 5 }],
    [{ kind: "skill_accuracy", skill: "reading", min_accuracy: 1.5, min_attempts: 5 }],
    [{ kind: "skill_correct", skill: "klingon", count: 5 }],
  ])("rejects invalid condition %j", (raw) => {
    expect(() => parseCondition(raw)).toThrow(InvalidConditionError);
  });
});

describe("evaluateCondition", () => {
  it("is met exactly at the threshold", () => {
    expect(evaluateCondition({ kind: "writing_tasks", count: 3 }, stats({ writingTasks: 2 })).met).toBe(false);
    expect(evaluateCondition({ kind: "writing_tasks", count: 3 }, stats({ writingTasks: 3 }))).toMatchObject({ met: true, fraction: 1 });
  });

  it("counts Listening and Reading together for sections_completed", () => {
    const s = stats({ listeningSections: 2, readingSections: 1 });
    expect(evaluateCondition({ kind: "sections_completed", count: 3 }, s).met).toBe(true);
    expect(evaluateCondition({ kind: "listening_sections", count: 3 }, s).met).toBe(false);
    expect(evaluateCondition({ kind: "exams_completed", count: 1 }, s).met).toBe(false);
  });

  it("uses the longest streak so a broken streak keeps its record", () => {
    expect(evaluateCondition({ kind: "streak_days", days: 7 }, stats({ longestStreak: 7 })).met).toBe(true);
  });

  it("caps displayed progress at the target", () => {
    expect(evaluateCondition({ kind: "total_xp", xp: 100 }, stats({ totalXp: 250 }))).toMatchObject({ current: 100, target: 100 });
  });

  it("requires the minimum attempts before judging accuracy", () => {
    const cond = { kind: "skill_accuracy", skill: "listening", min_accuracy: 0.8, min_attempts: 50 } as const;
    const few = evaluateCondition(cond, stats({ skillAttempts: { listening: 10 }, skillCorrect: { listening: 10 } }));
    expect(few).toMatchObject({ met: false, current: 10, target: 50 });
    expect(few.fraction).toBeLessThan(1);
    const good = evaluateCondition(cond, stats({ skillAttempts: { listening: 50 }, skillCorrect: { listening: 40 } }));
    expect(good).toMatchObject({ met: true, current: 80, target: 80 });
    const bad = evaluateCondition(cond, stats({ skillAttempts: { listening: 60 }, skillCorrect: { listening: 45 } }));
    expect(bad.met).toBe(false);
  });
});

describe("achievementStatuses", () => {
  const defs = [def("b", { kind: "reading_sections", count: 1 }, 2), def("a", { kind: "total_xp", xp: 100 }, 1)];

  it("sorts by sort order and reports newly earned codes", () => {
    const statuses = achievementStatuses(defs, stats({ readingSections: 1 }), []);
    expect(statuses.map((s) => s.definition.code)).toEqual(["a", "b"]);
    expect(newlyEarnedAchievements(statuses)).toEqual(["b"]);
  });

  it("never re-earns an unlocked achievement and keeps it unlocked if the condition stops holding", () => {
    const statuses = achievementStatuses(defs, stats({ readingSections: 1 }), [
      { code: "b", unlockedAt: "2026-12-01T00:00:00Z" },
      { code: "a", unlockedAt: "2026-12-01T00:00:00Z" },
    ]);
    expect(newlyEarnedAchievements(statuses)).toEqual([]);
    expect(statuses.find((s) => s.definition.code === "a")?.progress.met).toBe(true);
  });
});
