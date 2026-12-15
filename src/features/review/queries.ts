import "server-only";
import {
  DEFAULT_TIME_ZONE,
  elapsedStudyDays,
  isValidTimeZone,
  MASTERY_LEVELS,
  queueWindow,
  RATINGS,
  ratingToName,
  Scheduler,
  type MasteryLevel,
  type RatingName,
} from "@/domain/srs";
import { getVerifiedUser } from "@/lib/auth";
import { cardFromRow, type CardRow } from "./server/card-row";

type UserContext = NonNullable<Awaited<ReturnType<typeof getVerifiedUser>>>;

async function learnerTimeZone(user: UserContext): Promise<string> {
  const { data } = await user.supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle<{ timezone: string | null }>();
  const zone = data?.timezone;
  return zone && isValidTimeZone(zone) ? zone : DEFAULT_TIME_ZONE;
}

export interface ReviewCardView {
  queue: "learning" | "review" | "new";
  vocabularyId: string;
  reps: number;
  lapses: number;
  headword: string;
  ipa: string;
  partOfSpeech: string;
  meaningVi: string;
  definitionEn: string;
  exampleEn: string;
  exampleVi: string;
  collocations: string[];
  /** When each rating would bring the word back (for the button labels). */
  intervals: Record<RatingName, { dueAt: string; minutes: number }>;
}

export interface ReviewSession {
  cards: ReviewCardView[];
  counts: { learning: number; review: number; new: number };
  newRemainingToday: number;
}

interface QueueRow extends CardRow {
  queue: "learning" | "review" | "new";
  vocabulary_id: string;
  headword: string;
  ipa: string;
  part_of_speech: string;
  meaning_vi: string;
  definition_en: string;
  example_en: string;
  example_vi: string;
  collocations: string[] | null;
}

/** Today's review session for the signed-in learner, or null when signed out. */
export async function getReviewSession(now = new Date()): Promise<ReviewSession | null> {
  const user = await getVerifiedUser();
  if (!user) return null;
  const timeZone = await learnerTimeZone(user);
  const window = queueWindow(now, timeZone);

  const [{ data: rows, error }, { data: today, error: todayError }] = await Promise.all([
    user.supabase.rpc("get_review_queue", {
      p_day_start: window.dayStart.toISOString(),
      p_review_cutoff: window.reviewCutoff.toISOString(),
      p_learning_cutoff: window.learningCutoff.toISOString(),
    }),
    user.supabase
      .rpc("srs_today", { p_day_start: window.dayStart.toISOString() })
      .single<{ new_per_day: number; desired_retention: number; new_introduced: number }>(),
  ]);
  if (error) throw error;
  if (todayError) throw todayError;

  const scheduler = new Scheduler({ desiredRetention: Number(today.desired_retention) });
  const cards: ReviewCardView[] = (rows as QueueRow[]).map((row) => {
    const card = cardFromRow(row);
    const elapsed = card.lastReviewedAt ? elapsedStudyDays(card.lastReviewedAt, now, timeZone) : 0;
    const preview = scheduler.preview(card, now, elapsed);
    const intervals = {} as ReviewCardView["intervals"];
    for (const rating of RATINGS) {
      const due = preview[rating].card.dueAt;
      intervals[ratingToName(rating)] = { dueAt: due.toISOString(), minutes: Math.round((due.getTime() - now.getTime()) / 60_000) };
    }
    return {
      queue: row.queue,
      vocabularyId: row.vocabulary_id,
      reps: card.reps,
      lapses: card.lapses,
      headword: row.headword,
      ipa: row.ipa,
      partOfSpeech: row.part_of_speech,
      meaningVi: row.meaning_vi,
      definitionEn: row.definition_en,
      exampleEn: row.example_en,
      exampleVi: row.example_vi,
      collocations: row.collocations ?? [],
      intervals,
    };
  });

  return {
    cards,
    counts: {
      learning: cards.filter((v) => v.queue === "learning").length,
      review: cards.filter((v) => v.queue === "review").length,
      new: cards.filter((v) => v.queue === "new").length,
    },
    newRemainingToday: Math.max(0, today.new_per_day - today.new_introduced),
  };
}

/** Words per mastery level for the signed-in learner. */
export async function getMasterySummary(): Promise<{ counts: Record<MasteryLevel, number>; difficult: number } | null> {
  const user = await getVerifiedUser();
  if (!user) return null;
  const { data, error } = await user.supabase.rpc("vocabulary_mastery_summary");
  if (error) throw error;
  const counts = Object.fromEntries(MASTERY_LEVELS.map((m) => [m, 0])) as Record<MasteryLevel, number>;
  let difficult = 0;
  for (const m of data as { mastery: MasteryLevel; words: number; difficult: number }[]) {
    counts[m.mastery] = Number(m.words);
    difficult += Number(m.difficult);
  }
  return { counts, difficult };
}
