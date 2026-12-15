"use client";

import type { AchievementStatus } from "@/domain/progress/achievements";
import type { ProgressDashboard } from "@/domain/progress/dashboard";

import type { Locale, Translate } from "../i18n";
import { ACHIEVEMENT_ICONS as ICONS } from "../achievement-icons";
import { Card, ProgressBar } from "./primitives";

const tierRing = { bronze: "ring-honey/60", silver: "ring-serenity/60", gold: "ring-honey" } as const;

function Badge({ s, locale, t }: { s: AchievementStatus; locale: Locale; t: Translate }) {
  const unlocked = s.unlockedAt !== null;
  const d = s.definition;
  return (
    <li className={`flex flex-col items-center rounded-2xl p-3 text-center ring-2 ${unlocked ? `bg-butter ${tierRing[d.tier]}` : "bg-sunken ring-ink/5"}`}>
      <span aria-hidden="true" className={`text-3xl ${unlocked ? "" : "opacity-40 grayscale"}`}>{ICONS[d.icon] ?? "🎖️"}</span>
      <p className="mt-1 font-heading text-sm font-extrabold">{d.title[locale]}</p>
      <p className="mt-0.5 text-xs text-ink-muted">{d.description[locale]}</p>
      <p className="sr-only">{unlocked ? t("achievements.unlocked") : t("achievements.locked")}</p>
      {!unlocked && (
        <div className="mt-2 w-full">
          <ProgressBar value={s.progress.current} max={s.progress.target} label={d.title[locale]} size="sm" />
          <p className="mt-0.5 text-[11px]">{t("achievements.progress", { current: s.progress.current, target: s.progress.target })}</p>
        </div>
      )}
    </li>
  );
}

export function AchievementsCard({ data, t, locale }: { data: ProgressDashboard; t: Translate; locale: Locale }) {
  const unlocked = data.achievements.filter((a) => a.unlockedAt).length;
  return (
    <Card
      title={t("achievements.title")}
      icon="🏅"
      headingId="achievements-heading"
      action={<span className="text-sm font-bold">{unlocked}/{data.achievements.length}</span>}
    >
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {data.achievements.map((s) => <Badge key={s.definition.code} s={s} locale={locale} t={t} />)}
      </ul>
    </Card>
  );
}

export function MilestonesCard({ data, t, locale }: { data: ProgressDashboard; t: Translate; locale: Locale }) {
  return (
    <Card title={t("milestones.title")} icon="🗺️" tone="sky" headingId="milestones-heading">
      <ol className="flex gap-3 overflow-x-auto pb-2">
        {data.milestones.map((m, i) => {
          const done = m.unlockedAt !== null;
          return (
            <li key={m.definition.code} className="flex min-w-36 flex-1 flex-col items-center text-center">
              <div className="flex w-full items-center">
                <span className={`h-1 flex-1 ${i === 0 ? "invisible" : done ? "bg-leaf" : "bg-ink/15"}`} />
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-2xl ring-4 ${done ? "bg-mint ring-leaf" : "bg-surface ring-ink/10"}`}
                  aria-hidden="true"
                >
                  {done ? ICONS[m.definition.icon] ?? "✓" : "🔒"}
                </span>
                <span className={`h-1 flex-1 ${i === data.milestones.length - 1 ? "invisible" : "bg-ink/15"}`} />
              </div>
              <p className="mt-2 text-sm font-bold">{m.definition.title[locale]}</p>
              <p className="text-xs text-ink-muted">
                {done
                  ? new Date(m.unlockedAt!).toLocaleDateString("en-GB", { timeZone: data.timeZone })
                  : t("achievements.progress", { current: m.progress.current, target: m.progress.target })}
              </p>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
