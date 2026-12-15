import type { Metadata } from "next";
import { VocabularyHome } from "@/features/vocabulary/vocabulary-screens";
import { listTopics } from "@/features/vocabulary/queries";
import { getMasterySummary, getReviewSession } from "@/features/review/queries";
import { requireLearner } from "@/server/learner/context";

export const metadata: Metadata = { title: "Vocabulary" };
export const dynamic = "force-dynamic";

export default async function VocabularyPage() {
  await requireLearner("/vocabulary");
  const [topics, session, summary] = await Promise.all([listTopics(), getReviewSession(), getMasterySummary()]);
  const due = session ? session.cards.length : 0;
  return <VocabularyHome topics={topics} due={due} mastery={summary?.counts ?? null} />;
}
