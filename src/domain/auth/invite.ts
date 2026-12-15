/** Invite codes look like ABCD-EFGH-JKLM; case, spaces and dashes are ignored. Mirrors normalize_invite_code() in SQL. */
export function normalizeInviteCode(raw: string): string {
  return raw.replace(/[^a-z0-9]/gi, "").toUpperCase();
}
