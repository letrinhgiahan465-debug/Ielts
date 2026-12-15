import type { RecommendationAction } from "@/domain/progress/recommendations";

/**
 * Where each recommendation leads. Practice pages arrive with the content
 * phase; until then everything points at the dashboard, which lists what is
 * available.
 */
export function recommendationHref(action: RecommendationAction): string {
  switch (action.kind) {
    case "practiceHome":
      return "/dashboard";
    case "review":
      return "/dashboard#vocabulary";
    case "skillPractice":
      return `/dashboard#${action.skill}`;
  }
}
