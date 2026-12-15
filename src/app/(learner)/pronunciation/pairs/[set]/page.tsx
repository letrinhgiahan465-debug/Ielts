import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MINIMAL_PAIR_SETS } from "@/content/pronunciation/practice";
import { PairsQuiz } from "@/features/pronunciation/pairs-quiz";
import { requireLearner } from "@/server/learner/context";

export const metadata: Metadata = { title: "Minimal pairs" };
export const dynamic = "force-dynamic";

export default async function PairsPage({ params }: { params: Promise<{ set: string }> }) {
  const { set } = await params;
  await requireLearner(`/pronunciation/pairs/${set}`);
  const data = MINIMAL_PAIR_SETS.find((s) => s.slug === set);
  if (!data) notFound();
  return <PairsQuiz set={data} />;
}
