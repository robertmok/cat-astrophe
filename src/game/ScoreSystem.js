// --- Score system (task 3.4) ---
// Standalone scoring state: multiplied points per whacked item, the
// consecutive-whack combo multiplier, the best combo reached this run, and a
// guarded localStorage high score. Missed items that scroll past the cat are
// despawned silently by the spawner — no penalty, no combo reset. The HUD
// (src/ui.js, task 6.1) reads snapshot(), and the game-over flow (task 5.1)
// commits the run via endRun() and hands its report to the report card (6.2).

import { CONFIG } from '../config.js';

const FALLBACK_POINTS = 100; // used if an item type has no configured base value

/**
 * Read the persisted high score. Guarded so privacy modes (where
 * localStorage throws on access) fall back to a session-only score.
 * @returns {number}
 */
function loadHighScore(key) {
  try {
    const value = Number.parseInt(window.localStorage.getItem(key) ?? '', 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

/**
 * Persist the high score. Guarded for the same privacy-mode reasons.
 * @param {string} key
 * @param {number} score
 */
function saveHighScore(key, score) {
  try {
    window.localStorage.setItem(key, String(score));
  } catch {
    // storage unavailable — the session score simply won't persist
  }
}

/**
 * @returns {{
 *   awardHit: (itemType: string) => number,
 *   awardSweepBonus: (sweepPoints: number) => number,
 *   resetCombo: () => void,
 *   onMissedDespawn: () => void,
 *   endRun: () => { score: number, bestCombo: number, highScore: number },
 *   reset: () => void,
 *   getScore: () => number,
 *   snapshot: () => { score: number, combo: number, bestCombo: number, highScore: number },
 * }}
 */
export function createScoreSystem() {
  const { basePoints, comboMax, sweepMultiHitBonus } = CONFIG.scoring;

  let score = 0;
  let combo = 1; // multiplier applied to the next hit
  let bestCombo = 1;
  let highScore = loadHighScore(CONFIG.storageKey);

  return {
    /**
     * Award multiplied points for a whacked item, then bump the combo
     * multiplier toward its cap.
     * @param {'mug'|'wineGlass'|'plate'} itemType
     * @returns {number} points awarded for this hit
     */
    awardHit(itemType) {
      const base = basePoints[itemType] ?? FALLBACK_POINTS;
      const points = base * combo;
      score += points;
      combo = Math.min(combo + 1, comboMax);
      bestCombo = Math.max(bestCombo, combo);
      return points;
    },

    /**
     * Pay the max-charge multi-hit bonus (gameplay-updates task 4.7): a fixed
     * fraction of the points a sweep already earned, settled once when the
     * sweep resolves with two or more strikes. The combo multiplier is not
     * touched — the strikes themselves already bumped it via awardHit().
     * @param {number} sweepPoints - points the sweep's strikes earned
     * @returns {number} bonus points awarded
     */
    awardSweepBonus(sweepPoints) {
      const bonus = Math.round(sweepPoints * sweepMultiHitBonus);
      score += bonus;
      return bonus;
    },

    /** Reset the combo multiplier to 1x (swing whiff, task 2.5). */
    resetCombo() {
      combo = 1;
    },

    /**
     * Hook for items that scroll past the cat and despawn: silent, no
     * score change and no combo reset (spec: missed items carry no penalty).
     */
    onMissedDespawn() {
      // intentionally a no-op — kept as an explicit seam for the spawner
    },

    /**
     * Commit the run: persist the high score if this run beat it. Called by
     * the game-over flow (task 5.1).
     * @returns {{ score: number, bestCombo: number, highScore: number }}
     */
    endRun() {
      if (score > highScore) {
        highScore = score;
        saveHighScore(CONFIG.storageKey, highScore);
      }
      return { score, bestCombo, highScore };
    },

    /** Reset score/combo for a new run; the high score persists. */
    reset() {
      score = 0;
      combo = 1;
      bestCombo = 1;
    },

    /**
     * Current run score without the rest of the snapshot — the speed ramp
     * (gameplay-updates task 11.1) reads this every frame and doesn't need
     * the combo/high-score fields or a fresh object each tick.
     * @returns {number}
     */
    getScore() {
      return score;
    },

    /** Read-only view for HUD consumers (task 6.1). */
    snapshot() {
      return { score, combo, bestCombo, highScore };
    },
  };
}