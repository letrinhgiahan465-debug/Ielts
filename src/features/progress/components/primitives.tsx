"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Minimal presentational pieces for the progress feature. Swap for the shared
 * design-system components (src/components/ui) when they land.
 */

const tones = {
  pink: "bg-pink",
  mint: "bg-mint",
  sky: "bg-sky",
  butter: "bg-butter",
  surface: "bg-surface",
} as const;
export type Tone = keyof typeof tones;

export function Card({
  title,
  icon,
  tone = "surface",
  className = "",
  children,
  headingId,
  action,
}: {
  title: string;
  icon?: string;
  tone?: Tone;
  className?: string;
  children: ReactNode;
  headingId: string;
  action?: ReactNode;
}) {
  return (
    <motion.section
      aria-labelledby={headingId}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={`relative rounded-card p-5 shadow-sticker ring-1 ring-ink/5 ${tones[tone]} ${className}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={headingId} className="flex items-center gap-2 font-heading text-lg font-extrabold">
          {icon ? <span aria-hidden="true">{icon}</span> : null}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

const barColors = {
  rose: "bg-rose",
  leaf: "bg-leaf",
  blue: "bg-blue",
  honey: "bg-honey",
  serenity: "bg-serenity",
} as const;
export type BarColor = keyof typeof barColors;

export function ProgressBar({
  value,
  max,
  label,
  color = "blue",
  size = "md",
}: {
  value: number;
  max: number;
  label: string;
  color?: BarColor;
  size?: "sm" | "md";
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className={`w-full overflow-hidden rounded-full bg-ink/10 ${size === "sm" ? "h-2" : "h-3"}`}
    >
      <motion.div
        className={`h-full rounded-full ${barColors[color]}`}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      />
    </div>
  );
}

export function Ring({
  fraction,
  size = 96,
  stroke = 10,
  color = "var(--color-blue)",
  label,
  children,
}: {
  fraction: number;
  size?: number;
  stroke?: number;
  color?: string;
  label: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const f = Math.min(1, Math.max(0, fraction));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - f) }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface/70 px-3 py-2">
      <dt className="text-xs font-semibold text-ink-muted">{label}</dt>
      <dd className="font-heading text-lg font-extrabold">{value}</dd>
    </div>
  );
}
