import "server-only";

import { buildProgressDashboard, type ProgressDashboard } from "@/domain/progress/dashboard";

import type { ProgressRepository } from "./repository";
import { syncProgressRewards } from "./sync-rewards";

export async function getProgressDashboard(
  repo: ProgressRepository,
  userId: string,
  now: Date = new Date(),
): Promise<ProgressDashboard> {
  const { snapshot, definitions } = await syncProgressRewards(repo, userId, now);
  return buildProgressDashboard(snapshot, definitions, now);
}
