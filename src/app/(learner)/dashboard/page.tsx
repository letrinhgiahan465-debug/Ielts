import type { Metadata } from "next";
import { DashboardScreen } from "@/features/dashboard/dashboard-screen";
import { createTranslator, skillLabel } from "@/features/progress/i18n";
import { getLearnerOverview, requireLearner } from "@/server/learner/context";

export const metadata: Metadata = { title: "Home" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  await requireLearner("/dashboard");
  // sync = true: assigns today's quests and grants earned achievements first.
  const overview = await getLearnerOverview(true);
  if (!overview) return null;
  const t = createTranslator();

  return (
    <DashboardScreen
      learner={overview.summary}
      missions={overview.quests.map((q) => ({
        id: q.assignment.questCode,
        label: q.code
          ? t(`quest.${q.code}`, { target: q.target, ...(q.skill ? { skill: skillLabel(t, q.skill) } : {}) })
          : t("quest.unknown"),
        progress: Math.min(q.current, q.target),
        target: q.target,
        rewardXp: q.assignment.xpReward,
      }))}
      week={overview.week}
      calendar={overview.calendar.days}
      calendarTodayIndex={overview.calendar.todayIndex}
    />
  );
}
