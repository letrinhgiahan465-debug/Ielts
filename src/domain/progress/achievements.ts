import { isSkill, type Skill } from "./events";

/**
 * Achievements are data (public.achievements) with an explicit condition.
 * Every condition kind below maps to one number in LearnerStats, so the rule
 * for unlocking is visible, testable and shown to the learner as progress.
 */

export type AchievementCondition =
  | { kind: "listening_sections"; count: number }
  | { kind: "reading_sections"; count: number }
  | { kind: "sections_completed"; count: number }
  | { kind: "writing_tasks"; count: number }
  | { kind: "exams_completed"; count: number }
  | { kind: "streak_days"; days: number }
  | { kind: "active_days"; count: number }
  | { kind: "total_xp"; xp: number }
  | { kind: "study_minutes"; minutes: number }
  | { kind: "vocab_mastered"; count: number }
  | { kind: "vocab_reviews"; count: number }
  | { kind: "skill_correct"; skill: Skill; count: number }
  | { kind: "skill_accuracy"; skill: Skill; min_accuracy: number; min_attempts: number }
  | { kind: "speaking_attempts"; count: number }
  | { kind: "quests_completed"; count: number };

export type AchievementCategory = "streak" | "practice" | "vocabulary" | "skills" | "xp" | "milestone" | "habit";
export type AchievementTier = "bronze" | "silver" | "gold";

export interface AchievementDefinition {
  code: string;
  category: AchievementCategory;
  tier: AchievementTier;
  title: { vi: string; en: string };
  description: { vi: string; en: string };
  icon: string;
  condition: AchievementCondition;
  xpReward: number;
  sortOrder: number;
}

/** Numbers achievements are evaluated against. All derived from persisted events. */
export interface LearnerStats {
  listeningSections: number;
  readingSections: number;
  writingTasks: number;
  examsCompleted: number;
  longestStreak: number;
  activeDays: number;
  totalXp: number;
  studyMinutes: number;
  vocabMastered: number;
  vocabReviews: number;
  skillCorrect: Partial<Record<Skill, number>>;
  skillAttempts: Partial<Record<Skill, number>>;
  speakingAttempts: number;
  questsCompleted: number;
}

export interface AchievementProgress {
  current: number;
  target: number;
  /** 0..1 */
  fraction: number;
  met: boolean;
}

const COUNT_KEYS = {
  listening_sections: "count",
  reading_sections: "count",
  sections_completed: "count",
  writing_tasks: "count",
  exams_completed: "count",
  streak_days: "days",
  active_days: "count",
  total_xp: "xp",
  study_minutes: "minutes",
  vocab_mastered: "count",
  vocab_reviews: "count",
  speaking_attempts: "count",
  quests_completed: "count",
} as const;

export class InvalidConditionError extends Error {
  override name = "InvalidConditionError";
}

const positiveInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0;

/** Validates a condition read from the database. Throws on anything unexpected. */
export function parseCondition(raw: unknown): AchievementCondition {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new InvalidConditionError("condition must be an object");
  }
  const c = raw as Record<string, unknown>;
  const kind = c.kind;

  if (typeof kind === "string" && kind in COUNT_KEYS) {
    const key = COUNT_KEYS[kind as keyof typeof COUNT_KEYS];
    if (!positiveInt(c[key])) throw new InvalidConditionError(`${kind}.${key} must be a positive integer`);
    return { kind, [key]: c[key] } as AchievementCondition;
  }
  if (kind === "skill_correct") {
    if (!isSkill(c.skill) || c.skill === "speaking") throw new InvalidConditionError("skill_correct.skill must be a graded skill");
    if (!positiveInt(c.count)) throw new InvalidConditionError("skill_correct.count must be a positive integer");
    return { kind, skill: c.skill, count: c.count };
  }
  if (kind === "skill_accuracy") {
    if (!isSkill(c.skill) || c.skill === "speaking") throw new InvalidConditionError("skill_accuracy.skill must be a graded skill");
    const acc = c.min_accuracy;
    if (typeof acc !== "number" || !(acc > 0 && acc <= 1)) throw new InvalidConditionError("skill_accuracy.min_accuracy must be in (0, 1]");
    if (!positiveInt(c.min_attempts)) throw new InvalidConditionError("skill_accuracy.min_attempts must be a positive integer");
    return { kind, skill: c.skill, min_accuracy: acc, min_attempts: c.min_attempts };
  }
  throw new InvalidConditionError(`unknown condition kind: ${String(kind)}`);
}

function countProgress(current: number, target: number): AchievementProgress {
  const safe = Math.max(0, current);
  return { current: Math.min(safe, target), target, fraction: Math.min(1, safe / target), met: safe >= target };
}

export function evaluateCondition(condition: AchievementCondition, stats: LearnerStats): AchievementProgress {
  switch (condition.kind) {
    case "listening_sections": return countProgress(stats.listeningSections, condition.count);
    case "reading_sections": return countProgress(stats.readingSections, condition.count);
    case "sections_completed": return countProgress(stats.listeningSections + stats.readingSections, condition.count);
    case "writing_tasks": return countProgress(stats.writingTasks, condition.count);
    case "exams_completed": return countProgress(stats.examsCompleted, condition.count);
    case "streak_days": return countProgress(stats.longestStreak, condition.days);
    case "active_days": return countProgress(stats.activeDays, condition.count);
    case "total_xp": return countProgress(stats.totalXp, condition.xp);
    case "study_minutes": return countProgress(stats.studyMinutes, condition.minutes);
    case "vocab_mastered": return countProgress(stats.vocabMastered, condition.count);
    case "vocab_reviews": return countProgress(stats.vocabReviews, condition.count);
    case "speaking_attempts": return countProgress(stats.speakingAttempts, condition.count);
    case "quests_completed": return countProgress(stats.questsCompleted, condition.count);
    case "skill_correct": return countProgress(stats.skillCorrect[condition.skill] ?? 0, condition.count);
    case "skill_accuracy": {
      const attempts = stats.skillAttempts[condition.skill] ?? 0;
      const correct = stats.skillCorrect[condition.skill] ?? 0;
      // Until enough answers exist, progress is "answers so far / answers needed".
      if (attempts < condition.min_attempts) {
        return { ...countProgress(attempts, condition.min_attempts), met: false, fraction: Math.min(0.99, attempts / condition.min_attempts) };
      }
      const accuracy = correct / attempts;
      return {
        current: Math.round(accuracy * 100),
        target: Math.round(condition.min_accuracy * 100),
        fraction: Math.min(1, accuracy / condition.min_accuracy),
        met: accuracy >= condition.min_accuracy,
      };
    }
  }
}

export interface AchievementStatus {
  definition: AchievementDefinition;
  progress: AchievementProgress;
  unlockedAt: string | null;
}

/**
 * Status of every achievement. An unlocked achievement stays unlocked even if
 * the live condition later stops holding (for example accuracy drops).
 */
export function achievementStatuses(
  definitions: AchievementDefinition[],
  stats: LearnerStats,
  unlocked: { code: string; unlockedAt: string }[],
): AchievementStatus[] {
  const unlockedAt = new Map(unlocked.map((u) => [u.code, u.unlockedAt]));
  return [...definitions]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
    .map((definition) => {
      const progress = evaluateCondition(definition.condition, stats);
      const at = unlockedAt.get(definition.code) ?? null;
      return { definition, progress: at ? { ...progress, fraction: 1, met: true } : progress, unlockedAt: at };
    });
}

/** Codes whose condition is met now but which are not unlocked yet. */
export function newlyEarnedAchievements(statuses: AchievementStatus[]): string[] {
  return statuses.filter((s) => s.unlockedAt === null && s.progress.met).map((s) => s.definition.code);
}
