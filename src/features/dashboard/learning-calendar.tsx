import { cn } from "@/lib/utils";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function level(minutes: number): string {
  if (minutes === 0) return "bg-sunken";
  if (minutes < 15) return "bg-sky";
  if (minutes < 30) return "bg-[color-mix(in_srgb,var(--serenity)_55%,var(--sky))]";
  return "bg-serenity";
}

/** Five-week activity grid. Each cell has a text label for screen readers. */
export function LearningCalendar({ days, todayIndex }: { days: number[]; todayIndex: number }) {
  return (
    <div className="max-w-md">
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {weekdays.map((d) => (
          <span key={d} className="text-center text-xs font-bold text-ink-muted">{d}</span>
        ))}
        {days.map((minutes, i) => {
          const future = i > todayIndex;
          return (
            <span
              key={i}
              role="img"
              aria-label={future ? "Future day" : minutes ? `${minutes} min` : "No study"}
              className={cn(
                "aspect-square rounded-[8px] sm:rounded-chip",
                future ? "border border-dashed border-line" : level(minutes),
                i === todayIndex && "ring-2 ring-blue ring-offset-2 ring-offset-surface",
              )}
            />
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs font-semibold text-ink-muted">
        Less
        {[0, 10, 20, 40].map((m) => (
          <span key={m} className={cn("size-3.5 rounded", level(m))} aria-hidden="true" />
        ))}
        More
      </div>
    </div>
  );
}
