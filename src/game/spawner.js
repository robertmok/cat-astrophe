// Spawn director (task 3.2) — rate-limited spawning of scoring items ahead of
// the cat, plus the scroll translation and culling that makes them "approach".
//
// createSpawner(scene, items, options) -> { update(dt, speed, intervalScale), reset() }
//
// Items are built by entities/items.js (task 3.1) and pushed into the same
// `items` array the swing hit test (task 2.5) sweeps, so spawned items are
// whackable immediately. Knocked-item physics (task 3.3) lives in items.js and
// scoring (task 3.4) in game/ScoreSystem.js, both wired from main.js; struck
// items tumble with gravity instead of scrolling off.
//
// "Alternating with hazards (see 4)": hazards now exist (task 4.x), so main.js
// passes the `spawnHazard` hook and hazards spawn alongside items; the hook is
// still optional — with none supplied, only items spawn.
//
// Pattern spawning (gameplay-updates task 3.2): each spawn tick places a
// weighted 1–3 item pattern instead of a lone item, one member per lane, with
// hazard lanes reserved first (task 3.3) so a pattern never walls off the cat.

import { CONFIG } from '../config.js';
import { createItem as buildItem } from '../entities/items.js';
// Shared lane maths — hazards.js owns the single definition (task 4.5 dedupe),
// including the overlap-aware findSpawnX (game-improvements task 3.3) and the
// lane reservations pattern spawning needs (gameplay-updates task 3.3).
import { findSpawnX, reservedLanes } from '../entities/hazards.js';

const ITEM_TYPES = ['mug', 'wineGlass', 'plate'];

/** A fresh random spawn interval (rate limiting between spawns). */
function randomInterval() {
  const { intervalMin, intervalMax } = CONFIG.spawner;
  return intervalMin + Math.random() * (intervalMax - intervalMin);
}

/**
 * Pattern size for one spawn tick (gameplay-updates task 3.2): a weighted pick
 * from `minItems`..`maxItems`, biased toward the small end so a 3-item wall
 * stays a treat rather than the norm. Clamped to the lane count so a pattern
 * can never be asked for more lanes than the counter has.
 */
function pickPatternSize() {
  const { minItems, maxItems } = CONFIG.spawner.pattern;
  const { count } = CONFIG.lanes;
  const max = Math.min(maxItems, count);
  const min = Math.min(minItems, max);
  // Weights fall off linearly with size: 3, 2, 1 for a 1..3 pattern.
  const weights = [];
  let total = 0;
  for (let n = min; n <= max; n += 1) {
    const weight = max - n + 1;
    weights.push(weight);
    total += weight;
  }
  let roll = Math.random() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return min + i;
  }
  return min;
}

/** Shuffle [0..count) so pattern members spread across the counter. */
function shuffledLanes() {
  const lanes = Array.from({ length: CONFIG.lanes.count }, (_, i) => i);
  for (let i = lanes.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
  }
  return lanes;
}

/**
 * @param {THREE.Scene} scene scene to add spawned item groups to
 * @param {Array} items shared item array (same one hitTest, updateHazards, and
 *   the hazard collision pass in main.js consume)
 * @param {object} [options]
 * @param {(items: Array, scene: THREE.Scene) => void} [options.spawnHazard]
 *   hazard spawner hook: called alongside every item spawn. Spawned hazards
 *   scroll with the counter and cull through this same update loop.
 * @param {(items: Array, scene: THREE.Scene) => void} [options.spawnPowerup]
 *   powerup hook (powerup-items task 2.1): called after the hazard hook on
 *   every spawn tick, so the hazard's lane reservation is already in the live
 *   array when the hook places its pickup. The hook owns the chance roll;
 *   spawned powerups scroll and cull through this same update loop.
 * @param {(type: string) => object} [options.createItem]
 *   item factory (task 7.2): Game.js passes a pooled acquire so spawns
 *   recycle records instead of rebuilding them; defaults to the plain builder.
 * @param {(item: object) => void} [options.releaseItem]
 *   recycle hook (task 7.2): called for every culled item so its record can
 *   go back to the pool; omit to keep the old remove-only behaviour.
 */
export function createSpawner(scene, items, options = {}) {
  const {
    spawnHazard = null,
    spawnPowerup = null,
    createItem = buildItem,
    releaseItem = null,
  } = options;
  const { spawnZ, despawnZ, seedSpacing } = CONFIG.spawner;

  let timer = randomInterval();

  /** Place one record of `type` at (x, z), add it to the scene and the array. */
  function place(type, x, z) {
    const item = createItem(type);
    item.group.position.set(x, 0, z);
    scene.add(item.group);
    items.push(item);
    return item;
  }

  const randomType = () => ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];

  /** Spawn a single item — used for the boot/restart seeding layout. */
  function spawnAt(z) {
    return place(randomType(), findSpawnX(items, z), z);
  }

  /**
   * Spawn a pattern of 1–3 items into distinct lanes (gameplay-updates
   * task 3.2). Each member is placed through findSpawnX with the lanes already
   * claimed this tick passed as `avoidLanes` and the members placed so far as
   * `provisional`, so no two members share a lane and none of them overlap
   * each other or a record already near the spawn depth.
   *
   * If a member cannot find a free lane the pattern is placed one item short
   * rather than doubling up on a lane — a 3-item wall with two members stacked
   * would be undodgeable.
   */
  function spawnPattern(z) {
    const size = pickPatternSize();
    // Reservations are derived from the live array (task 3.3): every record
    // that already sits at the spawn depth has its lane taken away from the
    // pattern before placement starts — the Roomba reserves two, and a hazard
    // or powerup placed earlier this tick reserves its own.
    const avoidLanes = reservedLanes(items, z);
    const provisional = [];
    let placed = 0;

    for (const lane of shuffledLanes()) {
      if (placed >= size) break;
      if (avoidLanes.has(lane)) continue;
      const x = findSpawnX(items, z, { provisional, avoidLanes, preferredLane: lane });
      place(randomType(), x, z);
      provisional.push({ x, z });
      placed += 1;
    }
    return placed;
  }

  // Seed a few items down the counter so the run has immediate action instead
  // of an empty stretch while the first interval elapses. Re-run on restart
  // (task 5.2) once the counter has been cleared, so a fresh run looks like a
  // fresh boot rather than an empty stretch.
  function seed() {
    for (let z = spawnZ; z < 0; z += seedSpacing) {
      spawnAt(z);
    }
  }
  seed();

  return {
    /**
     * Spawn on the rate-limited timer, scroll every item toward the player at
     * `speed` (+z), and cull items that pass behind the camera. Culling keeps
     * the array/scene bounded; missed-item scoring consequences belong to
     * task 3.4.
     *
     * `intervalScale` (gameplay-updates task 11.1, default 1) multiplies the
     * random spawn interval: Game.js passes baseSpeed / currentSpeed so the
     * spacing between spawn waves stays constant as the speed ramp steps up —
     * the challenge rises through reaction time instead of stretched-out rows.
     */
    update(dt, speed, intervalScale = 1) {
      timer -= dt;
      if (timer <= 0) {
        // Hazard first (gameplay-updates task 3.3): the hazard's lane
        // reservation is derived from the live items array, so placing the
        // hazard before the pattern is what lets the pattern skip its lanes.
        if (spawnHazard) spawnHazard(items, scene);
        // Powerup second (powerup-items task 2.1): the hazard's lane
        // reservation is already in the live array, so the hook's findSpawnX
        // keeps the pickup off hazard lanes — and spawnPattern below reads the
        // same array, so the pattern yields to the powerup's lane too.
        if (spawnPowerup) spawnPowerup(items, scene);
        spawnPattern(spawnZ);
        timer = randomInterval() * Math.max(intervalScale, CONFIG.spawner.ramp.floor);
      }

      const step = speed * dt;
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const item = items[i];
        // Struck items (task 3.3) ride their own ballistic path — the physics
        // step in main.js owns their motion — so they stop scrolling with the
        // counter and are culled here only if they somehow linger.
        if (item.hit) {
          if (item.group.position.y < -20) {
            scene.remove(item.group);
            items.splice(i, 1);
            if (releaseItem) releaseItem(item);
          }
          continue;
        }
        item.group.position.z += step;
        if (item.group.position.z > despawnZ) {
          scene.remove(item.group);
          items.splice(i, 1);
          if (releaseItem) releaseItem(item);
        }
      }
    },

    /** Reset the spawn timer (for the task 5.2 restart). */
    reset() {
      timer = randomInterval();
    },

    /** Re-seed the counter with fresh items (task 5.2 restart). */
    seed,
  };
}