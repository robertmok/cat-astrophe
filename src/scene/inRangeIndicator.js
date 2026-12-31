// In-range hit marker (gameplay-updates task 12.x): a soft ring glow laid flat
// on the counter under the single scoring item the next normal swipe would
// strike — the best-ranked candidate inside the paw's hittable band (the
// forward reach cone plus the grace band behind the cat) — so the player can
// see exactly when a swipe would land instead of guessing from the swipe's
// animation. Game.js feeds it that one item each frame (the `pickConeTarget`
// winner the hit test ranks first), so the glow can never promise a hit the
// swipe wouldn't land, and never rings an item the swipe would miss.
//
// Markers are keyed by item identity and chase the item's scrolling position
// every frame, swelling in as the preferred target becomes a new item and
// fading out as it stops being preferred, is struck, or despawns. Like
// chargeIndicator.js, the silhouette is a canvas texture (one draw call, no
// double-blended seams) — but this one uses normal blending, not additive: the
// pale counter washes an additive glow out to near-white (the sweep-zone
// precedent).

import * as THREE from 'three';

const MARKER_Y = 0.07; // just above the counter top (counter top is y = 0),
                       // above the charge ring's disc
const MARKER_SIZE = 1.6; // world size of a marker's quad; the ring inside the
                         // texture sits at ~0.66 of the half-size, so the glow
                         // ring lands at ~0.53 world radius — hugging the base
                         // of a strikeable item without swallowing it
const FADE_IN_RATE = 14; // exponential ease-in speed when an item enters the band
const FADE_OUT_RATE = 22; // ...and ease-out speed when it leaves — deliberately
                          // snappier than the ease-in: the ring must not linger
                          // after an item clears the band and slides behind the
                          // cat, or it reads as a promise the swipe no longer
                          // keeps. The ease-in stays slow so band-edge grazing
                          // doesn't strobe.
const PULSE_RATE = 8; // gentle throb speed (rad/s)
const PULSE_AMPLITUDE = 0.07; // scale wobble amplitude at full level
const MARKER_OPACITY = 0.85; // peak opacity of a fully swelled marker

const MARKER_COLOR = new THREE.Color(0xffb03a); // warm amber target ring

// The border is baked into the texture (same trick as chargeIndicator's paw
// and bean silhouettes): a dark rim keeps its contrast against the pale
// counter without a second draw or a second blend seam.
const OUTLINE_COLOR = '#3a1b2e'; // deep plum outline
const OUTLINE_HALO = 'rgba(58, 27, 46, 0.75)';

// Every flat overlay is a unit quad scaled per frame; one shared geometry
// covers every marker, same discipline as chargeIndicator.js.
const QUAD = new THREE.PlaneGeometry(1, 1);

const RING_CANVAS = 128;
const RING_BORDER = 0.08; // white band width as a fraction of the canvas

/**
 * White target ring with a plum border and soft halo on a transparent canvas:
 * a fat outlined pass first, the white band on top, and a faint glow pooling
 * inside. The core is white so the material's `color` tint decides its hue.
 */
function makeRingTexture() {
  const size = RING_CANVAS;
  const r = size / 2;
  const mid = r * 0.66; // ring centreline radius; kept clear of the canvas
                        // border so the halo has room
  const band = size * RING_BORDER; // white band width
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Fat plum pass underneath: the border, dilated past the white band so only
  // the rim survives (same two-pass trick as the paw print). The zero-offset
  // blurred shadow lands underneath the solid border, so the halo only
  // survives outside the ring.
  ctx.shadowColor = OUTLINE_HALO;
  ctx.shadowBlur = size * 0.06;
  ctx.strokeStyle = OUTLINE_COLOR;
  ctx.lineWidth = band * 2.1;
  ctx.beginPath();
  ctx.arc(r, r, mid, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = band;
  ctx.beginPath();
  ctx.arc(r, r, mid, 0, Math.PI * 2);
  ctx.stroke();

  // Faint glow pooling inside the ring, stopping clear of the plum rim.
  const glow = ctx.createRadialGradient(r, r, 0, r, r, mid - band);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(r, r, mid - band, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const MAX_MARKERS = 3; // only one target ring is live at a time — the rest is
                       // headroom for a just-struck item or a recently
                       // de-preferred one still fading out

export function createInRangeIndicator(scene) {
  const ringTexture = makeRingTexture();

  const group = new THREE.Group();
  group.name = 'in-range-indicator';
  group.visible = false;

  // Fixed pool of markers, each with its own material so one item's fade can't
  // drive another's opacity. `item` is the band member the marker currently
  // tracks (null when the slot is free); `level` is its 0..1 fade.
  const markers = [];
  for (let i = 0; i < MAX_MARKERS; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: ringTexture,
      color: MARKER_COLOR.clone(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(QUAD, mat);
    mesh.rotation.x = -Math.PI / 2; // flat, facing up
    mesh.visible = false;
    mesh.renderOrder = 3; // above the charge ring and the sweep zone prints
    group.add(mesh);
    markers.push({ mesh, mat, item: null, level: 0 });
  }

  scene.add(group);

  let pulseT = 0;

  /**
   * @param {number} dt - frame delta in seconds
   * @param {Set<object>} bandItems - the single item the next normal swipe
   *   would strike (Game.js's `pickConeTarget` winner), or empty when nothing
   *   is in the band; keyed by item record
   */
  function update(dt, bandItems) {
    pulseT += dt;

    // Hand the in-band item a marker: keep the one already tracking it, claim
    // a free slot otherwise. A marker whose item stopped being preferred keeps
    // fading below and is only released at zero, so a target jittering at the
    // ranking edge doesn't pop its glow on and off.
    for (const item of bandItems) {
      let tracked = false;
      for (const marker of markers) {
        if (marker.item === item) {
          tracked = true;
          break;
        }
      }
      if (tracked) continue;
      const free = markers.find((m) => m.item === null);
      if (!free) continue; // pool saturated; the band is shallow, so this shouldn't happen
      free.item = item;
      free.level = 0;
    }

    let anyVisible = false;
    for (const marker of markers) {
      const { mesh, mat } = marker;
      const inBand = marker.item !== null && bandItems.has(marker.item);

      if (inBand) {
        // Exponential ease-in with a constant term so the marker actually
        // reaches full level.
        marker.level = Math.min(
          1,
          marker.level + (1 - marker.level) * FADE_IN_RATE * dt + 0.5 * dt,
        );
        // Chase the item as it scrolls with the counter.
        mesh.position.set(
          marker.item.group.position.x,
          MARKER_Y,
          marker.item.group.position.z,
        );
      } else {
        // Exponential decay with a constant floor term so a fading marker
        // actually reaches zero and releases its slot (same trick as
        // chargeIndicator's glow). The floor is generous relative to the rate
        // so the visible tail stays short — a nearly-transparent ring hanging
        // over the counter behind the cat is the "too slow" failure mode.
        marker.level = Math.max(
          0,
          marker.level - marker.level * FADE_OUT_RATE * dt - 1.2 * dt,
        );
        if (marker.level === 0 && marker.item !== null) {
          marker.item = null; // slot free for the next item
          mesh.visible = false;
        }
      }

      if (marker.level <= 0) continue;

      mesh.visible = true;
      anyVisible = true;

      // Swell into place, then throb gently while lit.
      const throb = 1 + Math.sin(pulseT * PULSE_RATE) * PULSE_AMPLITUDE;
      const scale = MARKER_SIZE * (0.8 + 0.2 * marker.level) * throb;
      mesh.scale.set(scale, scale, 1);
      mat.opacity = Math.min(1, MARKER_OPACITY * marker.level * (1 + (throb - 1) * 0.6));
    }

    group.visible = anyVisible;
  }

  return { group, update };
}