import type { MasteryLevel } from "@/domain/srs";
import type { BadgeTone } from "@/components/ui/badge";

export const MASTERY_LABEL: Record<MasteryLevel, { text: string; tone: BadgeTone }> = {
  not_started: { text: "Not started", tone: "neutral" },
  learning: { text: "Learning", tone: "butter" },
  familiar: { text: "Familiar", tone: "sky" },
  known: { text: "Known", tone: "mint" },
  mastered: { text: "Mastered", tone: "mint" },
};

/** "in 10 min", "in 3 days" for the rating buttons. */
export function formatInterval(minutes: number): string {
  if (minutes < 60) return `${Math.max(1, minutes)} min`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h`;
  const days = Math.round(minutes / (24 * 60));
  if (days < 31) return `${days} day${days === 1 ? "" : "s"}`;
  const months = Math.round(days / 30);
  return months < 12 ? `${months} mo` : `${(days / 365).toFixed(1)} yr`;
}
