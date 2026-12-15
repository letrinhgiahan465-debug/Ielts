/**
 * Learner level ("Shino level") derived from total XP.
 *
 * This is a motivation level only. It is NOT the learner's IELTS band, which
 * is determined by curriculum mastery and placement results.
 *
 * XP needed to go from level L to L+1 = 100 + 50 * (L - 1).
 * Cumulative XP to reach level L = 100(L-1) + 25(L-1)(L-2).
 */

export const MAX_LEVEL = 100;

export function xpToReachLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1) throw new RangeError(`Invalid level: ${level}`);
  const n = level - 1;
  return 100 * n + 25 * n * (n - 1);
}

export interface LevelProgress {
  level: number;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP the current level spans (0 at max level). */
  xpForNextLevel: number;
  /** 0..1 progress towards the next level (1 at max level). */
  fraction: number;
  isMaxLevel: boolean;
}

export function levelFromXp(totalXp: number): LevelProgress {
  const xp = Number.isFinite(totalXp) && totalXp > 0 ? Math.floor(totalXp) : 0;
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpToReachLevel(level + 1)) level++;
  const isMaxLevel = level === MAX_LEVEL;
  const start = xpToReachLevel(level);
  const span = isMaxLevel ? 0 : xpToReachLevel(level + 1) - start;
  return {
    level,
    xpIntoLevel: xp - start,
    xpForNextLevel: span,
    fraction: isMaxLevel ? 1 : (xp - start) / span,
    isMaxLevel,
  };
}
