/**
 * Vocabulary mastery levels and difficult-word rules.
 *
 * Mastery is based on what the learner has shown they remember (FSRS
 * stability after real answers), never on how many times a card was viewed.
 * The same thresholds are implemented in SQL (srs_mastery_level and
 * srs_is_difficult in the vocabulary migration) so lists can be filtered and
 * paginated in the database. tests/unit/srs-mastery.test.ts and
 * supabase/tests/vocabulary_srs.test.sql check both against the same table.
 */
import type { Card } from "./types";

export const MASTERY_LEVELS = ["not_started", "learning", "familiar", "known", "mastered"] as const;
export type MasteryLevel = (typeof MASTERY_LEVELS)[number];

/** Stability (days) at which a word counts as known, then mastered. */
export const KNOWN_STABILITY_DAYS = 7;
export const MASTERED_STABILITY_DAYS = 21;

/** A word is difficult after this many lapses... */
export const DIFFICULT_LAPSES = 3;
/** ...or when FSRS difficulty reaches this value after a few answers. */
export const DIFFICULT_DIFFICULTY = 8;
export const DIFFICULT_MIN_REPS = 3;

export function masteryLevel(card: Pick<Card, "state" | "stability"> | null): MasteryLevel {
  if (!card || card.state === "new") return "not_started";
  if (card.state === "learning" || card.state === "relearning") return "learning";
  if (card.stability >= MASTERED_STABILITY_DAYS) return "mastered";
  if (card.stability >= KNOWN_STABILITY_DAYS) return "known";
  return "familiar";
}

export function isDifficult(card: Pick<Card, "lapses" | "difficulty" | "reps"> | null): boolean {
  if (!card) return false;
  return (
    card.lapses >= DIFFICULT_LAPSES ||
    (card.reps >= DIFFICULT_MIN_REPS && card.difficulty >= DIFFICULT_DIFFICULTY)
  );
}
