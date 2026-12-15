import type { Metadata } from "next";
import { ReadingList } from "@/features/reading/reading-list";
import { requireLearner } from "@/server/learner/context";
import { getReadingHistory, listReadingTests } from "@/server/reading/queries";

export const metadata: Metadata = { title: "Reading" };
export const dynamic = "force-dynamic";

export default async function ReadingPage() {
  const ctx = await requireLearner("/reading");
  const [tests, history] = await Promise.all([listReadingTests(), getReadingHistory(10)]);
  return <ReadingList tests={tests} history={history} timeZone={ctx.timeZone} />;
}
