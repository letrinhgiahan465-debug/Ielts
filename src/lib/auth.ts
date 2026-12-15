import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * The verified signed-in user, or null. Uses getUser(), which validates the
 * token with Supabase Auth, never the unverified session cookie alone.
 * SHARED: the engine's requireUser() should replace this when merging.
 */
export async function getVerifiedUser() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, supabase };
}
