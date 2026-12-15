/** Labels shared by the reading screens. */
export const SOURCE_LABEL: Record<string, string> = {
  original: "Shino original practice",
  simulated_exam: "Shino simulated test",
};

export const ESTIMATE_NOTE =
  "Band estimates use the commonly published Academic Reading conversion table. Short sets are scaled to 40 questions, so treat them as a rough guide, not an official IELTS score.";

export function minutes(seconds: number): string {
  return `${Math.round(seconds / 60)} min`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
