/**
 * View models shared by UI components. They carry only the fields the
 * screens need; they are not database rows.
 */

export type Skill = "listening" | "speaking" | "reading" | "writing" | "vocabulary" | "pronunciation";

export interface LearnerSummary {
  displayName: string;
  avatarInitial: string;
  /** "Academic" or "General Training". */
  examLabel: string;
  targetBand: number;
  /** The learner's own estimate; null when not given. */
  currentBand: number | null;
  /** Days until the exam date, or null when none is set or it has passed. */
  daysToExam: number | null;
  xp: number;
  xpToday: number;
  dailyGoalXp: number;
  streakDays: number;
  reviewsDue: number;
  wordsLearned: number;
}

export interface DailyMission {
  id: string;
  label: string;
  progress: number;
  target: number;
  rewardXp: number;
}

export interface SkillScore {
  skill: Skill;
  label: string;
  score: number;
}
