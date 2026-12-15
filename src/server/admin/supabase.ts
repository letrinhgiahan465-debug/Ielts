import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Supabase client acting as the signed-in user, so RLS and the role checks
 * inside the admin database functions apply to every call. The admin area
 * never uses the service-role key.
 */
export async function createAdminRequestClient(): Promise<SupabaseClient> {
  return createSupabaseServerClient();
}
