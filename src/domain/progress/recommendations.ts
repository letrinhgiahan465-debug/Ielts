import type { Analytics } from "./analytics";
import { GRADED_SKILLS, type Skill } from "./events";
import { daysBetween } from "./time";

/**
 * Actionable recommendations derived from actual performance. Each one cites
 * the numbers behind it (params) and links to a concrete next action. When
 * there is not enough data we say so rather than guess.
 */

export type RecommendationKey =
  | "rec.startFirstPractice"
  | "rec.reviewDueWords"
  | "rec.keepStreak"
  | "rec.practiceWeakSkill"
  | "rec.practiceWeakTag"
  | "rec.neglectedSkill"
  | "rec.reviewDifficultWords"
  | "rec.needMoreData";

export type RecommendationAction =
  | { kind: "review"; filter?: "due" | "difficult" }
  | { kind: "practiceHome" }
  | { kind: "skillPractice"; skill: Skill; tag?: string };

export interface Recommendation {
  id: string;
  key: RecommendationKey;
  priority: number; // lower = more important
  params: Record<string, string | number>;
  action: RecommendationAction;
}

/** Days without practice after which a skill counts as neglected. */
export const NEGLECTED_AFTER_DAYS = 7;
const pct = (x: number) => Math.round(x * 100);

export function buildRecommendations(a: Analytics, limit = 4): Recommendation[] {
  if (!a.hasAnyActivity) {
    return [{ id: "start", key: "rec.startFirstPractice", priority: 0, params: {}, action: { kind: "practiceHome" } }];
  }

  const recs: Recommendation[] = [];

  if (a.streak.atRisk && a.streak.current >= 2) {
    recs.push({ id: "streak", key: "rec.keepStreak", priority: 1, params: { days: a.streak.current }, action: { kind: "review", filter: "due" } });
  }

  if (a.vocabulary.dueNow > 0) {
    recs.push({ id: "due", key: "rec.reviewDueWords", priority: 2, params: { count: a.vocabulary.dueNow }, action: { kind: "review", filter: "due" } });
  }

  for (const w of a.weakAreas.slice(0, 2)) {
    if (w.kind === "skill" && w.skill) {
      recs.push({
        id: `weak:skill:${w.key}`,
        key: "rec.practiceWeakSkill",
        priority: 4,
        params: { skill: w.key, accuracy: pct(w.accuracy), attempts: w.attempts },
        action: { kind: "skillPractice", skill: w.skill },
      });
    } else if (w.kind === "tag") {
      const skill = w.skill ?? "vocabulary";
      recs.push({
        id: `weak:tag:${skill}:${w.key}`,
        key: "rec.practiceWeakTag",
        priority: 4,
        params: { tag: w.key, skill, accuracy: pct(w.accuracy), attempts: w.attempts },
        action: { kind: "skillPractice", skill, tag: w.key },
      });
    }
  }

  // Neglected core skills (the four skills), only once the learner has some history.
  const core: Skill[] = ["listening", "speaking", "reading", "writing"];
  const neglected = a.skills
    .filter((s) => core.includes(s.skill))
    .map((s) => ({ s, gap: s.lastPracticed ? daysBetween(s.lastPracticed, a.today) : null }))
    .filter(({ gap }) => gap !== null && gap >= NEGLECTED_AFTER_DAYS)
    .sort((x, y) => (y.gap ?? 0) - (x.gap ?? 0))[0];
  if (neglected) {
    recs.push({
      id: `neglected:${neglected.s.skill}`,
      key: "rec.neglectedSkill",
      priority: 5,
      params: { skill: neglected.s.skill, days: neglected.gap ?? 0 },
      action: { kind: "skillPractice", skill: neglected.s.skill },
    });
  }

  if (a.vocabulary.difficult > 0) {
    recs.push({
      id: "difficult",
      key: "rec.reviewDifficultWords",
      priority: 6,
      params: { count: a.vocabulary.difficult },
      action: { kind: "review", filter: "difficult" },
    });
  }

  // Honest "not enough data" when no graded skill has a reliable accuracy yet.
  const anyReliable = a.skills.some((s) => (GRADED_SKILLS as readonly string[]).includes(s.skill) && s.allTime.accuracy !== null);
  if (!anyReliable) {
    recs.push({ id: "more-data", key: "rec.needMoreData", priority: 7, params: {}, action: { kind: "practiceHome" } });
  }

  return recs.sort((x, y) => x.priority - y.priority).slice(0, limit);
}
