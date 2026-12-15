"use client";

import { Check } from "lucide-react";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Choice<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
}

interface ChoiceGroupProps<T extends string> {
  label: string;
  choices: Choice<T>[];
  value: T | null;
  onChange: (value: T) => void;
  columns?: 1 | 2 | 3;
}

/**
 * Large selectable cards that behave as a radio group: arrow keys move the
 * selection, Tab leaves the group. Used in onboarding and settings.
 */
export function ChoiceGroup<T extends string>({ label, choices, value, onChange, columns = 2 }: ChoiceGroupProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: KeyboardEvent, index: number) {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    const step = keys[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = (index + step + choices.length) % choices.length;
    const choice = choices[next];
    if (!choice) return;
    onChange(choice.value);
    refs.current[next]?.focus();
  }

  const activeIndex = Math.max(0, choices.findIndex((c) => c.value === value));

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("grid gap-3", columns === 2 && "sm:grid-cols-2", columns === 3 && "sm:grid-cols-3")}
    >
      {choices.map((choice, index) => {
        const selected = choice.value === value;
        return (
          <button
            key={choice.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={index === activeIndex ? 0 : -1}
            onClick={() => onChange(choice.value)}
            onKeyDown={(e) => onKeyDown(e, index)}
            className={cn(
              "relative flex min-h-16 items-center gap-3 rounded-card border-2 bg-surface p-4 text-left transition-all",
              selected
                ? "border-blue bg-sky shadow-[inset_0_-3px_0_var(--blue)]"
                : "border-line shadow-[inset_0_-3px_0_var(--line)] hover:border-line-strong",
            )}
          >
            {choice.icon && <span className="grid size-11 shrink-0 place-items-center rounded-control bg-surface text-2xl">{choice.icon}</span>}
            <span className="min-w-0 flex-1">
              <span className="block font-heading font-extrabold text-ink">{choice.label}</span>
              {choice.description && <span className="block text-sm text-ink-muted">{choice.description}</span>}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border-2",
                selected ? "border-blue bg-blue text-ink-inverse" : "border-line-strong",
              )}
            >
              {selected && <Check className="size-4" strokeWidth={3} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
