import type { LearnerStats } from "./achievements";
import type { Skill } from "./events";
import type { ProgressSnapshot } from "./snapshot";
import { computeStreak } from "./streak";
import type { LocalDate } from "./time";

export function learnerStatsFromSnapshot(snapshot: ProgressSnapshot, today: LocalDate): LearnerStats {
  const skillCorrect: Partial<Record<Skill, number>> = {};
  const skillAttempts: Partial<Record<Skill, number>> = {};
  for (const s of snapshot.skillsTotal) {
    skillCorrect[s.skill] = s.correct;
    skillAttempts[s.skill] = s.gradedAttempts;
  }
  return {
    listeningSections: snapshot.totals.listeningSections,
    readingSections: snapshot.totals.readingSections,
    writingTasks: snapshot.totals.writingTasks,
    examsCompleted: snapshot.totals.examsCompleted,
    longestStreak: computeStreak(snapshot.activeDates, today).longest,
    activeDays: new Set(snapshot.activeDates.filter((d) => d <= today)).size,
    totalXp: snapshot.totalXp,
    studyMinutes: Math.floor(snapshot.totals.studySeconds / 60),
    vocabMastered: snapshot.vocab.mastered,
    vocabReviews: snapshot.totals.vocabReviews,
    skillCorrect,
    skillAttempts,
    speakingAttempts: snapshot.totals.speakingAttempts,
    questsCompleted: snapshot.questsCompleted,
  };
}
