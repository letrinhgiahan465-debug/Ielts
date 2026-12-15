"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

interface TabsProps<T extends string> {
  label: string;
  tabs: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Pill-style tab list following the WAI-ARIA tabs pattern. Panels should use
 * role="tabpanel" with aria-labelledby={tabId(value)}.
 */
export function Tabs<T extends string>({ label, tabs, value, onChange, className }: TabsProps<T>) {
  const baseId = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: KeyboardEvent, index: number) {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + tabs.length) % tabs.length;
    const tab = tabs[next];
    if (!tab) return;
    onChange(tab.value);
    refs.current[next]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-sunken p-1", className)}>
      {tabs.map((tab, index) => {
        const selected = tab.value === value;
        return (
          <button
            key={tab.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            id={`${baseId}-${tab.value}`}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 font-heading text-sm font-bold whitespace-nowrap transition-colors",
              selected ? "bg-surface text-ink shadow-sticker" : "text-ink-muted hover:text-ink",
            )}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className={cn("rounded-full px-1.5 text-xs", selected ? "bg-pink text-rose" : "bg-surface/60")}>{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
