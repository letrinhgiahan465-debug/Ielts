/**
 * Cross-check: our scheduler must produce the same states, memory values and
 * due dates as the reference FSRS-6 implementation (ts-fsrs, MIT) for long,
 * random review histories. ts-fsrs counts elapsed days in UTC calendar days,
 * so the comparison uses the UTC zone with no rollover hour.
 */
import { describe, expect, it } from "vitest";
import {
  createEmptyCard as refEmptyCard,
  fsrs as refFsrs,
  generatorParameters,
  type Card as RefCard,
  type Grade,
} from "ts-fsrs";
import { createNewCard, elapsedStudyDays, Scheduler, type Card, type CardState, type Rating } from "@/domain/srs";

const STATE_FROM_REF: Record<number, CardState> = {
  0: "new",
  1: "learning",
  2: "review",
  3: "relearning",
};

/** Deterministic PRNG so failures are reproducible. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickRating(rand: () => number): Rating {
  const x = rand();
  // Roughly realistic: mostly Good, some Again/Hard, few Easy.
  if (x < 0.15) return 1;
  if (x < 0.3) return 2;
  if (x < 0.9) return 3;
  return 4;
}

function expectSameCard(ours: Card, ref: RefCard, context: string) {
  expect(ours.state, context).toBe(STATE_FROM_REF[ref.state]);
  expect(ours.stability, context).toBeCloseTo(ref.stability, 6);
  expect(ours.difficulty, context).toBeCloseTo(ref.difficulty, 6);
  expect(ours.dueAt.getTime(), context).toBe(ref.due.getTime());
  expect(ours.reps, context).toBe(ref.reps);
  expect(ours.lapses, context).toBe(ref.lapses);
  expect(ours.learningStep, context).toBe(ref.learning_steps);
  expect(ours.scheduledDays, context).toBe(ref.scheduled_days);
}

describe("FSRS-6 scheduler matches the ts-fsrs reference", () => {
  const ours = new Scheduler();
  const ref = refFsrs(generatorParameters({ enable_fuzz: false, enable_short_term: true }));

  it("uses the same default parameters", () => {
    expect([...ours.config.weights]).toEqual([...ref.parameters.w]);
    expect(ours.config.desiredRetention).toBe(ref.parameters.request_retention);
    expect(ours.config.maximumIntervalDays).toBe(ref.parameters.maximum_interval);
  });

  it("agrees on 300 random histories of 30 answers each", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rand = mulberry32(seed);
      const start = new Date(Date.UTC(2026, 0, 1, Math.floor(rand() * 24), Math.floor(rand() * 60)));
      let card = createNewCard(start);
      let refCard = refEmptyCard(start);
      let now = start;

      for (let step = 0; step < 30; step++) {
        const rating = pickRating(rand);
        const elapsed = card.lastReviewedAt ? elapsedStudyDays(card.lastReviewedAt, now, "UTC", 0) : 0;
        card = ours.review(card, rating, now, elapsed).card;
        refCard = ref.next(refCard, now, rating as Grade).card;
        expectSameCard(card, refCard, `seed ${seed}, answer ${step + 1}`);

        // Next answer: on time, a bit late, or (for day intervals) somewhat early.
        const dueMs = card.dueAt.getTime();
        const jitter = rand();
        const offsetMs =
          card.scheduledDays === 0
            ? jitter * 30 * 60_000
            : (jitter - 0.3) * card.scheduledDays * 0.5 * 86_400_000;
        now = new Date(Math.max(now.getTime() + 60_000, dueMs + offsetMs));
      }
    }
  });
});
