/**
 * Learner goal settings: daily study time, IELTS module, target and current
 * band, exam date. Validated here and again by the database checks.
 */

/**
 * Daily goal choices. Learners pick minutes; the dashboard and quests count
 * XP, so each choice maps to an XP target stored in progress_settings.
 */
export const DAILY_GOALS = [
  { minutes: 15, xp: 30, label: "15 min", hint: "Light" },
  { minutes: 30, xp: 60, label: "30 min", hint: "Steady (suggested)" },
  { minutes: 45, xp: 90, label: "45 min", hint: "Focused" },
  { minutes: 60, xp: 120, label: "60 min", hint: "Intensive" },
] as const;

export type DailyGoalMinutes = (typeof DAILY_GOALS)[number]["minutes"];

export function isDailyGoalMinutes(v: number): v is DailyGoalMinutes {
  return DAILY_GOALS.some((g) => g.minutes === v);
}

export function xpForMinutes(minutes: number): number {
  return DAILY_GOALS.find((g) => g.minutes === minutes)?.xp ?? 60;
}

/** IELTS modules. General Training is stored now and practised later. */
export const EXAM_TYPES = [
  { value: "academic", label: "Academic", hint: "University study and professional registration", available: true },
  { value: "general_training", label: "General Training", hint: "Work and migration. Practice sets coming later", available: false },
] as const;
export type ExamType = (typeof EXAM_TYPES)[number]["value"];

export function isExamType(v: unknown): v is ExamType {
  return EXAM_TYPES.some((t) => t.value === v);
}

export const EXAM_TYPE_LABEL: Record<ExamType, string> = { academic: "Academic", general_training: "General Training" };

/** Bands a learner can aim for (4.0 to 9.0 in half steps). */
export const TARGET_BANDS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9] as const;
/** Bands a learner can give as their current level (0 to 9 in half steps). */
export const CURRENT_BANDS = Array.from({ length: 19 }, (_, i) => i / 2);

export const DEFAULT_TARGET_BAND = 8;

/** A valid IELTS band: 0 to 9 in half steps. */
export function isBand(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 9 && Number.isInteger(v * 2);
}

export function isTargetBand(v: unknown): v is number {
  return isBand(v) && v >= 4;
}

/** "8.0", "6.5". IELTS always shows one decimal. */
export function formatBand(band: number): string {
  return band.toFixed(1);
}

/** Whole days from `today` to the exam date (both YYYY-MM-DD), or null if none or already past. */
export function daysUntilExam(examDate: string | null, today: string): number | null {
  if (!examDate) return null;
  const diff = Math.round((Date.parse(`${examDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return Number.isFinite(diff) && diff >= 0 ? diff : null;
}

/** IANA time zones offered in the profile (Vietnamese learners first). */
export const TIME_ZONES = [
  "Asia/Ho_Chi_Minh",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
] as const;
