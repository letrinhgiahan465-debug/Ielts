import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-sunken text-ink-muted",
  pink: "bg-pink text-rose",
  mint: "bg-mint text-leaf",
  sky: "bg-sky text-blue",
  butter: "bg-butter text-honey",
  danger: "bg-danger-bg text-danger",
  outline: "border border-line-strong text-ink-muted",
} as const;

export type BadgeTone = keyof typeof tones;

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap [&_svg]:size-3.5",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
