import type { Metadata } from "next";
import { WritingList } from "@/features/writing/writing-list";
import { anthropicApiKey } from "@/lib/env";
import { requireLearner } from "@/server/learner/context";
import { getWritingHistory, listWritingPrompts } from "@/server/writing/queries";

export const metadata: Metadata = { title: "Writing" };
export const dynamic = "force-dynamic";

export default async function WritingPage() {
  const ctx = await requireLearner("/writing");
  const [{ prompts, quotaLeft }, history] = await Promise.all([listWritingPrompts(), getWritingHistory(10)]);
  return <WritingList prompts={prompts} history={history} quotaLeft={quotaLeft} configured={anthropicApiKey() !== null} timeZone={ctx.timeZone} />;
}
