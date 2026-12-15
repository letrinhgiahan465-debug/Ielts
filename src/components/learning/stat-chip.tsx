import { Flame, Gem, Star } from "lucide-react";
import { cn } from "@/lib/utils";

const kinds = {
  streak: { icon: Flame, cls: "bg-butter text-honey", unit: "day streak" },
  xp: { icon: Star, cls: "bg-sky text-blue", unit: "XP" },
  reviews: { icon: Gem, cls: "bg-pink text-rose", unit: "words to review" },
} as const;

interface StatChipProps {
  kind: keyof typeof kinds;
  value: number;
  compact?: boolean;
  className?: string;
}

/** Small counter used in the top bar and sidebar: streak, XP, due reviews. */
export function StatChip({ kind, value, compact, className }: StatChipProps) {
  const { icon: Icon, cls, unit } = kinds[kind];
  return (
    <span
      className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3 font-heading text-sm font-extrabold tabular-nums", cls, className)}
      aria-label={`${value.toLocaleString("en-GB")} ${unit}`}
    >
      <Icon className="size-4" aria-hidden="true" fill="currentColor" fillOpacity={0.25} />
      <span aria-hidden="true">
        {value.toLocaleString("en-GB")}
        {!compact && kind === "xp" && " XP"}
      </span>
    </span>
  );
}
