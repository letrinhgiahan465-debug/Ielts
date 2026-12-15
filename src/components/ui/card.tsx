import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const tones = {
  plain: "bg-surface border-line",
  pink: "bg-pink border-transparent",
  mint: "bg-mint border-transparent",
  sky: "bg-sky border-transparent",
  butter: "bg-butter border-transparent",
  sunken: "bg-sunken border-transparent shadow-none",
} as const;

export type CardTone = keyof typeof tones;

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  /** Adds a hover lift for cards that are links or buttons. */
  interactive?: boolean;
}

export function Card({ tone = "plain", interactive, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card border p-5 shadow-sticker sm:p-6",
        tones[tone],
        interactive && "transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lift",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-4 flex items-start justify-between gap-3", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("font-heading text-lg font-extrabold text-ink", className)} {...props} />;
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-ink-muted", className)} {...props} />;
}
