import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { computeAnalytics, type Analytics } from "@/domain/progress/analytics";
import { questProgress, type QuestProgress } from "@/domain/progress/quests";
import type { ProgressSnapshot } from "@/domain/progress/snapshot";
import { addDays, safeTimeZone, startOfWeek, toLocalDate } from "@/domain/progress/time";
import { DEFAULT_TARGET_BAND, EXAM_TYPE_LABEL, daysUntilExam, isBand, isExamType, type ExamType } from "@/domain/learner/goals";
import type { AppRole } from "@/domain/admin/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseProgressRepository } from "@/server/progress/supabase-repository";
import { getAdminSupabaseClient } from "@/server/progress/supabase-clients";
import { syncProgressRewards } from "@/server/progress/sync-rewards";
import type { LearnerSummary } from "@/types/domain";

/**
 * The signed-in learner and their profile, read once per request.
 * Identity always comes from supabase.auth.getUser(), which verifies the
 * session with Supabase Auth; nothing here trusts a client-sent user id.
 */
export interface LearnerContext {
  userId: string;
  email: string | null;
  displayName: string;
  role: AppRole;
  timeZone: string;
  dailyGoalMinutes: number;
  examType: ExamType;
  targetBand: number;
  currentBand: number | null;
  examDate: string | null;
  onboarded: boolean;
  joinedAt: string;
}

interface ProfileRow {
  display_name: string | null;
  role: AppRole;
  timezone: string;
  daily_goal_minutes: number;
  exam_type: string;
  target_band: number | string;
  current_band: number | string | null;
  exam_date: string | null;
  onboarding_completed_at: string | null;
  created_at: string;
}

// PostgREST returns numeric columns as strings or numbers depending on settings.
const toBand = (v: number | string | null | undefined): number | null => {
  const n = typeof v === "string" ? Number(v) : v;
  return isBand(n) ? n : null;
};

export const getLearnerContext = cache(async (): Promise<LearnerContext | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const user = data.user;
  const { data: row } = await supabase
    .from("profiles")
    .select("display_name, role, timezone, daily_goal_minutes, exam_type, target_band, current_band, exam_date, onboarding_completed_at, created_at")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();
  const fallbackName = user.email?.split("@")[0] ?? "there";
  return {
    userId: user.id,
    email: user.email ?? null,
    displayName: row?.display_name?.trim() || fallbackName,
    role: row?.role ?? "learner",
    timeZone: safeTimeZone(row?.timezone),
    dailyGoalMinutes: row?.daily_goal_minutes ?? 30,
    examType: isExamType(row?.exam_type) ? row.exam_type : "academic",
    targetBand: toBand(row?.target_band) ?? DEFAULT_TARGET_BAND,
    currentBand: toBand(row?.current_band),
    examDate: row?.exam_date ?? null,
    onboarded: Boolean(row?.onboarding_completed_at),
    joinedAt: row?.created_at ?? user.created_at,
  };
});

/** For learner pages: signed out goes to login, not yet onboarded goes to onboarding. */
export async function requireLearner(nextPath: string): Promise<LearnerContext> {
  const ctx = await getLearnerContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (!ctx.onboarded) redirect("/onboarding");
  return ctx;
}

/* ---------- Learner overview: progress snapshot ---------- */

export interface LearnerOverview {
  summary: LearnerSummary;
  snapshot: ProgressSnapshot;
  analytics: Analytics;
  quests: QuestProgress[];
  /** Minutes per day for a five-week, Monday-first grid, and today's index in it. */
  calendar: { days: number[]; todayIndex: number };
  /** Last 7 days, oldest first. */
  week: { day: string; minutes: number; xp: number }[];
}

const WEEKDAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * @param sync true on the dashboard: assigns today's quests and grants earned
 *   achievements first (service-role writes, keyed by the verified user id).
 */
export const getLearnerOverview = cache(async (sync: boolean = false): Promise<LearnerOverview | null> => {
  const ctx = await getLearnerContext();
  if (!ctx) return null;
  const supabase = await createSupabaseServerClient();
  const repo = createSupabaseProgressRepository(supabase, getAdminSupabaseClient());
  const snapshot = sync ? (await syncProgressRewards(repo, ctx.userId, new Date())).snapshot : await repo.getSnapshot();
  const timeZone = safeTimeZone(snapshot.timeZone || ctx.timeZone);
  const today = toLocalDate(new Date(), timeZone);
  const analytics = computeAnalytics(snapshot, today);
  const quests = questProgress(snapshot, today);

  // Calendar: five Monday-first weeks ending with the current week.
  const minutesByDate = new Map<string, number>(snapshot.daily.map((d) => [d.localDate, Math.round(d.studySeconds / 60)]));
  const gridStart = addDays(startOfWeek(today), -28);
  const days = Array.from({ length: 35 }, (_, i) => minutesByDate.get(addDays(gridStart, i)) ?? 0);
  const todayIndex = 28 + (Math.round((Date.parse(today) - Date.parse(startOfWeek(today))) / 86_400_000) % 7);

  const xpByDate = new Map<string, number>(snapshot.daily.map((d) => [d.localDate, d.xp]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
    return { day: WEEKDAY[weekday]!, minutes: minutesByDate.get(date) ?? 0, xp: xpByDate.get(date) ?? 0 };
  });

  const summary: LearnerSummary = {
    displayName: ctx.displayName,
    avatarInitial: ctx.displayName.trim().charAt(0).toUpperCase() || "S",
    examLabel: EXAM_TYPE_LABEL[ctx.examType],
    targetBand: ctx.targetBand,
    currentBand: ctx.currentBand,
    daysToExam: daysUntilExam(ctx.examDate, today),
    xp: snapshot.totalXp,
    xpToday: analytics.todayLearningXp,
    dailyGoalXp: snapshot.dailyGoalXp,
    streakDays: analytics.streak.current,
    reviewsDue: snapshot.vocab.dueNow,
    wordsLearned: snapshot.vocab.known + snapshot.vocab.mastered,
  };

  return { summary, snapshot, analytics, quests, calendar: { days, todayIndex }, week };
});
