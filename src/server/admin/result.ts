/**
 * One result shape for every admin action, so every screen can show
 * success, field errors and general errors the same way.
 */
import type { ZodError } from "zod";
import { ADMIN_ERROR_MESSAGES } from "@/features/admin/i18n/errors";

export type ActionError = {
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
};
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ActionError };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (code: string, message?: string, fieldErrors?: Record<string, string>): ActionResult<never> => ({
  ok: false,
  error: { code, message: message ?? ADMIN_ERROR_MESSAGES[code] ?? ADMIN_ERROR_MESSAGES.unknown!, fieldErrors },
});

/** First message per field path, e.g. { "examples.0.zh": "..." }. */
export function zodFail(error: ZodError, prefix = ""): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = [prefix, ...issue.path.map(String)].filter(Boolean).join(".");
    fieldErrors[key] ??= issue.message;
  }
  return fail("validation", undefined, fieldErrors);
}

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

/**
 * Maps database errors to safe, translated messages. Admin function errors
 * carry a stable code in DETAIL (see admin_error / engine_error). Constraint
 * errors get a generic message; raw SQL text is never shown.
 */
export function dbFail(err: PostgrestLikeError | null | undefined): ActionResult<never> {
  if (!err) return fail("unknown");
  if (err.code === "P0001" && err.details && /^[a-z_]+$/.test(err.details)) {
    return fail(err.details, ADMIN_ERROR_MESSAGES[err.details] ?? err.message);
  }
  switch (err.code) {
    case "42501":
      return fail("forbidden");
    case "23505":
      return fail("duplicate");
    case "23503":
      return fail("in_use");
    case "23514":
    case "23502":
    case "22P02":
      return fail("constraint");
    case "PGRST301":
    case "PGRST302":
      return fail("unauthenticated");
    default:
      console.error("[admin] unexpected database error", { code: err.code, message: err.message });
      return fail("unknown");
  }
}
