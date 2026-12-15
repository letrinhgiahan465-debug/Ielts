/**
 * Roles and permissions for the admin area.
 *
 * The database is the authority (RLS policies and security definer functions in
 * supabase/migrations/*_admin_*.sql). This module mirrors those rules so the UI
 * only offers actions the database will accept, and so server actions can fail
 * fast with a clear message before making a database round trip.
 */

export const APP_ROLES = ["learner", "content_editor", "reviewer", "admin"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export const STAFF_ROLES = ["content_editor", "reviewer", "admin"] as const satisfies readonly AppRole[];
export type StaffRole = (typeof STAFF_ROLES)[number];

export const PERMISSIONS = [
  "admin.access",
  "content.read_drafts",
  "content.edit",
  "content.submit",
  "content.review",
  "content.publish",
  "content.archive",
  "media.upload",
  "media.delete",
  "curriculum.manage_structure",
  "users.read",
  "users.manage_roles",
  "audit.read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const EDITOR: readonly Permission[] = [
  "admin.access",
  "content.read_drafts",
  "content.edit",
  "content.submit",
  "media.upload",
];

const REVIEWER: readonly Permission[] = [
  ...EDITOR,
  "content.review",
  "content.publish",
  "content.archive",
  "media.delete",
];

const ROLE_PERMISSIONS: Readonly<Record<AppRole, ReadonlySet<Permission>>> = {
  learner: new Set<Permission>(),
  content_editor: new Set(EDITOR),
  reviewer: new Set(REVIEWER),
  admin: new Set(PERMISSIONS),
};

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value);
}

export function isStaffRole(role: AppRole): role is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

export function can(role: AppRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].has(permission);
}

export function permissionsFor(role: AppRole): Permission[] {
  return PERMISSIONS.filter((p) => ROLE_PERMISSIONS[role].has(p));
}

export type RoleChangeCheck =
  | { ok: true }
  | { ok: false; code: "forbidden" | "same_role" | "last_admin" | "self_demotion"; message: string };

/**
 * Rules for changing a user's role. The database function set_user_role()
 * enforces the same rules; this check exists for clear UI messages.
 */
export function checkRoleChange(input: {
  actorId: string;
  actorRole: AppRole;
  targetId: string;
  currentRole: AppRole;
  newRole: AppRole;
  adminCount: number;
}): RoleChangeCheck {
  if (!can(input.actorRole, "users.manage_roles")) {
    return { ok: false, code: "forbidden", message: "Only admins can change roles." };
  }
  if (input.currentRole === input.newRole) {
    return { ok: false, code: "same_role", message: "The user already has this role." };
  }
  if (input.actorId === input.targetId && input.newRole !== "admin") {
    return {
      ok: false,
      code: "self_demotion",
      message: "You cannot remove your own admin role. Ask another admin to do it.",
    };
  }
  if (input.currentRole === "admin" && input.newRole !== "admin" && input.adminCount <= 1) {
    return { ok: false, code: "last_admin", message: "The platform must keep at least one admin." };
  }
  return { ok: true };
}
