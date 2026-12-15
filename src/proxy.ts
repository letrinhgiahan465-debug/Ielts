import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isGuestOnlyPath, isPublicPath } from "@/domain/auth/redirect";

/**
 * Runs before every page request:
 *  1. Refreshes the Supabase session cookie (Server Components cannot write
 *     cookies, so without this sessions would expire after about an hour).
 *  2. Sends signed-out visitors to /login?next=... for every non-public page.
 *  3. Sends signed-in users away from login and register.
 * Pages still check the user themselves (and the database checks RLS); this
 * is the first line, not the only one.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getUser() validates the token with Supabase Auth and refreshes it when needed.
  const { data } = await supabase.auth.getUser();
  const signedIn = Boolean(data.user);
  const { pathname, search } = request.nextUrl;

  const redirectTo = (path: string) => {
    const target = NextResponse.redirect(new URL(path, request.url));
    for (const c of response.cookies.getAll()) target.cookies.set(c);
    return target;
  };

  if (!signedIn && !isPublicPath(pathname)) {
    return redirectTo(`/login?next=${encodeURIComponent(`${pathname}${search}`)}`);
  }
  if (signedIn && isGuestOnlyPath(pathname)) return redirectTo("/dashboard");
  return response;
}

export const config = {
  // Everything except static files, images and public assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|json|txt|woff2?)$).*)"],
};
