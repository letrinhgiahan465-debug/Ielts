import { z } from "zod";

/**
 * Reading content and API shapes. The database guard in
 * supabase/migrations/20261216100000_reading.sql enforces the same rules, so a
 * test that passes here is also accepted by Postgres.
 */

export const QUESTION_TYPES = ["tfng", "ynng", "mcq", "matching", "completion"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  tfng: "True / False / Not Given",
  ynng: "Yes / No / Not Given",
  mcq: "Multiple choice",
  matching: "Matching",
  completion: "Completion",
};

const key = z.string().regex(/^[a-z0-9-]{1,40}$/);
const option = z.object({ id: z.string().min(1).max(8), text: z.string().min(1).max(300) });
export type ReadingOption = z.infer<typeof option>;

export const readingQuestionSchema = z.object({
  key,
  number: z.number().int().min(1).max(40),
  prompt: z.string().min(1).max(600),
  options: z.array(option).min(2).max(10).optional(),
});
export type ReadingQuestion = z.infer<typeof readingQuestionSchema>;

export const readingGroupSchema = z.object({
  key,
  passage: key,
  type: z.enum(QUESTION_TYPES),
  instructions: z.string().min(1).max(600),
  options: z.array(option).min(2).max(12).optional(),
  word_limit: z.number().int().min(1).max(5).optional(),
  questions: z.array(readingQuestionSchema).min(1).max(14),
});
export type ReadingGroup = z.infer<typeof readingGroupSchema>;

export const readingPassageSchema = z.object({
  key,
  title: z.string().min(1).max(200),
  paragraphs: z.array(z.object({ label: z.string().max(4).nullable(), text: z.string().min(1).max(3000) })).min(1).max(20),
});
export type ReadingPassage = z.infer<typeof readingPassageSchema>;

export const readingBodySchema = z
  .object({
    passages: z.array(readingPassageSchema).min(1).max(3),
    groups: z.array(readingGroupSchema).min(1),
  })
  .superRefine((body, ctx) => {
    const passages = new Set(body.passages.map((p) => p.key));
    const keys = new Set<string>();
    let expected = body.groups[0]?.questions[0]?.number ?? 1;
    for (const g of body.groups) {
      if (!passages.has(g.passage)) ctx.addIssue({ code: "custom", message: `group ${g.key}: unknown passage ${g.passage}` });
      if (g.type === "completion" && !g.word_limit) ctx.addIssue({ code: "custom", message: `group ${g.key}: completion needs word_limit` });
      if (g.type === "matching" && !g.options) ctx.addIssue({ code: "custom", message: `group ${g.key}: matching needs options` });
      for (const q of g.questions) {
        if (keys.has(q.key)) ctx.addIssue({ code: "custom", message: `duplicate question key ${q.key}` });
        keys.add(q.key);
        if (q.number !== expected) ctx.addIssue({ code: "custom", message: `question ${q.key}: expected number ${expected}` });
        expected = q.number + 1;
        if (g.type === "mcq" && !q.options && !g.options) ctx.addIssue({ code: "custom", message: `question ${q.key}: mcq needs options` });
      }
    }
    if (keys.size > 40) ctx.addIssue({ code: "custom", message: "a test has at most 40 questions" });
  });
export type ReadingBody = z.infer<typeof readingBodySchema>;

export const answerKeySchema = z.record(
  key,
  z.object({ accept: z.array(z.string().min(1).max(80)).min(1), explanation: z.string().min(1).max(1500) }),
);
export type AnswerKey = z.infer<typeof answerKeySchema>;

export interface ReadingTestDefinition {
  slug: string;
  kind: "practice" | "full_test";
  title: string;
  description: string;
  topic: string;
  durationSeconds: number;
  sourceType: "original" | "simulated_exam";
  position: number;
  body: ReadingBody;
  answerKey: AnswerKey;
}

/** Every question in paper order, with the options that apply to it. */
export function questionsOf(body: ReadingBody): Array<{ group: ReadingGroup; question: ReadingQuestion; options: ReadingOption[] }> {
  return body.groups.flatMap((group) =>
    group.questions.map((question) => ({ group, question, options: question.options ?? group.options ?? [] })),
  );
}

const ALLOWED: Partial<Record<QuestionType, readonly string[]>> = {
  tfng: ["TRUE", "FALSE", "NOT GIVEN"],
  ynng: ["YES", "NO", "NOT GIVEN"],
};

/** Choices shown for fixed-answer types (TFNG, YNNG); null for free or option-based types. */
export function fixedChoices(type: QuestionType): readonly string[] | null {
  return ALLOWED[type] ?? null;
}

/** Checks that a test's answer key matches its body. Returns the problems found (empty when valid). */
export function validateReadingTest(test: ReadingTestDefinition): string[] {
  const problems: string[] = [];
  const body = readingBodySchema.safeParse(test.body);
  if (!body.success) return body.error.issues.map((i) => i.message);
  const answers = answerKeySchema.safeParse(test.answerKey);
  if (!answers.success) return answers.error.issues.map((i) => `answer key: ${i.message}`);
  const all = questionsOf(body.data);
  for (const { group, question, options } of all) {
    const entry = answers.data[question.key];
    if (!entry) {
      problems.push(`question ${question.key}: no answer`);
      continue;
    }
    const fixed = fixedChoices(group.type);
    if (fixed && entry.accept.some((a) => !fixed.includes(a))) problems.push(`question ${question.key}: answer must be one of ${fixed.join(", ")}`);
    if ((group.type === "mcq" || group.type === "matching") && entry.accept.some((a) => !options.some((o) => o.id === a))) {
      problems.push(`question ${question.key}: answer is not an option id`);
    }
    if (group.type === "completion" && group.word_limit) {
      for (const a of entry.accept) {
        if (a.trim().split(/\s+/).length > group.word_limit) problems.push(`question ${question.key}: "${a}" is over the word limit`);
      }
    }
  }
  for (const k of Object.keys(answers.data)) {
    if (!all.some((q) => q.question.key === k)) problems.push(`answer key has unknown question ${k}`);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(test.slug)) problems.push("slug must be kebab-case");
  if (test.durationSeconds < 300 || test.durationSeconds > 7200) problems.push("duration must be 5-120 minutes");
  return problems;
}

// ---------------------------------------------------------------------
// API responses (from the SECURITY DEFINER functions)
// ---------------------------------------------------------------------

export const testListItemSchema = z.object({
  slug: z.string(),
  kind: z.enum(["practice", "full_test"]),
  title: z.string(),
  description: z.string(),
  topic: z.string(),
  duration_seconds: z.number(),
  question_count: z.number(),
  passage_count: z.number(),
  source_type: z.string(),
  attempts: z.number(),
  best_raw: z.number().nullable(),
  best_band: z.coerce.number().nullable(),
  open_attempt: z.boolean(),
});
export type TestListItem = z.infer<typeof testListItemSchema>;

export const testGetSchema = z.object({
  test: z.object({
    slug: z.string(),
    kind: z.enum(["practice", "full_test"]),
    title: z.string(),
    description: z.string(),
    duration_seconds: z.number(),
    source_type: z.string(),
    body: readingBodySchema,
  }),
  attempt: z
    .object({
      id: z.string().uuid(),
      started_at: z.string(),
      deadline_at: z.string(),
      answers: z.record(z.string(), z.string()),
    })
    .nullable(),
});
export type TestGet = z.infer<typeof testGetSchema>;

export const attemptResultSchema = z.object({
  attempt: z.object({
    id: z.string().uuid(),
    started_at: z.string(),
    finished_at: z.string(),
    finish_reason: z.enum(["submitted", "time_up"]),
    raw_score: z.number(),
    question_count: z.number(),
    band_estimate: z.coerce.number().nullable(),
    breakdown: z.record(z.string(), z.object({ correct: z.number(), total: z.number() })).nullable(),
    xp_awarded: z.number(),
    test_changed: z.boolean(),
  }),
  test: z.object({ slug: z.string(), title: z.string(), kind: z.string(), body: readingBodySchema }),
  review: z.record(
    z.string(),
    z.object({
      response: z.string().nullable(),
      correct: z.boolean(),
      accept: z.array(z.string()).nullable(),
      explanation: z.string().nullable(),
    }),
  ),
});
export type AttemptResult = z.infer<typeof attemptResultSchema>;

/** Format a band estimate like 6.5 or 7.0. */
export function formatBandEstimate(band: number | null): string {
  return band === null ? "–" : band.toFixed(1);
}
