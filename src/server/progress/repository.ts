import type { AchievementDefinition } from "@/domain/progress/achievements";
import type { QuestPlan } from "@/domain/progress/quests";
import type { ProgressSnapshot } from "@/domain/progress/snapshot";
import type { LocalDate } from "@/domain/progress/time";

/**
 * Data access for progress features. Reads run as the signed-in learner
 * (Row Level Security applies). Reward writes run with the service role and
 * take a userId that MUST come from a server-verified session.
 */
export interface ProgressRepository {
  getSnapshot(): Promise<ProgressSnapshot>;
  listAchievementDefinitions(): Promise<AchievementDefinition[]>;
  assignDailyQuests(userId: string, localDate: LocalDate, quests: QuestPlan[]): Promise<void>;
  completeDailyQuest(userId: string, localDate: LocalDate, questCode: string): Promise<{ completed: boolean; xpAwarded: number }>;
  unlockAchievement(userId: string, code: string): Promise<{ unlocked: boolean; xpAwarded: number }>;
}
