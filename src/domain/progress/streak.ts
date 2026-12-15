import { addDays, daysBetween, type LocalDate } from "./time";

/**
 * Daily streak, computed from the set of local dates on which the learner
 * had at least one qualifying learning event (see QUALIFYING_EVENT_TYPES).
 *
 * Each event's local date is fixed when it is recorded, using the learner's
 * timezone at that moment. "Today" is evaluated in the learner's current
 * timezone. A streak stays alive through today if the learner was active
 * yesterday; it is "at risk" until they do something today.
 */

export interface StreakSummary {
  current: number;
  longest: number;
  activeToday: boolean;
  /** True when the streak is alive but nothing qualifying happened today yet. */
  atRisk: boolean;
  lastActiveDate: LocalDate | null;
}

export function computeStreak(activeDates: Iterable<LocalDate>, today: LocalDate): StreakSummary {
  // Ignore dates after "today" (possible after a timezone change westward).
  const dates = [...new Set(activeDates)].filter((d) => d <= today).sort();
  if (dates.length === 0) {
    return { current: 0, longest: 0, activeToday: false, atRisk: false, lastActiveDate: null };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    run = daysBetween(dates[i - 1]!, dates[i]!) === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  const last = dates[dates.length - 1]!;
  const gap = daysBetween(last, today);
  const activeToday = gap === 0;
  const alive = gap <= 1;

  let current = 0;
  if (alive) {
    current = 1;
    let cursor = last;
    const set = new Set(dates);
    while (set.has(addDays(cursor, -1))) {
      current++;
      cursor = addDays(cursor, -1);
    }
  }

  return { current, longest, activeToday, atRisk: alive && !activeToday, lastActiveDate: last };
}
