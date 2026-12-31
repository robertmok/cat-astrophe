// Charge indicator (task 2.4): glowing ring + inner glow disc laid flat on the
// counter around the cat, visible while Spacebar is held. Scale and brightness
// follow paw.charge (0..1); the ring pulses once fully charged and fades out
// quickly after release. Unlit (MeshBasicMaterial) with additive blending so it
// reads as a glow regardless of the kitchen lighting.
//
// gameplay-updates adds two states on top of that, each in its own group so the
// charge ring's scale can never distort them:
//   - max charge (task 4.3): a paw print stamped on the counter in front of the
//     cat for *each lane* the sweep clears — toes marking the far edge of the
//     reach, pad sitting at the cat — so a cat standing between lanes can see
//     which two it is about to hit rather than guessing from one wide print.
//   - max-charge cooldown (task 4.5): a ring of soft bean pips that refill one
//     at a time as the cooldown burns down, with a throbbing leading pip and a
//     paw-print pop when the paw comes back online.
//
// The paw and pip silhouettes are canvas textures rather than stacks of circle
// meshes: toes overlapping the pad would otherwise show up as brighter
// double-blended seams inside the print. One texture, one draw call each.

import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { laneCenterX, laneWidth, laneZoneBounds } from '../entities/hazards.js';

const RADIUS = 0.9;          // ring radius around the cat
const COUNTER_Y = 0.05;      // just above the counter top (counter top is y = 0)
const FADE_RATE = 5;         // exponential fade-out speed once the swing releases
const PULSE_RATE = 10;       // full-charge pulse speed (rad/s)
const PULSE_AMPLITUDE = 0.06;
const ZONE_Y = COUNTER_Y + 0.02; // the paw sits just above the ring's disc
const PAW_OPACITY = 0.62;    // translucent enough to read the items under it
// The zone is drawn as one print per swept lane rather than a single stretched
// one. When the cat stands between lanes the sweep covers two, and one print
// spanning both left the player guessing which side it would land on. Filling
// only part of each lane leaves a gap between neighbouring prints, which is
// what makes the split read at a glance.
const PAW_LANE_FILL = 0.86;  // fraction of the lane width one print spans
const PAW_MAX_STRETCH = 1.3; // cap on depth/width, so the print stays paw-shaped
const ZONE_FADE_RATE = 8;    // the zone snaps away once the sweep is underway

// Cooldown (task 4.5): a ring of soft pips refilling one at a time.
const COOLDOWN_PIPS = 12;
const COOLDOWN_RADIUS = 0.86;
const PIP_SIZE = 0.34;         // world size of one pip's quad
const HEAD_PULSE_RATE = 9;     // how fast the leading pip throbs
const READY_FLASH_TIME = 0.4;    // seconds the "paw is free again" pop lasts
const READY_PAW_SIZE = 1.6;     // world size of that pop's paw print

const LOW_COLOR = new THREE.Color(0xff8c42);     // warm amber at low charge
const HOT_COLOR = new THREE.Color(0xfff3b0);     // white-hot at full charge
const PAW_COLOR = new THREE.Color(0xff2e7a);     // hot-pink paw stamp
const COOL_PIP = new THREE.Color(0xff2e7a);      // refilled cooldown pip
const COOL_PIP_EMPTY = new THREE.Color(0x8d6b7f); // pip still recharging
const COOL_HEAD = new THREE.Color(0xfff3b0);     // leading pip / ready flash

// The border is baked into the textures rather than drawn as extra geometry, so
// it costs nothing at runtime and survives any tint: multiplying a dark outline
// by the material colour keeps it dark, which is exactly the contrast job it has
// against the pale counter.
const OUTLINE_COLOR = '#3a1b2e';      // deep plum outline
const OUTLINE_HALO = 'rgba(58, 27, 46, 0.75)';

// Every flat overlay in this module is a unit quad scaled per frame, so one
// shared geometry covers the zone, the pips and the ready pop alike.
const QUAD = new THREE.PlaneGeometry(1, 1);

// --- Procedural silhouettes -------------------------------------------------

const PAW_CANVAS = 256;
const BEAN_CANVAS = 128;
const PAW_BORDER = 0.045; // outline thickness as a fraction of the paw canvas
const BEAN_BORDER = 0.13; // ...and of the bean canvas

// Toe and pad ellipses in normalized canvas space. The toes run along the top
// edge, which becomes world -z (away from the cat) once the quad is laid flat,
// so the print points down the lane the same way the sweep travels. Radii are
// kept clear of the canvas border so the halo below has room to breathe.
const PAW_TOES = [
  { x: 0.17, y: 0.42, rx: 0.1, ry: 0.2, rot: -0.42 },
  { x: 0.365, y: 0.27, rx: 0.11, ry: 0.21, rot: -0.15 },
  { x: 0.635, y: 0.27, rx: 0.11, ry: 0.21, rot: 0.15 },
  { x: 0.83, y: 0.42, rx: 0.1, ry: 0.2, rot: 0.42 },
];
const PAW_PAD = { x: 0.5, y: 0.69, rx: 0.245, ry: 0.25 };

/**
 * Paints the toes and pad into `ctx` in `style`, dilated by half `grow`.
 *
 * Outlining is done by drawing the whole silhouette twice — once fat and
 * outlined, once white on top — rather than stroking a single combined path.
 * A combined path would stroke every ellipse's border *including* the parts
 * buried inside its neighbours, leaving seams across the print; here the white
 * pass covers the union, so only the dilated rim survives as a clean border.
 */
function drawPawShapes(ctx, size, style, grow) {
  ctx.fillStyle = style;
  ctx.strokeStyle = style;
  ctx.lineWidth = grow;
  ctx.lineJoin = 'round';

  const shapes = PAW_TOES.map((toe) => [toe.x, toe.y, toe.rx, toe.ry, toe.rot]);
  shapes.push([PAW_PAD.x, PAW_PAD.y, PAW_PAD.rx, PAW_PAD.ry, 0]);

  for (const [x, y, rx, ry, rot] of shapes) {
    ctx.beginPath();
    ctx.ellipse(x * size, y * size, rx * size, ry * size, rot, 0, Math.PI * 2);
    ctx.fill();
    if (grow > 0) ctx.stroke();
  }
}

/**
 * White paw print with a plum border and soft halo on a transparent canvas. The
 * core is white so the material's `color` tint decides its hue, which lets the
 * same texture serve the pink zone, the warm ready pop, and the in-range
 * target marker (imported by inRangeIndicator.js).
 */
export function makePawTexture() {
  const size = PAW_CANVAS;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // A zero-offset blurred shadow lands underneath the solid border, so the
  // halo only survives outside the silhouette — a plush edge for free.
  ctx.shadowColor = OUTLINE_HALO;
  ctx.shadowBlur = size * 0.06;
  drawPawShapes(ctx, size, OUTLINE_COLOR, size * PAW_BORDER * 2);

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  drawPawShapes(ctx, size, '#ffffff', 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Round bean for the cooldown pips — a cushioned core ringed with the same plum
 * border as the paw, so each pip reads as a discrete bead against the counter
 * instead of dissolving into it.
 */
function makeBeanTexture() {
  const size = BEAN_CANVAS;
  const r = size / 2;
  const core = r - size * BEAN_BORDER;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = OUTLINE_COLOR;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.fill();

  // Highlight pulled off-centre so the bean looks domed rather than flat
  const gradient = ctx.createRadialGradient(r, r * 0.78, 0, r, r, core);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.94)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0.8)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(r, r, core, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createChargeIndicator(scene) {
  // Both silhouettes are built once for the lifetime of the indicator; every
  // instance shares them, same discipline as the hazard geometry singletons.
  const pawTexture = makePawTexture();
  const beanTexture = makeBeanTexture();

  const group = new THREE.Group();
  group.name = 'charge-indicator';
  group.visible = false;

  // Main ring: torus laid flat on the counter
  const ringMat = new THREE.MeshBasicMaterial({
    color: LOW_COLOR.clone(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RADIUS, 0.05, 8, 48), ringMat);
  ring.rotation.x = -Math.PI / 2; // flat, facing up
  ring.renderOrder = 2;
  group.add(ring);

  // Inner glow disc: soft fill that grows with the charge
  const discMat = new THREE.MeshBasicMaterial({
    color: LOW_COLOR.clone(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(RADIUS * 0.85, 32), discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.01; // avoid z-fighting with the counter
  disc.renderOrder = 1;
  group.add(disc);

  scene.add(group);

  // Max-charge sweep zone (task 4.3). Kept in its own group so the ring's
  // charge-driven scale can't distort the footprint it advertises.
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'charge-zone';
  zoneGroup.visible = false;

  // Normal blending, not additive: the print has to stay readable against the
  // pale counter, where an additive amber would wash out to near-white.
  const zoneMat = new THREE.MeshBasicMaterial({
    map: pawTexture,
    color: PAW_COLOR.clone(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  // One print per lane, all sharing `zoneMat` so a single opacity write drives
  // the whole zone. Indexed directly by lane so `laneZoneBounds`' start/end can
  // be applied without any index maths.
  const zonePaws = [];
  for (let lane = 0; lane < CONFIG.lanes.count; lane++) {
    const paw = new THREE.Mesh(QUAD, zoneMat);
    paw.rotation.x = -Math.PI / 2; // flat, facing up
    paw.visible = false;
    paw.renderOrder = 2;
    zoneGroup.add(paw);
    zonePaws.push(paw);
  }
  zoneGroup.position.y = ZONE_Y;

  scene.add(zoneGroup);

  // Cooldown (task 4.5). Its own group at a fixed scale, so unlike the charge
  // ring it can't be shrunk down to a smudge while it is the only thing on
  // screen telling the player the paw is still recharging.
  const cooldownGroup = new THREE.Group();
  cooldownGroup.name = 'max-charge-cooldown';
  cooldownGroup.visible = false;

  // A ring of soft bean pips instead of a solid track: the gaps between them
  // make each refill read as a discrete tick, and the rounded silhouette keeps
  // the widget feeling like a toy rather than a gauge.
  const pips = [];
  for (let i = 0; i < COOLDOWN_PIPS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: beanTexture,
      color: COOL_PIP_EMPTY.clone(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pip = new THREE.Mesh(QUAD, mat);
    pip.rotation.x = -Math.PI / 2; // flat, facing up
    // Angle 0 sits straight ahead (-z, the way the swipe travels) and grows
    // clockwise as seen from above.
    const angle = (i / COOLDOWN_PIPS) * Math.PI * 2;
    pip.position.set(
      Math.sin(angle) * COOLDOWN_RADIUS,
      0,
      -Math.cos(angle) * COOLDOWN_RADIUS,
    );
    pip.renderOrder = 3;
    cooldownGroup.add(pip);
    pips.push({ mesh: pip, mat });
  }

  // Ready pop: a paw print that bursts out of the ring the moment the cooldown
  // completes, so "your paw is back" lands as an event rather than as a ring
  // that quietly stops existing.
  const readyMat = new THREE.MeshBasicMaterial({
    map: pawTexture,
    color: HOT_COLOR.clone(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const readyPaw = new THREE.Mesh(QUAD, readyMat);
  readyPaw.rotation.x = -Math.PI / 2;
  readyPaw.position.y = 0.006;
  readyPaw.renderOrder = 4;
  readyPaw.visible = false;
  cooldownGroup.add(readyPaw);

  scene.add(cooldownGroup);

  // Internal state: current glow level (fades after release), zone opacity
  // (fades on its own schedule so the zone can snap away on the sweep), the
  // pulse phase shared by the ring and the zone, and the ready flash.
  let glow = 0;
  let zoneGlow = 0;
  let pulseT = 0;
  let readyFlash = 0;   // paw-print pop when the paw comes back online
  let wasCooling = false;

  /**
   * Repaints the cooldown pips: refilled ones go pink, the pip part-way through
   * filling swells and throbs white-hot, and everything ahead of it stays a dim
   * empty bean. The ready flash blows them out to white.
   */
  function paintCooldownPips(progress, t, flash) {
    const clamped = Math.max(0, Math.min(1, progress));
    const filled = clamped * COOLDOWN_PIPS;
    const whole = Math.floor(filled);
    const headPulse = 0.5 + 0.5 * Math.sin(t * HEAD_PULSE_RATE);

    for (let i = 0; i < COOLDOWN_PIPS; i++) {
      const { mesh, mat } = pips[i];
      let size = PIP_SIZE;

      if (i < whole) {
        mat.color.copy(COOL_PIP);
        mat.opacity = 0.9;
      } else if (i === whole && clamped < 1) {
        // The pip currently filling swells into place as it charges up
        const partial = filled - whole;
        mat.color.copy(COOL_PIP_EMPTY).lerp(COOL_PIP, partial);
        mat.opacity = 0.3 + partial * 0.55;
        size *= 0.8 + partial * 0.2;
      } else {
        mat.color.copy(COOL_PIP_EMPTY);
        mat.opacity = 0.45;
      }

      // The throbbing head marks exactly how far the refill has got
      if (flash <= 0 && i === whole && clamped > 0 && clamped < 1) {
        mat.color.lerp(COOL_HEAD, headPulse);
        size *= 1 + headPulse * 0.22;
      }
      if (flash > 0) {
        mat.color.lerp(COOL_HEAD, flash);
        mat.opacity = Math.min(1, mat.opacity + flash * 0.3);
        size *= 1 + flash * 0.18;
      }

      mesh.scale.set(size, size, 1);
    }
  }

  /**
   * @param {number} dt - frame delta in seconds
   * @param {THREE.Vector3} catPosition - cat group position (ring tracks x/z)
   * @param {number} charge - paw charge 0..1
   * @param {boolean} charging - true while the charge input is held
   * @param {object} [pawState] - max-charge state from Game.js
   * @param {boolean} [pawState.maxed] - charge has reached CONFIG.paw.maxCharge
   * @param {boolean} [pawState.maxSweep] - the max-charge sweep is in flight
   * @param {number} [pawState.maxChargeCooldown] - length of that cooldown (s)
   * @param {number} [pawState.maxCooldown] - cooldown seconds remaining
   */
  function update(dt, catPosition, charge, charging, pawState = {}) {
    const {
      maxed = false,
      maxSweep = false,
      maxChargeCooldown = 1,
      maxCooldown = 0,
    } = pawState;

    // The cooldown runs independently of the charge input now that a tap can
    // swipe during it, so the pips keep refilling while the player holds. Gating
    // this on `!charging` would read the press as the paw coming back online and
    // fire the ready pop at the wrong moment.
    const cooling = maxCooldown > 0;
    // Refill progress: 0 the instant a sweep lands, 1 once the paw is free again.
    const cooldownProgress = cooling
      ? 1 - Math.min(1, maxCooldown / (maxChargeCooldown || 1))
      : 1;

    // The cooling -> free transition fires the ready flash, so the paw coming
    // back online reads as an event instead of the ring just disappearing.
    if (wasCooling && !cooling) readyFlash = 1;
    wasCooling = cooling;
    if (readyFlash > 0) readyFlash = Math.max(0, readyFlash - dt / READY_FLASH_TIME);

    if (charging) {
      glow = charge;
    } else {
      // Exponential fade-out so the ring flashes down right after release
      glow = Math.max(0, glow - glow * FADE_RATE * dt - 0.5 * dt);
    }

    // The zone tracks max charge and lingers through the sweep itself: by the
    // time the strike lands the input is already released.
    const zoneTarget = (charging && maxed) || maxSweep ? 1 : 0;
    const zoneRate = zoneTarget > zoneGlow ? ZONE_FADE_RATE : ZONE_FADE_RATE * 2;
    zoneGlow += (zoneTarget - zoneGlow) * Math.min(1, zoneRate * dt);

    group.visible = glow > 0.02;
    zoneGroup.visible = zoneGlow > 0.02;
    cooldownGroup.visible = cooling || readyFlash > 0;

    if (!group.visible && !zoneGroup.visible && !cooldownGroup.visible) return;

    pulseT += dt;

    if (group.visible) {
      group.position.set(catPosition.x, COUNTER_Y, catPosition.z);

      // Pulse the scale a little once the charge is maxed
      const pulse = glow >= 1 ? Math.sin(pulseT * PULSE_RATE) * PULSE_AMPLITUDE : 0;
      group.scale.setScalar(0.55 + glow * 0.5 + pulse);

      // Brighten amber -> white-hot with charge
      ringMat.color.copy(LOW_COLOR).lerp(HOT_COLOR, glow);
      discMat.color.copy(ringMat.color);
      ringMat.opacity = 0.25 + glow * 0.75;
      discMat.opacity = glow * 0.22;
    }

    if (cooldownGroup.visible) {
      cooldownGroup.position.set(catPosition.x, COUNTER_Y + 0.01, catPosition.z);
      // Small bounce on the ready flash so the moment lands
      cooldownGroup.scale.setScalar(1 + readyFlash * 0.07);
      paintCooldownPips(readyFlash > 0 ? 1 : cooldownProgress, pulseT, readyFlash);
    }

    // The ready pop swells out of the ring and fades as it goes. Driven outside
    // the group check so it always gets switched off when the flash expires.
    readyPaw.visible = readyFlash > 0;
    if (readyPaw.visible) {
      const pop = READY_PAW_SIZE * (0.7 + (1 - readyFlash) * 0.5);
      readyPaw.scale.set(pop, pop, 1);
      readyMat.opacity = readyFlash * 0.9;
    }

    if (!zoneGroup.visible) return;

    const { reach } = CONFIG.paw;
    const bounds = laneZoneBounds(catPosition.x);

    // Breathes with the charge pulse so a maxed paw looks alive rather than
    // parked; the swell stays small enough that the footprint it advertises
    // never reads as a different size from sweep to sweep.
    const zonePulse = 0.5 + 0.5 * Math.sin(pulseT * PULSE_RATE);
    const swell = 0.96 + zonePulse * 0.05;
    const pawWidth = laneWidth() * PAW_LANE_FILL * swell;
    // Depth follows the real reach, but is capped against the width so a wide
    // lane still yields a paw rather than a smear.
    const pawDepth = Math.min(reach, pawWidth * PAW_MAX_STRETCH);

    // One print per swept lane, each centred on its own lane, so the footprint
    // names the lanes it will clear instead of drawing one blob across them.
    for (let lane = 0; lane < zonePaws.length; lane++) {
      const paw = zonePaws[lane];
      const inZone = lane >= bounds.start && lane <= bounds.end;
      paw.visible = inZone;
      if (!inZone) continue;
      paw.position.set(laneCenterX(lane), 0, catPosition.z - pawDepth / 2);
      paw.scale.set(pawWidth, pawDepth, 1);
    }
    zoneMat.opacity = PAW_OPACITY * zoneGlow * (0.78 + zonePulse * 0.22);
  }

  return { group, update };
}