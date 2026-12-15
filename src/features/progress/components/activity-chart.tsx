"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { ProgressDashboard } from "@/domain/progress/dashboard";

import type { Locale, Translate } from "../i18n";
import { Card } from "./primitives";

type Range = "week" | "weeks";

function shortDate(date: string, locale: Locale, weekday: boolean) {
  const d = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    ...(weekday ? { weekday: "short" } : { day: "numeric", month: "numeric" }),
  }).format(d);
}

export function ActivityCard({ data, t, locale }: { data: ProgressDashboard; t: Translate; locale: Locale }) {
  const [range, setRange] = useState<Range>("week");
  const rows =
    range === "week"
      ? data.analytics.last7Days.map((d) => ({ label: shortDate(d.date, locale, true), xp: d.xp, minutes: d.minutes }))
      : data.analytics.last8Weeks.map((w) => ({ label: shortDate(w.weekStart, locale, false), xp: w.xp, minutes: w.minutes }));
  const empty = rows.every((r) => r.xp === 0 && r.minutes === 0);

  const toggle = (
    <div role="group" aria-label={t("activity.title")} className="flex rounded-full bg-sunken p-1 text-xs font-bold">
      {(["week", "weeks"] as const).map((r) => (
        <button
          key={r}
          type="button"
          aria-pressed={range === r}
          onClick={() => setRange(r)}
          className={`min-h-9 rounded-full px-3 ${range === r ? "bg-blue text-ink-inverse" : ""}`}
        >
          {t(r === "week" ? "activity.week" : "activity.weeks")}
        </button>
      ))}
    </div>
  );

  return (
    <Card title={t("activity.title")} icon="📈" headingId="activity-heading" action={toggle}>
      {empty ? (
        <p className="py-10 text-center text-sm text-ink-muted">{t("activity.empty")}</p>
      ) : (
        <div className="h-56" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="var(--ink-muted)" />
              <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="var(--ink-muted)" allowDecimals={false} />
              <Tooltip cursor={{ fill: "var(--sky)", opacity: 0.6 }} contentStyle={{ borderRadius: 12, border: "none" }} />
              <Bar dataKey="xp" name={t("activity.xp")} fill="var(--color-serenity)" radius={[8, 8, 0, 0]} />
              <Bar dataKey="minutes" name={t("activity.minutes")} fill="var(--color-rose)" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {/* Accessible equivalent of the chart */}
      <table className="sr-only">
        <caption>{t("activity.title")}</caption>
        <thead>
          <tr>
            <th scope="col">{range === "week" ? t("activity.week") : t("activity.weeks")}</th>
            <th scope="col">{t("activity.xp")}</th>
            <th scope="col">{t("activity.minutes")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{r.xp}</td>
              <td>{r.minutes}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!empty && (
        <div className="mt-2 flex gap-4 text-xs font-semibold" aria-hidden="true">
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-serenity" />{t("activity.xp")}</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-rose" />{t("activity.minutes")}</span>
        </div>
      )}
    </Card>
  );
}
