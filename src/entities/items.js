// Scoring item builders (task 3.1) — all procedural, no asset files.
//
// Each builder returns the item shape consumed by the swing hit test
// (task 2.5) and the knocked-item physics (task 3.3):
//   { group: THREE.Group, type: string, hit: false, hazard: false,
//     vx: 0, vy: 0, spin: 0, reset() }
// The group origin sits on the counter surface (top face at y = 0, see
// scene/kitchen.js), so the spawner (task 3.2) only needs to place x/z.
//
// Perf pass (task 7.2): geometries and materials are module-level singletons
// shared by every item of that type — created once, never disposed — and
// despawned records are recycled through createItemPool() instead of being
// torn down and rebuilt each spawn.

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createTypedPool } from '../game/objectPool.js';

// --- Shared GPU resources (task 7.2) ----------------------------------------
// One geometry + material per visual part, built at module load and reused
// for the page's lifetime. Spawning then costs only the Group/Mesh wrappers.

const MUG_RES = {
  ceramic: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.mug,
    roughness: 0.35,
  }),
  body: new THREE.CylinderGeometry(0.22, 0.2, 0.5, 16),
  handle: new THREE.TorusGeometry(0.13, 0.035, 8, 16),
};

const GLASS_RES = {
  glass: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.wineGlass,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.5,
    // DoubleSide so the bowl's far wall shows through the near one, and
    // depthWrite off so the overlapping transparent parts (foot, stem, cup,
    // rim) blend instead of punching see-through holes in each other.
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  wine: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.wine,
    roughness: 0.2,
  }),
  foot: new THREE.CylinderGeometry(0.17, 0.19, 0.035, 16),
  // Stem reaches y = 0.5875 — where the bowl's taper (radius grows 0.4 per
  // unit of height) equals the stem radius — so the silhouette flares
  // seamlessly from stem into bowl instead of meeting at a point seam
  // (task 14.2).
  stem: new THREE.CylinderGeometry(0.035, 0.035, 0.5875, 8),
  cup: new THREE.ConeGeometry(0.2, 0.5, 16),
  rim: new THREE.TorusGeometry(0.2, 0.014, 8, 24),
  wineBody: new THREE.ConeGeometry(0.14, 0.4, 16),
};

const PLATE_RES = {
  ceramic: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.plate,
    roughness: 0.3,
  }),
  disc: new THREE.CylinderGeometry(0.42, 0.34, 0.07, 24),
};

// Powerup resources (powerup-items tasks 2.3–2.4): emissive materials so the
// star and heart glow against the warm kitchen light. Geometries are shared
// singletons across every pickup of their type through the item pool —
// spawning still costs only the Group/Mesh wrappers (task 7.2 pattern).
const POWERUP_RES = {
  star: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.invulnerability,
    emissive: CONFIG.colors.items.invulnerability,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  }),
  // One octahedron used twice per star, stretched along different axes: the
  // crossed pair reads as a four-point sparkle from the chase camera.
  starSpike: new THREE.OctahedronGeometry(0.24, 0),
  heart: new THREE.MeshStandardMaterial({
    color: CONFIG.colors.items.lifeUp,
    emissive: CONFIG.colors.items.lifeUp,
    emissiveIntensity: 0.5,
    roughness: 0.35,
  }),
  heartLobe: new THREE.SphereGeometry(0.15, 12, 12),
  heartTip: new THREE.ConeGeometry(0.24, 0.32, 12),
};

/**
 * Visual scale for one item type: the per-type override from
 * CONFIG.visuals.itemScaleByType when there is one, otherwise the shared
 * CONFIG.visuals.itemScale. Mirrors hazards.js's hazardScaleFor. Lives here
 * because finishItem below is the only place item scale is applied.
 *
 * @param {string} type one of 'mug' | 'wineGlass' | 'plate'
 * @returns {number} uniform scale for the item's root Group
 */
function itemScaleFor(type) {
  return CONFIG.visuals.itemScaleByType[type] ?? CONFIG.visuals.itemScale;
}

/**
 * Shared finisher: enables shadow casting on every mesh and wraps the group
 * in the item contract. `hazard: false` keeps hitTest's hazard check honest
 * for items (task 4.x hazards will carry `hazard: true`). The `reset()` it
 * attaches restores the record to its pristine spawn state so pooled records
 * can be reused (task 7.2).
 */
function finishItem(group, type) {
  group.traverse((node) => {
    if (node.isMesh) node.castShadow = true;
  });
  // Visual scale (gameplay-updates task 5.1): applied once at build time, so a
  // pooled `reset()` never touches it and the counter reads consistently. The
  // plate carries a smaller per-type override so the in-range paw-print marker
  // beneath it isn't fully hidden; hit testing is lane/cone-based (CONFIG.paw),
  // so the hitbox is unchanged by the visual scale.
  group.scale.setScalar(itemScaleFor(type));
  const item = { group, type, hit: false, hazard: false, vx: 0, vy: 0, spin: 0 };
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
 * Powerup finisher (powerup-items task 2.5): wraps finishItem with the
 * collectible behaviour. `powerup: true` marks the record for Game.js's
 * collision pass and for the swing-cone exclusions (a powerup is grabbed by
 * running into it, never swatted). `update(dt)` steps the sine bounce and
 * idle spin; the bounce timer lives in this closure and is zeroed by the
 * reset wrapper, so a pooled record always bounces fresh off the hover line.
 */
function finishPowerup(group, type) {
  const item = finishItem(group, type);
  item.powerup = true;
  let t = 0;
  item.update = (dt) => {
    const { hover, bounceAmplitude, bouncePeriod, spin } = CONFIG.powerups;
    t += dt;
    // |sin| gives a bounce (touch-and-rebound) rather than a float: the
    // pickup kisses the hover line every half period — period `bouncePeriod`.
    group.position.y =
      hover + bounceAmplitude * Math.abs(Math.sin((Math.PI * t) / bouncePeriod));
    group.rotation.y += spin * dt;
  };
  const baseReset = item.reset;
  item.reset = () => {
    baseReset();
    t = 0; // pooled records bounce from the hover line again
  };
  return item;
}

/** Mug: cylinder body + torus handle, warm red ceramic. */
export function createMug() {
  const group = new THREE.Group();
  group.name = 'mug';

  // Body: slightly tapered cylinder resting on the counter (shared resources,
  // task 7.2 — only the Mesh wrapper is per-instance).
  const body = new THREE.Mesh(MUG_RES.body, MUG_RES.ceramic);
  body.position.y = 0.25;
  group.add(body);

  // Handle: torus ring on the +x side, plane vertical so it reads as a handle.
  const handle = new THREE.Mesh(MUG_RES.handle, MUG_RES.ceramic);
  handle.position.set(0.24, 0.27, 0);
  group.add(handle);

  return finishItem(group, 'mug');
}

/** Wine glass: footed base + stem + cone bowl with a rim lip and wine
 * inside, purple glass (gameplay-updates task 14.1) — primitives only. */
export function createWineGlass() {
  const group = new THREE.Group();
  group.name = 'wineGlass';

  // Foot: shallow wide disc resting on the counter (shared resources, task
  // 7.2), so the glass reads as a stemmed glass, not a cone on a stick.
  const foot = new THREE.Mesh(GLASS_RES.foot, GLASS_RES.glass);
  foot.position.y = 0.0175; // half the 0.035 height: bottom face flush
  group.add(foot);

  // Stem: thin cylinder rising from the foot into the bowl. Its top (y =
  // 0.5875) sits exactly where the bowl's taper matches the stem radius, so
  // there is no gap or notch at the joint — the overlap below that height
  // just blends denser, reading as a thicker glass joint (task 14.2).
  const stem = new THREE.Mesh(GLASS_RES.stem, GLASS_RES.glass);
  stem.position.y = 0.29375; // half the 0.5875 height: bottom face flush
  group.add(stem);

  // Cup: cone flipped tip-down; its point (y = 0.5) nests inside the
  // extended stem so the joint has no seam, rim opening up at y = 1.0.
  const cup = new THREE.Mesh(GLASS_RES.cup, GLASS_RES.glass);
  cup.rotation.x = Math.PI;
  cup.position.y = 0.75;
  group.add(cup);

  // Rim: torus lip around the cone's open top edge so the silhouette
  // finishes with a rolled rim instead of a bare cone edge.
  const rim = new THREE.Mesh(GLASS_RES.rim, GLASS_RES.glass);
  rim.rotation.x = Math.PI / 2; // lie flat, ring opening up
  rim.position.y = 1.0;
  group.add(rim);

  // Wine: opaque cone nested inside the bowl on the same taper (slightly
  // narrower, so the surfaces never coincide), tip near the bowl point and
  // its up-facing base cap reading as the wine surface below the rim.
  const wine = new THREE.Mesh(GLASS_RES.wineBody, GLASS_RES.wine);
  wine.rotation.x = Math.PI;
  wine.position.y = 0.72;
  group.add(wine);

  return finishItem(group, 'wineGlass');
}

/** Plate: shallow tapered cylinder disc, soft blue. */
export function createPlate() {
  const group = new THREE.Group();
  group.name = 'plate';

  // Wider at the top than the bottom: reads as a shallow dish, not a drum
  // (shared resources, task 7.2).
  const disc = new THREE.Mesh(PLATE_RES.disc, PLATE_RES.ceramic);
  disc.position.y = 0.035; // bottom face flush with the counter
  group.add(disc);

  return finishItem(group, 'plate');
}

/**
 * Invulnerability star (powerup-items task 2.3): two crossed, stretched
 * octahedra — a four-point sparkle — in emissive gold. Collecting it starts
 * the rainbow invulnerability window (Game.js applyPowerup).
 */
export function createInvulnerability() {
  const group = new THREE.Group();
  group.name = 'invulnerability';

  const vertical = new THREE.Mesh(POWERUP_RES.starSpike, POWERUP_RES.star);
  vertical.scale.set(0.7, 1.5, 0.7); // tall spike
  vertical.position.y = 0.3;
  group.add(vertical);

  const horizontal = new THREE.Mesh(POWERUP_RES.starSpike, POWERUP_RES.star);
  horizontal.scale.set(1.5, 0.7, 0.7); // wide spike
  horizontal.position.y = 0.3;
  group.add(horizontal);

  return finishPowerup(group, 'invulnerability');
}

/**
 * Life-up heart (powerup-items task 2.4): two lobes over a tip-down cone in
 * emissive pink. Collecting it restores one life, clamped to
 * CONFIG.powerups.maxLives (Game.js applyPowerup).
 */
export function createLifeUp() {
  const group = new THREE.Group();
  group.name = 'lifeUp';

  const lobeL = new THREE.Mesh(POWERUP_RES.heartLobe, POWERUP_RES.heart);
  lobeL.position.set(-0.11, 0.34, 0);
  group.add(lobeL);

  const lobeR = new THREE.Mesh(POWERUP_RES.heartLobe, POWERUP_RES.heart);
  lobeR.position.set(0.11, 0.34, 0);
  group.add(lobeR);

  const tip = new THREE.Mesh(POWERUP_RES.heartTip, POWERUP_RES.heart);
  tip.rotation.x = Math.PI; // apex down: the heart's point
  tip.position.y = 0.2;
  group.add(tip);

  return finishPowerup(group, 'lifeUp');
}

const BUILDERS = {
  mug: createMug,
  wineGlass: createWineGlass,
  plate: createPlate,
  // Powerups (powerup-items tasks 2.x): pooled like scoring items — the
  // spawner's powerup hook acquires them by name.
  invulnerability: createInvulnerability,
  lifeUp: createLifeUp,
};

/**
 * Factory used by the spawner (task 3.2): build an item by type name.
 * @param {'mug'|'wineGlass'|'plate'|'invulnerability'|'lifeUp'} type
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
 *   play field sideways and should be despawned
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
 * Step every live powerup's bounce/spin (powerup-items task 2.5). Game.js
 * calls this next to updateHazards; records without `powerup: true` are
 * skipped, so scoring items and hazards (whose own `update` closures live in
 * the hazards pass) are untouched.
 *
 * @param {Array} items shared item/hazard array
 * @param {number} dt frame delta in seconds
 */
export function updatePowerups(items, dt) {
  for (const item of items) {
    if (item.powerup && item.update) item.update(dt);
  }
}

/**
 * Typed item pool (task 7.2): `acquire(type)` returns a record — freshly
 * built on first use, recycled afterwards — reset to its pristine spawn state;
 * `release(item)` parks a despawned record for reuse. Geometries and materials
 * are shared singletons (see the *_RES tables above), so pooling replaces
 * disposal: after the pool warms up, spawning allocates nothing but the
 * Group/Mesh wrappers, and nothing ever needs disposing.
 */
export function createItemPool() {
  return createTypedPool(BUILDERS);
}