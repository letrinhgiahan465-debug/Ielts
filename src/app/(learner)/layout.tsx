import type { ReactNode } from "react";
import { AppShell } from "@/components/navigation/app-shell";
import { getLearnerOverview, requireLearner } from "@/server/learner/context";

export const dynamic = "force-dynamic";

/** Learner area: signed in and onboarded only. Header stats come from the learner's real progress. */
export default async function LearnerLayout({ children }: { children: ReactNode }) {
  const ctx = await requireLearner("/dashboard");
  const overview = await getLearnerOverview();
  if (!overview) return null;
  return (
    <AppShell learner={overview.summary} isAdmin={ctx.role !== "learner"}>
      {children}
    </AppShell>
  );
}
