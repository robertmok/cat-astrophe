// Cat entity — built entirely from primitives (task 1.4).
//
// The cat runs toward -z; the camera trails behind at +z (see scene/camera.js).
// Sliding posture: body low to the counter, head slightly tucked.
// update(dt, lateralSpeed) drives idle tail sway plus a lean into the slide,
// which task 2.2 feeds with the lateral controller's actual speed.
// The paw pivot is exposed now for the swing controller (task 2.3).

import * as THREE from 'three';
import { CONFIG } from '../config.js';

export function createCat() {
  const group = new THREE.Group();
  group.name = 'cat';
  // PLAYER_Z: the cat holds a fixed z while the world scrolls past (tasks 1.5+).
  group.position.set(0, 0, 2);
  // Start pose snapshot, restored by reset() on restart (task 5.2).
  const startPos = group.position.clone();

  const fur = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.fur });
  const darkFur = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.darkFur });
  const eyeMat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.eye });
  // Original fur colours, cached so the hit-flash blink (task 4.4) can restore them
  const furColor = fur.color.getHex();
  const darkFurColor = darkFur.color.getHex();

  // --- Body: low, elongated, belly on the counter ---
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 1.5), fur);
  body.position.set(0, 0.5, 0.1);
  group.add(body);

  // --- Head group (bobs subtly in update) ---
  const head = new THREE.Group();
  head.position.set(0, 0.78, -0.85);
  group.add(head);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.6), fur);
  head.add(skull);

  // Ears: cones swept back (sliding posture)
  const earGeo = new THREE.ConeGeometry(0.16, 0.35, 4);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, darkFur);
    ear.position.set(side * 0.22, 0.4, 0.08);
    ear.rotation.set(0.45, 0, side * -0.2); // tilt back and slightly out
    head.add(ear);
  }

  // Eyes on the front face (facing -z)
  const eyeGeo = new THREE.SphereGeometry(0.07, 12, 12);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.18, 0.08, -0.31);
    head.add(eye);
  }

  // --- Tail: pivot at the rear so it can sway around the attachment point ---
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.7, 0.85);
  group.add(tailPivot);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.0, 8), darkFur);
  tail.position.set(0, 0.42, 0.22);
  tail.rotation.x = Math.PI / 3; // points up and back (+z)
  tailPivot.add(tail);

  // --- Paw: pivot at the shoulder; cylinder points forward (-z) ---
  // Task 2.3 rotates this pivot for the charge-and-swing.
  const pawPivot = new THREE.Group();
  pawPivot.position.set(0.28, 0.35, -0.55);
  group.add(pawPivot);

  const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 8), fur);
  paw.position.set(0, 0, -0.27);
  paw.rotation.x = -Math.PI / 2; // cylinder axis y → forward (-z)
  pawPivot.add(paw);

  // Left paw stays tucked under the chest for the sliding pose
  const leftPaw = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.55, 8), fur);
  leftPaw.position.set(-0.28, 0.18, -0.6);
  leftPaw.rotation.x = -Math.PI / 2;
  group.add(leftPaw);

  group.traverse((node) => {
    if (node.isMesh) node.castShadow = true;
  });

  // --- Animation state ---
  let elapsed = 0;
  let lean = 0;
  // Post-hit invulnerability window (task 4.4): while invulnT > 0 the cat
  // blinks white and hazards cannot cost another life.
  let invulnT = 0;
  let blinkT = 0;
  // Spiral launch (task 4.3): null while grounded; an object while the cat
  // arcs up to the ceiling fan and back down (driven by Game's cat-hit state).
  let spiral = null;

  function update(dt, lateralSpeed = 0) {
    elapsed += dt;

    if (spiral) {
      updateSpiral(dt);
      return; // pose animations pause mid-flight; the spiral owns the group
    }

    // Tail sway: idle undulation + extra swing while sliding
    tailPivot.rotation.y = Math.sin(elapsed * 3) * 0.25;
    tailPivot.rotation.x = -lateralSpeed * 0.04; // tail trails opposite the slide

    // Subtle head bob (slower than the tail so it reads as breathing/effort)
    head.position.y = 0.78 + Math.sin(elapsed * 5) * 0.02;

    // Lean into the slide, eased toward the target roll
    const maxLean = 0.25;
    const targetLean = THREE.MathUtils.clamp(
      -lateralSpeed / CONFIG.movement.slideSpeed, -1, 1,
    ) * maxLean;
    lean = THREE.MathUtils.damp(lean, targetLean, 10, dt);
    group.rotation.z = lean;

    // --- Hit-flash blink (task 4.4) ---
    if (invulnT > 0) {
      invulnT = Math.max(0, invulnT - dt);
      blinkT += dt;
      const flashOn = Math.floor(blinkT / CONFIG.hazards.blinkInterval) % 2 === 0;
      fur.color.setHex(flashOn ? 0xffffff : furColor);
      darkFur.color.setHex(flashOn ? 0xffffff : darkFurColor);
      if (invulnT === 0) {
        // Guarantee the original colours come back even if the window just expired
        fur.color.setHex(furColor);
        darkFur.color.setHex(darkFurColor);
      }
    }
  }

  // Start a post-hit invulnerability window: the cat blinks white for
  // `duration` seconds (task 4.4); the Game coordinator skips hazard
  // collisions meanwhile.
  function hitFlash(duration) {
    invulnT = duration;
    blinkT = 0;
  }

  // --- Spiral launch (task 4.3) ---
  // The cat arcs up toward the ceiling fan, tumbles a couple of
  // revolutions, then drops back onto the counter at the same spot. Purely
  // kinematic: a sine arc lifts the cat to the fan apex while a horizontal
  // spiral of shrinking radius carries the tumble. Game's cat-hit state
  // drives this via startSpiral() and watches isSpiraling() to know when
  // the cat has landed.
  // Return the cat to its start pose for a fresh run (task 5.2): cancels an
  // in-flight spiral, clears the invulnerability blink (restoring fur colours),
  // and resets position/rotation of the group and its animated pivots.
  function reset() {
    spiral = null;
    invulnT = 0;
    blinkT = 0;
    fur.color.setHex(furColor);
    darkFur.color.setHex(darkFurColor);
    group.position.copy(startPos);
    group.rotation.set(0, 0, 0);
    pawPivot.rotation.set(0, 0, 0);
    tailPivot.rotation.set(0, 0, 0);
  }

  function startSpiral() {
    if (spiral) return;
    spiral = { t: 0, startX: group.position.x, startZ: group.position.z };
    group.rotation.set(0, 0, 0);
  }

  function isSpiraling() {
    return spiral !== null;
  }

  function updateSpiral(dt) {
    const { duration, apexHeight, turns, radius } = CONFIG.hazards.spiral;
    const { startX, startZ } = spiral;
    spiral.t += dt;
    const t = Math.min(spiral.t / duration, 1);

    // Sine arc: 0 at launch and landing, 1 (apex) at the midpoint.
    const arc = Math.sin(t * Math.PI);
    group.position.y = apexHeight * arc;

    // Inward spiral in the x/z plane, radius shrinking to zero on landing.
    const angle = t * turns * Math.PI * 2;
    const r = radius * arc;
    group.position.x = startX + Math.cos(angle) * r;
    group.position.z = startZ + Math.sin(angle) * r;

    // Fast tumble while airborne — reads as cartoon comedy, not violence.
    group.rotation.y = angle;
    group.rotation.z = Math.sin(t * Math.PI * 4) * 0.35 * arc;

    if (t >= 1) {
      // Land exactly where the spiral began.
      spiral = null;
      group.position.set(startX, 0, startZ);
      group.rotation.set(0, 0, 0);
    }
  }

  return { group, body, head, tailPivot, pawPivot, update, hitFlash, startSpiral, isSpiraling, reset };
}