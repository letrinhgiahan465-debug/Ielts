import type { Analytics } from "./analytics";
import { daysBetween } from "./time";

/**
 * Chooses the mascot's mood and message from real progress. The artwork for
 * each mood belongs to the design system; this only decides which one to show.
 * Rules are ordered: the first that matches wins.
 */

export type MascotMood = "welcome" | "celebrate" | "proud" | "happy" | "worried" | "encourage" | "sleepy";

export type MascotMessageKey =
  | "mascot.welcome"
  | "mascot.levelUp"
  | "mascot.achievement"
  | "mascot.allQuestsDone"
  | "mascot.streakMilestone"
  | "mascot.goalMet"
  | "mascot.streakAtRisk"
  | "mascot.comeBack"
  | "mascot.lowAccuracy"
  | "mascot.keepGoing";

export interface MascotReaction {
  mood: MascotMood;
  messageKey: MascotMessageKey;
  params: Record<string, string | number>;
}

export interface MascotInput {
  analytics: Analytics;
  leveledUpToday: { level: number } | null;
  achievementsUnlockedToday: number;
  questsTotal: number;
  questsCompleted: number;
}

const STREAK_MILESTONES = new Set([3, 7, 14, 30, 50, 100, 200, 365]);

export function mascotReaction(input: MascotInput): MascotReaction {
  const { analytics: a } = input;
  const streak = a.streak;

  if (!a.hasAnyActivity) return { mood: "welcome", messageKey: "mascot.welcome", params: {} };

  if (input.leveledUpToday) {
    return { mood: "celebrate", messageKey: "mascot.levelUp", params: { level: input.leveledUpToday.level } };
  }
  if (input.achievementsUnlockedToday > 0) {
    return { mood: "celebrate", messageKey: "mascot.achievement", params: { count: input.achievementsUnlockedToday } };
  }
  if (streak.activeToday && STREAK_MILESTONES.has(streak.current)) {
    return { mood: "celebrate", messageKey: "mascot.streakMilestone", params: { days: streak.current } };
  }
  if (input.questsTotal > 0 && input.questsCompleted === input.questsTotal) {
    return { mood: "proud", messageKey: "mascot.allQuestsDone", params: {} };
  }

  const inactiveDays = streak.lastActiveDate ? daysBetween(streak.lastActiveDate, a.today) : 0;
  if (inactiveDays >= 3) {
    return { mood: "sleepy", messageKey: "mascot.comeBack", params: { days: inactiveDays } };
  }
  if (streak.atRisk) {
    return { mood: "worried", messageKey: "mascot.streakAtRisk", params: { days: streak.current } };
  }

  // Encourage (never scold) when recent graded accuracy is low.
  const recent = a.skills.filter((s) => s.assessable && s.recent.accuracy !== null);
  const attempts = recent.reduce((s, x) => s + x.recent.attempts, 0);
  const correct = recent.reduce((s, x) => s + x.recent.correct, 0);
  if (attempts >= 20 && correct / attempts < 0.6) {
    return { mood: "encourage", messageKey: "mascot.lowAccuracy", params: {} };
  }

  if (a.todayLearningXp >= a.dailyGoalXp) {
    return { mood: "happy", messageKey: "mascot.goalMet", params: { xp: a.todayLearningXp } };
  }
  return {
    mood: "happy",
    messageKey: "mascot.keepGoing",
    params: { remaining: Math.max(0, a.dailyGoalXp - a.todayLearningXp) },
  };
}
