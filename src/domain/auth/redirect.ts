/**
 * Only same-site paths are allowed after sign-in, so a crafted ?next= link
 * cannot send learners to another website (open redirect).
 */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n\t]/.test(next) || next.length > 300) return fallback;
  try {
    const url = new URL(next, "http://shino.local");
    if (url.origin !== "http://shino.local") return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

/** Pages a signed-out visitor may open. Everything else needs a session. */
export const PUBLIC_PATHS = ["/", "/login", "/register", "/forgot-password", "/auth/callback", "/legal"] as const;

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || (p !== "/" && pathname.startsWith(`${p}/`)));
}

/** Pages a signed-in user has no reason to see. */
export function isGuestOnlyPath(pathname: string): boolean {
  return pathname === "/" || pathname === "/login" || pathname === "/register" || pathname === "/forgot-password";
}
