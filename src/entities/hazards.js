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

import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Local item-record builder mirroring items.js's finishItem, with
 * `hazard: true`. Shadows are enabled on every mesh, same as items.
 */
function finishHazard(group, type) {
  group.traverse((node) => {
    if (node.isMesh) node.castShadow = true;
  });
  return { group, type, hit: false, hazard: true, vx: 0, vy: 0, spin: 0 };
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
 * Green cucumber: a capsule lying on its side, plus a darker stem cap.
 */
export function createCucumber() {
  const group = new THREE.Group();
  group.name = 'cucumber';

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.06, 0.3, 6, 12),
    new THREE.MeshStandardMaterial({
      color: CONFIG.colors.hazards.cucumber,
      roughness: 0.7,
    })
  );
  body.rotation.z = Math.PI / 2; // lie on its side
  body.position.y = 0.06; // capsule radius above the counter
  group.add(body);

  const stem = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x558b2f, roughness: 0.8 })
  );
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

  const plastic = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.hazards.sprayBottle,
    roughness: 0.4,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.3, 16), plastic);
  body.position.y = 0.15;
  group.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 12), trim);
  neck.position.y = 0.34;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.09), trim);
  head.position.set(0.02, 0.41, 0);
  group.add(head);

  const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 10), plastic);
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

  const shell = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.hazards.roomba,
    roughness: 0.35,
    metalness: 0.1,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0x212121, roughness: 0.6 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 24), shell);
  body.position.y = 0.045;
  group.add(body);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    trim
  );
  dome.position.y = 0.09;
  group.add(dome);

  const wheelGeometry = new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10);
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(wheelGeometry, trim);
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
  item.update = (dt) => {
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
 * Drive per-hazard updates (Roomba patrol) each frame. main.js calls this
 * after spawner.update so hazards scroll and patrol in the same tick.
 */
export function updateHazards(items, dt) {
  for (const item of items) {
    if (item.hazard && item.update) item.update(dt);
  }
}