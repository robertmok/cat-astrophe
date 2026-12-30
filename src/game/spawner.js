// Spawn director (task 3.2) — rate-limited spawning of scoring items ahead of
// the cat, plus the scroll translation and culling that makes them "approach".
//
// createSpawner(scene, items, options) -> { update(dt, speed), reset() }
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

import { CONFIG } from '../config.js';
import { createItem as buildItem } from '../entities/items.js';
// Shared lane maths — hazards.js owns the single definition (task 4.5 dedupe),
// including the overlap-aware findSpawnX (game-improvements task 3.3).
import { findSpawnX } from '../entities/hazards.js';

const ITEM_TYPES = ['mug', 'wineGlass', 'plate'];

/** A fresh random spawn interval (rate limiting between spawns). */
function randomInterval() {
  const { intervalMin, intervalMax } = CONFIG.spawner;
  return intervalMin + Math.random() * (intervalMax - intervalMin);
}

/**
 * @param {THREE.Scene} scene scene to add spawned item groups to
 * @param {Array} items shared item array (same one hitTest, updateHazards, and
 *   the hazard collision pass in main.js consume)
 * @param {object} [options]
 * @param {(items: Array, scene: THREE.Scene) => void} [options.spawnHazard]
 *   hazard spawner hook: called alongside every item spawn. Spawned hazards
 *   scroll with the counter and cull through this same update loop.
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
    createItem = buildItem,
    releaseItem = null,
  } = options;
  const { spawnZ, despawnZ, seedSpacing } = CONFIG.spawner;

  let timer = randomInterval();

  function spawnAt(z) {
    const type = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
    const item = createItem(type);
    item.group.position.set(findSpawnX(items, z), 0, z);
    scene.add(item.group);
    items.push(item);
    return item;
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
     */
    update(dt, speed) {
      timer -= dt;
      if (timer <= 0) {
        spawnAt(spawnZ);
        if (spawnHazard) spawnHazard(items, scene);
        timer = randomInterval();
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