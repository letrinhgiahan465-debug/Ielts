import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmissionView } from "@/features/writing/submission-view";
import { requireLearner } from "@/server/learner/context";
import { getSubmission } from "@/server/writing/queries";

export const metadata: Metadata = { title: "Writing feedback" };
export const dynamic = "force-dynamic";

export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireLearner(`/writing/submissions/${id}`);
  const s = await getSubmission(id);
  if (!s) notFound();
  return <SubmissionView s={s} targetBand={ctx.targetBand} />;
}
