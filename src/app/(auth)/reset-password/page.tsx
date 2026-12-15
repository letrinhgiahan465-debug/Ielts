import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PasswordScreen } from "@/features/auth/password-screen";
import { updatePasswordAction } from "@/server/auth/actions";
import { getLearnerContext } from "@/server/learner/context";

export const metadata: Metadata = { title: "Set a new password" };
export const dynamic = "force-dynamic";

/** Reached from the reset email via /auth/callback, which signs the user in first. */
export default async function ResetPasswordPage() {
  if (!(await getLearnerContext())) redirect("/forgot-password");
  async function submit(password: string) {
    "use server";
    return updatePasswordAction({ password });
  }
  return <PasswordScreen mode="reset" onSubmit={submit} />;
}
