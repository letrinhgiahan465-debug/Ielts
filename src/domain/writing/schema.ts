import { z } from "zod";

/** Writing content, AI feedback and API shapes. Mirrors supabase/migrations/20261216130000_writing.sql. */

/** Same rule as public.writing_word_count: whitespace-separated tokens. */
export function countWords(text: string): number {
  const t = text.trim();
  return t === "" ? 0 : t.split(/\s+/).length;
}

/** IELTS rounding of the mean of four criteria: to the nearest half band, .25 and .75 rounding up. */
export function meanBand(bands: readonly number[]): number {
  const mean = bands.reduce((s, b) => s + b, 0) / bands.length;
  return Math.floor(mean * 2 + 0.5) / 2;
}

export const MIN_WORDS_TO_MARK = 50;
export const MAX_ESSAY_CHARS = 8000;

// ---------------------------------------------------------------------
// Task 1 visuals (data, rendered as a chart and given to the AI as a table)
// ---------------------------------------------------------------------

export const visualSchema = z.object({
  kind: z.enum(["line", "bar"]),
  title: z.string().min(1).max(200),
  unit: z.string().min(1).max(40),
  categories: z.array(z.string().min(1).max(40)).min(2).max(12),
  series: z.array(z.object({ name: z.string().min(1).max(40), values: z.array(z.number()) })).min(1).max(5),
  note: z.string().max(200).optional(),
});
export type WritingVisual = z.infer<typeof visualSchema>;

export interface WritingPromptDefinition {
  slug: string;
  task: 1 | 2;
  title: string;
  topic: string;
  prompt: string;
  visual?: WritingVisual;
  suggestedMinutes: number;
  position: number;
}

export function minWordsFor(task: 1 | 2): 150 | 250 {
  return task === 1 ? 150 : 250;
}

/** Plain-text table of a visual, for the AI and for screen readers. */
export function visualAsTable(v: WritingVisual): string {
  const header = ["", ...v.categories].join(" | ");
  const rows = v.series.map((s) => [s.name, ...s.values.map((n) => String(n))].join(" | "));
  return [`${v.title} (${v.unit})`, header, ...rows].join("\n");
}

export function validateWritingPrompt(p: WritingPromptDefinition): string[] {
  const problems: string[] = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) problems.push(`${p.slug}: slug must be kebab-case`);
  if (p.prompt.length < 20 || p.prompt.length > 2000) problems.push(`${p.slug}: prompt length`);
  if ((p.task === 1) !== (p.visual !== undefined)) problems.push(`${p.slug}: only Task 1 has a visual`);
  if (p.visual) {
    const r = visualSchema.safeParse(p.visual);
    if (!r.success) problems.push(`${p.slug}: ${r.error.issues[0]?.message}`);
    for (const s of p.visual.series) {
      if (s.values.length !== p.visual.categories.length) problems.push(`${p.slug}: series ${s.name} length`);
    }
  }
  if (p.suggestedMinutes < 10 || p.suggestedMinutes > 60) problems.push(`${p.slug}: suggested minutes`);
  return problems;
}

// ---------------------------------------------------------------------
// AI feedback
// ---------------------------------------------------------------------

export const CRITERIA = ["task", "coherence", "lexical", "grammar"] as const;
export type Criterion = (typeof CRITERIA)[number];

export function criterionLabel(c: Criterion, task: 1 | 2): string {
  switch (c) {
    case "task": return task === 1 ? "Task Achievement" : "Task Response";
    case "coherence": return "Coherence and Cohesion";
    case "lexical": return "Lexical Resource";
    case "grammar": return "Grammatical Range and Accuracy";
  }
}

const criterionOut = z.object({
  band: z.number().describe("Whole band from 0 to 9 for this criterion"),
  summary: z.string().describe("One or two sentences explaining the band"),
  strengths: z.array(z.string()).describe("Up to 3 specific strengths"),
  improvements: z.array(z.string()).describe("Up to 3 specific, actionable improvements"),
});

/** The shape the model is asked to return (structured output). */
export const aiFeedbackSchema = z.object({
  task: criterionOut,
  coherence: criterionOut,
  lexical: criterionOut,
  grammar: criterionOut,
  overall_comment: z.string().describe("Two to four sentences on the response as a whole"),
  corrections: z.array(z.object({
    original: z.string().describe("An exact quotation from the essay"),
    improved: z.string().describe("A corrected or more natural version"),
    reason: z.string().describe("A short explanation"),
  })).describe("Up to 8 of the most useful corrections"),
  next_steps: z.array(z.string()).describe("Up to 3 priorities to move towards the learner's target band"),
  off_topic: z.boolean().describe("True if the response does not address the task"),
});
export type AiFeedback = z.infer<typeof aiFeedbackSchema>;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Clamps bands to whole numbers 0-9 and trims lists and text to the stored limits. */
export function normaliseFeedback(f: AiFeedback): AiFeedback {
  const crit = (c: AiFeedback["task"]) => ({
    band: Math.min(9, Math.max(0, Math.round(Number.isFinite(c.band) ? c.band : 0))),
    summary: clip(c.summary, 600),
    strengths: c.strengths.slice(0, 3).map((s) => clip(s, 400)),
    improvements: c.improvements.slice(0, 3).map((s) => clip(s, 400)),
  });
  return {
    task: crit(f.task),
    coherence: crit(f.coherence),
    lexical: crit(f.lexical),
    grammar: crit(f.grammar),
    overall_comment: clip(f.overall_comment, 1200),
    corrections: f.corrections.slice(0, 8).map((c) => ({ original: clip(c.original, 400), improved: clip(c.improved, 400), reason: clip(c.reason, 300) })),
    next_steps: f.next_steps.slice(0, 3).map((s) => clip(s, 400)),
    off_topic: f.off_topic,
  };
}

/** Stored feedback, read back from the database. */
export const storedFeedbackSchema = aiFeedbackSchema;
