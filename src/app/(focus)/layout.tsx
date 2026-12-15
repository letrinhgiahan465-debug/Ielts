import type { ReactNode } from "react";
import { requireLearner } from "@/server/learner/context";

export const dynamic = "force-dynamic";

/** Full-screen practice (timed tests): signed in and onboarded, without the app navigation. */
export default async function FocusLayout({ children }: { children: ReactNode }) {
  await requireLearner("/dashboard");
  return children;
}
