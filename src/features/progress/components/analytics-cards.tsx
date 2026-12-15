"use client";

import type { ProgressDashboard } from "@/domain/progress/dashboard";

import { formatMinutes, skillLabel, type Translate } from "../i18n";
import { recommendationHref } from "../routes";
import { Card, ProgressBar, Stat } from "./primitives";

const pct = (x: number) => Math.round(x * 100);

export function RecommendationsCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  return (
    <Card title={t("recs.title")} icon="💡" tone="sky" headingId="recs-heading">
      <ul className="space-y-2.5">
        {data.recommendations.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface/80 p-3">
            <p className="text-sm">{t(r.key, r.params)}</p>
            <a
              href={recommendationHref(r.action)}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-accent px-4 text-sm font-bold text-on-accent hover:bg-accent-hover"
            >
              {t("rec.go")}
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function StudyTimeCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const s = data.analytics.studyTime;
  return (
    <Card title={t("time.title")} icon="⏰" tone="butter" headingId="time-heading">
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
        <Stat label={t("time.total")} value={formatMinutes(t, s.totalMinutes)} />
        <Stat label={t("time.last7")} value={formatMinutes(t, s.last7DaysMinutes)} />
        <Stat label={t("time.avg")} value={formatMinutes(t, s.averageMinutesPerActiveDay)} />
      </dl>
    </Card>
  );
}

const trendIcon = { up: "↗", down: "↘", flat: "→" } as const;

export function SkillsCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const { skills, exerciseAccuracy } = data.analytics;
  return (
    <Card title={t("skills.title")} icon="🎧" headingId="skills-heading">
      <ul className="space-y-3">
        {skills.map((s) => (
          <li key={s.skill}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-bold">{skillLabel(t, s.skill)}</span>
              {s.assessable ? (
                s.allTime.accuracy === null ? (
                  <span className="text-xs text-ink-muted">{t("skills.notEnough")}</span>
                ) : (
                  <span className="text-xs">
                    <strong>{pct(s.allTime.accuracy)}%</strong> · {t("skills.answers", { correct: s.allTime.correct, attempts: s.allTime.attempts })}
                    {s.trend ? (
                      <span className={`ml-1.5 font-bold ${s.trend === "down" ? "text-rose" : s.trend === "up" ? "text-leaf" : ""}`}>
                        <span aria-hidden="true">{trendIcon[s.trend]} </span>
                        {t(`skills.trend.${s.trend}`)}
                      </span>
                    ) : null}
                  </span>
                )
              ) : (
                <span className="text-xs">{t("skills.activityOnly", { count: s.activities, minutes: s.minutes })}</span>
              )}
            </div>
            {s.assessable ? (
              <ProgressBar
                value={s.allTime.accuracy === null ? 0 : pct(s.allTime.accuracy)}
                max={100}
                label={`${skillLabel(t, s.skill)} ${t("skills.accuracy")}`}
                color={s.allTime.accuracy !== null && s.allTime.accuracy < 0.7 ? "rose" : "leaf"}
                size="sm"
              />
            ) : (
              <p className="text-xs text-ink-muted">{t("skills.activityOnlyNote")}</p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-4 rounded-2xl bg-sunken px-3 py-2 text-sm">
        {t("skills.exercise")}:{" "}
        <strong>{exerciseAccuracy.accuracy === null ? t("skills.notEnough") : `${pct(exerciseAccuracy.accuracy)}%`}</strong>
      </p>
    </Card>
  );
}

export function VocabularyCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const v = data.analytics.vocabulary;
  const segments = [
    { key: "mastered", n: v.mastered, cls: "bg-leaf" },
    { key: "known", n: v.known, cls: "bg-serenity" },
    { key: "familiar", n: v.familiar, cls: "bg-blue" },
    { key: "learning", n: v.learning, cls: "bg-rose" },
  ] as const;
  return (
    <Card title={t("vocab.title")} icon="📚" tone="mint" headingId="vocab-heading">
      {v.tracked === 0 ? (
        <p className="text-sm text-ink-muted">{t("vocab.empty")}</p>
      ) : (
        <>
          <p className="mb-2 text-sm font-bold">{t("vocab.tracked", { n: v.tracked })}</p>
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-surface" role="img" aria-label={segments.map((s) => `${t(`vocab.${s.key}`)}: ${s.n}`).join(", ")}>
            {segments.map((s) => (s.n > 0 ? <div key={s.key} className={s.cls} style={{ width: `${(s.n / v.tracked) * 100}%` }} /> : null))}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-1.5 text-sm">
            {segments.map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span aria-hidden="true" className={`h-3 w-3 rounded ${s.cls}`} />
                {t(`vocab.${s.key}`)}: <strong>{s.n}</strong>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
            <span className="rounded-full bg-butter px-2.5 py-1">{t("vocab.due", { n: v.dueNow })}</span>
            <span className="rounded-full bg-pink px-2.5 py-1">{t("vocab.difficult", { n: v.difficult })}</span>
            {v.retention30.accuracy !== null ? (
              <span className="rounded-full bg-surface px-2.5 py-1">{t("vocab.retention", { pct: pct(v.retention30.accuracy) })}</span>
            ) : null}
          </div>
        </>
      )}
    </Card>
  );
}

export function CompletionCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const c = data.analytics.completion;
  return (
    <Card title={t("completion.title")} icon="🏁" headingId="completion-heading">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label={t("completion.listening")} value={String(c.listeningSections)} />
        <Stat label={t("completion.reading")} value={String(c.readingSections)} />
        <Stat label={t("completion.writing")} value={String(c.writingTasks)} />
        <Stat label={t("completion.speaking")} value={String(c.speakingAttempts)} />
        <Stat label={t("completion.exams")} value={String(c.examsCompleted)} />
      </dl>
      <p className="mt-3 text-xs text-ink-muted">{t("completion.note")}</p>
    </Card>
  );
}

export function WeakAreasCard({ data, t }: { data: ProgressDashboard; t: Translate }) {
  const weak = data.analytics.weakAreas;
  return (
    <Card title={t("weak.title")} icon="🩹" tone="pink" headingId="weak-heading">
      {weak.length === 0 ? (
        <p className="text-sm">{t("weak.none")}</p>
      ) : (
        <ul className="space-y-2.5">
          {weak.map((w) => (
            <li key={`${w.kind}:${w.skill}:${w.key}`} className="rounded-2xl bg-surface/80 p-3">
              <div className="mb-1 flex justify-between gap-2 text-sm">
                <span className="font-bold">
                  {w.kind === "skill" && w.skill ? skillLabel(t, w.skill) : w.key}
                  {w.kind === "tag" && w.skill ? <span className="ml-1 text-xs font-normal text-ink-muted">({skillLabel(t, w.skill)})</span> : null}
                </span>
                <span className="text-xs">{t("weak.row", { correct: w.correct, attempts: w.attempts, pct: pct(w.accuracy) })}</span>
              </div>
              <ProgressBar value={pct(w.accuracy)} max={100} label={w.key} color="rose" size="sm" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
