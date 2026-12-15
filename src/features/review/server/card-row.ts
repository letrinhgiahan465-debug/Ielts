import type { Card, CardState } from "@/domain/srs";

/** A vocabulary_reviews row as returned by Supabase. */
export interface CardRow {
  state: CardState;
  stability: number;
  difficulty: number;
  due_at: string;
  last_reviewed_at: string | null;
  reps: number;
  lapses: number;
  learning_step: number;
  scheduled_days: number;
}

export const CARD_COLUMNS =
  "state, stability, difficulty, due_at, last_reviewed_at, reps, lapses, learning_step, scheduled_days";

export function cardFromRow(row: CardRow): Card {
  return {
    state: row.state,
    stability: Number(row.stability),
    difficulty: Number(row.difficulty),
    dueAt: new Date(row.due_at),
    lastReviewedAt: row.last_reviewed_at ? new Date(row.last_reviewed_at) : null,
    reps: row.reps,
    lapses: row.lapses,
    learningStep: row.learning_step,
    scheduledDays: row.scheduled_days,
  };
}
