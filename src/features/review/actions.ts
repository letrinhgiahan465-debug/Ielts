"use server";

import { getVerifiedUser } from "@/lib/auth";
import { submitReviewSchema, type SubmitReviewResult } from "./schemas";
import { submitReview } from "./server/submit-review";
import { createSupabaseReviewStore } from "./server/supabase-store";

/**
 * Record one flashcard answer. The browser sends only the word, the rating
 * and timings; the server checks the word is due and computes the schedule.
 */
export async function submitReviewAction(raw: unknown): Promise<SubmitReviewResult> {
  const parsed = submitReviewSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const user = await getVerifiedUser();
  if (!user) return { ok: false, error: "not_signed_in" };

  try {
    return await submitReview(createSupabaseReviewStore(user.supabase), user.id, parsed.data, new Date());
  } catch (error) {
    console.error("submitReviewAction failed", error);
    return { ok: false, error: "server_error" };
  }
}
