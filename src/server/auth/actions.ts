"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { normalizeInviteCode } from "@/domain/auth/invite";
import { safeNextPath } from "@/domain/auth/redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Supabase Auth Server Actions. They run with the anon key and the user's
 * cookies; nothing here uses the service role. Messages are Vietnamese and
 * never reveal whether an email address has an account.
 */

type AuthResult = { error?: string; info?: string };

const email = z.email().max(254);
const password = z.string().min(8).max(72);

async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signInAction(input: { email: string; password: string; next?: string }): Promise<AuthResult> {
  const parsed = z.object({ email, password: z.string().min(1).max(72) }).safeParse(input);
  if (!parsed.success) return { error: "That email or password is not right." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Please confirm your email first. Open the message we sent you." };
    if (error.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
    return { error: "That email or password is not right." };
  }
  redirect(safeNextPath(input.next, "/dashboard"));
}

export async function signUpAction(input: { name: string; inviteCode: string; email: string; password: string }): Promise<AuthResult> {
  const parsed = z
    .object({ name: z.string().trim().min(1).max(60), inviteCode: z.string(), email, password })
    .safeParse(input);
  if (!parsed.success) return { error: "Some details are not valid. Please check the fields." };
  const code = normalizeInviteCode(parsed.data.inviteCode);
  if (code.length !== 12) return { error: "An invite code has 12 characters, for example ABCD-EFGH-JKLM." };

  const supabase = await createSupabaseServerClient();
  // Friendly early check. The database trigger on auth.users is the real gate.
  const { data: valid, error: checkError } = await supabase.rpc("invite_code_is_valid", { p_code: code });
  if (checkError) return { error: "We could not check the invite code. Please try again in a few minutes." };
  if (!valid) return { error: "That invite code is not valid or has no uses left." };

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { invite_code: code, display_name: parsed.data.name },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/onboarding`,
    },
  });
  if (error) {
    if (/database error/i.test(error.message)) return { error: "That invite code is not valid or has no uses left." };
    if (error.code === "weak_password") return { error: "That password is too weak. Use at least 8 characters with letters and numbers." };
    if (error.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
    return { error: "We could not create the account. Please try again in a few minutes." };
  }
  // With email confirmation on (recommended), there is no session yet.
  if (!data.session) return { info: "Almost done! Open your email to confirm the account, then sign in." };
  redirect("/onboarding");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordResetAction(input: { email: string }): Promise<AuthResult> {
  const parsed = email.safeParse(input.email);
  if (!parsed.success) return { error: "That email does not look right, for example linh@gmail.com" };
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });
  // Same answer whether or not the account exists.
  return { info: "If this email has an account, we have sent a password reset link. The link works once." };
}

export async function updatePasswordAction(input: { password: string }): Promise<AuthResult> {
  const parsed = password.safeParse(input.password);
  if (!parsed.success) return { error: "A password needs 8 to 72 characters." };
  const supabase = await createSupabaseServerClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "This link has expired. Please ask for a new one." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === "same_password") return { error: "The new password must be different from the old one." };
    if (error.code === "weak_password") return { error: "That password is too weak. Use at least 8 characters with letters and numbers." };
    return { error: "We could not change the password. Please try again in a few minutes." };
  }
  redirect("/dashboard");
}
