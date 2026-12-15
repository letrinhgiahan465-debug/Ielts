import { cn } from "@/lib/utils";

interface AvatarProps {
  initial: string;
  label: string;
  size?: "sm" | "md" | "lg";
  tone?: "pink" | "mint" | "sky" | "butter";
  className?: string;
}

const toneClass = { pink: "bg-pink text-rose", mint: "bg-mint text-leaf", sky: "bg-sky text-blue", butter: "bg-butter text-honey" };

export function Avatar({ initial, label, size = "md", tone = "sky", className }: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full border-2 border-surface font-heading font-black shadow-sticker",
        toneClass[tone],
        size === "sm" && "size-9 text-sm",
        size === "md" && "size-11 text-base",
        size === "lg" && "size-20 text-3xl",
        className,
      )}
    >
      {initial}
    </span>
  );
}
