import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { parseCondition, type AchievementDefinition } from "@/domain/progress/achievements";
import { parseProgressSnapshot } from "@/domain/progress/snapshot";

import type { ProgressRepository } from "./repository";

const CATEGORIES = new Set(["streak", "practice", "vocabulary", "skills", "xp", "milestone", "habit"]);
const TIERS = new Set(["bronze", "silver", "gold"]);

interface AchievementRow {
  code: string;
  category: string;
  tier: string;
  title_vi: string;
  title_en: string;
  description_vi: string;
  description_en: string;
  icon: string;
  condition: unknown;
  xp_reward: number;
  sort_order: number;
}

export function toAchievementDefinition(row: AchievementRow): AchievementDefinition | null {
  if (!CATEGORIES.has(row.category) || !TIERS.has(row.tier)) return null;
  try {
    return {
      code: row.code,
      category: row.category as AchievementDefinition["category"],
      tier: row.tier as AchievementDefinition["tier"],
      title: { vi: row.title_vi, en: row.title_en },
      description: { vi: row.description_vi, en: row.description_en },
      icon: row.icon,
      condition: parseCondition(row.condition),
      xpReward: row.xp_reward,
      sortOrder: row.sort_order,
    };
  } catch (error) {
    // A broken definition must not take the dashboard down; it is skipped and logged.
    console.error(`[progress] skipping achievement ${row.code}:`, error);
    return null;
  }
}

export class ProgressDataError extends Error {
  override name = "ProgressDataError";
}

function fail(operation: string, error: { message: string; code?: string }): never {
  throw new ProgressDataError(`${operation} failed: ${error.message}${error.code ? ` (${error.code})` : ""}`);
}

/**
 * @param userClient  Supabase client carrying the learner's session (anon key + cookies).
 * @param adminClient Supabase client with the service-role key. Server only.
 */
export function createSupabaseProgressRepository(userClient: SupabaseClient, adminClient: SupabaseClient): ProgressRepository {
  return {
    async getSnapshot() {
      const { data, error } = await userClient.rpc("progress_snapshot");
      if (error) fail("progress_snapshot", error);
      return parseProgressSnapshot(data);
    },

    async listAchievementDefinitions() {
      const { data, error } = await userClient
        .from("achievements")
        .select("code, category, tier, title_vi, title_en, description_vi, description_en, icon, condition, xp_reward, sort_order")
        .eq("is_active", true);
      if (error) fail("list achievements", error);
      return ((data ?? []) as AchievementRow[]).flatMap((row) => toAchievementDefinition(row) ?? []);
    },

    async assignDailyQuests(userId, localDate, quests) {
      const { error } = await adminClient.rpc("assign_daily_quests", {
        p_user_id: userId,
        p_local_date: localDate,
        p_quests: quests.map((q) => ({ code: q.code, params: q.params, xp_reward: q.xpReward })),
      });
      if (error) fail("assign_daily_quests", error);
    },

    async completeDailyQuest(userId, localDate, questCode) {
      const { data, error } = await adminClient
        .rpc("complete_daily_quest", { p_user_id: userId, p_local_date: localDate, p_quest_code: questCode })
        .single<{ completed: boolean; xp_awarded: number }>();
      if (error) fail("complete_daily_quest", error);
      return { completed: data.completed, xpAwarded: data.xp_awarded };
    },

    async unlockAchievement(userId, code) {
      const { data, error } = await adminClient
        .rpc("unlock_achievement", { p_user_id: userId, p_code: code })
        .single<{ unlocked: boolean; xp_awarded: number }>();
      if (error) fail("unlock_achievement", error);
      return { unlocked: data.unlocked, xpAwarded: data.xp_awarded };
    },
  };
}
