import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReadingPlayer } from "@/features/reading/reading-player";
import { requireLearner } from "@/server/learner/context";
import { getReadingTest } from "@/server/reading/queries";

export const metadata: Metadata = { title: "Reading test" };
export const dynamic = "force-dynamic";

export default async function ReadingTestPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) notFound();
  await requireLearner(`/reading/${slug}`);
  const data = await getReadingTest(slug);
  if (!data) notFound();
  return <ReadingPlayer data={data} serverNow={Date.now()} />;
}
