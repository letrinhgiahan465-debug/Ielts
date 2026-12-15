"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MAX_ESSAY_CHARS, countWords, MIN_WORDS_TO_MARK } from "@/domain/writing/schema";
import { anthropicApiKey } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getLearnerContext } from "@/server/learner/context";
import { markEssay, WritingNotConfiguredError } from "./marker";
import { getWritingPrompt } from "./queries";

/**
 * Submits an essay for AI feedback. The browser sends only the prompt slug
 * and the text: the database checks the length and the daily limit, the
 * server calls the model, and only the service role records the result.
 */

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

function friendly(message: string): string {
  if (/not_authenticated/.test(message)) return "Your session has ended. Please sign in again.";
  if (/prompt_not_found/.test(message)) return "This task could not be found.";
  if (/essay_too_short/.test(message)) return `Write at least ${MIN_WORDS_TO_MARK} words before asking for feedback.`;
  if (/essay_too_long/.test(message)) return "This response is too long to mark.";
  if (/submission_in_progress/.test(message)) return "Your previous essay is still being marked. Please wait a moment.";
  if (/daily_limit/.test(message)) return "You have used today's AI marking. Please try again tomorrow.";
  return "Something went wrong. Please try again.";
}

export async function submitEssayAction(slug: string, essay: string): Promise<ActionResult<{ submissionId: string }>> {
  const input = z.object({ slug: z.string().regex(/^[a-z0-9-]{1,80}$/), essay: z.string().max(MAX_ESSAY_CHARS) }).safeParse({ slug, essay });
  if (!input.success) return { ok: false, error: "This response could not be submitted." };
  if (!anthropicApiKey()) return { ok: false, error: "AI feedback is not switched on yet." };
  if (countWords(input.data.essay) < MIN_WORDS_TO_MARK) return { ok: false, error: friendly("essay_too_short") };

  const ctx = await getLearnerContext();
  if (!ctx) return { ok: false, error: friendly("not_authenticated") };
  const prompt = await getWritingPrompt(input.data.slug);
  if (!prompt) return { ok: false, error: friendly("prompt_not_found") };

  const supabase = await createSupabaseServerClient();
  const { data: id, error } = await supabase.rpc("writing_submit", { p_slug: input.data.slug, p_essay: input.data.essay });
  if (error || typeof id !== "string") return { ok: false, error: friendly(error?.message ?? "") };

  const admin = createSupabaseAdminClient();
  try {
    const { data: row, error: rowError } = await supabase.from("writing_submissions").select("essay, word_count").eq("id", id).single();
    if (rowError || !row) throw new Error(rowError?.message ?? "submission_missing");
    const { feedback, model } = await markEssay({
      task: prompt.task,
      prompt: prompt.prompt,
      visual: prompt.visual,
      essay: row.essay as string,
      wordCount: row.word_count as number,
      minWords: prompt.min_words,
      targetBand: ctx.targetBand,
    });
    const { error: saveError } = await admin.rpc("writing_record_feedback", {
      p_submission_id: id,
      p_feedback: feedback,
      p_band_task: feedback.task.band,
      p_band_coherence: feedback.coherence.band,
      p_band_lexical: feedback.lexical.band,
      p_band_grammar: feedback.grammar.band,
      p_model: model,
    });
    if (saveError) throw new Error(saveError.message);
  } catch (e) {
    const reason = e instanceof WritingNotConfiguredError ? "not_configured" : e instanceof Error ? e.message : "unknown";
    console.error("[writing] marking failed", { id, reason: reason.slice(0, 200) });
    await admin.rpc("writing_mark_failed", { p_submission_id: id, p_error: reason });
    return { ok: false, error: "The AI marker could not finish this time. Your essay was not counted against today's limit. Please try again." };
  }

  revalidatePath("/writing");
  revalidatePath("/dashboard");
  return { ok: true, data: { submissionId: id } };
}
