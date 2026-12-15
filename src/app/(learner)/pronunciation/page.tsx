import type { Metadata } from "next";
import { MINIMAL_PAIR_SETS } from "@/content/pronunciation/practice";
import { SOUNDS } from "@/content/pronunciation/sounds";
import { PronunciationHome } from "@/features/pronunciation/pronunciation-home";
import { requireLearner } from "@/server/learner/context";

export const metadata: Metadata = { title: "Pronunciation" };
export const dynamic = "force-dynamic";

export default async function PronunciationPage() {
  await requireLearner("/pronunciation");
  return <PronunciationHome sounds={SOUNDS} pairSets={MINIMAL_PAIR_SETS} />;
}
