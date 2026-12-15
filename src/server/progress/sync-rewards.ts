import "server-only";

import { achievementStatuses, newlyEarnedAchievements, type AchievementDefinition } from "@/domain/progress/achievements";
import { findWeakAreas } from "@/domain/progress/analytics";
import { questProgress, selectDailyQuests } from "@/domain/progress/quests";
import type { ProgressSnapshot } from "@/domain/progress/snapshot";
import { learnerStatsFromSnapshot } from "@/domain/progress/stats";
import { toLocalDate } from "@/domain/progress/time";

import type { ProgressRepository } from "./repository";

export interface SyncResult {
  snapshot: ProgressSnapshot;
  definitions: AchievementDefinition[];
  questsCompleted: string[];
  achievementsUnlocked: string[];
}

const MAX_PASSES = 3;

/**
 * Brings quests and achievements up to date with persisted activity:
 * assigns today's quests if missing, completes quests whose target is met,
 * and unlocks achievements whose condition is met. Every write is idempotent
 * in the database, so concurrent or repeated calls never pay twice.
 *
 * `userId` must be the id from the server-verified session.
 */
export async function syncProgressRewards(repo: ProgressRepository, userId: string, now: Date): Promise<SyncResult> {
  const definitions = await repo.listAchievementDefinitions();
  let snapshot = await repo.getSnapshot();
  const today = toLocalDate(now, snapshot.timeZone);

  if (!snapshot.questsToday.some((q) => q.localDate === today)) {
    const weak = findWeakAreas(snapshot, today);
    const weakestSkill = weak.find((w) => w.skill !== null)?.skill ?? null;
    await repo.assignDailyQuests(
      userId,
      today,
      selectDailyQuests({
        userId,
        localDate: today,
        dailyGoalXp: snapshot.dailyGoalXp,
        vocabDueNow: snapshot.vocab.dueNow,
        weakestSkill,
      }),
    );
    snapshot = await repo.getSnapshot();
  }

  const questsCompleted: string[] = [];
  const achievementsUnlocked: string[] = [];

  // Rewards add XP, which can satisfy further conditions (e.g. total_xp), so
  // re-evaluate a bounded number of times.
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let changed = false;

    for (const q of questProgress(snapshot, today)) {
      if (q.met && !q.completed) {
        const result = await repo.completeDailyQuest(userId, today, q.assignment.questCode);
        if (result.completed) {
          questsCompleted.push(q.assignment.questCode);
          changed = true;
        }
      }
    }

    const stats = learnerStatsFromSnapshot(snapshot, today);
    for (const code of newlyEarnedAchievements(achievementStatuses(definitions, stats, snapshot.achievements))) {
      const result = await repo.unlockAchievement(userId, code);
      if (result.unlocked) {
        achievementsUnlocked.push(code);
        changed = true;
      }
    }

    if (!changed) break;
    snapshot = await repo.getSnapshot();
  }

  return { snapshot, definitions, questsCompleted, achievementsUnlocked };
}
