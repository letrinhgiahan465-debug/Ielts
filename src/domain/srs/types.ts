/**
 * Spaced repetition domain types.
 *
 * Pure TypeScript: no React, no database. Everything here is safe to run on
 * the server and to unit test in isolation.
 */

/** The learner's self-assessment after the answer is revealed. */
export const Rating = {
  Again: 1,
  Hard: 2,
  Good: 3,
  Easy: 4,
} as const;
export type Rating = (typeof Rating)[keyof typeof Rating];

export const RATINGS: readonly Rating[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

export const RATING_NAMES = ["again", "hard", "good", "easy"] as const;
export type RatingName = (typeof RATING_NAMES)[number];

export function ratingFromName(name: RatingName): Rating {
  return (RATING_NAMES.indexOf(name) + 1) as Rating;
}

export function ratingToName(rating: Rating): RatingName {
  return RATING_NAMES[rating - 1] as RatingName;
}

/**
 * Card states, matching the `srs_card_state` Postgres enum.
 * - new: queued for this learner but never answered.
 * - learning: answered at least once, still in short same-day steps.
 * - review: graduated; scheduled in whole days.
 * - relearning: was in review, forgotten (rated Again), back in short steps.
 */
export type CardState = "new" | "learning" | "review" | "relearning";

/** The memory model's two variables. Both are 0 for a card never answered. */
export interface MemoryState {
  /** Days until recall probability falls to 90%. */
  stability: number;
  /** 1 (easy) to 10 (hard). */
  difficulty: number;
}

/** A learner's scheduling state for one word. Mirrors `vocabulary_reviews`. */
export interface Card extends MemoryState {
  state: CardState;
  dueAt: Date;
  lastReviewedAt: Date | null;
  /** Number of answered reviews, including learning steps. */
  reps: number;
  /** Times the word was forgotten after graduating (Review -> Again). */
  lapses: number;
  /** Index into the learning or relearning steps. */
  learningStep: number;
  /** Whole days scheduled by the last review (0 while in learning steps). */
  scheduledDays: number;
}

export interface SchedulerConfig {
  /** FSRS-6 weights (21 numbers). */
  weights: readonly number[];
  /** Target probability of recall when a card comes due (0.7 to 0.97). */
  desiredRetention: number;
  /** Upper bound on any interval, in days. */
  maximumIntervalDays: number;
  /** Same-day steps for new cards, in minutes. */
  learningStepsMinutes: readonly number[];
  /** Same-day steps after a lapse, in minutes. */
  relearningStepsMinutes: readonly number[];
}

export interface ReviewResult {
  card: Card;
  /** Calendar days between the previous review and this one (0 for a new card). */
  elapsedDays: number;
  /** Predicted probability of recall just before this answer; null for a new card. */
  retrievability: number | null;
  /** State and memory before the answer, for the review log. */
  previous: Pick<Card, "state" | "stability" | "difficulty" | "dueAt">;
}
