// Top-level game coordinator (task 5.1).
//
// Owns the scene graph, the entities, and every subsystem, and drives the run
// through an explicit state machine:
//
//   title     — pre-play: the DOM title screen (index.html #title-screen) is
//               showing, the loop is not running, and gameplay input is inert
//               (every gameplay guard checks state !== 'playing'). The Start
//               action calls beginRun(), which dismisses the overlay, reveals
//               the HUD, and starts the run.
//   playing  — full simulation: input, paw, spawning, collisions, scoring
//   cat-hit  — a hazard connected: the cat spirals up to the ceiling fan and
//              back (cat.js). The world keeps scrolling so the scene stays
//              alive, but input and hazard collisions are frozen. On landing:
//              back to `playing` with an invulnerability window, or — with no
//              lives left — to `game-over`.
//   game-over — the simulation halts: the loop is stopped (rendering freezes
//               on the last frame) and the report-card numbers come from
//               ScoreSystem.endRun(). The modal (src/ui.js, task 6.2)
//               consumes the onGameOver callback.
//
// The only clock is GameLoop (core/GameLoop.js); this module never touches
// requestAnimationFrame or renderer.setAnimationLoop directly.

import { MathUtils } from 'three';
import { CONFIG } from '../config.js';
import { createRenderer, createScene, bindResize } from '../scene/scene.js';
import { createGameCamera } from '../scene/camera.js';
import { createKitchen } from '../scene/kitchen.js';
import { createChargeIndicator } from '../scene/chargeIndicator.js';
import { createCat } from '../entities/cat.js';
import { createSpawner } from '../game/spawner.js';
import { createScoreSystem } from '../game/ScoreSystem.js';
import { createHazardPool, updateHazards, findSpawnX } from '../entities/hazards.js';
import { updateItemPhysics, createItemPool } from '../entities/items.js';
import { createInput } from '../input.js';
import { createGameLoop } from './GameLoop.js';

/**
 * Build a game instance. Nothing is simulated until start() is called, so the
 * HUD (task 6.x) can wire itself up first.
 *
 * @param {object} options
 * @param {HTMLElement} options.mount DOM element the renderer canvas mounts into.
 * @param {(state: string) => void} [options.onStateChange] Fired on every state transition.
 * @param {(report: {score: number, bestCombo: number, highScore: number}) => void} [options.onGameOver]
 *   Fired once when the run ends, carrying the frozen report-card numbers.
 */
export function createGame({ mount, onStateChange, onGameOver } = {}) {
  // --- Scene foundations (task 1.2) ---
  const renderer = createRenderer(mount);
  const scene = createScene();
  const { camera, follow } = createGameCamera();
  bindResize(renderer, camera);

  // --- Kitchen set dressing + lighting (task 1.3) with endless-scroll
  //     recycling (task 1.5) ---
  const kitchen = createKitchen(scene);

  // --- Cat (task 1.4): procedural, sliding posture, holds its z while the
  //     world scrolls ---
  const cat = createCat();
  scene.add(cat.group);

  // --- Charge indicator (task 2.4): glowing ring around the cat while Space
  //     is held ---
  const chargeIndicator = createChargeIndicator(scene);

  // --- Score system (task 3.4): multiplied points per whack, combo
  //     multiplier, and a guarded localStorage high score ---
  const scoreSystem = createScoreSystem();

  // --- State machine (task 5.1; title state: game-improvements task 1.3) ---
  let state = 'title';
  let lives = CONFIG.hazards.lives;
  // Seconds of invulnerability left after the cat lands from a hit; blocks
  // re-hits while the white blink plays (task 4.4).
  let hitInvulnT = 0;

  // --- Title-screen attract mode ---
  // While the title screen is up the kitchen keeps scrolling as a live backdrop
  // (no more black frame before the game starts), but the cat hides — the
  // camera stays locked to its position so the counter view doesn't jump when
  // the run begins.
  cat.group.visible = false;

  function setState(next) {
    state = next;
    onStateChange?.(next);
  }
  // --- Input (task 2.1): keyboard state; Space drives the paw-swing (task 2.3) ---
  const input = createInput({
    onPress: beginCharge,
    onRelease: releaseSwing,
  });

  // --- Lateral controller (task 2.2): slide the cat across the counter,
  //     clamped to its half-width ---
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
    if (state !== 'playing') return; // no charging mid-spiral or after the run ends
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
  // Scoring items live in `items`; the spawner (task 3.2) populates and
  // scrolls it. Expected shape:
  // { group: Object3D, type: string, hit: boolean, hazard?: boolean }
  const items = [];

  // Sweeps the reach cone over every item each frame the swing is active, so
  // an item scrolling into range mid-swing still gets struck. A struck item
  // gets a lateral impulse + pop + spin (consumed by the item physics in
  // task 3.3); a swing that ends without connecting resets the combo
  // (handled in updatePaw).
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

  // --- Object pools (task 7.2): item/hazard records are recycled instead of
  //     rebuilt+disposed each spawn; geometries/materials are shared singletons
  //     inside items.js/hazards.js, so nothing here ever needs disposing ---
  const itemPool = createItemPool();
  const hazardPool = createHazardPool();
  // Route a despawned record back to the pool matching its kind.
  const releaseRecord = (item) =>
    (item.hazard ? hazardPool : itemPool).release(item);

  // --- Spawn director (task 3.2): rate-limited item spawning, scroll, culling ---
  /**
   * Hazard spawner hook (task 4.1). The spawner calls this alongside every
   * item spawn; hazards appear only probabilistically, so most spawns stay
   * scoring items. Like normal items the hazard scrolls with the counter via
   * the spawner's per-item update; its own behaviour (the Roomba's patrol) is
   * stepped by `updateHazards`. Hit testing already ignores hazards
   * (`item.hazard`), so they can't be swatted.
   */
  function spawnHazard(items, scene) {
    const { types, spawnChance } = CONFIG.hazards;
    if (Math.random() >= spawnChance) return;
    const type = types[Math.floor(Math.random() * types.length)];
    const item = hazardPool.acquire(type);
    // Overlap-aware placement (game-improvements task 3.3): hazards share the
    // items array with scoring items, so findSpawnX keeps them from stacking
    // on a record already sitting at the spawn depth.
    item.group.position.set(findSpawnX(items, CONFIG.spawner.spawnZ), 0, CONFIG.spawner.spawnZ);
    scene.add(item.group);
    items.push(item);
  }

  const spawner = createSpawner(scene, items, {
    spawnHazard,
    createItem: (type) => itemPool.acquire(type),
    releaseItem: releaseRecord,
  });

  // --- Hazard ↔ cat collision (task 4.3) ---
  // Runs only in the `playing` state: mid-spiral the cat is airborne and
  // untouchable, and the run is over once it lands with no lives left.
  function checkHazardCollisions() {
    if (hitInvulnT > 0) return;

    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (!item.hazard || item.hit) continue; // only live hazards can hit; struck ones fly away

      const half = CONFIG.hazards.extents[item.type]; // per-type half-extents (design.md §4.3)
      const dx = Math.abs(item.group.position.x - cat.group.position.x);
      const dz = Math.abs(item.group.position.z - cat.group.position.z);
      if (dx > 0.4 + half || dz > 0.75 + half) continue; // AABB miss

      // Contact: the hazard launches up in a spin (whack physics take over:
      // arcs, despawns below the floor) and the cat spirals to the fan.
      item.update = null; // stop the Roomba's patrol loop before handing it to physics
      item.hit = true;
      item.vy = CONFIG.hazards.launchHeight;
      item.spin = CONFIG.hazards.launchSpin;

      lives -= 1;
      scoreSystem.resetCombo(); // combo resets on hit (task 4.3)

      // Cancel any in-flight swing: no whiff penalty, the hit already cost a life.
      paw.charging = false;
      paw.swinging = false;
      paw.charge = 0;

      cat.startSpiral();
      setState('cat-hit');
      break; // one hit per spiral
    }
  }

  // Cat has landed from the spiral: resume play behind an invulnerability
  // window, or end the run (tasks 4.4 / 5.1).
  function resolveCatHit() {
    if (lives <= 0) {
      enterGameOver();
      return;
    }
    hitInvulnT = CONFIG.hazards.invulnTime; // invulnerability window: no re-hits
    cat.hitFlash(CONFIG.hazards.invulnTime); // white blink for the same window (task 4.4)
    setState('playing');
  }

  // End of run: freeze the score, hand the report-card numbers to the HUD,
  // and halt the simulation by stopping the loop (task 5.1). Rendering stops
  // with it — the last frame stays on screen under the game-over modal.
  function enterGameOver() {
    const report = scoreSystem.endRun();
    setState('game-over');
    loop.stop();
    onGameOver?.(report);
  }

  // --- Restart (task 5.2) ---
  // Reset the run to a fresh state: clear every spawned item/hazard back into
  // the object pools, reset score/combo/lives and the cat's pose, dismiss the
  // report-card modal, and resume the loop. No listeners are re-registered
  // — the input listeners from createInput live for the page lifetime, so a
  // restart only resets state; nothing accumulates across runs.
  function restart() {
    // Clear the counter: remove every spawned item/hazard from the scene and
    // return its record to the matching pool (tasks 3.x/4.x + 7.2 — shared
    // geometries/materials mean there is nothing to dispose).
    for (const item of items) {
      scene.remove(item.group);
      releaseRecord(item);
    }
    items.length = 0;

    // Fresh run state (high score persists inside ScoreSystem).
    scoreSystem.reset(); // score 0, combo 1x, best combo 1
    lives = CONFIG.hazards.lives; // back to 3 lives
    hitInvulnT = 0;
    lateralSpeed = 0;

    // Cancel any in-flight charge/swing so a held key doesn't carry over.
    paw.charging = false;
    paw.swinging = false;
    paw.charge = 0;
    paw.cooldown = 0;
    paw.connected = false;

    // Cat back to its start pose (also cancels an in-flight spiral).
    cat.reset();
    cat.group.visible = true; // reveal the cat now that the run is live

    // Fresh spawn layout: reset the rate-limited timer and re-seed items down
    // the counter so the new run has immediate action, like a fresh boot.
    spawner.reset();
    spawner.seed();

    // Dismiss the report-card modal if it's showing. The button wiring itself
    // belongs to task 6.2; restart owns the hide so the modal can never
    // outlive the run it belongs to.
    const modal = document.getElementById('report-card');
    if (modal) modal.classList.add('hidden');

    setState('playing');
    loop.resetTime(); // next frame reports dt 0 — no teleport on resume
    loop.start();     // no-op if the loop is somehow already running
  }

  // --- beginRun (game-improvements task 1.3) ---
  // Dismiss the title screen, reveal the HUD, and start the run exactly as
  // start() does. No-op once a run is under way, so Enter/Space spam on the
  // title screen can't double-start.
  function beginRun() {
    if (state !== 'title') return;
    const titleScreen = document.getElementById('title-screen');
    if (titleScreen) titleScreen.classList.add('hidden');
    const hudEl = document.getElementById('hud');
    if (hudEl) hudEl.classList.remove('hidden');
    cat.group.visible = true; // reveal the cat the attract mode was hiding
    setState('playing');
    loop.resetTime(); // first frame reports dt 0 — no teleport into the run
    loop.start();
  }

  // --- Frame update (task 5.1) ---
  // Called by GameLoop with a clamped delta. During `cat-hit` the world keeps
  // scrolling and physics keep integrating (the scene stays alive and the
  // spiral reads against moving hazards), but input, paw, swing hits, and
  // hazard collisions are frozen.
  function update(dt) {
    if (state === 'game-over') return; // loop is stopped; this is only a guard

    if (state === 'playing') {
      updateLateral(dt);
      updatePaw(dt);
      hitTest(items);
    }

    chargeIndicator.update(dt, cat.group.position, paw.charge, state === 'playing' && paw.charging);
    cat.update(dt, state === 'playing' ? lateralSpeed : 0); // lateralSpeed drives lean/sway in cat.js
    kitchen.update(dt);
    if (state === 'title') {
      // Attract mode: seeded items scroll past the title screen as backdrop,
      // but the spawner's timer is frozen (dt 0) so the counter can't fill up
      // while the player lingers on the title.
      spawner.update(0, CONFIG.scroll.baseSpeed);
    } else {
      spawner.update(dt, CONFIG.scroll.baseSpeed);
    }
    // Hazard per-frame updates (task 4.1): Roomba patrol via the `update(dt)`
    // closure on Roomba records. No-op for other hazard types.
    updateHazards(items, dt);

    if (hitInvulnT > 0) hitInvulnT -= dt;
    if (state === 'playing') checkHazardCollisions();

    if (state === 'cat-hit' && !cat.isSpiraling()) resolveCatHit();

    // Whacked-item physics (task 3.3): integrate struck items, despawn below
    // the floor (group origin sits on the counter at y = 0, so "off the edge"
    // is -y). Iterate backwards so splices don't skip items.
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (!item.hit) continue;
      if (updateItemPhysics(item, dt)) {
        scene.remove(item.group);
        items.splice(i, 1);
        releaseRecord(item);
      }
    }

    follow(cat.group.position, dt); // damped chase cam from scene/camera.js
    renderer.render(scene, camera);
  }

  // --- Loop (task 5.1): the sole clock, via core/GameLoop.js ---
  const loop = createGameLoop({ renderer, update });

  return {
    start() {
      loop.start();
    },
    stop() {
      loop.stop();
    },
    /** Dismiss the title screen and begin the run (game-improvements task 1.3). */
    beginRun,
    /** Reset to a fresh run and resume play (task 5.2; button wiring: 6.2). */
    restart,
    getState() {
      return state;
    },
    getLives() {
      return lives;
    },
    // Exposed for the HUD wiring (task 6.1) and restart (task 5.2).
    scoreSystem,
    loop,
  };
}