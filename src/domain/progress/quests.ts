import { GRADED_SKILLS, isSkill, type Skill } from "./events";
import type { ProgressSnapshot, QuestAssignment } from "./snapshot";
import type { LocalDate } from "./time";

/**
 * Daily quests. Three per local day, chosen once and stored
 * (daily_quest_assignments) so they do not change during the day. Progress is
 * always recomputed from that day's persisted activity.
 */

export type QuestCode =
  | "earn_xp"
  | "complete_sections"
  | "review_vocab"
  | "correct_answers"
  | "practice_skill"
  | "study_minutes";

export interface QuestPlan {
  code: QuestCode;
  params: { target: number; skill?: Skill };
  xpReward: number;
}

export interface QuestSelectionContext {
  userId: string;
  localDate: LocalDate;
  dailyGoalXp: number;
  vocabDueNow: number;
  /** Weakest graded skill from analytics, if any. */
  weakestSkill: Skill | null;
}

/** Small deterministic hash (FNV-1a) so selection is stable per user and day. */
export function stableHash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

const ROTATION: QuestPlan[] = [
  { code: "correct_answers", params: { target: 5, skill: "listening" }, xpReward: 15 },
  { code: "correct_answers", params: { target: 5, skill: "reading" }, xpReward: 15 },
  { code: "practice_skill", params: { target: 3, skill: "speaking" }, xpReward: 15 },
  { code: "practice_skill", params: { target: 1, skill: "writing" }, xpReward: 15 },
  { code: "correct_answers", params: { target: 10, skill: "pronunciation" }, xpReward: 15 },
  { code: "study_minutes", params: { target: 30 }, xpReward: 15 },
];

export function selectDailyQuests(ctx: QuestSelectionContext): QuestPlan[] {
  const quests: QuestPlan[] = [
    { code: "earn_xp", params: { target: ctx.dailyGoalXp }, xpReward: 10 },
  ];

  if (ctx.vocabDueNow > 0) {
    quests.push({ code: "review_vocab", params: { target: Math.min(20, Math.max(5, ctx.vocabDueNow)) }, xpReward: 10 });
  } else {
    quests.push({ code: "complete_sections", params: { target: 1 }, xpReward: 10 });
  }

  if (ctx.weakestSkill && (GRADED_SKILLS as readonly string[]).includes(ctx.weakestSkill)) {
    quests.push({ code: "correct_answers", params: { target: 8, skill: ctx.weakestSkill }, xpReward: 15 });
  } else {
    quests.push(ROTATION[stableHash(`${ctx.userId}:${ctx.localDate}`) % ROTATION.length]!);
  }
  return quests;
}

export interface QuestProgress {
  assignment: QuestAssignment;
  code: QuestCode | null;
  skill: Skill | null;
  current: number;
  target: number;
  met: boolean;
  completed: boolean;
}

function isQuestCode(v: string): v is QuestCode {
  return ["earn_xp", "complete_sections", "review_vocab", "correct_answers", "practice_skill", "study_minutes"].includes(v);
}

/** Progress of each quest assigned for `localDate`, from that day's activity. */
export function questProgress(snapshot: ProgressSnapshot, localDate: LocalDate): QuestProgress[] {
  const day = snapshot.daily.find((d) => d.localDate === localDate);
  const skillDay = (skill: Skill) => snapshot.skillsDaily.find((r) => r.localDate === localDate && r.skill === skill);

  return snapshot.questsToday
    .filter((q) => q.localDate === localDate)
    .sort((a, b) => a.slot - b.slot)
    .map((assignment) => {
      const code = isQuestCode(assignment.questCode) ? assignment.questCode : null;
      const rawTarget = assignment.params.target;
      const target = typeof rawTarget === "number" && rawTarget > 0 ? rawTarget : 1;
      const skill = isSkill(assignment.params.skill) ? assignment.params.skill : null;

      let current = 0;
      switch (code) {
        case "earn_xp": current = day?.learningXp ?? 0; break;
        case "complete_sections": current = day?.sectionsCompleted ?? 0; break;
        case "review_vocab": current = day?.vocabReviews ?? 0; break;
        case "study_minutes": current = Math.floor((day?.studySeconds ?? 0) / 60); break;
        case "correct_answers": current = skill ? skillDay(skill)?.correct ?? 0 : 0; break;
        case "practice_skill": current = skill ? skillDay(skill)?.activities ?? 0 : 0; break;
        case null: current = 0; break;
      }
      const completed = assignment.completedAt !== null;
      return {
        assignment,
        code,
        skill,
        current: Math.min(current, target),
        target,
        met: code !== null && current >= target,
        completed,
      };
    });
}
