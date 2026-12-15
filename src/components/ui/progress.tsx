import { cn } from "@/lib/utils";

const fills = {
  rose: "bg-rose",
  leaf: "bg-leaf",
  blue: "bg-blue",
  honey: "bg-honey",
} as const;

type Fill = keyof typeof fills;

interface ProgressBarProps {
  value: number;
  max?: number;
  label: string;
  /** Hide the label visually but keep it for screen readers. */
  hideLabel?: boolean;
  fill?: Fill;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function ProgressBar({ value, max = 100, label, hideLabel = true, fill = "blue", size = "md", className }: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={className}>
      {!hideLabel && <div className="mb-1 text-sm font-semibold text-ink-muted">{label}</div>}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className={cn(
          "overflow-hidden rounded-full bg-sunken ring-1 ring-line ring-inset",
          size === "sm" && "h-2",
          size === "md" && "h-3",
          size === "lg" && "h-4",
        )}
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-500 ease-out", fills[fill])}
          style={{ width: `${pct}%` }}
        >
          {/* Glossy highlight keeps the bar feeling like candy, not a chart */}
          <div className="mx-1.5 mt-[3px] h-[3px] rounded-full bg-white/35" />
        </div>
      </div>
    </div>
  );
}

interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  label: string;
  fill?: Fill;
  children?: React.ReactNode;
  className?: string;
}

const strokeColour: Record<Fill, string> = {
  rose: "var(--rose)",
  leaf: "var(--leaf)",
  blue: "var(--blue)",
  honey: "var(--honey)",
};

export function ProgressRing({ value, max = 100, size = 120, stroke = 12, label, fill = "blue", children, className }: ProgressRingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn("relative inline-grid place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-sunken)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColour[fill]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
