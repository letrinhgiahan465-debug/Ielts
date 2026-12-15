import type { Skill } from "@/domain/progress/events";

/** Progress-module strings. The IELTS site is English only. */
export type Locale = "en";

type Dict = Record<string, string>;

const en: Dict = {
  "page.title": "Learning progress",
  "page.subtitle": "Every number here is calculated from your real learning activity.",
  "level.title": "Shino level",
  "level.hint": "A motivation level from XP, not your IELTS band.",
  "level.toNext": "{xp} XP to level {level}",
  "level.max": "Max level!",
  "xp.total": "Total XP",
  "streak.title": "Daily streak",
  "streak.days": "{days} days",
  "streak.longest": "Best: {days} days",
  "streak.atRisk": "Do one activity today to keep your streak!",
  "streak.doneToday": "Learned today ✓",
  "streak.none": "Start a new streak today.",
  "streak.calendar": "Last 4 weeks",
  "goal.title": "Today's goal",
  "goal.progress": "{xp}/{goal} XP",
  "goal.met": "Goal reached!",
  "goal.note": "Counts XP from learning only, not quest or achievement rewards.",
  "quests.title": "Daily quests",
  "quests.empty": "Today's quests appear when you open this page.",
  "quests.reward": "+{xp} XP",
  "quests.done": "Done",
  "quest.earn_xp": "Earn {target} XP from learning",
  "quest.complete_sections": "Finish {target} practice section(s)",
  "quest.review_vocab": "Review {target} words",
  "quest.correct_answers": "Answer {target} {skill} questions correctly",
  "quest.practice_skill": "Practise {skill} {target} times",
  "quest.study_minutes": "Study for {target} minutes",
  "quest.unknown": "Unknown quest",
  "recs.title": "Recommended for you",
  "rec.startFirstPractice": "Try your first practice section so Earl can see where you are.",
  "rec.reviewDueWords": "{count} words are due for review. Review them before you forget!",
  "rec.keepStreak": "You're on a {days}-day streak. One quick review keeps it alive.",
  "rec.practiceWeakSkill": "Your {skill} is {accuracy}% correct over {attempts} recent answers. Let's practise it.",
  "rec.practiceWeakTag": "“{tag}”: {accuracy}% correct over {attempts} answers. Review this point.",
  "rec.neglectedSkill": "You haven't practised {skill} for {days} days.",
  "rec.reviewDifficultWords": "{count} words are marked difficult. Reviewing them separately helps.",
  "rec.needMoreData": "Do a few more practice questions so we can measure your strengths and weaknesses.",
  "rec.go": "Go",
  "activity.title": "Learning activity",
  "activity.week": "7 days",
  "activity.weeks": "8 weeks",
  "activity.xp": "XP",
  "activity.minutes": "Minutes",
  "activity.empty": "No activity yet.",
  "time.title": "Study time",
  "time.total": "Total",
  "time.last7": "Last 7 days",
  "time.avg": "Average per active day",
  "time.minutes": "{n} min",
  "time.hours": "{h} h {m} min",
  "skills.title": "Skills",
  "skills.accuracy": "Accuracy",
  "skills.recent": "Last 14 days",
  "skills.notEnough": "Not enough data yet",
  "skills.activityOnly": "Activity only: {count} attempts, {minutes} min",
  "skills.activityOnlyNote": "Speaking bands are AI estimates shown with each answer's feedback, so they are not counted as progress scores.",
  "skills.answers": "{correct}/{attempts} correct",
  "skills.trend.up": "Improving",
  "skills.trend.down": "Declining",
  "skills.trend.flat": "Steady",
  "skills.exercise": "Overall exercise accuracy",
  "skill.listening": "Listening",
  "skill.speaking": "Speaking",
  "skill.reading": "Reading",
  "skill.writing": "Writing",
  "skill.vocabulary": "Vocabulary",
  "skill.grammar": "Grammar",
  "skill.pronunciation": "Pronunciation",
  "vocab.title": "Vocabulary",
  "vocab.tracked": "{n} words tracked",
  "vocab.mastered": "Mastered",
  "vocab.known": "Known",
  "vocab.familiar": "Familiar",
  "vocab.learning": "Learning",
  "vocab.due": "{n} due now",
  "vocab.difficult": "{n} difficult",
  "vocab.retention": "{pct}% recalled correctly in 30 days",
  "vocab.empty": "No words in your review schedule yet.",
  "completion.title": "Practice completed",
  "completion.listening": "Listening sections",
  "completion.reading": "Reading sections",
  "completion.writing": "Writing tasks",
  "completion.speaking": "Speaking attempts",
  "completion.exams": "Full mock tests",
  "completion.note": "Counts finished practice. Band estimates are shown with each result, not here.",
  "weak.title": "Areas to improve",
  "weak.none": "No clear weak areas yet. Keep going!",
  "weak.row": "{correct}/{attempts} correct ({pct}%)",
  "milestones.title": "Milestones",
  "achievements.title": "Achievements",
  "achievements.unlocked": "Unlocked",
  "achievements.locked": "Locked",
  "achievements.progress": "{current}/{target}",
  "mascot.welcome": "Hello! I'm Earl. Shall we brew your first practice session?",
  "mascot.levelUp": "Splendid! You reached level {level}!",
  "mascot.achievement": "Oh my, a new achievement! Pip pip!",
  "mascot.allQuestsDone": "Every quest done today. I'm positively boiling over!",
  "mascot.streakMilestone": "{days} days in a row! Steady as a good brew.",
  "mascot.goalMet": "Daily goal reached with {xp} XP!",
  "mascot.streakAtRisk": "Your {days}-day streak is going lukewarm. One short task keeps it hot!",
  "mascot.comeBack": "{days} days without you... I've gone quite cold. A little practice?",
  "mascot.lowAccuracy": "A spilled cup is how we learn. A quick review will help!",
  "mascot.keepGoing": "{remaining} XP to go for today's goal!",
  "state.error": "Couldn't load your progress. Please try again.",
  "state.retry": "Try again",
  "state.loading": "Loading progress…",
  "sample.banner": "Sample data for previewing the design. Not real progress.",
};

const DICTS: Record<Locale, Dict> = { en };

export type Translate = (key: string, params?: Record<string, string | number>) => string;

export function createTranslator(locale: Locale = "en"): Translate {
  const dict = DICTS[locale];
  return (key, params) => {
    const template = dict[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = params[name];
      if (value === undefined) return `{${name}}`;
      // Skill codes inside params are shown as words.
      if (name === "skill" && typeof value === "string") return (dict[`skill.${value}`] ?? value).toLowerCase();
      return String(value);
    });
  };
}

export function skillLabel(t: Translate, skill: Skill): string {
  return t(`skill.${skill}`);
}

export function formatMinutes(t: Translate, minutes: number): string {
  if (minutes < 60) return t("time.minutes", { n: minutes });
  return t("time.hours", { h: Math.floor(minutes / 60), m: minutes % 60 });
}
