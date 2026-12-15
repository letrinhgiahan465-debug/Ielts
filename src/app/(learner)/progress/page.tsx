import { redirect } from "next/navigation";

import { ProgressDashboard } from "@/features/progress/components/progress-dashboard";
import { getProgressDashboard } from "@/server/progress/get-progress-dashboard";
import { createUserSupabaseClient, getAdminSupabaseClient } from "@/server/progress/supabase-clients";
import { createSupabaseProgressRepository } from "@/server/progress/supabase-repository";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const userClient = await createUserSupabaseClient();
  // getUser() verifies the session with Supabase Auth; never trust a client-sent user id.
  const { data, error } = await userClient.auth.getUser();
  if (error || !data.user) redirect("/login?next=/progress");

  const repo = createSupabaseProgressRepository(userClient, getAdminSupabaseClient());
  const dashboard = await getProgressDashboard(repo, data.user.id);
  return <ProgressDashboard data={dashboard} />;
}
