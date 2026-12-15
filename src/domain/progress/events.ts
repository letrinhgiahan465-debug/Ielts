/**
 * Learning-activity event contract.
 *
 * Every statistic in the gamification and analytics modules is derived from
 * these persisted, server-recorded events. Producers (test player, SRS,
 * writing, speaking and IPA modules) grade answers on the server and then record an event.
 * The client never writes events directly.
 *
 * Keep this file in sync with supabase/migrations/*_progress_core.sql
 * (check constraints on event_type and skill) and docs/EVENT_CONTRACT.md.
 */

export const EVENT_TYPES = [
  "exercise_answered",
  "vocab_reviewed",
  "listening_completed",
  "reading_completed",
  "writing_submitted",
  "speaking_attempt",
  "exam_completed",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const SKILLS = [
  "listening",
  "speaking",
  "reading",
  "writing",
  "vocabulary",
  "grammar",
  "pronunciation",
] as const;
export type Skill = (typeof SKILLS)[number];

/** Skills whose answers are graded and can therefore have an accuracy. */
export const GRADED_SKILLS = [
  "listening",
  "reading",
  "writing",
  "vocabulary",
  "grammar",
  "pronunciation",
] as const satisfies readonly Skill[];

/**
 * Speaking is tracked as activity only. Its band is an AI estimate shown with
 * the feedback, never a progress score. Azure pronunciation drills count under
 * "pronunciation".
 */
export const ACTIVITY_ONLY_SKILLS = ["speaking"] as const satisfies readonly Skill[];

export function isEventType(value: unknown): value is EventType {
  return typeof value === "string" && (EVENT_TYPES as readonly string[]).includes(value);
}

export function isSkill(value: unknown): value is Skill {
  return typeof value === "string" && (SKILLS as readonly string[]).includes(value);
}

export function isGradedSkill(skill: Skill): boolean {
  return (GRADED_SKILLS as readonly string[]).includes(skill);
}

/** A persisted event as read back from the database. */
export interface LearningEvent {
  id: string;
  userId: string;
  eventType: EventType;
  skill: Skill | null;
  sourceType: string | null;
  sourceId: string | null;
  isCorrect: boolean | null;
  /** Server-computed score in [0, 1]. */
  score: number | null;
  /** Active seconds on this item only, already clamped by the database. */
  durationSeconds: number;
  tags: string[];
  metadata: Record<string, unknown>;
  occurredAt: string;
  /** Calendar date in the learner's timezone at the moment of the event. */
  localDate: string;
}

/**
 * Maximum active seconds counted for a single event. Durations come from the
 * learner's device, so they are clamped to stop idle tabs inflating study
 * time. Duration never affects XP. Mirrored in SQL (progress_private.max_event_seconds).
 */
export const MAX_EVENT_SECONDS: Record<EventType, number> = {
  exercise_answered: 300,
  vocab_reviewed: 120,
  listening_completed: 2400,
  reading_completed: 4200,
  writing_submitted: 4200,
  speaking_attempt: 1200,
  exam_completed: 4 * 3600,
};

export function clampDuration(eventType: EventType, seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.min(Math.floor(seconds), MAX_EVENT_SECONDS[eventType]);
}
