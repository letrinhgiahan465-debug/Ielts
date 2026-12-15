import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WritingEditor } from "@/features/writing/writing-editor";
import { anthropicApiKey } from "@/lib/env";
import { requireLearner } from "@/server/learner/context";
import { getWritingPrompt, listWritingPrompts } from "@/server/writing/queries";

export const metadata: Metadata = { title: "Writing" };
export const dynamic = "force-dynamic";
// Marking an essay waits for the AI model; allow up to two minutes.
export const maxDuration = 120;

export default async function WritingTaskPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireLearner(`/writing/${slug}`);
  const [prompt, { quotaLeft }] = await Promise.all([getWritingPrompt(slug), listWritingPrompts()]);
  if (!prompt) notFound();
  return <WritingEditor prompt={prompt} configured={anthropicApiKey() !== null} quotaLeft={quotaLeft} />;
}
