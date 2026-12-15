"use client";

import { cn } from "@/lib/utils";

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  className?: string;
}

/** On/off toggle with a visible label. The whole row is the click target. */
export function Switch({ checked, onCheckedChange, label, description, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn("flex min-h-11 w-full items-center justify-between gap-4 rounded-control text-left", className)}
    >
      <span>
        <span className="block font-semibold text-ink">{label}</span>
        {description && <span className="block text-sm text-ink-muted">{description}</span>}
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full border-2 transition-colors",
          checked ? "border-leaf bg-leaf" : "border-line-strong bg-sunken",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow-sticker transition-transform duration-200 ease-[var(--ease-bounce)]",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}
