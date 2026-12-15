/** One result shape for every server action, so each screen handles loading, error and success the same way. */
export type ErrorCode =
  | "unauthenticated" | "not_found" | "locked" | "attempt_finished" | "invalid_response" | "incomplete"
  | "no_check" | "rate_limited" | "invalid_input" | "unexpected";

export type Result<T> = { ok: true; data: T } | { ok: false; error: { code: ErrorCode; message: string } };

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = <T = never>(code: ErrorCode, message: string): Result<T> => ({ ok: false, error: { code, message } });

const KNOWN: ReadonlySet<string> = new Set([
  "unauthenticated", "not_found", "locked", "attempt_finished", "invalid_response", "incomplete", "no_check", "rate_limited",
]);

/** Maps a PostgREST error (engine errors carry their code in `details`) to a typed error. */
export function fromDbError(err: { message?: string; details?: string | null; code?: string } | null | undefined): Result<never> {
  const detail = err?.details ?? "";
  if (KNOWN.has(detail)) return fail(detail as ErrorCode, err?.message ?? detail);
  if (err?.code === "42501" || err?.code === "PGRST301") return fail("unauthenticated", "Please sign in again");
  return fail("unexpected", "Something went wrong. Please try again.");
}
