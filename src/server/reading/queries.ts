import "server-only";

import { z } from "zod";
import { attemptResultSchema, testGetSchema, testListItemSchema, type AttemptResult, type TestGet, type TestListItem } from "@/domain/reading/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Reads for the reading pages. Every call runs as the signed-in learner and
 * goes through SECURITY DEFINER functions, which never return answer keys
 * for unfinished work.
 */

export class ReadingLoadError extends Error {
  override name = "ReadingLoadError";
}

export async function listReadingTests(): Promise<TestListItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("reading_test_list");
  if (error) throw new ReadingLoadError(error.message);
  return z.array(testListItemSchema).parse(data ?? []);
}

export async function getReadingTest(slug: string): Promise<TestGet | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("reading_test_get", { p_slug: slug });
  if (error) throw new ReadingLoadError(error.message);
  return data ? testGetSchema.parse(data) : null;
}

export async function getReadingResult(attemptId: string): Promise<AttemptResult | null> {
  if (!z.string().uuid().safeParse(attemptId).success) return null;
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("reading_attempt_result", { p_attempt_id: attemptId });
  if (error) throw new ReadingLoadError(error.message);
  return data ? attemptResultSchema.parse(data) : null;
}

const historyRow = z.object({
  attempt_id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  finished_at: z.string(),
  raw_score: z.number(),
  question_count: z.number(),
  band_estimate: z.coerce.number().nullable(),
});
export type ReadingHistoryRow = z.infer<typeof historyRow>;

export async function getReadingHistory(limit = 10): Promise<ReadingHistoryRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("reading_attempt_history", { p_limit: limit });
  if (error) throw new ReadingLoadError(error.message);
  return z.array(historyRow).parse(data ?? []);
}
