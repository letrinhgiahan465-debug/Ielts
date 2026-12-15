/**
 * Review statistics derived from per-day aggregates of the review history.
 *
 * Retention here is "true retention": the share of reviews of graduated
 * words (state review before the answer) that the learner passed, i.e. rated
 * Hard, Good or Easy. Learning-step answers are excluded because they are
 * same-day repetitions, not tests of long-term memory.
 */

export interface DailyReviewAggregate {
  /** Learner-local study date, YYYY-MM-DD. */
  studyDate: string;
  /** All rated answers that day. */
  reviews: number;
  /** Answers rated Hard, Good or Easy. */
  passed: number;
  /** Answers on graduated words (state review before the answer). */
  matureReviews: number;
  /** Of those, answers rated Hard, Good or Easy. */
  maturePassed: number;
  /** New words answered for the first time. */
  newIntroduced: number;
  /** Total answer time in milliseconds. */
  answerMs: number;
}

export interface RetentionSummary {
  reviews: number;
  matureReviews: number;
  /** Null when there are no graduated reviews in the window. */
  retention: number | null;
  /** Share of all answers rated Hard or better; null when no answers. */
  accuracy: number | null;
  newIntroduced: number;
  minutes: number;
}

/**
 * Summarise the days in `[fromDate, toDate]` (inclusive, ISO dates).
 * Days with no reviews may simply be missing from `days`.
 */
export function summarizeRetention(
  days: readonly DailyReviewAggregate[],
  fromDate: string,
  toDate: string,
): RetentionSummary {
  let reviews = 0;
  let passed = 0;
  let matureReviews = 0;
  let maturePassed = 0;
  let newIntroduced = 0;
  let answerMs = 0;
  for (const day of days) {
    if (day.studyDate < fromDate || day.studyDate > toDate) continue;
    reviews += day.reviews;
    passed += day.passed;
    matureReviews += day.matureReviews;
    maturePassed += day.maturePassed;
    newIntroduced += day.newIntroduced;
    answerMs += day.answerMs;
  }
  return {
    reviews,
    matureReviews,
    retention: matureReviews > 0 ? maturePassed / matureReviews : null,
    accuracy: reviews > 0 ? passed / reviews : null,
    newIntroduced,
    minutes: Math.round(answerMs / 60_000),
  };
}

/** ISO date `n` days before `isoDate`. */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/** One entry per day from `fromDate` to `toDate`, filling missing days with zeros (for charts). */
export function fillDailySeries(
  days: readonly DailyReviewAggregate[],
  fromDate: string,
  toDate: string,
): DailyReviewAggregate[] {
  const byDate = new Map(days.map((d) => [d.studyDate, d]));
  const series: DailyReviewAggregate[] = [];
  for (let date = fromDate; date <= toDate; date = shiftIsoDate(date, 1)) {
    series.push(
      byDate.get(date) ?? {
        studyDate: date,
        reviews: 0,
        passed: 0,
        matureReviews: 0,
        maturePassed: 0,
        newIntroduced: 0,
        answerMs: 0,
      },
    );
  }
  return series;
}
