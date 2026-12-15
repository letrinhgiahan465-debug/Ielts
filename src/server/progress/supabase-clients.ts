import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** The signed-in learner's client (RLS applies). Shared app helper. */
export async function createUserSupabaseClient(): Promise<SupabaseClient> {
  return createSupabaseServerClient();
}

let admin: SupabaseClient | null = null;

/** Service-role client. Bypasses RLS: use only for the reward functions. */
export function getAdminSupabaseClient(): SupabaseClient {
  admin ??= createSupabaseAdminClient();
  return admin;
}
