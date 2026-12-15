"use client";

import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { WritingVisual } from "@/domain/writing/schema";

const COLORS = ["#3F5B91", "#C2566F", "#3E7D52", "#B07A1E", "#6A5AA8"];
const DASHES = ["0", "6 4", "2 3", "8 3 2 3", "1 0"];

/** Task 1 chart drawn from data, with the same numbers as a table for screen readers and checking. */
export function VisualChart({ visual }: { visual: WritingVisual }) {
  const rows = visual.categories.map((c, i) => Object.fromEntries([["label", c], ...visual.series.map((s) => [s.name, s.values[i] ?? 0])]));
  const axis = { tickLine: false, fontSize: 12, stroke: "var(--ink-muted)" } as const;
  return (
    <figure className="rounded-card border border-line bg-surface p-4">
      <figcaption className="font-heading text-sm font-extrabold">{visual.title}</figcaption>
      <p className="text-xs text-ink-muted">{visual.unit}</p>
      <div className="mt-3 h-64" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          {visual.kind === "line" ? (
            <LineChart data={rows} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="var(--line)" />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} />
              <Tooltip contentStyle={{ borderRadius: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {visual.series.map((s, i) => (
                <Line key={s.name} dataKey={s.name} stroke={COLORS[i % COLORS.length]} strokeWidth={2.5} strokeDasharray={DASHES[i % DASHES.length]} dot={{ r: 3 }} isAnimationActive={false} />
              ))}
            </LineChart>
          ) : (
            <BarChart data={rows} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} />
              <Tooltip contentStyle={{ borderRadius: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {visual.series.map((s, i) => (
                <Bar key={s.name} dataKey={s.name} fill={COLORS[i % COLORS.length]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-bold text-blue">Show the data as a table</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-sm tabular-nums">
            <thead><tr><th className="py-1 pr-3" scope="col"><span className="sr-only">Series</span></th>{visual.categories.map((c) => <th key={c} scope="col" className="py-1 pr-3">{c}</th>)}</tr></thead>
            <tbody>
              {visual.series.map((s) => (
                <tr key={s.name} className="border-t border-line"><th scope="row" className="py-1 pr-3">{s.name}</th>{s.values.map((v, i) => <td key={i} className="py-1 pr-3">{v}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {visual.note && <p className="mt-2 text-xs text-ink-muted">{visual.note}</p>}
    </figure>
  );
}
