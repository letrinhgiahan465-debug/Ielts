/**
 * Server rule for submitting an answer, tested with an in-memory store.
 * Covers: every rating reschedules the word, early ratings are refused, the
 * daily new-word limit, stale cards, retries, and learner-local elapsed days.
 */
import { describe, expect, it } from "vitest";
import { createNewCard, Scheduler, type Card } from "@/domain/srs";
import type { SubmitReviewInput } from "@/features/review/schemas";
import {
  submitReview,
  type RecordReviewParams,
  type ReviewStore,
} from "@/features/review/server/submit-review";

const USER = "aaaaaaaa-0000-4000-8000-000000000001";
const WORD = "d0000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-09T05:00:00Z"); // 12:00 in Hà Nội
const DAY = 86_400_000;

function fakeStore(card: Card | null, opts: { newIntroduced?: number; recorded?: boolean; tz?: string } = {}) {
  const calls: RecordReviewParams[] = [];
  const store: ReviewStore = {
    loadCard: async () => card,
    loadTimeZone: async () => opts.tz ?? "Asia/Ho_Chi_Minh",
    loadToday: async () => ({ newPerDay: 10, desiredRetention: 0.9, newIntroduced: opts.newIntroduced ?? 0 }),
    isRecorded: async () => opts.recorded ?? false,
    recordReview: async (p) => {
      calls.push(p);
      return {
        status: opts.recorded ? "duplicate" : "recorded",
        state: p.card.state as "learning" | "review" | "relearning",
        dueAt: p.card.dueAt.toISOString(),
        scheduledDays: p.card.scheduledDays,
        mastery: "familiar",
        isDifficult: false,
      };
    },
  };
  return { store, calls };
}

function input(over: Partial<SubmitReviewInput> = {}): SubmitReviewInput {
  return {
    reviewId: "e0000000-0000-4000-8000-000000000001",
    vocabularyId: WORD,
    rating: "good",
    expectedReps: 0,
    revealMs: 2000,
    answerMs: 3500,
    ...over,
  };
}

function dueReviewCard(dueAt: Date): Card {
  return {
    state: "review",
    stability: 10,
    difficulty: 5,
    dueAt,
    lastReviewedAt: new Date(dueAt.getTime() - 10 * DAY),
    reps: 4,
    lapses: 0,
    learningStep: 0,
    scheduledDays: 10,
  };
}

describe("submitReview", () => {
  it("every rating moves the next review date, computed by the server", async () => {
    const card = dueReviewCard(new Date(NOW.getTime() - 3_600_000));
    const dues = new Set<number>();
    for (const rating of ["again", "hard", "good", "easy"] as const) {
      const { store, calls } = fakeStore(card);
      const result = await submitReview(store, USER, input({ rating, expectedReps: 4 }), NOW);
      expect(result.ok).toBe(true);
      expect(calls).toHaveLength(1);
      const due = calls[0]!.card.dueAt.getTime();
      expect(due).toBeGreaterThan(NOW.getTime());
      dues.add(due);
    }
    expect(dues.size).toBe(4);
  });

  it("stores exactly what the scheduler computes", async () => {
    const card = dueReviewCard(new Date(NOW.getTime() - 3_600_000));
    const { store, calls } = fakeStore(card);
    await submitReview(store, USER, input({ rating: "good", expectedReps: 4 }), NOW);
    const expected = new Scheduler().review(card, 3, NOW, 10);
    expect(calls[0]!.card).toEqual(expected.card);
    expect(calls[0]!.elapsedDays).toBe(10);
    expect(calls[0]!.studyDate).toBe("2026-12-09");
  });

  it("refuses to rate a word before it is due", async () => {
    const card = dueReviewCard(new Date(NOW.getTime() + 2 * DAY));
    const { store, calls } = fakeStore(card);
    const result = await submitReview(store, USER, input({ expectedReps: 4 }), NOW);
    expect(result).toEqual({ ok: false, error: "not_due" });
    expect(calls).toHaveLength(0);
  });

  it("enforces the daily new-word limit", async () => {
    const { store, calls } = fakeStore(createNewCard(NOW), { newIntroduced: 10 });
    expect(await submitReview(store, USER, input(), NOW)).toEqual({ ok: false, error: "new_limit_reached" });
    expect(calls).toHaveLength(0);
  });

  it("refuses an answer to a card the learner has not got", async () => {
    const { store } = fakeStore(null);
    expect(await submitReview(store, USER, input(), NOW)).toEqual({ ok: false, error: "card_not_found" });
  });

  it("refuses an answer computed from an old version of the card", async () => {
    const { store, calls } = fakeStore(createNewCard(NOW));
    expect(await submitReview(store, USER, input({ expectedReps: 3 }), NOW)).toEqual({ ok: false, error: "stale_card" });
    expect(calls).toHaveLength(0);
  });

  it("lets a retry of a stored answer through to return the stored result", async () => {
    const card = { ...createNewCard(NOW), state: "learning" as const, reps: 1, stability: 2.3, difficulty: 2.1, lastReviewedAt: NOW };
    const { store } = fakeStore(card, { recorded: true });
    const result = await submitReview(store, USER, input({ expectedReps: 0 }), NOW);
    expect(result.ok && result.duplicate).toBe(true);
  });

  it("counts elapsed days in the learner's time zone", async () => {
    // Reviewed at 23:00 Hà Nội on 8 Dec, answered at 08:00 on 9 Dec: one study day.
    const last = new Date("2026-12-08T16:00:00Z");
    const card: Card = { ...dueReviewCard(new Date("2026-12-09T00:00:00Z")), lastReviewedAt: last, stability: 1, scheduledDays: 1 };
    const { store, calls } = fakeStore(card);
    await submitReview(store, USER, input({ expectedReps: 4 }), new Date("2026-12-09T01:00:00Z"));
    expect(calls[0]!.elapsedDays).toBe(1);
  });

  it("never stores a reveal time longer than the answer time", async () => {
    const { store, calls } = fakeStore(createNewCard(NOW));
    await submitReview(store, USER, input({ revealMs: 9000, answerMs: 4000 }), NOW);
    expect(calls[0]!.revealMs).toBe(4000);
  });
});
