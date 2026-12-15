import type { Metadata } from "next";
import { ReviewSession } from "@/features/review/components/review-session";
import { getReviewSession } from "@/features/review/queries";
import { requireLearner } from "@/server/learner/context";

export const metadata: Metadata = { title: "Review" };
export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  await requireLearner("/review");
  const session = await getReviewSession();
  return (
    <div className="space-y-6">
      <header className="text-center">
        <h1 className="font-heading text-3xl font-black">Review</h1>
        <p className="mt-1 text-ink-muted">Up to {session?.newRemainingToday ?? 0} new words left today, plus every word that is due.</p>
      </header>
      <ReviewSession cards={session?.cards ?? []} />
    </div>
  );
}
