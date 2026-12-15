/**
 * Submitting one answer: the server-side business rule.
 *
 * Kept free of Next.js and Supabase so it can be unit tested with fakes:
 * the caller provides the data access (`ReviewStore`).
 */
import {
  checkReviewable,
  elapsedStudyDays,
  isValidTimeZone,
  queueWindow,
  ratingFromName,
  Scheduler,
  studyDate,
  DEFAULT_TIME_ZONE,
  type Card,
} from "@/domain/srs";
import type { SubmitReviewInput, SubmitReviewResult } from "../schemas";

export interface TodayCounts {
  newPerDay: number;
  desiredRetention: number;
  newIntroduced: number;
}

export interface RecordReviewParams {
  userId: string;
  reviewId: string;
  vocabularyId: string;
  expectedReps: number;
  rating: number;
  card: Card;
  elapsedDays: number;
  retrievability: number | null;
  revealMs: number;
  answerMs: number;
  reviewedAt: Date;
  studyDate: string;
}

export type RecordReviewOutcome =
  | {
      status: "recorded" | "duplicate";
      state: "learning" | "review" | "relearning";
      dueAt: string;
      scheduledDays: number;
      mastery: string;
      isDifficult: boolean;
    }
  | { status: "error"; code: "stale_card" | "rate_limited" | "card_not_found" | "server_error" };

export interface ReviewStore {
  loadCard(userId: string, vocabularyId: string): Promise<Card | null>;
  loadTimeZone(userId: string): Promise<string | null>;
  loadToday(userId: string, dayStart: Date): Promise<TodayCounts>;
  /** Has this review id already been stored (a retry)? */
  isRecorded(reviewId: string): Promise<boolean>;
  recordReview(params: RecordReviewParams): Promise<RecordReviewOutcome>;
}

export async function submitReview(
  store: ReviewStore,
  userId: string,
  input: SubmitReviewInput,
  now: Date,
): Promise<SubmitReviewResult> {
  const card = await store.loadCard(userId, input.vocabularyId);
  if (!card) return { ok: false, error: "card_not_found" };

  const storedZone = await store.loadTimeZone(userId);
  const timeZone = storedZone && isValidTimeZone(storedZone) ? storedZone : DEFAULT_TIME_ZONE;
  const window = queueWindow(now, timeZone);
  const today = await store.loadToday(userId, window.dayStart);

  // A retry of an answer already stored must succeed even though the card
  // has moved on; the store returns the stored result.
  const retry = await store.isRecorded(input.reviewId);
  if (!retry) {
    if (card.reps !== input.expectedReps) return { ok: false, error: "stale_card" };
    const check = checkReviewable(card, window, {
      newRemaining: Math.max(0, today.newPerDay - today.newIntroduced),
    });
    if (!check.ok) return { ok: false, error: check.reason };
  }

  const scheduler = new Scheduler({ desiredRetention: today.desiredRetention });
  const elapsed = card.lastReviewedAt ? elapsedStudyDays(card.lastReviewedAt, now, timeZone) : 0;
  const result = scheduler.review(card, ratingFromName(input.rating), now, elapsed);

  const outcome = await store.recordReview({
    userId,
    reviewId: input.reviewId,
    vocabularyId: input.vocabularyId,
    expectedReps: input.expectedReps,
    rating: ratingFromName(input.rating),
    card: result.card,
    elapsedDays: result.elapsedDays,
    retrievability: result.retrievability,
    revealMs: Math.min(input.revealMs, input.answerMs),
    answerMs: input.answerMs,
    reviewedAt: now,
    studyDate: studyDate(now, timeZone),
  });

  if (outcome.status === "error") return { ok: false, error: outcome.code };
  return {
    ok: true,
    duplicate: outcome.status === "duplicate",
    state: outcome.state,
    dueAt: outcome.dueAt,
    scheduledDays: outcome.scheduledDays,
    mastery: outcome.mastery,
    isDifficult: outcome.isDifficult,
  };
}
