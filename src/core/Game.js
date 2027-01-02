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

import { MathUtils, Vector3 } from 'three';
import { CONFIG } from '../config.js';
import { createRenderer, createScene, bindResize } from '../scene/scene.js';
import { createGameCamera } from '../scene/camera.js';
import { createKitchen } from '../scene/kitchen.js';
import { createChargeIndicator } from '../scene/chargeIndicator.js';
import { createInRangeIndicator } from '../scene/inRangeIndicator.js';
import { createCat } from '../entities/cat.js';
import { createSpawner } from '../game/spawner.js';
import { createScoreSystem } from '../game/ScoreSystem.js';
import { createHazardPool, updateHazards, findSpawnX, laneZoneBounds } from '../entities/hazards.js';
import { updateItemPhysics, updatePowerups, createItemPool } from '../entities/items.js';
import { createBursts } from '../entities/particles.js';
import { createInput } from '../input.js';
import { createGameLoop } from './GameLoop.js';

/**
 * Build a game instance. Nothing is simulated until start() is called, so the
 * HUD (task 6.x) can wire itself up first.
 *
 * @param {object} options
 * @param {HTMLElement} options.mount DOM element the renderer canvas mounts into.
 * @param {(state: string) => void} [options.onStateChange] Fired on every state transition.
 * @param {(report: {score: number, bestCombo: number, highScore: number, isNewHighScore: boolean}) => void} [options.onGameOver]
 *   Fired once when the run ends, carrying the frozen report-card numbers and
 *   whether the run set a new best (drives the report card's celebration).
 * @param {(points: number) => void} [options.onSweepBonus]
 *   Fired when a max-charge sweep striking two or more items pays its bonus,
 *   carrying the bonus points (drives the HUD popup, gameplay-updates task 4.8).
 * @param {{playEvent: (name: string, overrides?: object) => void, unlock?: () => void}} [options.audio]
 *   The audio wrapper (src/audio.js, add-sound-effects). Injected by main.js so
 *   this module never imports plinkfx (design decision 1) — every gameplay seam
 *   calls play(); with no wrapper injected the game simply runs silent.
 */
export function createGame({ mount, onStateChange, onGameOver, onSweepBonus, audio } = {}) {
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
  // --- In-range marker (gameplay-updates task 12.x): a paw print under the
  //     single item the next normal swipe would strike — the best-ranked
  //     candidate inside the swing's hittable band (the forward reach cone
  //     plus the grace band behind the cat) — so the player can see exactly
  //     when a swipe would land (src/scene/inRangeIndicator.js).
  const inRangeIndicator = createInRangeIndicator(scene);

  // --- Score system (task 3.4): multiplied points per whack, combo
  //     multiplier, and a guarded localStorage high score ---
  const scoreSystem = createScoreSystem();

  // --- Audio seams (add-sound-effects task group 2) ---
  // One funnel for every event: unknown names, a locked context, the mute
  // gate, and the retrigger guard are all the wrapper's business (src/audio.js),
  // so a missing or silent wrapper degrades every seam to a no-op.
  const play = (name, overrides) => audio?.playEvent(name, overrides);

  // --- Progressive speed ramp (gameplay-updates task 11.1) ---
  // The run's current scroll speed, derived fresh each frame from the score:
  // baseSpeed plus one stepSize per full stepScore crossed, capped at
  // maxSpeed. Score-driven so skilled play speeds the run up; the cap keeps
  // it playable (spawn intervals are time-based — past the cap, faster
  // scrolling would only stretch item spacing). A restart resets the score,
  // which drops the speed back to base with no extra wiring; the title
  // attract mode runs at score 0, i.e. base speed.
  const { ramp } = CONFIG.scroll;
  function scrollSpeed() {
    const steps = Math.floor(scoreSystem.getScore() / ramp.stepScore);
    return Math.min(CONFIG.scroll.baseSpeed + steps * ramp.stepSize, ramp.maxSpeed);
  }

  // --- State machine (task 5.1; title state: game-improvements task 1.3) ---
  let state = 'title';
  let lives = CONFIG.hazards.lives;
  // Seconds of invulnerability left after the cat lands from a hit; blocks
  // re-hits while the white blink plays (task 4.4).
  let hitInvulnT = 0;
  // Seconds of powerup invulnerability left (powerup-items task 1.2): the
  // rainbow star's window. Kept separate from hitInvulnT because the two
  // windows differ in source, duration, and visuals — a life-up never grants
  // one, and a hazard hit never cuts one short.
  let powerupInvulnT = 0;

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
  // --- Input (task 2.1): keyboard state; Space drives the paw-swing (task 2.3).
  // On-screen touch buttons (gameplay-updates task 2.3): their pointer events
  // feed the same held/press state as the keyboard, so nothing else here
  // changes with or without them.
  const input = createInput({
    onPress: beginCharge,
    onRelease: releaseSwing,
    touch: {
      left: document.getElementById('touch-left'),
      right: document.getElementById('touch-right'),
      swipe: document.getElementById('touch-swipe'),
    },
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
  const {
    chargeTime,
    indicatorDelay,
    cooldown: pawCooldown,
    reach: pawReach,
    reachAngle,
    impulse,
    pop,
    spin,
    hitboxScale,
    maxCharge,
    maxChargeCooldown,
    chargeLockCap,
    hitWindow,
    graceReach,
    graceHalfWidth,
  } = CONFIG.paw;
  const PULLBACK_MAX = 0.9;  // radians the paw lifts back over the shoulder at full charge
  const STRIKE_ANGLE = -0.6; // radians past rest where the forward sweep ends
  const SWING_TIME = 0.09;   // seconds the strike itself takes
  const RECOVERY_RATE = 16;  // exponential rate the paw eases back to its rest pose
  // A tap is held for a frame or two, so a bare `charge * PULLBACK_MAX` pullback
  // is ~0 and the swipe reads as the paw barely moving at all. This floor gives
  // every tap — however brief — the same visible wind-up, which is what makes
  // quick swipes feel deliberate rather than glitchy. A full charge already
  // clears the floor, so maxed sweeps are untouched.
  const TAP_PULLBACK_MIN = 0.4;
  // The reach cone has to close *after* the strike animation ends. The swing-end
  // branch in `updatePaw` reads `paw.maxSweep` to pick its cooldown, and
  // `settleSwing` clears that flag — so a configured window shorter than the
  // animation would wipe it out before the read. The longer of the two wins.
  const HIT_WINDOW = Math.max(hitWindow, SWING_TIME + 1e-3);
  // The cone is enlarged by hitboxScale (gameplay-updates task 4.1) so items
  // sitting on the visual edge of the swipe get struck too. Clamped just under
  // a right angle so the reach stays strictly forward — a flat 90° cone would
  // reach sideways into the lane behind the cat.
  const CONE_ANGLE_MAX = Math.PI / 2 - 0.05;
  // Two items at effectively the same angle in the cone (gameplay-updates
  // task 4.2): treated as a tie and broken by proximity instead of float noise.
  const FACING_EPSILON = 1e-4;
  // A charge locked by the max-charge cooldown has to stop strictly short of
  // `maxCharge`, and `releaseSwing` tests with `>=`, so the cap falls a clear
  // margin below the threshold rather than sitting on it.
  const CHARGE_LOCK_MARGIN = 0.01;

  const paw = {
    charging: false,
    holdT: 0,        // seconds the current hold has lasted; gates the charge ring's appearance (gameplay-updates task 13.1)
    charge: 0,      // 0..1, fills while Space is held
    swinging: false,
    swingT: 0,
    swingFrom: 0,   // pullback angle at the moment of release
    maxSweep: false, // this swing is a max-charge multi-hit sweep (gameplay-updates task 4.2)
    sweepHits: 0,   // strikes landed by this swing; gates the multi-hit bonus (task 4.7)
    sweepPoints: 0, // points those strikes earned, settled as the bonus when the cone closes
    cooldown: 0,
    maxCooldown: 0, // dedicated max-charge cooldown; caps the charge below maxed (gameplay-updates task 4.4)
    hitT: 0,        // seconds of reach-cone life left (CONFIG.paw.hitWindow)
    connected: false, // did this swing strike anything? (drives the whiff combo reset)
  };

  function beginCharge() {
    if (state !== 'playing') return; // no charging mid-spiral or after the run ends
    if (paw.charging || paw.swinging || paw.cooldown > 0) return;
    // The max-charge cooldown deliberately does not refuse the press
    // (gameplay-updates task 4.4, revised): a tap still swipes while the big
    // sweep recharges. The lock only shows up as a ceiling on how far the
    // charge can climb (see updatePaw), so the release cannot qualify as maxed.
    paw.charging = true;
    paw.charge = 0;
    paw.holdT = 0; // fresh hold: the ring waits out indicatorDelay before showing (task 13.1)
  }

  function releaseSwing() {
    if (!paw.charging) return;
    // Close out any swing whose reach cone is still open before this one takes
    // over. CONFIG.paw.hitWindow outlives the strike animation, and a new press
    // is not blocked during that tail (the standard cooldown only starts at the
    // end of the swing), so without this the outgoing swing's bonus and whiff
    // would be silently dropped when its counters get reset below.
    if (paw.hitT > 0) {
      paw.hitT = 0;
      settleSwing();
    }
    paw.charging = false;
    paw.swinging = true;
    paw.swingT = 0;
    // However briefly it was held, a tap still winds the paw back far enough to
    // read as a swipe (see TAP_PULLBACK_MIN).
    paw.swingFrom = Math.max(paw.charge * PULLBACK_MAX, TAP_PULLBACK_MIN);
    // Maxed release upgrades the swipe to a multi-hit sweep
    // (gameplay-updates task 4.2).
    paw.maxSweep = paw.charge >= maxCharge;
    paw.connected = false;
    paw.sweepHits = 0; // fresh per-swing tally for the multi-hit bonus (task 4.7)
    paw.sweepPoints = 0;
    paw.hitT = HIT_WINDOW; // the cone hunts for a target for this long

    // Release sound (add-sound-effects task 2.2): a tap gets the swipe whoosh,
    // a maxed sweep the deeper jump. A swing that lands nothing adds the whiff
    // later, in settleSwing(), when the reach window closes empty.
    play(paw.maxSweep ? 'swipeMax' : 'swipe');

    // Play the matching body animation. The pose lives on cat.js's `rig`,
    // which the paw controller never touches — only `pawPivot.rotation.x` is
    // written from here — so the two animate independently and compose.
    if (paw.maxSweep) {
      cat.startPounce(); // leap off the counter and dive at the items
    } else {
      cat.startSwipe(swipeDir());
    }
  }

  // Which way the cat turns for a swipe. It leans toward whichever lane it is
  // currently sliding in; standing still, it alternates so repeated swipes do
  // not all mirror the same side.
  let lastSwipeDir = 1;
  function swipeDir() {
    const held = input.direction();
    if (held !== 0) {
      lastSwipeDir = held;
      return held;
    }
    lastSwipeDir *= -1;
    return lastSwipeDir;
  }

  // End-of-swing bookkeeping, run once the reach cone closes. Both outcomes need
  // the *final* strike tally, which is only final once nothing more can be hit:
  // a sweep that struck two or more items pays a bonus on the points it earned
  // (gameplay-updates task 4.7; a single-item sweep pays none), and a swing that
  // never connected resets the combo (task 3.4).
  function settleSwing() {
    if (paw.maxSweep && paw.sweepHits >= 2) {
      const bonus = scoreSystem.awardSweepBonus(paw.sweepPoints);
      onSweepBonus?.(bonus); // HUD popup flash (gameplay-updates task 4.8)
      play('sweepBonus'); // puzzle-solved chime rides the popup (add-sound-effects task 2.4)
    }
    if (!paw.connected) {
      scoreSystem.resetCombo(); // whiff: swing hit nothing, combo resets (task 3.4)
      play('whiff'); // whoosh as the reach window closes empty (task 2.2)
    }
    paw.maxSweep = false;
  }

  function updatePaw(dt) {
    if (paw.cooldown > 0) paw.cooldown -= dt;
    if (paw.maxCooldown > 0) paw.maxCooldown -= dt;

    // The reach cone outlives the strike animation (CONFIG.paw.hitWindow), so a
    // swipe is judged against item positions over a forgiving window rather than
    // the one or two frames the paw is visibly moving. While it is open the cone
    // keeps sweeping the item list, so an item that scrolls in just after the
    // release still gets struck.
    if (paw.hitT > 0) {
      paw.hitT -= dt;
      if (paw.hitT <= 0) {
        paw.hitT = 0;
        settleSwing();
      }
    }

    if (paw.charging) {
      // Hold duration for the indicator delay (task 13.1). Only the ring's
      // appearance reads this — the charge itself climbs from the press, so
      // a quick tap still swipes.
      paw.holdT += dt;
      // While the max-charge cooldown is live the bar climbs but stops short of
      // the maxed threshold, so the ring never reaches its hot pulse and the
      // release stays an ordinary single-target swipe. The ceiling lifts the
      // instant the cooldown expires, so a hold that spans the expiry still
      // tops out and maxes as normal.
      const cap =
        paw.maxCooldown > 0
          ? Math.min(chargeLockCap, maxCharge - CHARGE_LOCK_MARGIN)
          : 1;
      paw.charge = Math.min(paw.charge + dt / chargeTime, cap);
      cat.pawPivot.rotation.x = paw.charge * PULLBACK_MAX;
    } else if (paw.swinging) {
      paw.swingT += dt;
      const t = Math.min(paw.swingT / SWING_TIME, 1);
      const eased = 1 - (1 - t) * (1 - t); // ease-out: snaps forward, settles at the end
      cat.pawPivot.rotation.x = MathUtils.lerp(paw.swingFrom, STRIKE_ANGLE, eased);
      if (t >= 1) {
        paw.swinging = false;
        // A maxed sweep pays the longer dedicated cooldown
        // (gameplay-updates task 4.4);
        // an ordinary swipe still only pays the short standard one.
        if (paw.maxSweep) paw.maxCooldown = maxChargeCooldown;
        else paw.cooldown = pawCooldown;
        paw.charge = 0; // charge reset (task 2.3)
        // The multi-hit bonus and the whiff combo reset are settled by
        // `settleSwing` when the reach cone closes, not here: the strike
        // animation ends before the cone does, and striking more items during
        // that tail still counts.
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
      // Lives on the hit-window timer, not the strike animation: see
      // CONFIG.paw.hitWindow. `paw.hitT > 0` is also what keeps a swing's
      // bookkeeping from settling early.
      active: paw.hitT > 0,
      sweep: paw.maxSweep,
      origin: cat.group.position,
      direction: { x: 0, y: 0, z: -1 },
      halfAngle: Math.min(reachAngle * hitboxScale, CONE_ANGLE_MAX),
      reach: pawReach,
      // Grace band behind the cat (gameplay-updates task 12.x) rides on the
      // same descriptor: hitTestCone, hitTestSweep, and the in-range marker
      // all read it from here, so the glow can never promise a hit the swipe
      // wouldn't land.
      graceReach,
      graceHalfWidth,
      zone: laneZoneBounds(cat.group.position.x),
      impulse,
      pop,
      spin,
    };
  }

  // --- Swing hit test (task 2.5) ---
  // Scoring items live in `items`; the spawner (task 3.2) populates and
  // scrolls it. Expected shape:
  // { group: Object3D, type: string, hit: boolean, hazard?: boolean }
  const items = [];
  // Scratch set rebuilt every frame, holding at most one item: the single
  // target `pickConeTarget` ranks first — the item the next normal swipe
  // would actually strike. Fed to the in-range marker so the glow is driven by
  // the hit rule's own ranking, never a second approximation of it, and never
  // a ring on an item the swipe would miss.
  const bandItems = new Set();

  // The reach cone is swept over the items each frame the swing is active, so
  // an item scrolling into range mid-swing still gets struck. A struck item
  // gets a lateral impulse + pop + spin (consumed by the item physics in
  // task 3.3); a swing that ends without connecting resets the combo
  // (handled in updatePaw).
  function hitTest(items) {
    const cone = getSwingCone();
    if (!cone.active) return;

    // An ordinary swipe is single-target: it connects with exactly one item,
    // no matter how many are in the cone. `connected` doubles as the
    // "this swing has already spent its hit" flag so a second item drifting
    // into range on a later frame can't join the strike. Only the max-charge
    // sweep is multi-hit.
    if (!cone.sweep && paw.connected) return;

    if (cone.sweep) hitTestSweep(items, cone);
    else hitTestCone(items, cone);
  }

  // Max-charge sweep (gameplay-updates task 4.2): every scoring item inside the
  // zoneLanes-wide highlight zone centred on the cat and within the swipe's
  // depth reach is struck in one pass. Each hit still awards through the same
  // combo path as a normal swipe.
  function hitTestSweep(items, cone) {
    const { zone } = cone;
    const origin = cone.origin;

    for (const item of items) {
      // Powerups ride out the sweep untouched (powerup-items task 3.1) —
      // collection is touch-only, and a swipe must never "score" a pickup.
      if (item.hit || item.hazard || item.powerup) continue;

      const x = item.group.position.x;
      if (x < zone.xMin || x > zone.xMax) continue; // outside the lane zone

      const dz = origin.z - item.group.position.z; // depth in front of the cat
      if (dz > cone.reach) continue; // out of reach ahead
      if (dz < 0) {
        // Grace band behind the cat (gameplay-updates task 12.x): the same
        // shallow strip the single-target swipe gets, so both swing types are
        // judged against one consistent hittable band.
        if (-dz > cone.graceReach) continue;
        if (Math.abs(x - origin.x) > cone.graceHalfWidth) continue;
      }

      strike(item, x - origin.x, cone);
    }
  }

  // The swing's hittable band in one place (gameplay-updates task 12.x): the
  // forward reach cone *or* the grace band just behind the cat. pickConeTarget
  // ranks its candidates with this, hitTestSweep borrows its depth rule, and
  // the in-range marker (scene/inRangeIndicator.js) rings the item
  // pickConeTarget ranks first — so the glow can never promise a hit the
  // swipe wouldn't land.
  //
  // Returns null when the item is outside the band, else { facing, dist }.
  // Grace-band-only candidates carry facing -1, which loses to every cone
  // candidate: the cone's half-angle is clamped under a right angle
  // (CONE_ANGLE_MAX), so anything inside it faces at least cos(halfAngle) > 0.
  // A swipe therefore still prefers what is dead ahead, and ties inside a
  // tier break by proximity exactly as before.
  function inSwingBand(item, cone) {
    // Powerups are collected by touch, never swatted (powerup-items task 3.1):
    // keeping them out of the band also keeps the in-range marker's glow off
    // them — the marker rings whatever the next swipe would actually strike.
    if (item.hit || item.hazard || item.powerup) return null;

    const origin = cone.origin;
    const dx = item.group.position.x - origin.x;
    const dy = item.group.position.y - origin.y;
    const dz = item.group.position.z - origin.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist === 0 || dist > cone.reach) return null;

    // The cone faces -z, so items in front of the cat have negative dz.
    const facing = -dz / dist;
    if (facing >= Math.cos(cone.halfAngle)) return { facing, dist };

    // Grace band: an item that has just slipped behind the cat still counts
    // while it sits inside the shallow strip behind the group origin — the
    // backward timing forgiveness (CONFIG.paw.graceReach / graceHalfWidth).
    if (dz >= 0 && dz <= cone.graceReach && Math.abs(dx) <= cone.graceHalfWidth) {
      return { facing: -1, dist };
    }
    return null;
  }

  // Single-target reach cone (gameplay-updates task 4.1), widened by
  // CONFIG.paw.hitboxScale and extended behind the cat by the grace band
  // (task 12.x). Picks exactly one victim: with two items side by side only
  // the one sitting most squarely in the cone gets swiped off, and the other
  // survives. Grace-band candidates lose to anything inside the forward cone,
  // so the band only catches what the cone would have missed.
  //
  // The ranking lives in pickConeTarget so the in-range marker can ring
  // exactly the item the next normal swipe would strike — same ranking, same
  // winner, one source of truth (gameplay-updates task 12.x).
  function pickConeTarget(items, cone) {
    let target = null;
    let bestFacing = -Infinity; // alignment with the swipe direction, 1 = dead ahead
    let bestDist = Infinity;

    for (const item of items) {
      const band = inSwingBand(item, cone);
      if (!band) continue;

      // Most centred item wins; a dead heat resolves to the closer of the two.
      const closer =
        band.facing > bestFacing + FACING_EPSILON ||
        (Math.abs(band.facing - bestFacing) <= FACING_EPSILON && band.dist < bestDist);
      if (closer) {
        target = item;
        bestFacing = band.facing;
        bestDist = band.dist;
      }
    }
    return target;
  }

  function hitTestCone(items, cone) {
    const target = pickConeTarget(items, cone);
    if (!target) return;
    strike(target, target.group.position.x - cone.origin.x, cone);
  }

  // Strike: knock the item away from the cat, up, and spinning.
  function strike(item, dx, cone) {
    item.hit = true;
    item.vx = (dx >= 0 ? 1 : -1) * cone.impulse;
    item.vy = cone.pop;
    item.spin = cone.spin;
    const points = scoreSystem.awardHit(item.type); // task 3.4: points = base * combo; combo bumps toward comboMax
    paw.sweepHits += 1; // per-swing tally; only read for the multi-hit bonus (task 4.7)
    paw.sweepPoints += points;
    paw.connected = true;
    // glass-break for every scoring item type — one event, no per-type map,
    // normal swipes and max-charge sweeps alike (add-sound-effects task 2.3).
    // The wrapper's retrigger guard keeps dense multi-hit sweeps from stacking.
    play('hit');
  }

  // --- Object pools (task 7.2): item/hazard records are recycled instead of
  //     rebuilt+disposed each spawn; geometries/materials are shared singletons
  //     inside items.js/hazards.js, so nothing here ever needs disposing ---
  const itemPool = createItemPool();
  const hazardPool = createHazardPool();
  // Collection bursts (powerup-items task 5.x): one instanced pool stands in
  // for every pickup effect; cosmetic-only, never touches the items array.
  const bursts = createBursts(scene);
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
    const { types, spawnChance, maxSpawnChance, spawnChanceRampScore } = CONFIG.hazards;
    // Hazard density ramp (gameplay-updates task 11.1): the effective chance
    // grows from spawnChance toward maxSpawnChance as the run's score climbs
    // to spawnChanceRampScore, so late runs face more obstacles on top of the
    // faster scroll. The score read lives here because this hook owns the
    // spawn decision.
    const rampT = Math.min(1, scoreSystem.getScore() / spawnChanceRampScore);
    const chance = spawnChance + (maxSpawnChance - spawnChance) * rampT;
    if (Math.random() >= chance) return;
    const type = types[Math.floor(Math.random() * types.length)];
    const item = hazardPool.acquire(type);
    // Overlap-aware placement (game-improvements task 3.3): hazards share the
    // items array with scoring items, so findSpawnX keeps them from stacking
    // on a record already sitting at the spawn depth.
    item.group.position.set(findSpawnX(items, CONFIG.spawner.spawnZ), 0, CONFIG.spawner.spawnZ);
    scene.add(item.group);
    items.push(item);
  }

  /**
   * Powerup spawner hook (powerup-items tasks 2.1–2.2). The spawner calls this
   * after the hazard hook on every spawn tick, so the hazard's lane reservation
   * is already in the live items array when findSpawnX picks a lane — a
   * powerup never shares a lane with a hazard, and spawnPattern (called after
   * this hook) reads the same array, so the pattern yields to the powerup's
   * lane too. 5% of ticks release a pickup (CONFIG.powerups.spawnChance);
   * which one is a coin flip between star and heart.
   */
  function spawnPowerup(items, scene) {
    if (Math.random() >= CONFIG.powerups.spawnChance) return;
    const { types } = CONFIG.powerups;
    const type = types[Math.floor(Math.random() * types.length)];
    const item = itemPool.acquire(type);
    item.group.position.set(findSpawnX(items, CONFIG.spawner.spawnZ), 0, CONFIG.spawner.spawnZ);
    scene.add(item.group);
    items.push(item);
  }

  const spawner = createSpawner(scene, items, {
    spawnHazard,
    spawnPowerup,
    createItem: (type) => itemPool.acquire(type),
    releaseItem: releaseRecord,
  });

  // --- Hazard ↔ cat collision (task 4.3) ---
  // Runs only in the `playing` state: mid-spiral the cat is airborne and
  // untouchable, and the run is over once it lands with no lives left.
  function checkHazardCollisions() {
    // Powerup invulnerability (powerup-items task 4.4): during the rainbow
    // window the cat passes through hazards safely — no life lost, no combo
    // reset, no spiral. The window is owned by applyPowerup/cat.startRainbow.
    if (hitInvulnT > 0 || powerupInvulnT > 0) return;

    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (!item.hazard || item.hit) continue; // only live hazards can hit; struck ones fly away

      const half = CONFIG.hazards.extents[item.type]; // per-type half-extents (design.md §4.3)
      const dx = Math.abs(item.group.position.x - cat.group.position.x);
      const dz = Math.abs(item.group.position.z - cat.group.position.z);
      // The cat's half-width is wider than its mesh on purpose (see config):
      // it closes the slip-through gap at lane boundaries between a hazard and
      // an adjacent lane, while the kept-clear lane remains dodgeable.
      if (dx > CONFIG.hazards.catHalfWidth + half || dz > 0.75 + half) continue; // AABB miss

      // Contact: the hazard launches up in a spin (whack physics take over:
      // arcs, despawns below the floor) and the cat spirals to the fan.
      item.update = null; // stop the Roomba's patrol loop before handing it to physics
      item.hit = true;
      item.vy = CONFIG.hazards.launchHeight;
      item.spin = CONFIG.hazards.launchSpin;

      lives -= 1;
      scoreSystem.resetCombo(); // combo resets on hit (task 4.3)
      // cat-meow for the hit (add-sound-effects task 2.6). Collisions ignored
      // during invulnerability never reach here — the guard above returns — so
      // those stay silent by construction.
      play('hazardHit');

      // Cancel any in-flight swing: no whiff penalty, the hit already cost a life.
      // The hit window goes with it — an unsettled cone would otherwise still
      // strike items during the tumble and pay a bonus for it.
      paw.charging = false;
      paw.swinging = false;
      paw.charge = 0;
      paw.hitT = 0;
      paw.maxSweep = false;
      // Zeroing `charge` alone would strand the paw: `updatePaw` is gated to the
      // `playing` state, so nothing runs to unwind `rotation.x` while the spiral
      // owns the cat, and the strike paw would stay cocked mid-pullback for the
      // whole tumble and only pop back after landing. Release it here, where the
      // charge it came from is dropped.
      cat.pawPivot.rotation.x = 0;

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

  // --- Powerup ↔ cat collision (powerup-items task 3.1) ---
  // Collected by touch, never by swipe: inSwingBand and hitTestSweep skip
  // `powerup` records, so running into one is the only way to take it. The
  // AABB mirrors the hazard test's shape but uses the powerup's own (larger,
  // forgiving) extents — a pickup should be easy to grab. Collected powerups
  // burst particles and recycle immediately: they're consumed, not struck, so
  // they never join the knock-away physics path.
  function checkPowerupCollisions() {
    const { catHalfWidth } = CONFIG.hazards;
    const { extents } = CONFIG.powerups;
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (!item.powerup || item.hit) continue;

      const dx = Math.abs(item.group.position.x - cat.group.position.x);
      const dz = Math.abs(item.group.position.z - cat.group.position.z);
      if (dx > catHalfWidth + extents || dz > 0.75 + extents) continue; // AABB miss

      bursts.burst(item.group.position, CONFIG.colors.items[item.type]);
      applyPowerup(item.type);
      item.hit = true; // consumed: the cull/physics passes skip it
      scene.remove(item.group);
      items.splice(i, 1);
      releaseRecord(item); // powerup records carry hazard: false → item pool
    }
  }

  // --- Powerup effects (powerup-items tasks 3.2–3.4 / 4.x / 5.4) ---
  // Invulnerability: a rainbow window — checkHazardCollisions early-returns
  // while it runs, and cat.startRainbow owns the coat cycle + expiry restore.
  // Life-up: restore one life, clamped so the three-icon yarn-ball HUD can
  // never overflow; ui.js's dirty-checked sync clears the .lost class on the
  // next frame. At max lives the heart is still consumed (the burst plays) —
  // task 7.4 — it just doesn't stack.
  function applyPowerup(type) {
    if (type === 'invulnerability') {
      powerupInvulnT = CONFIG.powerups.invulnTime;
      cat.startRainbow(CONFIG.powerups.invulnTime);
      play('powerupStar'); // invincible fanfare (add-sound-effects task 2.7)
    } else {
      lives = Math.min(lives + 1, CONFIG.powerups.maxLives);
      play('powerupLife'); // heart chime — plays even when consumed at max lives
    }
  }

  // End of run: freeze the score, hand the report-card numbers to the HUD,
  // and halt the simulation by stopping the loop (task 5.1). Rendering stops
  // with it — the last frame stays on screen under the game-over modal.
  function enterGameOver() {
    // Snapshot the pre-run high score first: endRun() overwrites it when
    // beaten, and the report alone can't tell a fresh best from a tie.
    const prevHighScore = scoreSystem.snapshot().highScore;
    const report = scoreSystem.endRun();
    // A fresh best beats a tie: endRun() only overwrites when strictly greater,
    // and the report card celebrates on the same flag (src/ui.js).
    const isNewHighScore = report.score > prevHighScore;
    setState('game-over');
    // The HUD stays up behind the translucent report card, so hide the touch
    // buttons explicitly — the touch-controls spec requires them gone at
    // game over, and a still-pressed hold must not survive the run ending.
    const touchEl = document.getElementById('touch-controls');
    if (touchEl) touchEl.classList.add('hidden');
    loop.stop();
    onGameOver?.({ ...report, isNewHighScore });
    // Game-over sting, with the high-score fanfare scheduled slightly behind
    // it (design decision 6) so the two don't mask each other. Neither plays
    // on a restart — restart() never routes through here.
    play('gameOver');
    if (isNewHighScore) {
      play('newHighScore', { delayMs: 450 });
    }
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
    bursts.reset(); // clear any collection bursts still mid-flight

    // Fresh run state (high score persists inside ScoreSystem).
    scoreSystem.reset(); // score 0, combo 1x, best combo 1
    lives = CONFIG.hazards.lives; // back to 3 lives
    hitInvulnT = 0;
    powerupInvulnT = 0; // a fresh run starts vulnerable (powerup-items task 1.2)
    lateralSpeed = 0;

    // Cancel any in-flight charge/swing so a held key doesn't carry over.
    paw.charging = false;
    paw.swinging = false;
    paw.charge = 0;
    paw.maxSweep = false;
    paw.hitT = 0;
    paw.cooldown = 0;
    paw.maxCooldown = 0;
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

    // Bring the touch buttons back with the run (enterGameOver hid them).
    const touchEl = document.getElementById('touch-controls');
    if (touchEl) touchEl.classList.remove('hidden');

    setState('playing');
    // Round-start sting on the way back from game over (same event as
    // beginRun) — Restart is a player-caused action, so the sound fires per
    // the gameplay-sound spec. No unlock() needed: the context was already
    // unlocked long before a run could reach game over.
    play('runStart');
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
    // Touch buttons ride the HUD's reveal (gameplay-updates task 2.1).
    const touchEl = document.getElementById('touch-controls');
    if (touchEl) touchEl.classList.remove('hidden');
    cat.group.visible = true; // reveal the cat the attract mode was hiding
    setState('playing');
    // Unlock defensively (the Start gesture already unlocked via the wrapper's
    // capture-phase listener) and sting the round start (add-sound-effects
    // task 2.1). After the transition, so the double-start guard above is the
    // only thing that can stop a second firing.
    audio?.unlock();
    play('runStart');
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

    // In-range glow (gameplay-updates task 12.x): ring only the item the next
    // normal swipe would strike — the `pickConeTarget` winner over the swing's
    // hittable band — not every item sitting in it. Frozen outside `playing`
    // so the markers clear during the fan spiral and the report card, exactly
    // like the hit tests themselves.
    bandItems.clear();
    if (state === 'playing') {
      const target = pickConeTarget(items, getSwingCone());
      if (target) bandItems.add(target);
    }
    inRangeIndicator.update(dt, bandItems);

    // The indicator reads the paw's max-charge state directly so the highlight
    // zone and the cooldown refill stay in lockstep with the real gating
    // (gameplay-updates tasks 4.3 / 4.5). The charge flag additionally waits
    // out `indicatorDelay` (task 13.1) so a quick tap-swipe never flashes the
    // ring; charging is untouched by the wait, so the tap still swipes.
    const chargeShown =
      state === 'playing' && paw.charging && paw.holdT >= indicatorDelay;
    chargeIndicator.update(dt, cat.group.position, paw.charge, chargeShown, {
      maxed: paw.charge >= maxCharge,
      maxSweep: paw.maxSweep,
      maxChargeCooldown,
      maxCooldown: Math.max(0, paw.maxCooldown),
    });
    // One speed for the whole world this frame (task 11.1): kitchen scroll,
    // item/hazard approach, and the cat's gait all read it, so nothing can
    // desync when the ramp steps.
    const speed = scrollSpeed();
    cat.update(dt, state === 'playing' ? lateralSpeed : 0, speed); // lateralSpeed drives lean/sway in cat.js
    kitchen.update(dt, speed);
    // Speed-coupled spawn rate (task 11.1): shrink the spawn interval as the
    // speed ramps so item spacing stays constant — reaction time, not
    // stretched rows, is the escalating challenge.
    const intervalScale = CONFIG.scroll.baseSpeed / speed;
    if (state === 'title') {
      // Attract mode: seeded items scroll past the title screen as backdrop,
      // but the spawner's timer is frozen (dt 0) so the counter can't fill up
      // while the player lingers on the title.
      spawner.update(0, speed, intervalScale);
    } else {
      spawner.update(dt, speed, intervalScale);
    }
    // Hazard per-frame updates (task 4.1): Roomba patrol via the `update(dt)`
    // closure on Roomba records. No-op for other hazard types.
    updateHazards(items, dt);
    // Powerup bounce/spin (powerup-items task 2.5): the sine hover for live
    // pickups; no-op for scoring items and hazards.
    updatePowerups(items, dt);

    if (hitInvulnT > 0) hitInvulnT -= dt;
    if (powerupInvulnT > 0) powerupInvulnT -= dt;
    if (state === 'playing') {
      checkHazardCollisions();
      // Powerups are touch-collected (powerup-items task 3.1) — keep them
      // frozen with the rest of gameplay: a spiral or report card shouldn't
      // vacuum up pickups mid-animation.
      checkPowerupCollisions();
    }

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

    // Collection bursts (powerup-items task 5.x): cosmetic-only, so they step
    // in every state — a burst launched on the final collection keeps playing
    // through game over instead of freezing mid-air.
    bursts.update(dt);

    follow(cat.group.position, dt); // damped chase cam from scene/camera.js
    renderer.render(scene, camera);
  }

  // --- Cat anchor for HUD overlays (gameplay-updates task 4.8): project a
  // point on the cat into CSS pixel coordinates so DOM elements (the bonus
  // popup, the star-duration indicator) can track the cat instead of sitting
  // in a HUD corner. Pure math — this module still never touches the DOM.
  const BONUS_ANCHOR_Y = 1.35; // default: above the head group (y 0.78) and ears
  const anchorScratch = new Vector3();
  /**
   * Project a point on the cat into CSS pixels.
   * @param {number} [yOffset=BONUS_ANCHOR_Y] - height above the cat's group
   *   origin (its paws); pass 0 for a feet-level anchor, as used by the
   *   star-duration indicator (powerup-items task 8.3)
   */
  function getCatAnchorScreen(yOffset = BONUS_ANCHOR_Y) {
    anchorScratch.set(
      cat.group.position.x,
      cat.group.position.y + yOffset,
      cat.group.position.z,
    );
    anchorScratch.project(camera); // NDC (-1..1)
    const w = renderer.domElement.clientWidth;
    const h = renderer.domElement.clientHeight;
    return {
      x: (anchorScratch.x * 0.5 + 0.5) * w,
      y: (-anchorScratch.y * 0.5 + 0.5) * h,
    };
  }

  // --- Startup warm-up (perf: sub-second hitch on first pickup) ---
  // The first collection burst and the first powerup spawn each pay a
  // one-time WebGL cost that otherwise lands as a visible stutter
  // mid-play: PARTICLE_MATERIAL's program (plus the lazily allocated
  // instanceColor buffer and instance-matrix upload) compiles on the
  // first burst, and the powerup meshes' emissive standard-material
  // programs + geometry uploads compile on the first spawn. Render both
  // once, parked far below the floor, at boot so those costs are paid
  // during load instead. The warm-up renders happen synchronously inside
  // createGame (before the first composited frame), and the final clean
  // render leaves the canvas showing the pristine scene.
  function warmUpGpuResources() {
    // Bursts: fire one off-screen burst (allocates instanceColor and
    // writes the instance matrices) and draw it. The burst mesh is
    // frustumCulled = false, so it renders even parked below the floor.
    bursts.burst(anchorScratch.set(0, -1000, 0), 0xffffff);
    bursts.update(0); // flag matrix/color uploads without advancing life
    // Every entity type the run can spawn, parked off-screen. Frustum
    // culling is disabled for the warm-up draw (restored below) so each
    // mesh's material program + geometry upload compiles during load
    // instead of on the first spawn mid-run — a deferred compile is a
    // suspected mid-run hitch source. Scoring items + powerups share the
    // item pool; hazards come from the hazard pool. releaseRecord() below
    // routes each record back to the pool matching its kind.
    const warmRecords = [
      ...Object.keys(CONFIG.scoring.basePoints).map((type) => itemPool.acquire(type)),
      ...CONFIG.hazards.types.map((type) => hazardPool.acquire(type)),
      ...CONFIG.powerups.types.map((type) => itemPool.acquire(type)),
    ];
    for (const item of warmRecords) {
      item.group.position.set(0, -1000, 0);
      item.group.traverse((node) => { node.frustumCulled = false; });
      scene.add(item.group);
    }
    renderer.render(scene, camera); // compile everything above
    bursts.reset();
    for (const item of warmRecords) {
      item.group.traverse((node) => { node.frustumCulled = true; });
      scene.remove(item.group);
      releaseRecord(item); // hazard → hazardPool, else → itemPool
    }
    renderer.render(scene, camera); // clean frame — warm-up props never show
  }
  warmUpGpuResources();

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
    /** Seconds of star-rainbow invulnerability left (powerup-items task 8.1). */
    getPowerupInvulnTime() {
      return powerupInvulnT;
    },
    /** Cat head anchor in CSS pixels, for HUD popups (gameplay-updates task 4.8). */
    getCatAnchorScreen,
    // Exposed for the HUD wiring (task 6.1) and restart (task 5.2).
    scoreSystem,
    loop,
  };
}