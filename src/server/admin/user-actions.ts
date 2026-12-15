"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { qualificationInput, setRoleInput } from "@/domain/admin/validation/users";
import { dbFail, fail, ok, zodFail, type ActionResult } from "./result";
import { sessionWith } from "./session";
import { createAdminRequestClient } from "./supabase";

export async function setUserRoleAction(input: unknown, currentRole: unknown): Promise<ActionResult<null>> {
  const parsed = setRoleInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  const session = await sessionWith("users.manage_roles");
  if (!session) return fail("forbidden");
  // Early, friendly checks; set_user_role() enforces the same rules (and the last-admin rule) in the database.
  if (parsed.data.user_id === session.userId && parsed.data.role !== "admin") return fail("self_demotion");
  if (currentRole === parsed.data.role) return fail("same_role");
  const supabase = await createAdminRequestClient();
  const { error } = await supabase.rpc("set_user_role", {
    p_user_id: parsed.data.user_id,
    p_role: parsed.data.role,
    p_reason: parsed.data.reason,
  });
  if (error) return dbFail(error);
  revalidatePath("/admin/users");
  return ok(null);
}

export async function setQualificationAction(input: unknown): Promise<ActionResult<null>> {
  const parsed = qualificationInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  if (!(await sessionWith("users.manage_roles"))) return fail("forbidden");
  const supabase = await createAdminRequestClient();
  const { error } = await supabase.rpc("set_staff_qualification", {
    p_user_id: parsed.data.user_id,
    p_qualification: parsed.data.qualification,
    p_granted: parsed.data.granted,
    p_note: parsed.data.note,
  });
  if (error) return dbFail(error);
  revalidatePath("/admin/users");
  return ok(null);
}

const inviteInput = z.object({
  label: z.string().trim().min(1, "Add a note for this invite code.").max(120),
  max_uses: z.coerce.number().int().min(1).max(500).default(1),
  expires_in_days: z.coerce.number().int().min(1).max(365).nullable().default(14),
});

/** Returns the plain code once; only its hash is stored. */
export async function createInviteAction(input: unknown): Promise<ActionResult<{ code: string }>> {
  const parsed = inviteInput.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  if (!(await sessionWith("users.manage_roles"))) return fail("forbidden");
  const supabase = await createAdminRequestClient();
  const expires = parsed.data.expires_in_days ? new Date(Date.now() + parsed.data.expires_in_days * 86_400_000).toISOString() : null;
  const { data, error } = await supabase.rpc("create_invite", {
    p_label: parsed.data.label,
    p_max_uses: parsed.data.max_uses,
    p_expires_at: expires,
  });
  if (error) return dbFail(error);
  revalidatePath("/admin/invites");
  return ok({ code: data as string });
}

export async function revokeInviteAction(inviteId: unknown): Promise<ActionResult<null>> {
  const id = z.uuid().safeParse(inviteId);
  if (!id.success) return fail("validation");
  if (!(await sessionWith("users.manage_roles"))) return fail("forbidden");
  const supabase = await createAdminRequestClient();
  const { error } = await supabase.rpc("revoke_invite", { p_invite_id: id.data });
  if (error) return dbFail(error);
  revalidatePath("/admin/invites");
  return ok(null);
}
