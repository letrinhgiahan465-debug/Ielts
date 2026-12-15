/**
 * When a card may be reviewed, and today's queue boundaries.
 *
 * This is the single definition of "due". The queue query receives the
 * cutoffs computed here, and the server re-checks every submitted review with
 * `checkReviewable`, so a learner cannot rate words early to inflate progress.
 */
import type { Card } from "./types";
import { DEFAULT_DAY_ROLLOVER_HOUR, endOfStudyDay, startOfStudyDay } from "./time";

/** Learning-step cards may be shown this early, so a session can finish without waiting. */
export const LEARN_AHEAD_MINUTES = 20;

export interface QueueWindow {
  /** Start of the learner's study day (for counting new words introduced today). */
  dayStart: Date;
  /** Day-interval cards due before this instant are in today's queue. */
  reviewCutoff: Date;
  /** Learning and relearning cards due before this instant can be shown now. */
  learningCutoff: Date;
}

export function queueWindow(
  now: Date,
  timeZone: string,
  rolloverHour: number = DEFAULT_DAY_ROLLOVER_HOUR,
): QueueWindow {
  return {
    dayStart: startOfStudyDay(now, timeZone, rolloverHour),
    reviewCutoff: endOfStudyDay(now, timeZone, rolloverHour),
    learningCutoff: new Date(now.getTime() + LEARN_AHEAD_MINUTES * 60_000),
  };
}

export interface DailyLimits {
  /** New words that may still be introduced today. */
  newRemaining: number;
}

export type ReviewableCheck =
  | { ok: true }
  | { ok: false; reason: "not_due" | "new_limit_reached" };

/** Whether the learner may answer this card now. */
export function checkReviewable(
  card: Pick<Card, "state" | "dueAt">,
  window: QueueWindow,
  limits: DailyLimits,
): ReviewableCheck {
  switch (card.state) {
    case "new":
      return limits.newRemaining > 0 ? { ok: true } : { ok: false, reason: "new_limit_reached" };
    case "learning":
    case "relearning":
      return card.dueAt.getTime() <= window.learningCutoff.getTime()
        ? { ok: true }
        : { ok: false, reason: "not_due" };
    case "review":
      return card.dueAt.getTime() < window.reviewCutoff.getTime()
        ? { ok: true }
        : { ok: false, reason: "not_due" };
  }
}
