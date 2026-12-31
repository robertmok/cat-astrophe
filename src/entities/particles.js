// Instanced collection bursts (powerup-items tasks 5.1–5.3) ---
// A single InstancedMesh pool of small icosahedra stands in for every burst
// the page will ever show: spawning a burst just re-points `count` instances
// at the pickup's position with fresh velocities, and the simulation is pure
// kinematics (launch speed + CONFIG.physics.gravity). One shared material
// fades the whole pool over the burst lifetime — per-instance alpha would
// need a custom shader, and a uniform fade reads the same at this scale.
// Cosmetic-only: nothing here touches gameplay state.

import * as THREE from 'three';
import { CONFIG } from '../config.js';

const PARTICLE_RADIUS = 0.07;
const PARTICLE_GEOMETRY = new THREE.IcosahedronGeometry(PARTICLE_RADIUS, 0);
const PARTICLE_MATERIAL = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 1,
  depthWrite: false, // particles blend over the counter without z-fighting
});

/**
 * @param {THREE.Scene} scene burst instances are added to and removed with
 * @returns {{ burst: (origin: THREE.Vector3, color: number) => void,
 *             update: (dt: number) => void,
 *             reset: () => void }}
 */
export function createBursts(scene) {
  const max = CONFIG.powerups.particleCount;
  // Shared by burst() and update() — update() used to reference a bare
  // `gravity` that only existed inside burst()'s scope (ReferenceError on the
  // first burst).
  const { gravity } = CONFIG.physics;
  const mesh = new THREE.InstancedMesh(PARTICLE_GEOMETRY, PARTICLE_MATERIAL, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // instances move every frame; skip stale bounds
  mesh.visible = false; // hidden until the first burst
  scene.add(mesh);

  // Parallel arrays: one slot per instance. `life` counts down from
  // CONFIG.powerups.particleLife; <= 0 means the slot is free.
  const positions = new Array(max).fill(null).map(() => new THREE.Vector3());
  const velocities = new Array(max).fill(null).map(() => new THREE.Vector3());
  const life = new Float32Array(max);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  function burst(origin, hex) {
    const { particleCount, particleLife, particleSpeed } = CONFIG.powerups;
    color.setHex(hex);
    for (let i = 0; i < max; i++) {
      if (i >= particleCount) {
        life[i] = 0;
        continue;
      }
      positions[i].copy(origin);
      // Random outward + upward velocity (task 5.2): a random azimuth, a
      // random horizontal fraction of the launch speed, and an upward bias —
      // a fountain rather than a sphere. Gravity takes over from there.
      const angle = Math.random() * Math.PI * 2;
      const horizontal = particleSpeed * (0.35 + Math.random() * 0.65);
      velocities[i].set(
        Math.cos(angle) * horizontal,
        particleSpeed * (0.8 + Math.random() * 0.7),
        Math.sin(angle) * horizontal,
      );
      life[i] = particleLife * (0.7 + Math.random() * 0.3); // staggered fade
      mesh.setColorAt(i, color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    PARTICLE_MATERIAL.opacity = 1;
    mesh.visible = true;
  }

  function update(dt) {
    let anyAlive = false;
    let maxLife = 0; // longest-lived slot — drives the shared fade
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) {
        // Park the instance far below the floor: it stays in the matrix but
        // out of sight until the next burst re-points it.
        dummy.position.set(0, -1000, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      anyAlive = true;
      if (life[i] > maxLife) maxLife = life[i];
      velocities[i].y -= gravity * dt;
      positions[i].addScaledVector(velocities[i], dt);
      const t = Math.max(life[i] / CONFIG.powerups.particleLife, 0);
      dummy.position.copy(positions[i]);
      dummy.scale.setScalar(0.4 + 0.6 * t); // shrink as the burst dies
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    if (anyAlive) {
      // Task 5.3: the whole pool fades out over the burst lifetime. The max
      // is tracked in the loop above — an Array.from + spread here used to
      // allocate a fresh array (and spread it) every frame a burst was alive.
      PARTICLE_MATERIAL.opacity = maxLife / CONFIG.powerups.particleLife;
      mesh.instanceMatrix.needsUpdate = true;
    } else if (mesh.visible) {
      mesh.visible = false; // fully spent: drop out of the render list
    }
  }

  function reset() {
    for (let i = 0; i < max; i++) life[i] = 0;
    PARTICLE_MATERIAL.opacity = 1;
    mesh.visible = false;
  }

  return { burst, update, reset };
}