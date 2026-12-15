import type { Metadata } from "next";
import { STRESS_WORDS } from "@/content/pronunciation/practice";
import { StressQuiz } from "@/features/pronunciation/stress-quiz";
import { requireLearner } from "@/server/learner/context";

export const metadata: Metadata = { title: "Word stress" };
export const dynamic = "force-dynamic";

export default async function StressPage() {
  await requireLearner("/pronunciation/stress");
  return <StressQuiz words={STRESS_WORDS} />;
}
