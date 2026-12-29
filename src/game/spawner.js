// Spawn director (task 3.2) — rate-limited spawning of scoring items ahead of
// the cat, plus the scroll translation and culling that makes them "approach".
//
// createSpawner(scene, items, options) -> { update(dt, speed), reset() }
//
// Items are built by entities/items.js (task 3.1) and pushed into the same
// `items` array the swing hit test (task 2.5) sweeps, so spawned items are
// whackable immediately. Knocked-item physics (gravity/spin, task 3.3) and the
// scoring side of missed-item despawns (task 3.4) are deliberately not here;
// struck items simply scroll on and get culled behind the camera until 3.3.
//
// "Alternating with hazards (see 4)": hazard builders arrive in task 4.x, so
// the alternation is a documented hook — pass `spawnHazard` now and it will be
// called alongside every item spawn; with no hook (current state) only items
// spawn.

import { CONFIG } from '../config.js';
import { createItem } from '../entities/items.js';

const ITEM_TYPES = ['mug', 'wineGlass', 'plate'];

/** X position of a random lane, centred within the counter. */
function randomLaneX() {
  const { count } = CONFIG.lanes;
  const { halfWidth } = CONFIG.counter;
  const laneWidth = (halfWidth * 2) / count;
  const lane = Math.floor(Math.random() * count);
  return -halfWidth + laneWidth * (lane + 0.5);
}

/** A fresh random spawn interval (rate limiting between spawns). */
function randomInterval() {
  const { intervalMin, intervalMax } = CONFIG.spawner;
  return intervalMin + Math.random() * (intervalMax - intervalMin);
}

/**
 * @param {THREE.Scene} scene scene to add spawned item groups to
 * @param {Array} items shared item array (same one hitTest consumes)
 * @param {{ spawnHazard?: (items: Array, scene: THREE.Scene) => void }} [options]
 *   hazard spawner hook, wired by task 4.x
 */
export function createSpawner(scene, items, options = {}) {
  const { spawnHazard = null } = options;
  const { spawnZ, despawnZ, seedSpacing } = CONFIG.spawner;

  let timer = randomInterval();

  function spawnAt(z) {
    const type = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
    const item = createItem(type);
    item.group.position.set(randomLaneX(), 0, z);
    scene.add(item.group);
    items.push(item);
    return item;
  }

  // Seed a few items down the counter so the run has immediate action instead
  // of an empty stretch while the first interval elapses.
  for (let z = spawnZ; z < 0; z += seedSpacing) {
    spawnAt(z);
  }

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
          }
          continue;
        }
        item.group.position.z += step;
        if (item.group.position.z > despawnZ) {
          scene.remove(item.group);
          items.splice(i, 1);
        }
      }
    },

    /** Reset the spawn timer (for the task 5.2 restart). */
    reset() {
      timer = randomInterval();
    },
  };
}