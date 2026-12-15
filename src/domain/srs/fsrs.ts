/**
 * FSRS-6 memory model (Free Spaced Repetition Scheduler).
 *
 * FSRS models each word with two numbers: stability S (days until recall
 * probability drops to 90%) and difficulty D (1 to 10). After every answer it
 * updates S and D, then picks the next interval so that predicted recall when
 * the card comes due equals the desired retention.
 *
 * Why FSRS instead of SM-2: SM-2 multiplies the interval by a fixed "ease"
 * factor and was designed in 1987 from one person's data. FSRS was fitted to
 * hundreds of millions of reviews (open-spaced-repetition/srs-benchmark) and
 * predicts recall noticeably better, which means fewer reviews for the same
 * retention. It is the default scheduler in Anki since 23.10.
 *
 * Formulas follow the published FSRS-6 specification:
 * https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
 * The implementation is cross-checked against the reference library ts-fsrs
 * (MIT) in tests/unit/srs-fsrs-reference.test.ts.
 */
import { Rating, type MemoryState } from "./types";

/** FSRS-6 default weights, trained on the open benchmark dataset. */
export const FSRS6_DEFAULT_WEIGHTS: readonly number[] = Object.freeze([
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835,
  0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
]);

export const STABILITY_MIN = 0.001;
export const STABILITY_MAX = 36500;
export const DIFFICULTY_MIN = 1;
export const DIFFICULTY_MAX = 10;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Round to 8 decimals so stored values are stable and comparable. */
export const round8 = (value: number) => Math.round(value * 1e8) / 1e8;

export class FsrsModel {
  private readonly w: readonly number[];
  private readonly decay: number;
  private readonly factor: number;

  constructor(weights: readonly number[] = FSRS6_DEFAULT_WEIGHTS) {
    if (weights.length !== 21 || weights.some((x) => !Number.isFinite(x))) {
      throw new Error(`FSRS-6 needs 21 finite weights, received ${weights.length}`);
    }
    this.w = weights;
    this.decay = -this.weight(20);
    // Chosen so that retrievability(S, S) = 0.9 for any decay.
    this.factor = round8(Math.exp(Math.log(0.9) / this.decay) - 1);
  }

  private weight(index: number): number {
    // Length is checked in the constructor.
    return this.w[index] as number;
  }

  /** Probability of recall after `elapsedDays` for a word with stability `stability`. */
  retrievability(elapsedDays: number, stability: number): number {
    if (stability <= 0) return 0;
    return round8(Math.pow(1 + (this.factor * Math.max(0, elapsedDays)) / stability, this.decay));
  }

  /** Interval in whole days (at least 1) at which recall is predicted to equal `desiredRetention`. */
  intervalDays(stability: number, desiredRetention: number): number {
    if (!(desiredRetention > 0 && desiredRetention <= 1)) {
      throw new Error("desiredRetention must be in (0, 1]");
    }
    const raw = (stability / this.factor) * (Math.pow(desiredRetention, 1 / this.decay) - 1);
    return Math.max(Math.round(raw), 1);
  }

  initialStability(rating: Rating): number {
    return clamp(this.weight(rating - 1), STABILITY_MIN, STABILITY_MAX);
  }

  initialDifficulty(rating: Rating): number {
    return round8(this.weight(4) - Math.exp((rating - 1) * this.weight(5)) + 1);
  }

  nextDifficulty(difficulty: number, rating: Rating): number {
    const delta = -this.weight(6) * (rating - 3);
    // Linear damping: changes shrink as difficulty approaches 10.
    const damped = difficulty + round8((delta * (10 - difficulty)) / 9);
    // Mean reversion towards the difficulty of a first "Easy" answer.
    const reverted = round8(
      this.weight(7) * this.initialDifficulty(Rating.Easy) + (1 - this.weight(7)) * damped,
    );
    return clamp(reverted, DIFFICULTY_MIN, DIFFICULTY_MAX);
  }

  /** Stability after a successful recall (Hard, Good or Easy) on a later day. */
  recallStability(d: number, s: number, r: number, rating: Rating): number {
    const hardPenalty = rating === Rating.Hard ? this.weight(15) : 1;
    const easyBonus = rating === Rating.Easy ? this.weight(16) : 1;
    const growth =
      Math.exp(this.weight(8)) *
      (11 - d) *
      Math.pow(s, -this.weight(9)) *
      (Math.exp((1 - r) * this.weight(10)) - 1) *
      hardPenalty *
      easyBonus;
    return round8(clamp(s * (1 + growth), STABILITY_MIN, STABILITY_MAX));
  }

  /** Stability after forgetting (Again) on a later day. */
  forgetStability(d: number, s: number, r: number): number {
    const value =
      this.weight(11) *
      Math.pow(d, -this.weight(12)) *
      (Math.pow(s + 1, this.weight(13)) - 1) *
      Math.exp((1 - r) * this.weight(14));
    return round8(clamp(value, STABILITY_MIN, STABILITY_MAX));
  }

  /** Stability after an answer on the same day as the previous one. */
  shortTermStability(s: number, rating: Rating): number {
    const increase =
      Math.pow(s, -this.weight(19)) * Math.exp(this.weight(17) * (rating - 3 + this.weight(18)));
    // A passing answer never lowers stability.
    const masked = rating >= Rating.Hard ? Math.max(increase, 1) : increase;
    return round8(clamp(s * masked, STABILITY_MIN, STABILITY_MAX));
  }

  /**
   * The memory state after answering with `rating`, `elapsedDays` after the
   * previous answer. Pass `memory = null` for a word never answered.
   */
  nextMemoryState(
    memory: MemoryState | null,
    elapsedDays: number,
    rating: Rating,
    retrievability?: number,
  ): MemoryState {
    if (elapsedDays < 0) throw new Error(`elapsedDays must be >= 0, received ${elapsedDays}`);
    if (!memory || (memory.stability === 0 && memory.difficulty === 0)) {
      return {
        difficulty: clamp(this.initialDifficulty(rating), DIFFICULTY_MIN, DIFFICULTY_MAX),
        stability: this.initialStability(rating),
      };
    }
    const { difficulty: d, stability: s } = memory;
    if (d < DIFFICULTY_MIN || s < STABILITY_MIN) {
      throw new Error(`Invalid memory state (difficulty ${d}, stability ${s})`);
    }
    const r = retrievability ?? this.retrievability(elapsedDays, s);

    let stability: number;
    if (elapsedDays === 0) {
      stability = this.shortTermStability(s, rating);
    } else if (rating === Rating.Again) {
      // Forgetting must not leave the word more stable than a same-day lapse would.
      const floor = round8(s / Math.exp(this.weight(17) * this.weight(18)));
      stability = clamp(floor, STABILITY_MIN, this.forgetStability(d, s, r));
    } else {
      stability = this.recallStability(d, s, r, rating);
    }
    return { difficulty: this.nextDifficulty(d, rating), stability };
  }
}
