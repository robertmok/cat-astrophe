// Hazard builders (task 4.1) — all procedural, no asset files.
//
// Hazards share the item record shape from items.js so they live in the same
// `items` array and scroll/despawn with the counter, but carry `hazard: true`
// so the hit test (task 2.5) skips them and the collision pass (task 4.3) can
// single them out:
//   { group, type, hit: false, hazard: true, vx: 0, vy: 0, spin: 0 }
// Like items, the group origin sits on the counter surface (y = 0, see
// scene/kitchen.js), so the spawner only needs to place x and z.
//
// The Roomba additionally patrols side-to-side (task 4.2); its record carries
// an `update(dt)` closure that main.js drives each frame via updateHazards().
//
// Perf pass (task 7.2): geometries and materials are module-level singletons
// shared by every hazard of that type, and despawned records are recycled
// through createHazardPool() instead of being torn down and rebuilt.

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createTypedPool } from '../game/objectPool.js';

// --- Shared GPU resources (task 7.2) ----------------------------------------
// One geometry + material per visual part, built at module load and reused
// for the page's lifetime — same pattern as items.js. Spawning then costs
// only the Group/Mesh wrappers, and pooled records never need disposing.

const CUCUMBER_RES = {
  body: new THREE.CapsuleGeometry(0.06, 0.3, 6, 12),
  bodyMaterial: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.hazards.cucumber,
    roughness: 0.7,
  }),
  stem: new THREE.SphereGeometry(0.035, 8, 8),
  stemMaterial: new THREE.MeshStandardMaterial({ color: 0x558b2f, roughness: 0.8 }),
};

const BOTTLE_RES = {
  plastic: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.hazards.sprayBottle,
    roughness: 0.4,
  }),
  trim: new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.5 }),
  body: new THREE.CylinderGeometry(0.09, 0.1, 0.3, 16),
  neck: new THREE.CylinderGeometry(0.035, 0.035, 0.08, 12),
  head: new THREE.BoxGeometry(0.16, 0.07, 0.09),
  nozzle: new THREE.ConeGeometry(0.025, 0.06, 10),
};

const ROOMBA_RES = {
  shell: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.hazards.roomba,
    roughness: 0.35,
    metalness: 0.1,
  }),
  trim: new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.6 }),
  body: new THREE.CylinderGeometry(0.38, 0.38, 0.09, 24),
  dome: new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  wheel: new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10),
};

/**
 * Local item-record builder mirroring items.js's finishItem, with
 * `hazard: true`. Shadows are enabled on every mesh, same as items. The
 * `reset()` it attaches restores the record to its pristine spawn state so
 * pooled records can be reused (task 7.2).
 */
function finishHazard(group, type) {
  group.traverse((node) => {
    if (node.isMesh) node.castShadow = true;
  });
  const item = { group, type, hit: false, hazard: true, vx: 0, vy: 0, spin: 0 };
  item.reset = () => {
    item.hit = false;
    item.vx = 0;
    item.vy = 0;
    item.spin = 0;
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
  };
  return item;
}

/**
 * X position of a random lane, centred within the counter. Same lane math as
 * spawner.js; exported so main.js's hazard-spawn hook places hazards on the
 * same lanes as items.
 */
export function randomLaneX() {
  const { count } = CONFIG.lanes;
  const { halfWidth } = CONFIG.counter;
  const laneWidth = (halfWidth * 2) / count;
  const lane = Math.floor(Math.random() * count);
  return -halfWidth + laneWidth * (lane + 0.5);
}

/**
 * Overlap-aware spawn x (game-improvements task 3.2). Picks a lane centre, but
 * rejects any candidate that would sit within `clearanceZ` in z **and**
 * `clearanceX` laterally of a record already in the shared `items` array at
 * the spawn depth. Bounded retries (`overlapRetries`); if every candidate is
 * blocked, falls back to the candidate with the largest minimum separation so
 * placement degrades gracefully instead of looping forever.
 *
 * Lives beside randomLaneX because this module owns the lane maths, and both
 * the spawner's item placement and the hazard spawn hook push into the same
 * items array — one check covers items and hazards alike.
 *
 * @param {Array} items shared record array (items + hazards)
 * @param {number} z spawn depth the new record will occupy
 * @returns {number} x position for the new record
 */
export function findSpawnX(items, z) {
  const { clearanceX, clearanceZ, overlapRetries } = CONFIG.spawner;
  let best = randomLaneX();
  let bestSeparation = -Infinity;

  for (let attempt = 0; attempt < overlapRetries; attempt += 1) {
    const x = randomLaneX();

    let blocked = false;
    let minSeparation = Infinity;
    for (const item of items) {
      if (Math.abs(item.group.position.z - z) >= clearanceZ) continue;
      const separation = Math.abs(item.group.position.x - x);
      if (separation < clearanceX) blocked = true;
      if (separation < minSeparation) minSeparation = separation;
    }

    if (!blocked) return x;
    if (minSeparation > bestSeparation) {
      bestSeparation = minSeparation;
      best = x;
    }
  }

  // Every retry collided — take the most-separated candidate found.
  return best;
}

/**
 * Green cucumber: a capsule lying on its side, plus a darker stem cap.
 */
export function createCucumber() {
  const group = new THREE.Group();
  group.name = 'cucumber';

  // Shared resources (task 7.2) — only the Mesh wrappers are per-instance.
  const body = new THREE.Mesh(CUCUMBER_RES.body, CUCUMBER_RES.bodyMaterial);
  body.rotation.z = Math.PI / 2; // lie on its side
  body.position.y = 0.06; // capsule radius above the counter
  group.add(body);

  const stem = new THREE.Mesh(CUCUMBER_RES.stem, CUCUMBER_RES.stemMaterial);
  stem.position.set(0.21, 0.07, 0);
  group.add(stem);

  return finishHazard(group, 'cucumber');
}

/**
 * Spray bottle: upright body, neck, trigger head and a forward nozzle.
 */
export function createSprayBottle() {
  const group = new THREE.Group();
  group.name = 'sprayBottle';

  const { plastic, trim } = BOTTLE_RES;

  const body = new THREE.Mesh(BOTTLE_RES.body, plastic);
  body.position.y = 0.15;
  group.add(body);

  const neck = new THREE.Mesh(BOTTLE_RES.neck, trim);
  neck.position.y = 0.34;
  group.add(neck);

  const head = new THREE.Mesh(BOTTLE_RES.head, trim);
  head.position.set(0.02, 0.41, 0);
  group.add(head);

  const nozzle = new THREE.Mesh(BOTTLE_RES.nozzle, plastic);
  nozzle.rotation.z = -Math.PI / 2; // point along +x
  nozzle.position.set(0.13, 0.41, 0);
  group.add(nozzle);

  return finishHazard(group, 'sprayBottle');
}

/**
 * Roomba: low cylinder body, sensor dome and side wheel details. The record
 * carries an `update(dt)` closure that patrols side-to-side within
 * CONFIG.hazards.roomba.patrolRange of a centre captured on the first tick,
 * shifted inward so the whole window stays inside the counter bounds
 * (task 4.2).
 */

// Approximate half-width of the roomba footprint (body radius 0.38 plus the
// side-wheel overhang at ±0.36). Used to keep patrols inside the counter.
const ROOMBA_HALF_WIDTH = 0.4;

export function createRoomba() {
  const group = new THREE.Group();
  group.name = 'roomba';

  const { shell, trim } = ROOMBA_RES;

  const body = new THREE.Mesh(ROOMBA_RES.body, shell);
  body.position.y = 0.045;
  group.add(body);

  const dome = new THREE.Mesh(ROOMBA_RES.dome, trim);
  dome.position.y = 0.09;
  group.add(dome);

  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(ROOMBA_RES.wheel, trim);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 0.36, 0.035, 0);
    group.add(wheel);
  }

  const item = finishHazard(group, 'roomba');

  // Patrol state (task 4.2): bounce between baseX ± patrolRange, where baseX
  // is the spawn x captured on the first tick, clamped inward so the full
  // window fits between the counter edges (|x| ≤ halfWidth − footprint).
  let baseX = null;
  let dir = Math.random() < 0.5 ? -1 : 1;
  function patrol(dt) {
    if (baseX === null) {
      const { patrolRange } = CONFIG.hazards.roomba;
      const maxCentre =
        CONFIG.counter.halfWidth - ROOMBA_HALF_WIDTH - patrolRange;
      baseX = Math.max(-maxCentre, Math.min(maxCentre, group.position.x));
      group.position.x = baseX;
    }
    const { patrolSpeed, patrolRange } = CONFIG.hazards.roomba;
    group.position.x += dir * patrolSpeed * dt;
    if (group.position.x >= baseX + patrolRange) {
      group.position.x = baseX + patrolRange;
      dir = -1;
    } else if (group.position.x <= baseX - patrolRange) {
      group.position.x = baseX - patrolRange;
      dir = 1;
    }
  }
  item.update = patrol;

  // Pooled recycling (task 7.2): Game.js nulls `update` on a hazard↔cat hit,
  // and a reused record must re-centre its patrol on the NEW spawn x — so
  // reset restores the patrol closure and clears baseX/dir.
  const resetRecord = item.reset;
  item.reset = () => {
    item.update = patrol;
    baseX = null;
    dir = Math.random() < 0.5 ? -1 : 1;
    resetRecord();
  };

  return item;
}

const BUILDERS = {
  cucumber: createCucumber,
  sprayBottle: createSprayBottle,
  roomba: createRoomba,
};

/**
 * Build a hazard record for `type`. Throws on unknown types so a bad
 * CONFIG.hazards.types entry fails loudly at spawn time.
 * @param {string} type one of CONFIG.hazards.types
 */
export function createHazard(type) {
  const builder = BUILDERS[type];
  if (!builder) {
    throw new Error(`Unknown hazard type: ${type}`);
  }
  return builder();
}

/**
 * Typed hazard pool (task 7.2): `acquire(type)` returns a record — freshly
 * built on first use, recycled afterwards — with `reset()` restoring its
 * pristine spawn state (including the Roomba's patrol closure). Geometries
 * and materials are shared singletons, so pooling replaces disposal.
 */
export function createHazardPool() {
  return createTypedPool(BUILDERS);
}

/**
 * Drive per-hazard updates (Roomba patrol) each frame. main.js calls this
 * after spawner.update so hazards scroll and patrol in the same tick.
 */
export function updateHazards(items, dt) {
  for (const item of items) {
    if (item.hazard && item.update) item.update(dt);
  }
}