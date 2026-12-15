import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingScreen } from "@/features/onboarding/onboarding-screen";
import { completeOnboardingAction } from "@/server/learner/actions";
import { getLearnerContext } from "@/server/learner/context";

export const metadata: Metadata = { title: "Set up" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const ctx = await getLearnerContext();
  if (!ctx) redirect("/login?next=/onboarding");
  if (ctx.onboarded) redirect("/dashboard");
  return <OnboardingScreen displayName={ctx.displayName} onComplete={completeOnboardingAction} />;
}
