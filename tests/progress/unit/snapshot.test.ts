import { describe, expect, it } from "vitest";

import { parseProgressSnapshot, SnapshotParseError } from "@/domain/progress/snapshot";

const raw = {
  time_zone: "Asia/Ho_Chi_Minh",
  generated_at: "2026-12-09T06:00:00Z",
  settings: null,
  total_xp: "150",
  active_dates: ["2026-12-08"],
  daily: [{ local_date: "2026-12-08", xp: 150, learning_xp: 140, activities: 3, study_seconds: 400, sections_completed: 1, exercises_answered: 2, vocab_reviews: 0 }],
  skills_daily: [
    { local_date: "2026-12-08", skill: "grammar", activities: 2, graded_attempts: 2, correct: 1, scored: 2, score_sum: 1, study_seconds: 0 },
    { local_date: "2026-12-08", skill: "astrology", activities: 1, graded_attempts: 1, correct: 1, scored: 0, score_sum: 0, study_seconds: 0 },
  ],
  skills_total: [],
  totals: { study_seconds: 400, reading_sections: 1, first_activity_date: "2026-12-08" },
  vocab: { tracked: 0, mastered: 0, known: 0, familiar: 0, learning: 0, difficult: 0, due_now: 0 },
  vocab_recent: { reviews: 0, correct: null },
  tags_recent: [],
  achievements: [],
  quests_completed: 0,
  quests_today: null,
};

describe("parseProgressSnapshot", () => {
  it("maps database json to the typed snapshot with defaults", () => {
    const s = parseProgressSnapshot(raw);
    expect(s.totalXp).toBe(150);
    expect(s.dailyGoalXp).toBe(30);
    expect(s.daily[0]).toMatchObject({ learningXp: 140, studySeconds: 400 });
    expect(s.totals.readingSections).toBe(1);
    expect(s.totals.writingTasks).toBe(0);
    expect(s.daily[0]?.sectionsCompleted).toBe(1);
    expect(s.questsToday).toEqual([]);
  });

  it("drops rows with unknown skills instead of crashing", () => {
    expect(parseProgressSnapshot(raw).skillsDaily.map((r) => r.skill)).toEqual(["grammar"]);
  });

  it("rejects malformed payloads", () => {
    expect(() => parseProgressSnapshot(null)).toThrow(SnapshotParseError);
    expect(() => parseProgressSnapshot({ ...raw, total_xp: "lots" })).toThrow(SnapshotParseError);
    expect(() => parseProgressSnapshot({ ...raw, daily: {} })).toThrow(SnapshotParseError);
  });
});
