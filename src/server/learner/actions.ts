"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DAILY_GOALS, isBand, isExamType, isTargetBand, xpForMinutes } from "@/domain/learner/goals";
import { isValidTimeZone } from "@/domain/progress/time";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Learner settings. Writes run as the signed-in user: RLS limits them to the
 * user's own profile row, and column grants limit which columns can change
 * (role cannot). Only account deletion uses the service role, after the
 * session has been verified.
 */

type Result = { error?: string; info?: string };

const goalMinutes = z.coerce.number().refine((v) => DAILY_GOALS.some((g) => g.minutes === v), "Pick one of the listed goals.");
const timeZone = z.string().max(64).refine(isValidTimeZone, "That time zone is not valid.");
const examType = z.string().refine(isExamType, "Pick Academic or General Training.");
const targetBand = z.coerce.number().refine(isTargetBand, "Pick a target band between 4.0 and 9.0.");
const currentBand = z.union([z.null(), z.coerce.number().refine(isBand, "Pick a band between 0 and 9.")]);
// An exam date is optional; when given it must be a real date, not in the past, at most 3 years ahead.
const examDate = z.union([
  z.null(),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a full date.")
    .refine((d) => {
      const t = Date.parse(`${d}T00:00:00Z`);
      const today = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
      return Number.isFinite(t) && t >= today - 86_400_000 && t <= today + 3 * 366 * 86_400_000;
    }, "Pick a date from today up to three years ahead."),
]);

const goalFields = { minutes: goalMinutes, examType, targetBand, currentBand, examDate };

async function saveGoal(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, userId: string, minutes: number) {
  const xp = xpForMinutes(minutes);
  const { data: existing } = await supabase.from("progress_settings").select("user_id").eq("user_id", userId).maybeSingle();
  const res = existing
    ? await supabase.from("progress_settings").update({ daily_goal_xp: xp }).eq("user_id", userId)
    : await supabase.from("progress_settings").insert({ user_id: userId, daily_goal_xp: xp });
  return res.error;
}

const onboardingInput = z.object({ ...goalFields, timeZone: timeZone.catch("Asia/Ho_Chi_Minh") });

export async function completeOnboardingAction(input: z.input<typeof onboardingInput>): Promise<Result> {
  const parsed = onboardingInput.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Some answers are not valid. Please try again." };
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/onboarding");

  const { error } = await supabase
    .from("profiles")
    .update({
      daily_goal_minutes: parsed.data.minutes,
      exam_type: parsed.data.examType,
      target_band: parsed.data.targetBand,
      current_band: parsed.data.currentBand,
      exam_date: parsed.data.examDate,
      timezone: parsed.data.timeZone,
      onboarding_completed_at: new Date().toISOString(),
    })
    .eq("id", auth.user.id);
  if (error) return { error: "We could not save your answers. Please try again in a few minutes." };
  const goalError = await saveGoal(supabase, auth.user.id, parsed.data.minutes);
  if (goalError) return { error: "We could not save your daily goal. Please try again in a few minutes." };
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

const profileInput = z.object({
  displayName: z.string().trim().min(1, "Enter a display name.").max(60, "60 characters at most."),
  ...goalFields,
  timeZone,
});

export async function updateProfileAction(input: z.input<typeof profileInput>): Promise<Result> {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Some details are not valid." };
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Your session has ended. Please sign in again." };
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      daily_goal_minutes: parsed.data.minutes,
      exam_type: parsed.data.examType,
      target_band: parsed.data.targetBand,
      current_band: parsed.data.currentBand,
      exam_date: parsed.data.examDate,
      timezone: parsed.data.timeZone,
    })
    .eq("id", auth.user.id);
  if (error) return { error: "We could not save your changes. Please try again in a few minutes." };
  const goalError = await saveGoal(supabase, auth.user.id, parsed.data.minutes);
  if (goalError) return { error: "We could not save your daily goal." };
  revalidatePath("/", "layout");
  return { info: "Changes saved." };
}

/**
 * Deletes the signed-in learner's account and, through ON DELETE CASCADE,
 * their progress, attempts, feedback and recordings rows. Staff accounts are
 * refused so the last admin cannot lock everyone out; an admin changes the
 * role first. Recording files are removed by the storage cleanup job.
 */
export async function deleteAccountAction(input: { confirmation: string }): Promise<Result> {
  if (input.confirmation.trim().toUpperCase() !== "DELETE") {
    return { error: "Type DELETE to confirm." };
  }
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Your session has ended. Please sign in again." };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle<{ role: string }>();
  if (profile && profile.role !== "learner") {
    return { error: "Staff accounts cannot delete themselves. Ask another admin to change your role to Learner first." };
  }
  const admin = createSupabaseAdminClient();
  // Speaking recordings live in a private bucket under the user's id (created
  // by the speaking migration; listing a missing bucket just returns nothing).
  const { data: files } = await admin.storage.from("learner-recordings").list(auth.user.id, { limit: 1000 });
  if (files?.length) {
    const paths: string[] = [];
    for (const folder of files) {
      const { data: inner } = await admin.storage.from("learner-recordings").list(`${auth.user.id}/${folder.name}`, { limit: 1000 });
      for (const f of inner ?? []) paths.push(`${auth.user.id}/${folder.name}/${f.name}`);
    }
    if (paths.length) await admin.storage.from("learner-recordings").remove(paths);
  }
  const { error } = await admin.auth.admin.deleteUser(auth.user.id);
  if (error) return { error: "We could not delete your account. Please try again in a few minutes." };
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
