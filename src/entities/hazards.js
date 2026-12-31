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
 * Visual scale for one hazard type: the per-type override from
 * CONFIG.visuals.hazardScaleByType when there is one, otherwise the shared
 * CONFIG.visuals.hazardScale. Lives here because finishHazard below is the
 * only place hazard scale is applied.
 *
 * @param {string} type one of CONFIG.hazards.types
 * @returns {number} uniform scale for the hazard's root Group
 */
function hazardScaleFor(type) {
  return CONFIG.visuals.hazardScaleByType[type] ?? CONFIG.visuals.hazardScale;
}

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
  // Visual scale (gameplay-updates task 5.1): hazards read clearly from the
  // spawn depth, with a per-type bump for the slim props. Applied once at build
  // time, so pooled `reset()` calls never touch it. Hit testing is lane-based
  // (CONFIG.hazards.extents), not mesh-based — keep the two in step by hand.
  group.scale.setScalar(hazardScaleFor(type));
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
 * Width of one lane, in world units. Lanes are the only spatial grammar the
 * game uses — pattern spawning (gameplay-updates task 3.2), hazard lane
 * reservations (task 3.3) and the max-charge sweep zone (task 4.2) all derive
 * from it, so it lives here once.
 */
export function laneWidth() {
  return (CONFIG.counter.halfWidth * 2) / CONFIG.lanes.count;
}

/** Centre x of lane `lane` (0 = left edge of the counter). */
export function laneCenterX(lane) {
  return -CONFIG.counter.halfWidth + laneWidth() * (lane + 0.5);
}

/** Lane index containing x, clamped to the counter. */
export function laneIndexForX(x) {
  const raw = Math.floor((x + CONFIG.counter.halfWidth) / laneWidth());
  return Math.max(0, Math.min(CONFIG.lanes.count - 1, raw));
}

/**
 * Bounds of the `zoneLanes`-wide sweep zone centred on the cat (gameplay-updates
 * task 4.2).
 *
 * The zone is lane-aligned and always contains the cat's own lane, so a sweep
 * never misses what the cat is standing directly in front of. Its second lane is
 * the neighbour on the side the cat is leaning toward within its own lane, which
 * keeps the reach symmetric across the counter: each outer lane is cleared only
 * from its own lane, and the middle lane from anywhere on the counter.
 *
 * With an odd lane count and an even `zoneLanes` the zone can never sit exactly
 * centred on the cat — it has to lean one way or the other. Tying that lean to
 * the cat's position inside its lane keeps the bias predictable and lets the
 * player choose which neighbour gets swept, rather than hard-coding it to the
 * right (which `Math.round`'s round-half-up did).
 */
export function laneZoneBounds(centerX) {
  const { zoneLanes } = CONFIG.paw;
  const count = CONFIG.lanes.count;
  const width = Math.min(zoneLanes, count);
  const lane = laneIndexForX(centerX);
  // Leaning left of the lane's centre pulls the zone onto the left neighbour.
  // Dead on the centre counts as leaning right, so the tie-break is stable.
  const start = Math.max(
    0,
    Math.min(count - width, lane - (centerX < laneCenterX(lane) ? 1 : 0)),
  );
  const end = start + width - 1;
  const { halfWidth } = CONFIG.counter;
  return {
    start,
    end,
    lanes: width,
    width: width * laneWidth(),
    xMin: -halfWidth + start * laneWidth(),
    xMax: -halfWidth + (end + 1) * laneWidth(),
  };
}

/**
 * Lanes a hazard of `type` blocks for spawning. The Roomba is wide enough to
 * cover two lanes (gameplay-updates task 3.3), so pattern placement reserves
 * both; everything else blocks a single lane.
 */
export function laneSpanFor(type) {
  return type === 'roomba' ? 2 : 1;
}

/**
 * X position of a random lane, centred within the counter. Same lane math as
 * spawner.js; exported so main.js's hazard-spawn hook places hazards on the
 * same lanes as items.
 */
export function randomLaneX() {
  return laneCenterX(Math.floor(Math.random() * CONFIG.lanes.count));
}

/**
 * Lanes occupied by records already sitting within `clearanceZ` of `z`
 * (gameplay-updates task 3.3). Derived from the live `items` array rather than
 * stored, so a reservation expires on its own once the record scrolls past the
 * spawn depth — no bookkeeping to keep in sync. Every record type reserves its
 * own lane (a Roomba reserves its two-lane span), so a pattern placed after a
 * hazard or a powerup can never double-book the lane that pickup occupies.
 *
 * A Roomba anchors its resolved patrol span on the record (`spanLanes`, set on
 * the first patrol tick and cleared on pool reset); that anchored span wins
 * over re-derivation, because the patrol carries the centre across the lane
 * boundary and re-deriving from the current x would re-lean the span onto the
 * wrong pair of lanes.
 *
 * @param {Array} items shared record array (items + hazards + powerups)
 * @param {number} z spawn depth
 * @returns {Set<number>} reserved lane indices
 */
export function reservedLanes(items, z) {
  const { clearanceZ } = CONFIG.spawner;
  const reserved = new Set();
  const count = CONFIG.lanes.count;
  for (const item of items) {
    if (Math.abs(item.group.position.z - z) >= clearanceZ) continue;
    if (item.spanLanes) {
      reserved.add(item.spanLanes[0]);
      reserved.add(item.spanLanes[1]);
      continue;
    }
    const centre = laneIndexForX(item.group.position.x);
    reserved.add(centre);
    if (laneSpanFor(item.type) > 1) {
      // Reserve the neighbour on the counter-centre side too, so an outer lane
      // always stays clear and the pattern remains dodgeable.
      const middle = (count - 1) / 2;
      const neighbour =
        centre === middle
          ? Math.min(count - 1, centre + 1)
          : centre + Math.sign(middle - centre);
      if (neighbour >= 0 && neighbour < count) reserved.add(neighbour);
    }
  }
  return reserved;
}

/**
 * Overlap-aware spawn x (game-improvements task 3.2). Picks a lane centre, but
 * rejects any candidate that would sit within `clearanceZ` in z **and**
 * `clearanceX` laterally of a record already in the shared `items` array at
 * the spawn depth. Two complementary checks: every live record within
 * `clearanceZ` of `z` reserves its full lane span (reservedLanes — the Roomba
 * reserves two lanes), and the centre-distance `clearanceX` separation still
 * rejects candidates that would intersect anything parked at the spawn depth.
 * The span reservation is what catches wide hazards: clearanceX (1.2) is
 * smaller than the lane pitch (2.0), so a centre-only check lets an
 * adjacent-lane candidate slip inside the Roomba's two-lane span.
 *
 * Sweeps every lane in turn — bounded random retries could miss the last free
 * lane and fall back onto an occupied one — picking at random among the lanes
 * that are both unreserved and clear of the clearance; if every lane is
 * blocked, the lane with the largest minimum separation wins so placement
 * degrades gracefully instead of looping forever.
 *
 * Lives beside randomLaneX because this module owns the lane maths, and both
 * the spawner's item placement and the hazard spawn hook push into the same
 * items array — one check covers items and hazards alike.
 *
 * @param {Array} items shared record array (items + hazards + powerups)
 * @param {number} z spawn depth the new record will occupy
 * @param {object} [options]
 * @param {Array<{x:number, z:number}>} [options.provisional] placements already
 *   chosen for the current pattern; checked exactly like live records so the
 *   members of one pattern never overlap each other (task 3.2).
 * @param {Set<number>} [options.avoidLanes] extra lanes to skip on top of the
 *   live span reservations (task 3.3); unioned in, never replaces them.
 * @param {number|null} [options.preferredLane] lane this record wants; taken
 *   outright when free, otherwise the search falls through to the sweep.
 * @returns {number} x position for the new record
 */
export function findSpawnX(items, z, options = {}) {
  const { clearanceX, clearanceZ } = CONFIG.spawner;
  const { provisional = [], avoidLanes = null, preferredLane = null } = options;

  // Minimum |x| separation from anything within clearanceZ of the spawn depth.
  const separationAt = (x) => {
    let min = Infinity;
    for (const item of items) {
      if (Math.abs(item.group.position.z - z) >= clearanceZ) continue;
      const separation = Math.abs(item.group.position.x - x);
      if (separation < min) min = separation;
    }
    for (const placed of provisional) {
      if (Math.abs(placed.z - z) >= clearanceZ) continue;
      const separation = Math.abs(placed.x - x);
      if (separation < min) min = separation;
    }
    return min;
  };

  // Span-aware lane blocking: every record already at the spawn depth reserves
  // its full lane span (reservedLanes — the Roomba reserves two lanes), plus
  // any lanes the caller asked to skip. Without this the centre-distance check
  // alone lets an adjacent-lane candidate slip inside a wide hazard's span —
  // clearanceX (1.2) is smaller than the lane pitch (2.0), so a heart placed
  // "clear" of the Roomba's centre still sat on its body.
  const occupied = new Set(reservedLanes(items, z));
  if (avoidLanes) {
    for (const lane of avoidLanes) occupied.add(lane);
  }

  const laneFree = (lane) => !occupied.has(lane);

  // Preferred lane first: pattern members claim their lane outright, which is
  // what lands a 3-item pattern in three distinct lanes.
  if (preferredLane !== null && laneFree(preferredLane)) {
    const x = laneCenterX(preferredLane);
    if (separationAt(x) >= clearanceX) return x;
  }

  // Deterministic sweep over every lane: the one genuinely free lane can never
  // be missed the way bounded random retries could (that fallback is what
  // stacked pickups on top of hazards). Variety survives because the pick is
  // uniform among the lanes that clear the clearance.
  const clearLanes = [];
  let best = -1;
  let bestSeparation = -Infinity;

  for (let lane = 0; lane < CONFIG.lanes.count; lane += 1) {
    if (!laneFree(lane)) continue;
    const minSeparation = separationAt(laneCenterX(lane));
    if (minSeparation >= clearanceX) clearLanes.push(lane);
    if (minSeparation > bestSeparation) {
      bestSeparation = minSeparation;
      best = lane;
    }
  }

  if (clearLanes.length > 0) {
    return laneCenterX(clearLanes[Math.floor(Math.random() * clearLanes.length)]);
  }
  // Every lane is avoided or blocked — take the most-separated candidate found.
  if (best >= 0) return laneCenterX(best);
  return randomLaneX();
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
 * carries an `update(dt)` closure that patrols the full width of the two
 * lanes it occupies — bounds captured on the first tick from the spawn x and
 * inset by the footprint so the body stays inside the counter (task 4.2).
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

  // Patrol state (task 4.2): bounce across the FULL width of the two lanes
  // the Roomba occupies. On the first tick the spawn x picks the lane, the
  // neighbour is chosen with the same lean reservedLanes() uses (the middle
  // lane leans right, outer lanes lean toward the counter centre), and the
  // patrol bounds are that two-lane span inset by the footprint — so the
  // body sweeps both lanes edge to edge without leaving the counter or
  // crossing into the third, kept-clear lane.
  let minX = null;
  let maxX = null;
  let dir = Math.random() < 0.5 ? -1 : 1;
  function patrol(dt) {
    if (minX === null) {
      const { halfWidth } = CONFIG.counter;
      const count = CONFIG.lanes.count;
      const lane = laneIndexForX(group.position.x);
      const middle = (count - 1) / 2;
      const neighbour =
        lane === middle
          ? Math.min(count - 1, lane + 1)
          : lane + Math.sign(middle - lane);
      const start = Math.max(0, Math.min(lane, neighbour));
      const end = Math.min(count - 1, Math.max(lane, neighbour));
      // Anchor the occupied span on the record so reservedLanes() keeps
      // reserving these two lanes even after the patrol carries the centre
      // across the lane boundary. Re-deriving from the current x would
      // re-lean (the middle lane leans right) and free the claimed lane
      // while the body still sweeps it — spawning pickups onto the Roomba.
      item.spanLanes = [start, end];
      const lw = laneWidth();
      minX = -halfWidth + start * lw + ROOMBA_HALF_WIDTH;
      maxX = -halfWidth + (end + 1) * lw - ROOMBA_HALF_WIDTH;
      group.position.x = Math.max(minX, Math.min(maxX, group.position.x));
    }
    const { patrolSpeed } = CONFIG.hazards.roomba;
    group.position.x += dir * patrolSpeed * dt;
    if (group.position.x >= maxX) {
      group.position.x = maxX;
      dir = -1;
    } else if (group.position.x <= minX) {
      group.position.x = minX;
      dir = 1;
    }
  }
  item.update = patrol;

  // Pooled recycling (task 7.2): Game.js nulls `update` on a hazard↔cat hit,
  // and a reused record must re-derive its patrol bounds from the NEW spawn
  // x — so reset restores the patrol closure and clears the bounds/dir and
  // the anchored span reservation.
  const resetRecord = item.reset;
  item.reset = () => {
    item.update = patrol;
    minX = null;
    maxX = null;
    dir = Math.random() < 0.5 ? -1 : 1;
    item.spanLanes = null;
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