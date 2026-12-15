import { achievementStatuses, type AchievementDefinition, type AchievementStatus } from "./achievements";
import { computeAnalytics, type Analytics } from "./analytics";
import { levelFromXp, type LevelProgress } from "./levels";
import { mascotReaction, type MascotReaction } from "./mascot";
import { questProgress, type QuestProgress } from "./quests";
import { buildRecommendations, type Recommendation } from "./recommendations";
import type { ProgressSnapshot } from "./snapshot";
import { learnerStatsFromSnapshot } from "./stats";
import { toLocalDate, type LocalDate } from "./time";

/** Everything the progress dashboard renders. Pure: same input, same output. */
export interface ProgressDashboard {
  today: LocalDate;
  timeZone: string;
  totalXp: number;
  level: LevelProgress;
  leveledUpToday: { level: number } | null;
  analytics: Analytics;
  quests: QuestProgress[];
  achievements: AchievementStatus[];
  /** Milestone-category achievements, in curriculum order. */
  milestones: AchievementStatus[];
  recommendations: Recommendation[];
  mascot: MascotReaction;
}

export function buildProgressDashboard(
  snapshot: ProgressSnapshot,
  definitions: AchievementDefinition[],
  now: Date,
): ProgressDashboard {
  const today = toLocalDate(now, snapshot.timeZone);
  const analytics = computeAnalytics(snapshot, today);
  const stats = learnerStatsFromSnapshot(snapshot, today);
  const statuses = achievementStatuses(definitions, stats, snapshot.achievements);

  const level = levelFromXp(snapshot.totalXp);
  const levelBeforeToday = levelFromXp(snapshot.totalXp - analytics.todayXp).level;
  const leveledUpToday = level.level > levelBeforeToday ? { level: level.level } : null;

  const quests = questProgress(snapshot, today);
  const achievementsUnlockedToday = snapshot.achievements.filter(
    (a) => toLocalDate(a.unlockedAt, snapshot.timeZone) === today,
  ).length;

  return {
    today,
    timeZone: snapshot.timeZone,
    totalXp: snapshot.totalXp,
    level,
    leveledUpToday,
    analytics,
    quests,
    achievements: statuses.filter((s) => s.definition.category !== "milestone"),
    milestones: statuses.filter((s) => s.definition.category === "milestone"),
    recommendations: buildRecommendations(analytics),
    mascot: mascotReaction({
      analytics,
      leveledUpToday,
      achievementsUnlockedToday,
      questsTotal: quests.length,
      questsCompleted: quests.filter((q) => q.completed).length,
    }),
  };
}
