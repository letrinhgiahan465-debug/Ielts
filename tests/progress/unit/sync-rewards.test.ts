import { describe, expect, it } from "vitest";

import type { AchievementDefinition } from "@/domain/progress/achievements";
import type { ProgressSnapshot } from "@/domain/progress/snapshot";
import type { ProgressRepository } from "@/server/progress/repository";
import { syncProgressRewards } from "@/server/progress/sync-rewards";
import { InvalidLearningEventError, validateLearningEventInput } from "@/server/progress/record-learning-event";

import { day, makeSnapshot } from "../support/snapshot-factory";

const NOW = new Date("2026-12-09T06:00:00Z"); // 13:00 in Vietnam
const TODAY = "2026-12-09";
const USER = "11111111-1111-1111-1111-111111111111";

const defs: AchievementDefinition[] = [
  { code: "first_reading", category: "milestone", tier: "bronze", title: { vi: "", en: "" }, description: { vi: "", en: "" }, icon: "x", condition: { kind: "reading_sections", count: 1 }, xpReward: 10, sortOrder: 1 },
  { code: "xp_50", category: "xp", tier: "bronze", title: { vi: "", en: "" }, description: { vi: "", en: "" }, icon: "x", condition: { kind: "total_xp", xp: 50 }, xpReward: 0, sortOrder: 2 },
];

/** In-memory fake mirroring the idempotency guarantees of the SQL functions. */
function fakeRepo(initial: ProgressSnapshot) {
  const state = structuredClone(initial);
  const calls = { assign: 0, complete: [] as string[], unlock: [] as string[] };
  const repo: ProgressRepository = {
    async getSnapshot() { return structuredClone(state); },
    async listAchievementDefinitions() { return defs; },
    async assignDailyQuests(_u, localDate, quests) {
      calls.assign++;
      if (state.questsToday.some((q) => q.localDate === localDate)) return;
      state.questsToday = quests.map((q, slot) => ({ localDate, slot, questCode: q.code, params: q.params, xpReward: q.xpReward, completedAt: null }));
    },
    async completeDailyQuest(_u, localDate, code) {
      calls.complete.push(code);
      const q = state.questsToday.find((x) => x.localDate === localDate && x.questCode === code && !x.completedAt);
      if (!q) return { completed: false, xpAwarded: 0 };
      q.completedAt = NOW.toISOString();
      state.totalXp += q.xpReward;
      state.questsCompleted++;
      return { completed: true, xpAwarded: q.xpReward };
    },
    async unlockAchievement(_u, code) {
      calls.unlock.push(code);
      if (state.achievements.some((a) => a.code === code)) return { unlocked: false, xpAwarded: 0 };
      state.achievements.push({ code, unlockedAt: NOW.toISOString() });
      const reward = defs.find((d) => d.code === code)?.xpReward ?? 0;
      state.totalXp += reward;
      return { unlocked: true, xpAwarded: reward };
    },
  };
  return { repo, state, calls };
}

describe("syncProgressRewards", () => {
  it("assigns quests once, completes met quests and unlocks earned achievements, chaining XP", async () => {
    const { repo, state, calls } = fakeRepo(makeSnapshot({
      totalXp: 35,
      activeDates: [TODAY],
      daily: [day(TODAY, { xp: 35, learningXp: 35, sectionsCompleted: 1 })],
      totals: { ...makeSnapshot().totals, readingSections: 1 },
    }));

    const result = await syncProgressRewards(repo, USER, NOW);
    expect(calls.assign).toBe(1);
    expect(result.questsCompleted).toEqual(["earn_xp", "complete_sections"]);
    // 35 + 10 (quest) + 10 (quest) + 10 (first reading) = 65 >= 50 → xp_50 unlocks in the same sync.
    expect(result.achievementsUnlocked).toEqual(["first_reading", "xp_50"]);
    expect(state.totalXp).toBe(65);

    // A second sync is a no-op: nothing re-assigned, re-completed or re-unlocked.
    const again = await syncProgressRewards(repo, USER, NOW);
    expect(again.questsCompleted).toEqual([]);
    expect(again.achievementsUnlocked).toEqual([]);
    expect(calls.assign).toBe(1);
    expect(state.totalXp).toBe(65);
  });

  it("uses the learner's local date: 23:30 UTC on the 8th is already the 9th in Vietnam", async () => {
    const { repo, state } = fakeRepo(makeSnapshot());
    await syncProgressRewards(repo, USER, new Date("2026-12-08T23:30:00Z"));
    expect(state.questsToday[0]?.localDate).toBe("2026-12-09");
  });

  it("does nothing for a learner without activity except assign quests", async () => {
    const { repo, calls } = fakeRepo(makeSnapshot());
    const r = await syncProgressRewards(repo, USER, NOW);
    expect(r.questsCompleted).toEqual([]);
    expect(r.achievementsUnlocked).toEqual([]);
    expect(calls.complete).toEqual([]);
  });
});

describe("validateLearningEventInput", () => {
  const ok = { userId: USER, eventType: "exercise_answered" as const, idempotencyKey: "answer:1", skill: "grammar" as const, isCorrect: true, score: 1 };

  it("accepts a valid graded answer", () => {
    expect(() => validateLearningEventInput(ok)).not.toThrow();
  });

  it.each([
    [{ ...ok, userId: "not-a-uuid" }],
    [{ ...ok, eventType: "xp_granted" as never }],
    [{ ...ok, idempotencyKey: "" }],
    [{ ...ok, score: 1.5 }],
    [{ ...ok, score: -0.1 }],
    [{ ...ok, skill: "speaking" as const }],
    [{ ...ok, eventType: "writing_submitted" as const, skill: "writing" as const }],
    [{ ...ok, tags: Array.from({ length: 21 }, (_, i) => `t${i}`) }],
  ])("rejects %j", (input) => {
    expect(() => validateLearningEventInput(input)).toThrow(InvalidLearningEventError);
  });
});
