import { describe, expect, it } from "vitest";

import { computeAnalytics } from "@/domain/progress/analytics";
import { mascotReaction } from "@/domain/progress/mascot";
import { buildRecommendations } from "@/domain/progress/recommendations";

import { day, makeSnapshot } from "../support/snapshot-factory";

const TODAY = "2026-12-09";
const totals = makeSnapshot().totals;

describe("buildRecommendations", () => {
  it("suggests a first practice when there is no activity", () => {
    expect(buildRecommendations(computeAnalytics(makeSnapshot(), TODAY)).map((r) => r.key)).toEqual(["rec.startFirstPractice"]);
  });

  it("cites real numbers and orders by priority", () => {
    const snap = makeSnapshot({
      activeDates: ["2026-12-07", "2026-12-08"],
      vocab: { tracked: 50, mastered: 5, known: 5, familiar: 10, learning: 30, difficult: 3, dueNow: 23 },
      totals: { ...totals, listeningSections: 2 },
      skillsDaily: [{ localDate: "2026-12-08", skill: "grammar", activities: 20, gradedAttempts: 20, correct: 9, studySeconds: 0 }],
      skillsTotal: [{ skill: "grammar", activities: 20, gradedAttempts: 20, correct: 9, studySeconds: 0 }],
    });
    const recs = buildRecommendations(computeAnalytics(snap, TODAY), 10);
    expect(recs.map((r) => r.key)).toEqual([
      "rec.keepStreak",
      "rec.reviewDueWords",
      "rec.practiceWeakSkill",
      "rec.reviewDifficultWords",
    ]);
    expect(recs[1]!.params).toEqual({ count: 23 });
    expect(recs[2]!.params).toMatchObject({ skill: "grammar", accuracy: 45, attempts: 20 });
  });

  it("flags a core skill not practised for 7+ days", () => {
    const snap = makeSnapshot({
      activeDates: [TODAY],
      skillsDaily: [{ localDate: "2026-11-30", skill: "listening", activities: 3, gradedAttempts: 3, correct: 3, studySeconds: 0 }],
    });
    const rec = buildRecommendations(computeAnalytics(snap, TODAY), 10).find((r) => r.key === "rec.neglectedSkill");
    expect(rec?.params).toEqual({ skill: "listening", days: 9 });
  });

  it("admits when there is not enough data", () => {
    const snap = makeSnapshot({ activeDates: [TODAY], daily: [day(TODAY)] });
    expect(buildRecommendations(computeAnalytics(snap, TODAY)).map((r) => r.key)).toContain("rec.needMoreData");
  });

  it("respects the limit", () => {
    const snap = makeSnapshot({
      activeDates: ["2026-12-08"],
      vocab: { ...makeSnapshot().vocab, dueNow: 5, difficult: 2 },
    });
    expect(buildRecommendations(computeAnalytics(snap, TODAY), 2)).toHaveLength(2);
  });
});

describe("mascotReaction", () => {
  const input = (snap = makeSnapshot(), extra: Partial<Parameters<typeof mascotReaction>[0]> = {}) => ({
    analytics: computeAnalytics(snap, TODAY),
    leveledUpToday: null,
    achievementsUnlockedToday: 0,
    questsTotal: 3,
    questsCompleted: 0,
    ...extra,
  });

  it("welcomes a new learner", () => {
    expect(mascotReaction(input()).mood).toBe("welcome");
  });

  it("celebrates a level up first", () => {
    const snap = makeSnapshot({ activeDates: [TODAY] });
    expect(mascotReaction(input(snap, { leveledUpToday: { level: 4 }, questsCompleted: 3 }))).toMatchObject({ mood: "celebrate", messageKey: "mascot.levelUp", params: { level: 4 } });
  });

  it("celebrates streak milestones on the day they are reached", () => {
    const snap = makeSnapshot({ activeDates: ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", TODAY] });
    expect(mascotReaction(input(snap)).messageKey).toBe("mascot.streakMilestone");
  });

  it("is worried when the streak is at risk", () => {
    const snap = makeSnapshot({ activeDates: ["2026-12-07", "2026-12-08"] });
    expect(mascotReaction(input(snap))).toMatchObject({ mood: "worried", params: { days: 2 } });
  });

  it("is sleepy after 3+ inactive days", () => {
    const snap = makeSnapshot({ activeDates: ["2026-12-01"] });
    expect(mascotReaction(input(snap))).toMatchObject({ mood: "sleepy", params: { days: 8 } });
  });

  it("encourages when recent accuracy is low", () => {
    const snap = makeSnapshot({
      activeDates: [TODAY],
      skillsDaily: [{ localDate: TODAY, skill: "reading", activities: 25, gradedAttempts: 25, correct: 10, studySeconds: 0 }],
    });
    expect(mascotReaction(input(snap)).mood).toBe("encourage");
  });

  it("is proud when all quests are done", () => {
    const snap = makeSnapshot({ activeDates: [TODAY] });
    expect(mascotReaction(input(snap, { questsCompleted: 3 })).mood).toBe("proud");
  });
});
