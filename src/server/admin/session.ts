import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { can, isAppRole, type AppRole, type Permission } from "@/domain/admin/roles";
import { createAdminRequestClient } from "./supabase";

export interface AdminSession {
  userId: string;
  email: string | null;
  displayName: string | null;
  role: AppRole;
  qualifications: ("english_specialist" | "vietnamese_reviewer")[];
}

/**
 * The signed-in user's role, read from the database on every request
 * (never from the JWT or the client), cached for the duration of one render.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const supabase = await createAdminRequestClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const [{ data: profile }, { data: quals }] = await Promise.all([
    supabase.from("profiles").select("role, display_name").eq("id", auth.user.id).single(),
    supabase.from("staff_qualifications").select("qualification").eq("user_id", auth.user.id),
  ]);
  const role = isAppRole(profile?.role) ? profile.role : "learner";
  return {
    userId: auth.user.id,
    email: auth.user.email ?? null,
    displayName: (profile?.display_name as string | null) ?? null,
    role,
    qualifications: (quals ?? []).map((q) => q.qualification as AdminSession["qualifications"][number]),
  };
});

/** For pages: sends signed-out users to login and non-staff to the dashboard. */
export async function requirePagePermission(permission: Permission = "admin.access"): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/login?next=/admin");
  if (!can(session.role, permission)) redirect(can(session.role, "admin.access") ? "/admin?denied=1" : "/dashboard");
  return session;
}

/** For actions: returns null instead of redirecting so the caller can return a typed error. */
export async function sessionWith(permission: Permission): Promise<AdminSession | null> {
  const session = await getAdminSession();
  return session && can(session.role, permission) ? session : null;
}
