// Scoring item builders (task 3.1) — all procedural, no asset files.
//
// Each builder returns the item shape consumed by the swing hit test
// (task 2.5) and the knocked-item physics (task 3.3):
//   { group: THREE.Group, type: string, hit: false, hazard: false,
//     vx: 0, vy: 0, spin: 0 }
// The group origin sits on the counter surface (top face at y = 0, see
// scene/kitchen.js), so the spawner (task 3.2) only needs to place x/z.

import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Shared finisher: enables shadow casting on every mesh and wraps the group
 * in the item contract. `hazard: false` keeps hitTest's hazard check honest
 * for items (task 4.x hazards will carry `hazard: true`).
 */
function finishItem(group, type) {
  group.traverse((node) => {
    if (node.isMesh) node.castShadow = true;
  });
  return { group, type, hit: false, hazard: false, vx: 0, vy: 0, spin: 0 };
}

/** Mug: cylinder body + torus handle, warm red ceramic. */
export function createMug() {
  const group = new THREE.Group();
  group.name = 'mug';

  const ceramic = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.mug,
    roughness: 0.35,
  });

  // Body: slightly tapered cylinder resting on the counter.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.5, 16), ceramic);
  body.position.y = 0.25;
  group.add(body);

  // Handle: torus ring on the +x side, plane vertical so it reads as a handle.
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 16), ceramic);
  handle.position.set(0.24, 0.27, 0);
  group.add(handle);

  return finishItem(group, 'mug');
}

/** Wine glass: cylinder stem + cone cup (tip down), purple glass. */
export function createWineGlass() {
  const group = new THREE.Group();
  group.name = 'wineGlass';

  const glass = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.wineGlass,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });

  // Stem: thin cylinder standing on the counter.
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), glass);
  stem.position.y = 0.25;
  group.add(stem);

  // Cup: cone flipped tip-down so its point meets the stem top (y = 0.5),
  // rim opening up at y = 1.0.
  const cup = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 16), glass);
  cup.rotation.x = Math.PI;
  cup.position.y = 0.75;
  group.add(cup);

  return finishItem(group, 'wineGlass');
}

/** Plate: shallow tapered cylinder disc, soft blue. */
export function createPlate() {
  const group = new THREE.Group();
  group.name = 'plate';

  const ceramic = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.plate,
    roughness: 0.3,
  });

  // Wider at the top than the bottom: reads as a shallow dish, not a drum.
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.07, 24), ceramic);
  disc.position.y = 0.035; // bottom face flush with the counter
  group.add(disc);

  return finishItem(group, 'plate');
}

const BUILDERS = {
  mug: createMug,
  wineGlass: createWineGlass,
  plate: createPlate,
};

/**
 * Factory used by the spawner (task 3.2): build an item by type name.
 * @param {'mug'|'wineGlass'|'plate'} type
 */
export function createItem(type) {
  const builder = BUILDERS[type];
  if (!builder) {
    throw new Error(`Unknown item type: ${type}`);
  }
  return builder();
}

/**
 * Knock-off physics step (task 3.3): advance struck items along the ballistic
 * path their paw impulse started — gravity pulls `vy` down, `vx`/`vy` move the
 * group, and `spin` tumbles it. Called every frame for `hit === true` items
 * only; unhit items keep scrolling with the counter (see spawner.js).
 *
 * @param {object} item - an item from `finishItem` with hit/vx/vy/spin set
 * @param {number} dt - frame delta in seconds
 * @returns {boolean} true once the item has fallen past the floor or left the
 *   play field sideways and should be despawned (task 3.4 scoring hooks in there)
 */
export function updateItemPhysics(item, dt) {
  const { gravity, floorY, outOfBoundsX } = CONFIG.physics;
  item.vy -= gravity * dt;
  item.group.position.x += item.vx * dt;
  item.group.position.y += item.vy * dt;
  item.group.rotation.y += item.spin * dt;
  return (
    item.group.position.y < floorY ||
    Math.abs(item.group.position.x) > outOfBoundsX
  );
}

/**
 * Free GPU resources for a despawned item. Geometries and materials are
 * created per item inside each builder, so they are safe to dispose here;
 * a seen-set guards against double-dispose if an item is removed twice.
 * @param {THREE.Object3D} group - the item's group root
 */
export function disposeItem(group) {
  const seen = new Set();
  group.traverse((node) => {
    if (!node.isMesh) return;
    if (node.geometry && !seen.has(node.geometry)) {
      seen.add(node.geometry);
      node.geometry.dispose();
    }
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    for (const material of materials) {
      if (material && !seen.has(material)) {
        seen.add(material);
        material.dispose();
      }
    }
  });
}