import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { isEventType, isSkill, type EventType, type Skill } from "@/domain/progress/events";

/**
 * TypeScript entry point for producers that record events from a server
 * action rather than from SQL. Call it only AFTER grading on the server; never
 * pass through correctness or scores received from the browser.
 */
export interface LearningEventInput {
  userId: string;
  eventType: EventType;
  idempotencyKey: string;
  skill?: Skill;
  sourceType?: string;
  sourceId?: string;
  isCorrect?: boolean;
  score?: number;
  durationSeconds?: number;
  tags?: string[];
  metadata?: Record<string, unknown>;
  xpHint?: number;
  occurredAt?: Date;
}

export class InvalidLearningEventError extends Error {
  override name = "InvalidLearningEventError";
}

export function validateLearningEventInput(input: LearningEventInput): void {
  if (!/^[0-9a-f-]{36}$/i.test(input.userId)) throw new InvalidLearningEventError("userId must be a uuid");
  if (!isEventType(input.eventType)) throw new InvalidLearningEventError("unknown eventType");
  if (!input.idempotencyKey || input.idempotencyKey.length > 200) throw new InvalidLearningEventError("idempotencyKey must be 1-200 chars");
  if (input.skill !== undefined && !isSkill(input.skill)) throw new InvalidLearningEventError("unknown skill");
  if (input.score !== undefined && !(input.score >= 0 && input.score <= 1)) throw new InvalidLearningEventError("score must be in [0, 1]");
  const activityOnly = input.skill === "speaking" || input.eventType === "writing_submitted";
  if (activityOnly && (input.isCorrect !== undefined || input.score !== undefined)) {
    throw new InvalidLearningEventError("speaking and writing submissions are activity only: no isCorrect or score");
  }
  if ((input.tags?.length ?? 0) > 20) throw new InvalidLearningEventError("at most 20 tags");
}

export async function recordLearningEvent(adminClient: SupabaseClient, input: LearningEventInput) {
  validateLearningEventInput(input);
  const { data, error } = await adminClient
    .rpc("record_learning_event", {
      p_user_id: input.userId,
      p_event_type: input.eventType,
      p_idempotency_key: input.idempotencyKey,
      p_skill: input.skill ?? null,
      p_source_type: input.sourceType ?? null,
      p_source_id: input.sourceId ?? null,
      p_is_correct: input.isCorrect ?? null,
      p_score: input.score ?? null,
      p_duration_seconds: Math.max(0, Math.floor(input.durationSeconds ?? 0)),
      p_tags: input.tags ?? [],
      p_metadata: input.metadata ?? {},
      p_xp_hint: input.xpHint ?? null,
      p_occurred_at: (input.occurredAt ?? new Date()).toISOString(),
    })
    .single<{ event_id: string; inserted: boolean; xp_awarded: number }>();
  if (error) throw new Error(`record_learning_event failed: ${error.message}`);
  return { eventId: data.event_id, inserted: data.inserted, xpAwarded: data.xp_awarded };
}
