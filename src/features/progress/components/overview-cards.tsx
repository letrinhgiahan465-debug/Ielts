"use client";

import type { ProgressDashboard } from "@/domain/progress/dashboard";
import { addDays, dateRange } from "@/domain/progress/time";

import type { Translate } from "../i18n";
import { Card, ProgressBar, Ring } from "./primitives";

export function LevelCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const { level } = data;
  return (
    <Card title={t("level.title")} icon="🌸" tone="pink" headingId="level-heading">
      <div className="flex items-center gap-4">
        <Ring fraction={level.fraction} color="var(--color-rose)" label={`${t("level.title")} ${level.level}`}>
          <span className="text-xs font-bold text-ink-muted">Lv</span>
          <span className="font-heading text-3xl leading-none font-black">{level.level}</span>
        </Ring>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-heading text-2xl font-black">
            {data.totalXp.toLocaleString()} <span className="text-base font-bold text-ink-muted">XP</span>
          </p>
          {level.isMaxLevel ? (
            <p className="text-sm font-semibold">{t("level.max")}</p>
          ) : (
            <>
              <ProgressBar value={level.xpIntoLevel} max={level.xpForNextLevel} label={t("level.title")} color="rose" />
              <p className="text-sm">{t("level.toNext", { xp: level.xpForNextLevel - level.xpIntoLevel, level: level.level + 1 })}</p>
            </>
          )}
          <p className="text-xs text-ink-muted">{t("level.hint")}</p>
        </div>
      </div>
    </Card>
  );
}

export function StreakCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const { streak, last28Days } = data.analytics;
  const byDate = new Map(last28Days.map((d) => [d.date, d]));
  // Rolling 4-week calendar, oldest first, ending today.
  const start = addDays(data.today, -27);
  const days = dateRange(start, data.today);
  const status = streak.activeToday ? t("streak.doneToday") : streak.atRisk ? t("streak.atRisk") : t("streak.none");

  return (
    <Card title={t("streak.title")} icon="🔥" tone="butter" headingId="streak-heading">
      <div className="flex items-end gap-3">
        <p className="font-heading text-4xl leading-none font-black">{t("streak.days", { days: streak.current })}</p>
      </div>
      <p className="mt-1 text-sm text-ink-muted">{t("streak.longest", { days: streak.longest })}</p>
      <p className={`mt-2 rounded-xl px-3 py-1.5 text-sm font-bold ${streak.atRisk ? "bg-pink" : "bg-surface/70"}`}>{status}</p>
      <div className="mt-3">
        <p className="sr-only">{t("streak.calendar")}</p>
        <ol className="grid grid-cols-7 gap-1.5" aria-label={t("streak.calendar")}>
          {days.map((d) => {
            const day = byDate.get(d);
            const active = (day?.activities ?? 0) > 0;
            const goal = day?.goalMet ?? false;
            return (
              <li
                key={d}
                title={`${d}: ${day?.xp ?? 0} XP`}
                aria-label={`${d}: ${day?.xp ?? 0} XP`}
                className={`aspect-square rounded-md ${goal ? "bg-rose" : active ? "bg-rose-quartz" : "bg-surface/70"} ${d === data.today ? "ring-2 ring-ink/60" : ""}`}
              />
            );
          })}
        </ol>
      </div>
    </Card>
  );
}

export function DailyGoalCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const { todayLearningXp, dailyGoalXp } = data.analytics;
  const met = todayLearningXp >= dailyGoalXp;
  return (
    <Card title={t("goal.title")} icon="🎯" tone="mint" headingId="goal-heading">
      <div className="flex items-center gap-4">
        <Ring fraction={todayLearningXp / dailyGoalXp} color="var(--color-leaf)" label={t("goal.progress", { xp: todayLearningXp, goal: dailyGoalXp })}>
          <span className="font-heading text-xl font-black">{Math.min(100, Math.round((todayLearningXp / dailyGoalXp) * 100))}%</span>
        </Ring>
        <div className="space-y-1">
          <p className="font-heading text-xl font-black">{t("goal.progress", { xp: todayLearningXp, goal: dailyGoalXp })}</p>
          {met ? <p className="text-sm font-bold">{t("goal.met")}</p> : null}
          <p className="text-xs text-ink-muted">{t("goal.note")}</p>
        </div>
      </div>
    </Card>
  );
}

export function QuestsCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  return (
    <Card title={t("quests.title")} icon="📜" headingId="quests-heading">
      {data.quests.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("quests.empty")}</p>
      ) : (
        <ul className="space-y-3">
          {data.quests.map((q) => {
            const label = q.code
              ? t(`quest.${q.code}`, { target: q.target, ...(q.skill ? { skill: q.skill } : {}) })
              : t("quest.unknown");
            return (
              <li key={q.assignment.questCode} className={`rounded-2xl p-3 ${q.completed ? "bg-mint" : "bg-sunken"}`}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-sm font-bold">
                  <span>
                    <span aria-hidden="true">{q.completed ? "✅ " : "⬜ "}</span>
                    {label}
                  </span>
                  <span className="shrink-0 rounded-full bg-butter px-2 py-0.5 text-xs">
                    {q.completed ? t("quests.done") : t("quests.reward", { xp: q.assignment.xpReward })}
                  </span>
                </div>
                <ProgressBar value={q.current} max={q.target} label={label} color={q.completed ? "leaf" : "blue"} size="sm" />
                <p className="mt-1 text-right text-xs text-ink-muted">
                  {q.current}/{q.target}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
