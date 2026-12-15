"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth";

type Result = { ok: true; added: number } | { ok: false; error: string };

/** Adds every word of a topic to the learner's review queue (idempotent). */
export async function addTopicToReviewAction(topicKey: string): Promise<Result> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(topicKey)) return { ok: false, error: "This topic could not be found." };
  const user = await getVerifiedUser();
  if (!user) return { ok: false, error: "Your session has ended. Please sign in again." };
  const { data, error } = await user.supabase.rpc("add_topic_to_review", { p_topic: topicKey });
  if (error) return { ok: false, error: "The words could not be added. Please try again." };
  revalidatePath("/vocabulary");
  revalidatePath(`/vocabulary/${topicKey}`);
  return { ok: true, added: Number(data ?? 0) };
}

/** Adds one word to the learner's review queue (idempotent). */
export async function addWordToReviewAction(vocabularyId: string, topicKey: string): Promise<Result> {
  if (!z.string().uuid().safeParse(vocabularyId).success) return { ok: false, error: "This word could not be found." };
  const user = await getVerifiedUser();
  if (!user) return { ok: false, error: "Your session has ended. Please sign in again." };
  const { data, error } = await user.supabase.rpc("add_vocabulary_to_review", { p_vocabulary_id: vocabularyId });
  if (error) return { ok: false, error: "The word could not be added. Please try again." };
  if (/^[a-z0-9-]+$/.test(topicKey)) revalidatePath(`/vocabulary/${topicKey}`);
  return { ok: true, added: data ? 1 : 0 };
}
