import "server-only";
import { z } from "zod";
import { getVerifiedUser } from "@/lib/auth";

const topicRow = z.object({
  key: z.string(),
  title: z.string(),
  description: z.string(),
  skill: z.string(),
  words: z.number(),
  queued: z.number(),
  learned: z.number(),
  mastered: z.number(),
});
export type TopicSummary = z.infer<typeof topicRow>;

const wordRow = z.object({
  id: z.string().uuid(),
  headword: z.string(),
  ipa: z.string(),
  part_of_speech: z.string(),
  meaning_vi: z.string(),
  definition_en: z.string(),
  example_en: z.string(),
  example_vi: z.string(),
  collocations: z.array(z.string()).nullable(),
  band: z.number(),
  queued: z.boolean(),
  mastery: z.enum(["not_started", "learning", "familiar", "known", "mastered"]),
  due_at: z.string().nullable(),
  is_difficult: z.boolean(),
});
export type TopicWord = z.infer<typeof wordRow>;

export async function listTopics(): Promise<TopicSummary[]> {
  const user = await getVerifiedUser();
  if (!user) return [];
  const { data, error } = await user.supabase.rpc("vocabulary_topic_list");
  if (error) throw error;
  return z.array(topicRow).parse(data ?? []);
}

export async function getTopic(key: string): Promise<{ topic: TopicSummary; words: TopicWord[] } | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(key)) return null;
  const user = await getVerifiedUser();
  if (!user) return null;
  const [topics, words] = await Promise.all([
    user.supabase.rpc("vocabulary_topic_list"),
    user.supabase.rpc("vocabulary_topic_words", { p_topic: key }),
  ]);
  if (topics.error) throw topics.error;
  if (words.error) throw words.error;
  const topic = z.array(topicRow).parse(topics.data ?? []).find((t) => t.key === key);
  if (!topic) return null;
  return { topic, words: z.array(wordRow).parse(words.data ?? []) };
}
