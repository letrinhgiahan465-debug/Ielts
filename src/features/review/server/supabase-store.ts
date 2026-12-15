import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { CARD_COLUMNS, cardFromRow, type CardRow } from "./card-row";
import type { RecordReviewOutcome, ReviewStore } from "./submit-review";

const KNOWN_ERRORS = ["stale_card", "rate_limited", "card_not_found"] as const;

/**
 * ReviewStore backed by Supabase. Reads use the learner's own client (RLS);
 * the single write goes through record_review with the service role, because
 * learners have no write access to their schedule.
 */
export function createSupabaseReviewStore(userClient: SupabaseClient): ReviewStore {
  return {
    async loadCard(userId, vocabularyId) {
      const { data, error } = await userClient
        .from("vocabulary_reviews")
        .select(CARD_COLUMNS)
        .eq("user_id", userId)
        .eq("vocabulary_id", vocabularyId)
        .maybeSingle<CardRow>();
      if (error) throw error;
      return data ? cardFromRow(data) : null;
    },

    async loadTimeZone(userId) {
      const { data, error } = await userClient
        .from("profiles")
        .select("timezone")
        .eq("id", userId)
        .maybeSingle<{ timezone: string | null }>();
      if (error) throw error;
      return data?.timezone ?? null;
    },

    async loadToday(_userId, dayStart) {
      const { data, error } = await userClient
        .rpc("srs_today", { p_day_start: dayStart.toISOString() })
        .single<{ new_per_day: number; desired_retention: number; new_introduced: number }>();
      if (error) throw error;
      return {
        newPerDay: data.new_per_day,
        desiredRetention: Number(data.desired_retention),
        newIntroduced: data.new_introduced,
      };
    },

    async isRecorded(reviewId) {
      const { count, error } = await userClient
        .from("review_logs")
        .select("id", { count: "exact", head: true })
        .eq("id", reviewId);
      if (error) throw error;
      return (count ?? 0) > 0;
    },

    async recordReview(p): Promise<RecordReviewOutcome> {
      const admin = createSupabaseAdminClient();
      const { data, error } = await admin.rpc("record_review", {
        p_user_id: p.userId,
        p_review_id: p.reviewId,
        p_vocabulary_id: p.vocabularyId,
        p_expected_reps: p.expectedReps,
        p_rating: p.rating,
        p_state: p.card.state,
        p_stability: p.card.stability,
        p_difficulty: p.card.difficulty,
        p_due_at: p.card.dueAt.toISOString(),
        p_learning_step: p.card.learningStep,
        p_scheduled_days: p.card.scheduledDays,
        p_lapses: p.card.lapses,
        p_elapsed_days: p.elapsedDays,
        p_retrievability: p.retrievability,
        p_reveal_ms: p.revealMs,
        p_answer_ms: p.answerMs,
        p_reviewed_at: p.reviewedAt.toISOString(),
        p_study_date: p.studyDate,
      });
      if (error) {
        const code = KNOWN_ERRORS.find((c) => error.message.includes(c));
        if (!code) console.error("record_review failed", error);
        return { status: "error", code: code ?? "server_error" };
      }
      const r = data as {
        status: "recorded" | "duplicate";
        state: "learning" | "review" | "relearning";
        due_at: string;
        scheduled_days: number;
        mastery: string;
        is_difficult: boolean;
      };
      return {
        status: r.status,
        state: r.state,
        dueAt: r.due_at,
        scheduledDays: r.scheduled_days,
        mastery: r.mastery,
        isDifficult: r.is_difficult,
      };
    },
  };
}
