// Charge indicator (task 2.4): glowing ring + inner glow disc laid flat on the
// counter around the cat, visible while Spacebar is held. Scale and brightness
// follow paw.charge (0..1); the ring pulses once fully charged and fades out
// quickly after release. Unlit (MeshBasicMaterial) with additive blending so it
// reads as a glow regardless of the kitchen lighting.

import * as THREE from 'three';

const RADIUS = 0.9;          // ring radius around the cat
const COUNTER_Y = 0.05;      // just above the counter top (counter top is y = 0)
const FADE_RATE = 5;         // exponential fade-out speed once the swing releases
const PULSE_RATE = 10;       // full-charge pulse speed (rad/s)
const PULSE_AMPLITUDE = 0.06;

const LOW_COLOR = new THREE.Color(0xff8c42);  // warm amber at low charge
const HOT_COLOR = new THREE.Color(0xfff3b0);  // white-hot at full charge

export function createChargeIndicator(scene) {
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

  // Internal state: current glow level (fades after release) + pulse phase
  let glow = 0;
  let pulseT = 0;

  /**
   * @param {number} dt - frame delta in seconds
   * @param {THREE.Vector3} catPosition - cat group position (ring tracks x/z)
   * @param {number} charge - paw charge 0..1
   * @param {boolean} charging - true while Spacebar is held
   */
  function update(dt, catPosition, charge, charging) {
    if (charging) {
      glow = charge;
    } else {
      // Exponential fade-out so the ring flashes down right after release
      glow = Math.max(0, glow - glow * FADE_RATE * dt - 0.5 * dt);
    }

    group.visible = glow > 0.02;
    if (!group.visible) return;

    group.position.set(catPosition.x, COUNTER_Y, catPosition.z);

    // Pulse the scale a little once the charge is maxed
    pulseT += dt;
    const pulse = glow >= 1 ? Math.sin(pulseT * PULSE_RATE) * PULSE_AMPLITUDE : 0;
    group.scale.setScalar(0.55 + glow * 0.5 + pulse);

    // Brighten amber -> white-hot with charge
    ringMat.color.copy(LOW_COLOR).lerp(HOT_COLOR, glow);
    discMat.color.copy(ringMat.color);
    ringMat.opacity = 0.25 + glow * 0.75;
    discMat.opacity = glow * 0.22;
  }

  return { group, update };
}