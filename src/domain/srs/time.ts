/**
 * Learner-local calendar days.
 *
 * Reviews are scheduled in whole days, and "today" must mean the learner's
 * day, not the server's (UTC). A learner in Hanoi reviewing at 06:00 is on a
 * different UTC date than at 08:00. Like Anki, the day rolls over at 04:00
 * local time so a late-night session still counts as the same day.
 */

export const DEFAULT_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const DEFAULT_DAY_ROLLOVER_HOUR = 4;

const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** True if `timeZone` is an IANA zone this runtime understands. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function localParts(instant: Date, timeZone: string): LocalParts {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 1,
    day: parts.day ?? 1,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
}

/** Offset of `timeZone` from UTC at `instant`, in milliseconds. */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const p = localParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * The learner's study day as a day count since 1970-01-01.
 * Instants before the rollover hour belong to the previous day.
 */
export function studyDayNumber(
  instant: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
  rolloverHour: number = DEFAULT_DAY_ROLLOVER_HOUR,
): number {
  const shifted = new Date(instant.getTime() - rolloverHour * MS_PER_HOUR);
  const p = localParts(shifted, timeZone);
  return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / MS_PER_DAY);
}

/** The study day as an ISO date string (YYYY-MM-DD), e.g. for daily statistics. */
export function studyDate(
  instant: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
  rolloverHour: number = DEFAULT_DAY_ROLLOVER_HOUR,
): string {
  const day = studyDayNumber(instant, timeZone, rolloverHour);
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Whole study days between two instants (never negative). */
export function elapsedStudyDays(
  from: Date,
  to: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
  rolloverHour: number = DEFAULT_DAY_ROLLOVER_HOUR,
): number {
  return Math.max(
    0,
    studyDayNumber(to, timeZone, rolloverHour) - studyDayNumber(from, timeZone, rolloverHour),
  );
}

/** Convert a local wall-clock time (as UTC milliseconds) in `timeZone` to the real instant. */
function wallTimeToInstant(wallMs: number, timeZone: string): Date {
  let guess = wallMs - zoneOffsetMs(new Date(wallMs), timeZone);
  // A second pass handles a DST change between the first guess and the target.
  guess = wallMs - zoneOffsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

/**
 * The instant the learner's current study day ends (next rollover).
 * Cards due before this instant belong in today's review queue.
 */
export function endOfStudyDay(
  instant: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
  rolloverHour: number = DEFAULT_DAY_ROLLOVER_HOUR,
): Date {
  const day = studyDayNumber(instant, timeZone, rolloverHour);
  return wallTimeToInstant((day + 1) * MS_PER_DAY + rolloverHour * MS_PER_HOUR, timeZone);
}

/** The instant the learner's current study day started. */
export function startOfStudyDay(
  instant: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
  rolloverHour: number = DEFAULT_DAY_ROLLOVER_HOUR,
): Date {
  const day = studyDayNumber(instant, timeZone, rolloverHour);
  return wallTimeToInstant(day * MS_PER_DAY + rolloverHour * MS_PER_HOUR, timeZone);
}
