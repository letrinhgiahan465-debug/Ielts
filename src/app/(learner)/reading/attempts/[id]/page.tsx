import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReadingReview } from "@/features/reading/reading-review";
import { requireLearner } from "@/server/learner/context";
import { getReadingResult } from "@/server/reading/queries";

export const metadata: Metadata = { title: "Reading result" };
export const dynamic = "force-dynamic";

export default async function ReadingResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireLearner(`/reading/attempts/${id}`);
  const result = await getReadingResult(id);
  if (!result) notFound();
  return <ReadingReview result={result} targetBand={ctx.targetBand} />;
}
