import type { Metadata } from "next";
import { AuthScreen } from "@/features/auth/auth-screen";
import { signUpAction } from "@/server/auth/actions";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  async function submit(values: { name?: string; inviteCode?: string; email: string; password: string }) {
    "use server";
    return signUpAction({ name: values.name ?? "", inviteCode: values.inviteCode ?? "", email: values.email, password: values.password });
  }
  return <AuthScreen mode="register" onSubmit={submit} />;
}
