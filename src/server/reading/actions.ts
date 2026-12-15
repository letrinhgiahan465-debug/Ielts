"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Reading actions. The browser sends only which test, which question and the
 * typed answer; scoring, the timer and XP live in the database functions.
 */

type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const uuid = z.string().uuid();
const questionKey = z.string().regex(/^[a-z0-9-]{1,40}$/);

function friendly(message: string): string {
  if (/signed in/i.test(message)) return "Your session has ended. Please sign in again.";
  if (/time is up/i.test(message)) return "Time is up. Your answers so far have been submitted.";
  if (/already finished/i.test(message)) return "This attempt is already finished.";
  if (/not found/i.test(message)) return "This test or attempt could not be found.";
  if (/80 characters/.test(message)) return "Answers are at most 80 characters.";
  return "Something went wrong. Please try again.";
}

export async function startReadingAttemptAction(testSlug: string): Promise<ActionResult<{ attemptId: string }>> {
  const s = slug.safeParse(testSlug);
  if (!s.success) return { ok: false, error: "This test could not be found." };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("reading_attempt_start", { p_slug: s.data });
  if (error || typeof data !== "string") return { ok: false, error: friendly(error?.message ?? "") };
  return { ok: true, data: { attemptId: data } };
}

export async function saveReadingAnswerAction(attemptId: string, key: string, response: string): Promise<ActionResult> {
  const input = z.object({ attemptId: uuid, key: questionKey, response: z.string().max(200) }).safeParse({ attemptId, key, response });
  if (!input.success) return { ok: false, error: "That answer could not be saved." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reading_answer_save", {
    p_attempt_id: input.data.attemptId,
    p_question_key: input.data.key,
    p_response: input.data.response,
  });
  return error ? { ok: false, error: friendly(error.message) } : { ok: true, data: undefined };
}

export async function finishReadingAttemptAction(attemptId: string): Promise<ActionResult<{ attemptId: string }>> {
  const id = uuid.safeParse(attemptId);
  if (!id.success) return { ok: false, error: "This attempt could not be found." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("reading_attempt_finish", { p_attempt_id: id.data });
  if (error) return { ok: false, error: friendly(error.message) };
  revalidatePath("/reading");
  revalidatePath("/dashboard");
  return { ok: true, data: { attemptId: id.data } };
}
