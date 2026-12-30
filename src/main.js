// Cat-astrophe: Kitchen Chaos — entry point.
//
// Imports scene/camera modules (task 1.2), the kitchen set with endless-scroll
// recycling (tasks 1.3/1.5), and the procedural cat (task 1.4). Game/GameLoop
// coordination arrives with task 5.1, and HUD wiring with the HUD module.

import { createRenderer, createScene, bindResize } from './scene/scene.js';
import { createGameCamera } from './scene/camera.js';
import { createKitchen } from './scene/kitchen.js';
import { createChargeIndicator } from './scene/chargeIndicator.js';
import { createCat } from './entities/cat.js';
import { createSpawner } from './game/spawner.js';
import { createScoreSystem } from './game/ScoreSystem.js';
import { createHazard, updateHazards, randomLaneX } from './entities/hazards.js';
import { updateItemPhysics, disposeItem } from './entities/items.js';
import { createInput } from './input.js';
import { CONFIG } from './config.js';
import { MathUtils } from 'three';

const app = document.getElementById('app');

const renderer = createRenderer(app);
const scene = createScene();
const { camera, follow } = createGameCamera();
bindResize(renderer, camera);

// --- Kitchen set dressing + lighting (task 1.3) with endless-scroll
//     recycling (task 1.5): the kitchen owns its shadows and its own scroll ---
const kitchen = createKitchen(scene);

// --- Cat (task 1.4): procedural, sliding posture, holds its z while the world scrolls ---
const cat = createCat();
scene.add(cat.group);

// --- Charge indicator (task 2.4): glowing ring around the cat while Space is held ---
const chargeIndicator = createChargeIndicator(scene);

// --- Score system (task 3.4): multiplied points per whack, combo multiplier,
//     and a guarded localStorage high score (HUD binding arrives with task 6.1) ---
const scoreSystem = createScoreSystem();

// --- Resize handling is owned by bindResize() from scene.js (see above) ---

// --- Input (task 2.1): keyboard state; Space drives the paw-swing (task 2.3) ---
const input = createInput({
  onPress: beginCharge,
  onRelease: releaseSwing,
});

// --- Lateral controller (task 2.2): slide the cat across the counter, clamped to its half-width ---
let lateralSpeed = 0;
const { slideSpeed, accel, decel } = CONFIG.movement;
const clampX = CONFIG.counter.halfWidth;

function updateLateral(dt) {
  const dir = input.direction();
  const target = dir * slideSpeed;
  const rate = dir === 0 ? decel : accel;
  // Move lateralSpeed toward target by accel/decel * dt (approach, never overshoot)
  if (lateralSpeed < target) {
    lateralSpeed = Math.min(lateralSpeed + rate * dt, target);
  } else if (lateralSpeed > target) {
    lateralSpeed = Math.max(lateralSpeed - rate * dt, target);
  }

  cat.group.position.x = MathUtils.clamp(cat.group.position.x + lateralSpeed * dt, -clampX, clampX);
}

// --- Paw-swing controller (task 2.3): hold Space to charge (0 -> 1), release to swing ---
const { chargeTime, cooldown: pawCooldown, reach: pawReach, reachAngle, impulse, pop, spin } = CONFIG.paw;
const PULLBACK_MAX = 0.9;  // radians the paw lifts back over the shoulder at full charge
const STRIKE_ANGLE = -0.6; // radians past rest where the forward sweep ends
const SWING_TIME = 0.12;   // seconds the strike itself takes
const RECOVERY_RATE = 10;  // exponential rate the paw eases back to its rest pose

const paw = {
  charging: false,
  charge: 0,      // 0..1, fills while Space is held
  swinging: false,
  swingT: 0,
  swingFrom: 0,   // pullback angle at the moment of release
  cooldown: 0,
  connected: false, // did this swing strike anything? (drives the whiff combo reset)
};

function beginCharge() {
  if (paw.charging || paw.swinging || paw.cooldown > 0) return;
  paw.charging = true;
  paw.charge = 0;
}

function releaseSwing() {
  if (!paw.charging) return;
  paw.charging = false;
  paw.swinging = true;
  paw.swingT = 0;
  paw.swingFrom = paw.charge * PULLBACK_MAX; // release from however far the charge got
  paw.connected = false;
}

function updatePaw(dt) {
  if (paw.cooldown > 0) paw.cooldown -= dt;

  if (paw.charging) {
    paw.charge = Math.min(paw.charge + dt / chargeTime, 1);
    cat.pawPivot.rotation.x = paw.charge * PULLBACK_MAX;
  } else if (paw.swinging) {
    paw.swingT += dt;
    const t = Math.min(paw.swingT / SWING_TIME, 1);
    const eased = 1 - (1 - t) * (1 - t); // ease-out: snaps forward, settles at the end
    cat.pawPivot.rotation.x = MathUtils.lerp(paw.swingFrom, STRIKE_ANGLE, eased);
    if (t >= 1) {
      paw.swinging = false;
      paw.cooldown = pawCooldown;
      paw.charge = 0; // charge reset (task 2.3)
      if (!paw.connected) scoreSystem.resetCombo(); // whiff: swing hit nothing, combo resets (task 3.4)
    }
  } else {
    // Recovery: ease the paw back toward its rest pose
    cat.pawPivot.rotation.x += -cat.pawPivot.rotation.x * Math.min(1, RECOVERY_RATE * dt);
  }
}

// Reach-cone descriptor consumed by the swing hit test (task 2.5).
// The cat faces -z; the cone opens in front of the cat from the group origin.
function getSwingCone() {
  return {
    active: paw.swinging && paw.swingT <= SWING_TIME,
    origin: cat.group.position,
    direction: { x: 0, y: 0, z: -1 },
    halfAngle: reachAngle,
    reach: pawReach,
  };
}

// --- Swing hit test (task 2.5) ---
// Scoring items live here; the spawner (task 3.2) populates and scrolls it.
// Expected shape: { group: Object3D, type: string, hit: boolean, hazard?: boolean }
const items = [];

// Sweeps the reach cone over every item each frame the swing is active, so an
// item scrolling into range mid-swing still gets struck. A struck item gets a
// lateral impulse + pop + spin (consumed by the item physics in task 3.3);
// a swing that ends without connecting resets the combo (handled in updatePaw).
function hitTest(items) {
  const cone = getSwingCone();
  if (!cone.active) return;

  const origin = cone.origin;
  const cosHalf = Math.cos(cone.halfAngle);

  for (const item of items) {
    if (item.hit || item.hazard) continue;

    const dx = item.group.position.x - origin.x;
    const dy = item.group.position.y - origin.y;
    const dz = item.group.position.z - origin.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist === 0 || dist > cone.reach) continue;

    // The cone faces -z, so items in front of the cat have negative dz.
    if (-dz / dist < cosHalf) continue;

    // Strike: knock the item away from the cat, up, and spinning.
    item.hit = true;
    item.vx = (dx >= 0 ? 1 : -1) * impulse;
    item.vy = pop;
    item.spin = spin;
    scoreSystem.awardHit(item.type); // task 3.4: points = base * combo; combo bumps toward comboMax
    paw.connected = true;
  }
}

// --- Spawn director (task 3.2): rate-limited item spawning, scroll, culling ---
/**
 * Hazard spawner hook (task 4.1). The spawner calls this alongside every item
 * spawn; hazards appear only probabilistically, so most spawns stay scoring
 * items. Like normal items the hazard scrolls with the counter via the
 * spawner's per-item update; its own behaviour (the Roomba's patrol) is
 * stepped by `updateHazards` in the animation loop. Hit testing already
 * ignores hazards (`item.hazard`), so they can't be swatted.
 */
function spawnHazard(items, scene) {
  const { types, spawnChance } = CONFIG.hazards;
  if (Math.random() >= spawnChance) return;
  const type = types[Math.floor(Math.random() * types.length)];
  const item = createHazard(type);
  item.group.position.set(randomLaneX(), 0, CONFIG.spawner.spawnZ);
  scene.add(item.group);
  items.push(item);
}

const spawner = createSpawner(scene, items, { spawnHazard });

// --- Run state (task 4.3): lives, post-hit invulnerability window, game-over flag ---
let lives = CONFIG.hazards.lives;
let hitInvulnT = 0;   // seconds of invulnerability left after a hazard hit (blocks re-hits)
let gameOver = false; // stops spawning; the game-over screen itself arrives with task 5.1

// --- Render loop (temporary; replaced by GameLoop in task 5.1) ---
let previousTime = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min((time - previousTime) / 1000, 0.1); // clamp so tab-switches don't jump
  previousTime = time;

  updateLateral(dt);
  updatePaw(dt);
  hitTest(items);
  chargeIndicator.update(dt, cat.group.position, paw.charge, paw.charging);
  cat.update(dt, lateralSpeed); // lateralSpeed drives the lean/head-sway in cat.js
  kitchen.update(dt);
  if (!gameOver) spawner.update(dt, CONFIG.scroll.baseSpeed); // no new spawns after the run ends
  // Hazard per-frame updates (task 4.1): drives Roomba patrol motion via the
  // `update(dt)` closure on Roomba records. No-op for other hazard types.
  updateHazards(items, dt);

  // --- Hazard ↔ cat collision (task 4.3) ---
  if (hitInvulnT > 0) hitInvulnT -= dt;

  if (!gameOver && hitInvulnT <= 0) {
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (!item.hazard || item.hit) continue; // only live hazards can hit; struck ones fly away

      const half = CONFIG.hazards.extents[item.type]; // per-type half-extents (design.md §4.3)
      const dx = Math.abs(item.group.position.x - cat.group.position.x);
      const dz = Math.abs(item.group.position.z - cat.group.position.z);
      if (dx > 0.4 + half || dz > 0.75 + half) continue; // AABB miss

      // Contact: the hazard launches up in a spin, the cat loses a life.
      item.update = null; // stop the Roomba's patrol loop before handing it to physics
      item.hit = true;    // whack physics takes over: arcs, spins, despawns below the floor
      item.vy = CONFIG.hazards.launchHeight;
      item.spin = CONFIG.hazards.launchSpin;

      lives -= 1;
      scoreSystem.resetCombo();
      hitInvulnT = CONFIG.hazards.invulnTime;   // invulnerability window: no re-hits
      cat.hitFlash(CONFIG.hazards.invulnTime);  // white blink for the same window (task 4.4)

      if (lives <= 0) {
        gameOver = true;
        scoreSystem.endRun(); // freezes the displayed score; game-over screen is task 5.1
      }
      break; // one hit per invulnerability window
    }
  }
  // Whacked-item physics (task 3.3): integrate struck items, despawn below the
  // floor (group origin sits on the counter at y = 0, so "off the edge" is -y).
  // Iterate backwards so splices don't skip items.
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (!item.hit) continue;
    if (updateItemPhysics(item, dt)) {
      scene.remove(item.group);
      items.splice(i, 1);
      disposeItem(item.group);
    }
  }
  follow(cat.group.position, dt); // damped chase cam from scene/camera.js
  renderer.render(scene, camera);
});