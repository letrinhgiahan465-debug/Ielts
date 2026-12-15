import type { ProgressSnapshot } from "@/domain/progress/snapshot";

/** Builds a valid empty snapshot; tests override only what they need. */
export function makeSnapshot(overrides: Partial<ProgressSnapshot> = {}): ProgressSnapshot {
  return {
    timeZone: "Asia/Ho_Chi_Minh",
    generatedAt: "2026-12-09T06:00:00Z",
    dailyGoalXp: 30,
    totalXp: 0,
    activeDates: [],
    daily: [],
    skillsDaily: [],
    skillsTotal: [],
    totals: {
      studySeconds: 0,
      listeningSections: 0,
      readingSections: 0,
      writingTasks: 0,
      vocabReviews: 0,
      speakingAttempts: 0,
      examsCompleted: 0,
      firstActivityDate: null,
    },
    vocab: { tracked: 0, mastered: 0, known: 0, familiar: 0, learning: 0, difficult: 0, dueNow: 0 },
    vocabRecent: { reviews: 0, correct: 0 },
    tagsRecent: [],
    achievements: [],
    questsCompleted: 0,
    questsToday: [],
    ...overrides,
  };
}

export function day(localDate: string, partial: Partial<ProgressSnapshot["daily"][number]> = {}) {
  return {
    localDate,
    xp: 0,
    learningXp: 0,
    activities: 1,
    studySeconds: 0,
    sectionsCompleted: 0,
    exercisesAnswered: 0,
    vocabReviews: 0,
    ...partial,
  };
}
