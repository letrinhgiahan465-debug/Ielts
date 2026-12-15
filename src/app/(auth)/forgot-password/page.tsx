import type { Metadata } from "next";
import { PasswordScreen } from "@/features/auth/password-screen";
import { requestPasswordResetAction } from "@/server/auth/actions";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  async function submit(email: string) {
    "use server";
    return requestPasswordResetAction({ email });
  }
  return <PasswordScreen mode="forgot" onSubmit={submit} />;
}
