import type { Metadata } from "next";
import { AuthScreen } from "@/features/auth/auth-screen";
import { signInAction } from "@/server/auth/actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  async function submit(values: { email: string; password: string }) {
    "use server";
    return signInAction({ email: values.email, password: values.password, next });
  }
  return (
    <AuthScreen
      mode="login"
      onSubmit={submit}
      notice={error === "link" ? "That email link has expired or was already used. Sign in, or ask for a new link." : undefined}
    />
  );
}
