import { useId, type ReactElement, cloneElement } from "react";
import { cn } from "@/lib/utils";

interface TooltipProps {
  label: string;
  side?: "top" | "right" | "bottom";
  /** A single focusable element (button or link). */
  children: ReactElement<{ "aria-describedby"?: string }>;
  className?: string;
}

/**
 * CSS-only tooltip. Shows on hover and on keyboard focus, and is linked to the
 * trigger with aria-describedby so screen readers announce it.
 * Never put essential information only in a tooltip: touch users cannot hover.
 */
export function Tooltip({ label, side = "top", children, className }: TooltipProps) {
  const id = useId();
  return (
    <span className={cn("group/tip relative inline-flex", className)}>
      {cloneElement(children, { "aria-describedby": id })}
      <span
        id={id}
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 hidden w-max max-w-56 rounded-chip bg-ink px-2.5 py-1.5 text-xs font-semibold text-ink-inverse shadow-lift",
          // display:none while hidden so off-screen tooltips never widen the page
          "group-hover/tip:block group-focus-within/tip:block group-hover/tip:animate-pop group-focus-within/tip:animate-pop",
          side === "top" && "bottom-full left-1/2 mb-2 -translate-x-1/2",
          side === "bottom" && "top-full left-1/2 mt-2 -translate-x-1/2",
          side === "right" && "top-1/2 left-full ml-3 -translate-y-1/2",
        )}
      >
        {label}
      </span>
    </span>
  );
}
