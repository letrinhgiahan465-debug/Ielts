import { isSkill, type Skill } from "./events";
import type { LocalDate } from "./time";

/**
 * Typed form of public.progress_snapshot(): everything the progress features
 * need, aggregated by the database from persisted activity for one learner.
 */

export interface DailyRow {
  localDate: LocalDate;
  xp: number;
  /** XP from learning only (no quest/achievement rewards). Drives the daily goal. */
  learningXp: number;
  activities: number;
  studySeconds: number;
  /** Listening/Reading sections and Writing tasks finished that day. */
  sectionsCompleted: number;
  exercisesAnswered: number;
  vocabReviews: number;
}

export interface SkillDailyRow {
  localDate: LocalDate;
  skill: Skill;
  activities: number;
  gradedAttempts: number;
  correct: number;
  studySeconds: number;
}

export interface SkillTotalRow {
  skill: Skill;
  activities: number;
  gradedAttempts: number;
  correct: number;
  studySeconds: number;
}

export interface TagRow {
  tag: string;
  skill: Skill | null;
  gradedAttempts: number;
  correct: number;
  lastSeen: LocalDate;
}

export interface QuestAssignment {
  localDate: LocalDate;
  slot: number;
  questCode: string;
  params: Record<string, unknown>;
  xpReward: number;
  completedAt: string | null;
}

export interface ProgressSnapshot {
  timeZone: string;
  generatedAt: string;
  dailyGoalXp: number;
  totalXp: number;
  activeDates: LocalDate[];
  daily: DailyRow[];
  skillsDaily: SkillDailyRow[];
  skillsTotal: SkillTotalRow[];
  totals: {
    studySeconds: number;
    listeningSections: number;
    readingSections: number;
    writingTasks: number;
    vocabReviews: number;
    speakingAttempts: number;
    examsCompleted: number;
    firstActivityDate: LocalDate | null;
  };
  vocab: {
    tracked: number;
    mastered: number;
    known: number;
    familiar: number;
    learning: number;
    difficult: number;
    dueNow: number;
  };
  vocabRecent: { reviews: number; correct: number };
  tagsRecent: TagRow[];
  achievements: { code: string; unlockedAt: string }[];
  questsCompleted: number;
  questsToday: QuestAssignment[];
}

export const DEFAULT_DAILY_GOAL_XP = 30;

// ---------------------------------------------------------------------------
// Parsing. The snapshot crosses a network boundary, so it is validated rather
// than cast. Unknown skills are dropped instead of crashing the dashboard.
// ---------------------------------------------------------------------------

type Json = Record<string, unknown>;

function obj(value: unknown, path: string): Json {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new SnapshotParseError(`${path} must be an object`);
  }
  return value as Json;
}

function arr(value: unknown, path: string): unknown[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new SnapshotParseError(`${path} must be an array`);
  return value;
}

function num(value: unknown, path: string, fallback?: number): number {
  if (value == null && fallback !== undefined) return fallback;
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) {
    throw new SnapshotParseError(`${path} must be a number`);
  }
  return n;
}

function str(value: unknown, path: string): string {
  if (typeof value !== "string") throw new SnapshotParseError(`${path} must be a string`);
  return value;
}

function optStr(value: unknown, path: string): string | null {
  return value == null ? null : str(value, path);
}

export class SnapshotParseError extends Error {
  override name = "SnapshotParseError";
}

export function parseProgressSnapshot(raw: unknown): ProgressSnapshot {
  const root = obj(raw, "snapshot");
  const totals = obj(root.totals ?? {}, "totals");
  const vocab = obj(root.vocab ?? {}, "vocab");
  const vocabRecent = obj(root.vocab_recent ?? {}, "vocab_recent");
  const settings = root.settings == null ? {} : obj(root.settings, "settings");

  return {
    timeZone: str(root.time_zone, "time_zone"),
    generatedAt: str(root.generated_at, "generated_at"),
    dailyGoalXp: num(settings.daily_goal_xp, "settings.daily_goal_xp", DEFAULT_DAILY_GOAL_XP),
    totalXp: num(root.total_xp, "total_xp", 0),
    activeDates: arr(root.active_dates, "active_dates").map((d, i) => str(d, `active_dates[${i}]`)),
    daily: arr(root.daily, "daily").map((r, i) => {
      const o = obj(r, `daily[${i}]`);
      return {
        localDate: str(o.local_date, "daily.local_date"),
        xp: num(o.xp, "daily.xp", 0),
        learningXp: num(o.learning_xp, "daily.learning_xp", 0),
        activities: num(o.activities, "daily.activities", 0),
        studySeconds: num(o.study_seconds, "daily.study_seconds", 0),
        sectionsCompleted: num(o.sections_completed, "daily.sections_completed", 0),
        exercisesAnswered: num(o.exercises_answered, "daily.exercises_answered", 0),
        vocabReviews: num(o.vocab_reviews, "daily.vocab_reviews", 0),
      };
    }),
    skillsDaily: arr(root.skills_daily, "skills_daily").flatMap((r, i) => {
      const o = obj(r, `skills_daily[${i}]`);
      if (!isSkill(o.skill)) return [];
      return [
        {
          localDate: str(o.local_date, "skills_daily.local_date"),
          skill: o.skill,
          activities: num(o.activities, "skills_daily.activities", 0),
          gradedAttempts: num(o.graded_attempts, "skills_daily.graded_attempts", 0),
          correct: num(o.correct, "skills_daily.correct", 0),
          studySeconds: num(o.study_seconds, "skills_daily.study_seconds", 0),
        },
      ];
    }),
    skillsTotal: arr(root.skills_total, "skills_total").flatMap((r, i) => {
      const o = obj(r, `skills_total[${i}]`);
      if (!isSkill(o.skill)) return [];
      return [
        {
          skill: o.skill,
          activities: num(o.activities, "skills_total.activities", 0),
          gradedAttempts: num(o.graded_attempts, "skills_total.graded_attempts", 0),
          correct: num(o.correct, "skills_total.correct", 0),
          studySeconds: num(o.study_seconds, "skills_total.study_seconds", 0),
        },
      ];
    }),
    totals: {
      studySeconds: num(totals.study_seconds, "totals.study_seconds", 0),
      listeningSections: num(totals.listening_sections, "totals.listening_sections", 0),
      readingSections: num(totals.reading_sections, "totals.reading_sections", 0),
      writingTasks: num(totals.writing_tasks, "totals.writing_tasks", 0),
      vocabReviews: num(totals.vocab_reviews, "totals.vocab_reviews", 0),
      speakingAttempts: num(totals.speaking_attempts, "totals.speaking_attempts", 0),
      examsCompleted: num(totals.exams_completed, "totals.exams_completed", 0),
      firstActivityDate: optStr(totals.first_activity_date, "totals.first_activity_date"),
    },
    vocab: {
      tracked: num(vocab.tracked, "vocab.tracked", 0),
      mastered: num(vocab.mastered, "vocab.mastered", 0),
      known: num(vocab.known, "vocab.known", 0),
      familiar: num(vocab.familiar, "vocab.familiar", 0),
      learning: num(vocab.learning, "vocab.learning", 0),
      difficult: num(vocab.difficult, "vocab.difficult", 0),
      dueNow: num(vocab.due_now, "vocab.due_now", 0),
    },
    vocabRecent: {
      reviews: num(vocabRecent.reviews, "vocab_recent.reviews", 0),
      correct: num(vocabRecent.correct, "vocab_recent.correct", 0),
    },
    tagsRecent: arr(root.tags_recent, "tags_recent").map((r, i) => {
      const o = obj(r, `tags_recent[${i}]`);
      return {
        tag: str(o.tag, "tags_recent.tag"),
        skill: isSkill(o.skill) ? o.skill : null,
        gradedAttempts: num(o.graded_attempts, "tags_recent.graded_attempts", 0),
        correct: num(o.correct, "tags_recent.correct", 0),
        lastSeen: str(o.last_seen, "tags_recent.last_seen"),
      };
    }),
    achievements: arr(root.achievements, "achievements").map((r, i) => {
      const o = obj(r, `achievements[${i}]`);
      return { code: str(o.code, "achievements.code"), unlockedAt: str(o.unlocked_at, "achievements.unlocked_at") };
    }),
    questsCompleted: num(root.quests_completed, "quests_completed", 0),
    questsToday: arr(root.quests_today, "quests_today").map((r, i) => {
      const o = obj(r, `quests_today[${i}]`);
      return {
        localDate: str(o.local_date, "quests_today.local_date"),
        slot: num(o.slot, "quests_today.slot"),
        questCode: str(o.quest_code, "quests_today.quest_code"),
        params: obj(o.params ?? {}, "quests_today.params"),
        xpReward: num(o.xp_reward, "quests_today.xp_reward", 0),
        completedAt: optStr(o.completed_at, "quests_today.completed_at"),
      };
    }),
  };
}
