import "server-only";

import { z } from "zod";
import { storedFeedbackSchema, visualSchema } from "@/domain/writing/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Reads for the writing pages, as the signed-in learner (RLS applies). */

export class WritingLoadError extends Error {
  override name = "WritingLoadError";
}

const band = z.coerce.number().nullable();

export const promptListItem = z.object({
  slug: z.string(),
  task: z.union([z.literal(1), z.literal(2)]),
  title: z.string(),
  topic: z.string(),
  min_words: z.number(),
  suggested_minutes: z.number(),
  source_type: z.string(),
  attempts: z.number(),
  best_overall: band,
});
export type PromptListItem = z.infer<typeof promptListItem>;

export async function listWritingPrompts(): Promise<{ prompts: PromptListItem[]; quotaLeft: number }> {
  const supabase = await createSupabaseServerClient();
  const [list, quota] = await Promise.all([supabase.rpc("writing_prompt_list"), supabase.rpc("writing_quota_left")]);
  if (list.error) throw new WritingLoadError(list.error.message);
  if (quota.error) throw new WritingLoadError(quota.error.message);
  return { prompts: z.array(promptListItem).parse(list.data ?? []), quotaLeft: z.number().parse(quota.data ?? 0) };
}

export const promptDetail = z.object({
  slug: z.string(),
  task: z.union([z.literal(1), z.literal(2)]),
  title: z.string(),
  prompt: z.string(),
  visual: visualSchema.nullable(),
  min_words: z.number(),
  suggested_minutes: z.number(),
  topic: z.string(),
});
export type PromptDetail = z.infer<typeof promptDetail>;

export async function getWritingPrompt(slug: string): Promise<PromptDetail | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("writing_prompts")
    .select("slug, task, title, prompt, visual, min_words, suggested_minutes, topic")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw new WritingLoadError(error.message);
  return data ? promptDetail.parse(data) : null;
}

const submissionRow = z.object({
  id: z.string().uuid(),
  essay: z.string(),
  word_count: z.number(),
  status: z.enum(["pending", "scored", "failed"]),
  feedback: storedFeedbackSchema.nullable(),
  band_task: band,
  band_coherence: band,
  band_lexical: band,
  band_grammar: band,
  band_overall: band,
  xp_awarded: z.number(),
  created_at: z.string(),
  writing_prompts: promptDetail.pick({ slug: true, task: true, title: true, prompt: true, visual: true, min_words: true }),
});
export type Submission = z.infer<typeof submissionRow>;

const SUBMISSION_COLUMNS =
  "id, essay, word_count, status, feedback, band_task, band_coherence, band_lexical, band_grammar, band_overall, xp_awarded, created_at, writing_prompts!inner(slug, task, title, prompt, visual, min_words)";

export async function getSubmission(id: string): Promise<Submission | null> {
  if (!z.string().uuid().safeParse(id).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("writing_submissions").select(SUBMISSION_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new WritingLoadError(error.message);
  return data ? submissionRow.parse(data) : null;
}

const historyRow = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "scored", "failed"]),
  band_overall: band,
  word_count: z.number(),
  created_at: z.string(),
  writing_prompts: z.object({ title: z.string(), task: z.union([z.literal(1), z.literal(2)]) }),
});
export type WritingHistoryRow = z.infer<typeof historyRow>;

export async function getWritingHistory(limit = 10): Promise<WritingHistoryRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("writing_submissions")
    .select("id, status, band_overall, word_count, created_at, writing_prompts!inner(title, task)")
    .eq("status", "scored")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new WritingLoadError(error.message);
  return z.array(historyRow).parse(data ?? []);
}
