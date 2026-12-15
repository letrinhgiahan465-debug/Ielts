import { describe, expect, it } from "vitest";
import {
  createNewCard,
  FsrsModel,
  Rating,
  Scheduler,
  type Card,
} from "@/domain/srs";

const NOW = new Date("2026-12-09T02:00:00Z");
const DAY = 86_400_000;
const MIN = 60_000;

const scheduler = new Scheduler();

function graduated(stability = 10, difficulty = 5): Card {
  return {
    state: "review",
    stability,
    difficulty,
    dueAt: NOW,
    lastReviewedAt: new Date(NOW.getTime() - 10 * DAY),
    reps: 5,
    lapses: 0,
    learningStep: 0,
    scheduledDays: 10,
  };
}

describe("FSRS model", () => {
  const model = new FsrsModel();

  it("predicts 90% recall when elapsed time equals stability", () => {
    for (const s of [0.5, 1, 7, 30, 365]) {
      expect(model.retrievability(s, s)).toBeCloseTo(0.9, 6);
    }
  });

  it("predicts lower recall as time passes", () => {
    expect(model.retrievability(1, 10)).toBeGreaterThan(model.retrievability(5, 10));
    expect(model.retrievability(5, 10)).toBeGreaterThan(model.retrievability(20, 10));
  });

  it("schedules an interval about equal to stability at 90% retention", () => {
    expect(model.intervalDays(10, 0.9)).toBe(10);
    expect(model.intervalDays(100, 0.9)).toBe(100);
    // Higher target retention means shorter intervals.
    expect(model.intervalDays(10, 0.95)).toBeLessThan(10);
  });

  it("starts harder words with higher difficulty", () => {
    expect(model.initialDifficulty(Rating.Again)).toBeGreaterThan(model.initialDifficulty(Rating.Good));
    expect(model.initialDifficulty(Rating.Good)).toBeGreaterThan(model.initialDifficulty(Rating.Easy));
  });

  it("rejects malformed weights", () => {
    expect(() => new FsrsModel([1, 2, 3])).toThrow();
  });
});

describe("new words", () => {
  const card = createNewCard(NOW);

  it("Again shows the word again in 1 minute", () => {
    const r = scheduler.review(card, Rating.Again, NOW, 0);
    expect(r.card.state).toBe("learning");
    expect(r.card.dueAt.getTime() - NOW.getTime()).toBe(1 * MIN);
    expect(r.retrievability).toBeNull();
  });

  it("Hard waits 5.5 minutes, Good moves to the 10 minute step", () => {
    const hard = scheduler.review(card, Rating.Hard, NOW, 0).card;
    expect(hard.dueAt.getTime() - NOW.getTime()).toBe(5.5 * MIN);
    expect(hard.learningStep).toBe(0);
    const good = scheduler.review(card, Rating.Good, NOW, 0).card;
    expect(good.dueAt.getTime() - NOW.getTime()).toBe(10 * MIN);
    expect(good.learningStep).toBe(1);
  });

  it("Easy graduates straight to day intervals", () => {
    const easy = scheduler.review(card, Rating.Easy, NOW, 0).card;
    expect(easy.state).toBe("review");
    expect(easy.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(easy.dueAt.getTime() - NOW.getTime()).toBe(easy.scheduledDays * DAY);
  });

  it("Good on the last step graduates", () => {
    const step1 = scheduler.review(card, Rating.Good, NOW, 0).card;
    const later = new Date(NOW.getTime() + 10 * MIN);
    const grad = scheduler.review(step1, Rating.Good, later, 0).card;
    expect(grad.state).toBe("review");
    expect(grad.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(grad.reps).toBe(2);
  });

  it("counts every answer as a rep and records the review time", () => {
    const r = scheduler.review(card, Rating.Good, NOW, 0);
    expect(r.card.reps).toBe(1);
    expect(r.card.lastReviewedAt).toEqual(NOW);
    expect(r.previous.state).toBe("new");
  });
});

describe("graduated words", () => {
  it("orders intervals Hard < Good < Easy", () => {
    for (const s of [0.5, 2, 10, 50]) {
      const p = scheduler.preview(graduated(s), NOW, Math.max(1, Math.round(s)));
      expect(p[Rating.Hard].card.scheduledDays).toBeLessThan(p[Rating.Good].card.scheduledDays);
      expect(p[Rating.Good].card.scheduledDays).toBeLessThan(p[Rating.Easy].card.scheduledDays);
    }
  });

  it("a correct answer increases stability, so the next interval is longer", () => {
    const card = graduated(10);
    const good = scheduler.review(card, Rating.Good, NOW, 10).card;
    expect(good.stability).toBeGreaterThan(10);
    expect(good.scheduledDays).toBeGreaterThan(10);
  });

  it("recalling a word later (lower recall probability) grows stability more", () => {
    const card = graduated(10);
    const onTime = scheduler.review(card, Rating.Good, NOW, 10).card.stability;
    const late = scheduler.review(card, Rating.Good, NOW, 30).card.stability;
    expect(late).toBeGreaterThan(onTime);
  });

  it("Again counts a lapse, lowers stability and starts a 10 minute relearning step", () => {
    const card = graduated(10);
    const r = scheduler.review(card, Rating.Again, NOW, 10);
    expect(r.card.state).toBe("relearning");
    expect(r.card.lapses).toBe(1);
    expect(r.card.stability).toBeLessThan(10);
    expect(r.card.dueAt.getTime() - NOW.getTime()).toBe(10 * MIN);
    expect(r.retrievability).toBeCloseTo(0.9, 6);
  });

  it("Again raises difficulty, Easy lowers it", () => {
    const card = graduated(10, 5);
    expect(scheduler.review(card, Rating.Again, NOW, 10).card.difficulty).toBeGreaterThan(5);
    expect(scheduler.review(card, Rating.Easy, NOW, 10).card.difficulty).toBeLessThan(5);
  });

  it("difficulty stays within 1 to 10 after many answers", () => {
    let hard = graduated(10, 5);
    let easy = graduated(10, 5);
    for (let i = 0; i < 50; i++) {
      hard = scheduler.review(hard, Rating.Again, NOW, 1).card;
      hard = { ...hard, state: "review" };
      easy = scheduler.review(easy, Rating.Easy, NOW, 1).card;
    }
    expect(hard.difficulty).toBeLessThanOrEqual(10);
    expect(easy.difficulty).toBeGreaterThanOrEqual(1);
  });

  it("a relearning word returns to review after Good", () => {
    const lapsed = scheduler.review(graduated(10), Rating.Again, NOW, 10).card;
    const later = new Date(NOW.getTime() + 10 * MIN);
    const back = scheduler.review(lapsed, Rating.Good, later, 0).card;
    expect(back.state).toBe("review");
    expect(back.lapses).toBe(1);
    expect(back.scheduledDays).toBeGreaterThanOrEqual(1);
  });

  it("never schedules past the maximum interval", () => {
    const capped = new Scheduler({ maximumIntervalDays: 30 });
    const p = capped.preview(graduated(500), NOW, 500);
    for (const rating of [Rating.Hard, Rating.Good, Rating.Easy]) {
      expect(p[rating].card.scheduledDays).toBeLessThanOrEqual(30);
    }
  });

  it("does not mutate the input card", () => {
    const card = graduated(10);
    const copy = structuredClone(card);
    scheduler.preview(card, NOW, 10);
    expect(card).toEqual(copy);
  });
});

describe("configuration", () => {
  it("rejects unsafe retention targets", () => {
    expect(() => new Scheduler({ desiredRetention: 0.5 })).toThrow();
    expect(() => new Scheduler({ desiredRetention: 0.99 })).toThrow();
  });

  it("a higher retention target gives shorter intervals", () => {
    const strict = new Scheduler({ desiredRetention: 0.95 });
    const relaxed = new Scheduler({ desiredRetention: 0.8 });
    const card = graduated(20);
    expect(strict.review(card, Rating.Good, NOW, 20).card.scheduledDays).toBeLessThan(
      relaxed.review(card, Rating.Good, NOW, 20).card.scheduledDays,
    );
  });

  it("with no learning steps, a new word graduates on its first answer", () => {
    const noSteps = new Scheduler({ learningStepsMinutes: [] });
    const r = noSteps.review(createNewCard(NOW), Rating.Good, NOW, 0);
    expect(r.card.state).toBe("review");
  });
});
