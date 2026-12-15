import { GRADED_SKILLS, SKILLS, isGradedSkill, type Skill } from "./events";
import type { ProgressSnapshot, SkillDailyRow } from "./snapshot";
import { computeStreak, type StreakSummary } from "./streak";
import { addDays, dateRange, startOfWeek, type LocalDate } from "./time";

/** Minimum graded answers before an accuracy is shown as meaningful. */
export const MIN_ATTEMPTS_FOR_ACCURACY = 5;
/** Minimum graded answers before something can be called a weak area. */
export const MIN_ATTEMPTS_FOR_WEAKNESS = { skill: 10, tag: 6 } as const;
/** Accuracy below which an area is considered weak. */
export const WEAK_ACCURACY_THRESHOLD = 0.7;
/** Change in accuracy (percentage points / 100) needed to call a trend. */
export const TREND_DELTA = 0.05;
const RECENT_WINDOW_DAYS = 14;

export interface Accuracy {
  attempts: number;
  correct: number;
  /** null when attempts < MIN_ATTEMPTS_FOR_ACCURACY. */
  accuracy: number | null;
}

export function accuracyOf(attempts: number, correct: number, minAttempts = MIN_ATTEMPTS_FOR_ACCURACY): Accuracy {
  return {
    attempts,
    correct,
    accuracy: attempts >= minAttempts && attempts > 0 ? correct / attempts : null,
  };
}

/**
 * Wilson score interval bound (z = 1.645, ~90% two-sided). Used to rank weak
 * areas so that 2 wrong answers out of 2 is not ranked above 30 out of 60.
 */
export function wilsonBound(correct: number, attempts: number, side: "lower" | "upper", z = 1.645): number {
  if (attempts <= 0) return side === "lower" ? 0 : 1;
  const p = correct / attempts;
  const z2 = z * z;
  const denom = 1 + z2 / attempts;
  const centre = p + z2 / (2 * attempts);
  const margin = z * Math.sqrt((p * (1 - p)) / attempts + z2 / (4 * attempts * attempts));
  const bound = side === "lower" ? (centre - margin) / denom : (centre + margin) / denom;
  return Math.min(1, Math.max(0, bound));
}

// ---------------------------------------------------------------------------

export interface DayActivity {
  date: LocalDate;
  xp: number;
  minutes: number;
  activities: number;
  goalMet: boolean;
}

export interface WeekActivity {
  weekStart: LocalDate;
  xp: number;
  minutes: number;
  activeDays: number;
}

export type Trend = "up" | "down" | "flat";

export interface SkillPerformance {
  skill: Skill;
  /** False for skills we only track as activity (speaking). */
  assessable: boolean;
  activities: number;
  minutes: number;
  allTime: Accuracy;
  recent: Accuracy;
  previous: Accuracy;
  trend: Trend | null;
  lastPracticed: LocalDate | null;
}

export interface WeakArea {
  kind: "skill" | "tag";
  key: string;
  skill: Skill | null;
  attempts: number;
  correct: number;
  accuracy: number;
  /** Upper confidence bound; lower = more certainly weak. */
  confidenceUpper: number;
}

export interface Analytics {
  today: LocalDate;
  streak: StreakSummary;
  studyTime: { totalMinutes: number; last7DaysMinutes: number; averageMinutesPerActiveDay: number };
  last7Days: DayActivity[];
  last28Days: DayActivity[];
  last8Weeks: WeekActivity[];
  todayXp: number;
  /** Learning XP today (excludes quest/achievement rewards), compared with the goal. */
  todayLearningXp: number;
  dailyGoalXp: number;
  skills: SkillPerformance[];
  exerciseAccuracy: Accuracy;
  grammarAccuracy: Accuracy;
  vocabulary: ProgressSnapshot["vocab"] & { retention30: Accuracy };
  completion: {
    listeningSections: number;
    readingSections: number;
    writingTasks: number;
    speakingAttempts: number;
    examsCompleted: number;
  };
  weakAreas: WeakArea[];
  hasAnyActivity: boolean;
}

const minutes = (seconds: number) => Math.round(seconds / 60);

function sumSkillRows(rows: SkillDailyRow[]) {
  return rows.reduce(
    (acc, r) => ({ attempts: acc.attempts + r.gradedAttempts, correct: acc.correct + r.correct }),
    { attempts: 0, correct: 0 },
  );
}

function trendOf(recent: Accuracy, previous: Accuracy): Trend | null {
  if (recent.accuracy === null || previous.accuracy === null) return null;
  const delta = recent.accuracy - previous.accuracy;
  if (delta >= TREND_DELTA) return "up";
  if (delta <= -TREND_DELTA) return "down";
  return "flat";
}

export function computeAnalytics(snapshot: ProgressSnapshot, today: LocalDate): Analytics {
  const dailyByDate = new Map(snapshot.daily.map((d) => [d.localDate, d]));
  const goal = snapshot.dailyGoalXp;

  const dayActivity = (date: LocalDate): DayActivity => {
    const d = dailyByDate.get(date);
    return {
      date,
      xp: d?.xp ?? 0,
      minutes: minutes(d?.studySeconds ?? 0),
      activities: d?.activities ?? 0,
      goalMet: (d?.learningXp ?? 0) >= goal,
    };
  };

  const last7Days = dateRange(addDays(today, -6), today).map(dayActivity);
  const last28Days = dateRange(addDays(today, -27), today).map(dayActivity);

  const thisWeek = startOfWeek(today);
  const last8Weeks: WeekActivity[] = [];
  for (let w = 7; w >= 0; w--) {
    const weekStart = addDays(thisWeek, -7 * w);
    const days = dateRange(weekStart, addDays(weekStart, 6)).filter((d) => d <= today);
    const rows = days.map((d) => dailyByDate.get(d));
    last8Weeks.push({
      weekStart,
      xp: rows.reduce((s, r) => s + (r?.xp ?? 0), 0),
      minutes: minutes(rows.reduce((s, r) => s + (r?.studySeconds ?? 0), 0)),
      activeDays: rows.filter((r) => (r?.activities ?? 0) > 0).length,
    });
  }

  const streak = computeStreak(snapshot.activeDates, today);
  const activeDayCount = snapshot.activeDates.filter((d) => d <= today).length;
  const totalMinutes = minutes(snapshot.totals.studySeconds);

  // Skills ------------------------------------------------------------------
  const recentFrom = addDays(today, -(RECENT_WINDOW_DAYS - 1));
  const previousFrom = addDays(recentFrom, -RECENT_WINDOW_DAYS);
  const totalBySkill = new Map(snapshot.skillsTotal.map((s) => [s.skill, s]));

  const skills: SkillPerformance[] = SKILLS.map((skill) => {
    const rows = snapshot.skillsDaily.filter((r) => r.skill === skill);
    const total = totalBySkill.get(skill);
    const recent = sumSkillRows(rows.filter((r) => r.localDate >= recentFrom && r.localDate <= today));
    const previous = sumSkillRows(rows.filter((r) => r.localDate >= previousFrom && r.localDate < recentFrom));
    const assessable = isGradedSkill(skill);
    const recentAcc = accuracyOf(recent.attempts, recent.correct);
    const previousAcc = accuracyOf(previous.attempts, previous.correct);
    const practiced = rows.filter((r) => r.activities > 0).map((r) => r.localDate).sort();
    return {
      skill,
      assessable,
      activities: total?.activities ?? 0,
      minutes: minutes(total?.studySeconds ?? 0),
      allTime: assessable ? accuracyOf(total?.gradedAttempts ?? 0, total?.correct ?? 0) : accuracyOf(0, 0),
      recent: assessable ? recentAcc : accuracyOf(0, 0),
      previous: assessable ? previousAcc : accuracyOf(0, 0),
      trend: assessable ? trendOf(recentAcc, previousAcc) : null,
      lastPracticed: practiced.at(-1) ?? null,
    };
  });

  const gradedTotals = snapshot.skillsTotal.filter((s) => (GRADED_SKILLS as readonly string[]).includes(s.skill));
  const exerciseAccuracy = accuracyOf(
    gradedTotals.reduce((s, r) => s + r.gradedAttempts, 0),
    gradedTotals.reduce((s, r) => s + r.correct, 0),
  );
  const grammar = totalBySkill.get("grammar");
  const grammarAccuracy = accuracyOf(grammar?.gradedAttempts ?? 0, grammar?.correct ?? 0);

  return {
    today,
    streak,
    studyTime: {
      totalMinutes,
      last7DaysMinutes: last7Days.reduce((s, d) => s + d.minutes, 0),
      averageMinutesPerActiveDay: activeDayCount > 0 ? Math.round(totalMinutes / activeDayCount) : 0,
    },
    last7Days,
    last28Days,
    last8Weeks,
    todayXp: dailyByDate.get(today)?.xp ?? 0,
    todayLearningXp: dailyByDate.get(today)?.learningXp ?? 0,
    dailyGoalXp: goal,
    skills,
    exerciseAccuracy,
    grammarAccuracy,
    vocabulary: {
      ...snapshot.vocab,
      retention30: accuracyOf(snapshot.vocabRecent.reviews, snapshot.vocabRecent.correct),
    },
    completion: {
      listeningSections: snapshot.totals.listeningSections,
      readingSections: snapshot.totals.readingSections,
      writingTasks: snapshot.totals.writingTasks,
      speakingAttempts: snapshot.totals.speakingAttempts,
      examsCompleted: snapshot.totals.examsCompleted,
    },
    weakAreas: findWeakAreas(snapshot, today),
    hasAnyActivity: snapshot.activeDates.length > 0,
  };
}

/**
 * Weak areas from the last 28 days (skills) and 60 days (tags such as grammar
 * points). Requires a minimum number of graded answers, accuracy under the
 * threshold, and ranks by the upper confidence bound so the most certain
 * weaknesses come first.
 */
export function findWeakAreas(snapshot: ProgressSnapshot, today: LocalDate, limit = 5): WeakArea[] {
  const from = addDays(today, -27);
  const out: WeakArea[] = [];

  for (const skill of GRADED_SKILLS) {
    const { attempts, correct } = sumSkillRows(
      snapshot.skillsDaily.filter((r) => r.skill === skill && r.localDate >= from && r.localDate <= today),
    );
    if (attempts < MIN_ATTEMPTS_FOR_WEAKNESS.skill) continue;
    const accuracy = correct / attempts;
    if (accuracy >= WEAK_ACCURACY_THRESHOLD) continue;
    out.push({ kind: "skill", key: skill, skill, attempts, correct, accuracy, confidenceUpper: wilsonBound(correct, attempts, "upper") });
  }

  for (const t of snapshot.tagsRecent) {
    if (t.skill === "speaking") continue;
    if (t.gradedAttempts < MIN_ATTEMPTS_FOR_WEAKNESS.tag) continue;
    const accuracy = t.correct / t.gradedAttempts;
    if (accuracy >= WEAK_ACCURACY_THRESHOLD) continue;
    out.push({
      kind: "tag",
      key: t.tag,
      skill: t.skill,
      attempts: t.gradedAttempts,
      correct: t.correct,
      accuracy,
      confidenceUpper: wilsonBound(t.correct, t.gradedAttempts, "upper"),
    });
  }

  return out
    .sort((a, b) => a.confidenceUpper - b.confidenceUpper || b.attempts - a.attempts || a.key.localeCompare(b.key))
    .slice(0, limit);
}
