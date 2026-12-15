import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopicScreen } from "@/features/vocabulary/vocabulary-screens";
import { getTopic } from "@/features/vocabulary/queries";
import { requireLearner } from "@/server/learner/context";

export const metadata: Metadata = { title: "Vocabulary" };
export const dynamic = "force-dynamic";

export default async function TopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const { topic } = await params;
  await requireLearner(`/vocabulary/${topic}`);
  const data = await getTopic(topic);
  if (!data) notFound();
  return <TopicScreen topic={data.topic} words={data.words} />;
}
