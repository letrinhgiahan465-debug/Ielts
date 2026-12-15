import "server-only";

import { createAdminRequestClient } from "./supabase";

/**
 * Read queries for admin pages. All run as the signed-in user; the admin-only
 * reads go through RLS or functions that check the role again.
 * Content queries come back with the IELTS content tables (test sets,
 * questions, prompts), one phase later.
 */

export const PAGE_SIZE = 25;

export async function staffNames(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  const map = new Map<string, string>();
  if (!unique.length) return map;
  const supabase = await createAdminRequestClient();
  const { data } = await supabase.from("profiles").select("id, display_name").in("id", unique);
  for (const p of data ?? []) map.set(p.id as string, (p.display_name as string | null) ?? "No name");
  return map;
}

export interface UserRow {
  id: string;
  email: string;
  display_name: string | null;
  role: "learner" | "content_editor" | "reviewer" | "admin";
  qualifications: ("english_specialist" | "vietnamese_reviewer")[];
  created_at: string;
  last_sign_in_at: string | null;
  total_count: number;
}

export async function listUsers(opts: { q?: string; role?: string; page?: number }): Promise<{ rows: UserRow[]; total: number }> {
  const supabase = await createAdminRequestClient();
  const page = Math.max(1, opts.page ?? 1);
  const { data, error } = await supabase.rpc("admin_list_users", {
    p_query: opts.q ?? null,
    p_role: opts.role && opts.role !== "all" ? opts.role : null,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  if (error) throw new Error(`listUsers failed: ${error.message}`);
  const rows = (data ?? []) as UserRow[];
  return { rows, total: rows[0]?.total_count ?? 0 };
}

export interface AuditRow {
  id: number;
  occurred_at: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  table_name: string | null;
  entity_type: string | null;
  entity_id: string | null;
  context: string | null;
  changes: Record<string, unknown> | null;
  note: string | null;
}

export async function listAudit(opts: { page?: number; action?: string; entityId?: string }): Promise<{ rows: AuditRow[]; total: number }> {
  const supabase = await createAdminRequestClient();
  const page = Math.max(1, opts.page ?? 1);
  let q = supabase
    .from("admin_audit_log")
    .select("*", { count: "estimated" })
    .order("occurred_at", { ascending: false })
    .range((page - 1) * 50, page * 50 - 1);
  if (opts.action) q = q.like("action", `${opts.action.replace(/[%_\\]/g, "")}%`);
  if (opts.entityId) q = q.eq("entity_id", opts.entityId);
  const { data, count, error } = await q;
  if (error) throw new Error(`listAudit failed: ${error.message}`);
  return { rows: (data ?? []) as AuditRow[], total: count ?? 0 };
}

export interface InviteRow {
  id: string;
  code_hint: string;
  label: string;
  max_uses: number;
  use_count: number;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export async function listInvites(): Promise<InviteRow[]> {
  const supabase = await createAdminRequestClient();
  const { data, error } = await supabase
    .from("invite_codes")
    .select("id, code_hint, label, max_uses, use_count, expires_at, revoked_at, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`listInvites failed: ${error.message}`);
  return (data ?? []) as InviteRow[];
}
