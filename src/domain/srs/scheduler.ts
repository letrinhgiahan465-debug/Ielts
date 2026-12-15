/**
 * The review scheduler: turns one answer into the card's next state and due date.
 *
 * Flow for a word:
 *   new --(any answer)--> learning steps (1 min, 10 min) --> review (whole days)
 *   review --(Again)--> relearning step (10 min) --> review
 *
 * Same-day steps make the learner see a just-introduced or just-forgotten word
 * again within the session, before it is spaced out over days. Whole-day
 * intervals come from the FSRS model so that predicted recall on the due date
 * equals the desired retention (90% by default).
 */
import { FSRS6_DEFAULT_WEIGHTS, FsrsModel } from "./fsrs";
import {
  Rating,
  RATINGS,
  type Card,
  type CardState,
  type ReviewResult,
  type SchedulerConfig,
} from "./types";

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;
const MINUTES_PER_DAY = 1440;

export const DEFAULT_SCHEDULER_CONFIG: SchedulerConfig = Object.freeze({
  weights: FSRS6_DEFAULT_WEIGHTS,
  desiredRetention: 0.9,
  maximumIntervalDays: 36500,
  learningStepsMinutes: Object.freeze([1, 10]),
  relearningStepsMinutes: Object.freeze([10]),
});

/** A card for a word the learner has queued but never answered. */
export function createNewCard(now: Date): Card {
  return {
    state: "new",
    stability: 0,
    difficulty: 0,
    dueAt: now,
    lastReviewedAt: null,
    reps: 0,
    lapses: 0,
    learningStep: 0,
    scheduledDays: 0,
  };
}

interface StepTarget {
  minutes: number;
  nextStep: number;
}

/** Which same-day step (if any) each rating leads to from the current step. */
function stepTargets(
  config: SchedulerConfig,
  state: CardState,
  currentStep: number,
): Partial<Record<Rating, StepTarget>> {
  const fromReview = state === "review";
  const steps =
    state === "relearning" || fromReview
      ? config.relearningStepsMinutes
      : config.learningStepsMinutes;
  if (steps.length === 0 || currentStep >= steps.length) return {};

  if (fromReview) {
    // Only a lapse enters relearning; passing answers schedule in days.
    return { [Rating.Again]: { minutes: steps[Math.max(0, currentStep)] as number, nextStep: 0 } };
  }

  const first = steps[0] as number;
  const second = steps[1];
  const targets: Partial<Record<Rating, StepTarget>> = {
    [Rating.Again]: { minutes: first, nextStep: 0 },
    // Hard repeats the current step with a slightly longer wait.
    [Rating.Hard]: {
      minutes: second === undefined ? first * 1.5 : (first + second) / 2,
      nextStep: currentStep,
    },
  };
  const next = steps[currentStep + 1];
  if (next !== undefined && next > 0) {
    targets[Rating.Good] = { minutes: next, nextStep: currentStep + 1 };
  }
  // Easy, and Good on the last step, graduate the card to whole-day review.
  return targets;
}

export class Scheduler {
  readonly config: SchedulerConfig;
  readonly model: FsrsModel;

  constructor(config: Partial<SchedulerConfig> = {}) {
    this.config = { ...DEFAULT_SCHEDULER_CONFIG, ...config };
    const { desiredRetention, maximumIntervalDays } = this.config;
    if (!(desiredRetention >= 0.7 && desiredRetention <= 0.97)) {
      throw new Error("desiredRetention must be between 0.7 and 0.97");
    }
    if (!(Number.isInteger(maximumIntervalDays) && maximumIntervalDays >= 1)) {
      throw new Error("maximumIntervalDays must be a positive integer");
    }
    this.model = new FsrsModel(this.config.weights);
  }

  /** Interval in days for a memory state, capped at the maximum. */
  intervalDays(stability: number): number {
    return Math.min(
      this.model.intervalDays(stability, this.config.desiredRetention),
      this.config.maximumIntervalDays,
    );
  }

  /** Predicted recall probability of a card at `elapsedDays` after its last review. */
  retrievability(card: Card, elapsedDays: number): number | null {
    if (card.state === "new" || card.stability === 0) return null;
    return this.model.retrievability(elapsedDays, card.stability);
  }

  /**
   * Apply one answer.
   *
   * @param elapsedDays whole learner-local days since `card.lastReviewedAt`
   *   (see `elapsedStudyDays`); ignored for new cards.
   */
  review(card: Card, rating: Rating, now: Date, elapsedDays: number): ReviewResult {
    return this.preview(card, now, elapsedDays)[rating];
  }

  /** The outcome of each of the four answers, e.g. to label the buttons with intervals. */
  preview(card: Card, now: Date, elapsedDays: number): Record<Rating, ReviewResult> {
    const t = card.state === "new" || !card.lastReviewedAt ? 0 : Math.max(0, Math.floor(elapsedDays));
    const retrievability = this.retrievability(card, t);
    const previous = {
      state: card.state,
      stability: card.stability,
      difficulty: card.difficulty,
      dueAt: card.dueAt,
    };
    const base: Card = { ...card, reps: card.reps + 1, lastReviewedAt: now };
    const memory =
      card.state === "new" ? null : { stability: card.stability, difficulty: card.difficulty };

    const next = (rating: Rating): Card => ({
      ...base,
      ...this.model.nextMemoryState(memory, t, rating, retrievability ?? undefined),
    });

    const result = (c: Card): ReviewResult => ({
      card: c,
      elapsedDays: t,
      retrievability,
      previous,
    });

    if (card.state === "review") {
      const again = next(Rating.Again);
      this.applySteps(again, card, Rating.Again, "relearning", now);
      again.lapses += 1;

      const hard = next(Rating.Hard);
      const good = next(Rating.Good);
      const easy = next(Rating.Easy);
      // Keep the buttons in order: Hard < Good < Easy, each at least a day apart.
      const hardDays = this.intervalDays(hard.stability);
      const goodDays = Math.min(
        Math.max(this.intervalDays(good.stability), hardDays + 1),
        this.config.maximumIntervalDays,
      );
      const easyDays = Math.min(
        Math.max(this.intervalDays(easy.stability), goodDays + 1),
        this.config.maximumIntervalDays,
      );
      for (const [c, days] of [
        [hard, hardDays],
        [good, goodDays],
        [easy, easyDays],
      ] as const) {
        c.state = "review";
        c.learningStep = 0;
        c.scheduledDays = days;
        c.dueAt = new Date(now.getTime() + days * MS_PER_DAY);
      }
      return {
        [Rating.Again]: result(again),
        [Rating.Hard]: result(hard),
        [Rating.Good]: result(good),
        [Rating.Easy]: result(easy),
      };
    }

    const toState: CardState = card.state === "new" ? "learning" : card.state;
    const outcomes = {} as Record<Rating, ReviewResult>;
    for (const rating of RATINGS) {
      const c = next(rating);
      this.applySteps(c, card, rating, toState, now);
      outcomes[rating] = result(c);
    }
    return outcomes;
  }

  private applySteps(
    nextCard: Card,
    current: Card,
    rating: Rating,
    toState: CardState,
    now: Date,
  ): void {
    const target = stepTargets(this.config, current.state, current.learningStep)[rating];
    const minutes = Math.round(Math.max(0, target?.minutes ?? 0) * 60) / 60;

    if (target && minutes > 0 && minutes < MINUTES_PER_DAY) {
      nextCard.state = toState;
      nextCard.learningStep = target.nextStep;
      nextCard.scheduledDays = 0;
      nextCard.dueAt = new Date(now.getTime() + minutes * MS_PER_MINUTE);
      return;
    }

    nextCard.state = "review";
    if (target && minutes >= MINUTES_PER_DAY) {
      // A step configured as a day or longer behaves like a fixed interval.
      nextCard.learningStep = target.nextStep;
      nextCard.scheduledDays = Math.floor(minutes / MINUTES_PER_DAY);
      nextCard.dueAt = new Date(now.getTime() + minutes * MS_PER_MINUTE);
      return;
    }
    // Graduate: schedule in whole days from the model.
    nextCard.learningStep = 0;
    const days = this.intervalDays(nextCard.stability);
    nextCard.scheduledDays = days;
    nextCard.dueAt = new Date(now.getTime() + days * MS_PER_DAY);
  }
}
