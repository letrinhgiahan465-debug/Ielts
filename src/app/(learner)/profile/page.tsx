import type { Metadata } from "next";
import { achievementStatuses } from "@/domain/progress/achievements";
import { learnerStatsFromSnapshot } from "@/domain/progress/stats";
import { toLocalDate } from "@/domain/progress/time";
import { ProfileScreen } from "@/features/profile/profile-screen";
import { achievementIcon } from "@/features/progress/achievement-icons";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOutAction } from "@/server/auth/actions";
import { deleteAccountAction, updateProfileAction } from "@/server/learner/actions";
import { getLearnerOverview, requireLearner } from "@/server/learner/context";
import { getAdminSupabaseClient } from "@/server/progress/supabase-clients";
import { createSupabaseProgressRepository } from "@/server/progress/supabase-repository";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const ctx = await requireLearner("/profile");
  const overview = await getLearnerOverview();
  if (!overview) return null;
  const repo = createSupabaseProgressRepository(await createSupabaseServerClient(), getAdminSupabaseClient());
  const definitions = await repo.listAchievementDefinitions();
  const today = toLocalDate(new Date(), overview.snapshot.timeZone);
  const statuses = achievementStatuses(definitions, learnerStatsFromSnapshot(overview.snapshot, today), overview.snapshot.achievements);
  // Most recent unlocks first, then the closest next ones; six badges in total.
  const unlocked = statuses.filter((s) => s.unlockedAt).sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""));
  const next = statuses.filter((s) => !s.unlockedAt).sort((a, b) => a.definition.sortOrder - b.definition.sortOrder);
  const achievements = [...unlocked, ...next].slice(0, 6).map((s) => ({
    code: s.definition.code,
    title: s.definition.title.en,
    description: s.definition.description.en,
    icon: achievementIcon(s.definition.icon),
    unlockedAt: s.unlockedAt,
  }));

  return (
    <ProfileScreen
      learner={overview.summary}
      achievements={achievements}
      settings={{
        displayName: ctx.displayName,
        email: ctx.email,
        minutes: ctx.dailyGoalMinutes,
        examType: ctx.examType,
        targetBand: ctx.targetBand,
        currentBand: ctx.currentBand,
        examDate: ctx.examDate,
        timeZone: ctx.timeZone,
        joinedAt: ctx.joinedAt,
        isStaff: ctx.role !== "learner",
      }}
      onSave={updateProfileAction}
      onSignOut={signOutAction}
      onDeleteAccount={deleteAccountAction}
    />
  );
}
