import { describe, expect, it } from "vitest";

import { questProgress, selectDailyQuests, stableHash } from "@/domain/progress/quests";

import { day, makeSnapshot } from "../support/snapshot-factory";

const TODAY = "2026-12-09";

describe("selectDailyQuests", () => {
  const base = { userId: "u1", localDate: TODAY, dailyGoalXp: 40, vocabDueNow: 0, weakestSkill: null };

  it("always includes the daily goal quest, sized to the learner's goal", () => {
    expect(selectDailyQuests(base)[0]).toEqual({ code: "earn_xp", params: { target: 40 }, xpReward: 10 });
  });

  it("prefers reviewing due words when any are due, bounded 5..20", () => {
    expect(selectDailyQuests({ ...base, vocabDueNow: 2 })[1]).toMatchObject({ code: "review_vocab", params: { target: 5 } });
    expect(selectDailyQuests({ ...base, vocabDueNow: 120 })[1]).toMatchObject({ code: "review_vocab", params: { target: 20 } });
    expect(selectDailyQuests(base)[1]).toMatchObject({ code: "complete_sections" });
  });

  it("targets the weakest graded skill", () => {
    expect(selectDailyQuests({ ...base, weakestSkill: "grammar" })[2]).toMatchObject({ code: "correct_answers", params: { skill: "grammar" } });
  });

  it("is deterministic per user and day", () => {
    expect(selectDailyQuests(base)).toEqual(selectDailyQuests(base));
    expect(stableHash("a")).toBe(stableHash("a"));
    expect(stableHash("a")).not.toBe(stableHash("b"));
  });
});

describe("questProgress", () => {
  const assignment = (questCode: string, params: Record<string, unknown>, slot: number, completedAt: string | null = null) =>
    ({ localDate: TODAY, slot, questCode, params, xpReward: 10, completedAt });

  it("measures progress from today's activity only", () => {
    const snap = makeSnapshot({
      daily: [day("2026-12-08", { learningXp: 100, vocabReviews: 50 }), day(TODAY, { xp: 60, learningXp: 25, vocabReviews: 7 })],
      skillsDaily: [{ localDate: TODAY, skill: "listening", activities: 9, gradedAttempts: 9, correct: 6, studySeconds: 0 }],
      questsToday: [
        assignment("earn_xp", { target: 30 }, 0),
        assignment("review_vocab", { target: 5 }, 1),
        assignment("correct_answers", { target: 5, skill: "listening" }, 2, "2026-12-09T05:00:00Z"),
      ],
    });
    const [xp, vocab, listening] = questProgress(snap, TODAY);
    // Reward XP (60 total vs 25 learning) does not count towards the XP quest.
    expect(xp).toMatchObject({ current: 25, target: 30, met: false });
    expect(vocab).toMatchObject({ current: 5, target: 5, met: true, completed: false });
    expect(listening).toMatchObject({ met: true, completed: true });
  });

  it("never marks an unknown quest code as met", () => {
    const snap = makeSnapshot({ questsToday: [assignment("hack_the_planet", { target: 0 }, 0)] });
    expect(questProgress(snap, TODAY)[0]).toMatchObject({ code: null, met: false });
  });

  it("ignores assignments from other days", () => {
    const snap = makeSnapshot({ questsToday: [{ ...assignment("earn_xp", { target: 1 }, 0), localDate: "2026-12-08" }] });
    expect(questProgress(snap, TODAY)).toEqual([]);
  });
});
