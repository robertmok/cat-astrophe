// Camera module — third-person camera behind/above the cat (task 1.2).
//
// The camera sits at a fixed height/distance from the cat per
// CONFIG.camera.offset and follows the cat's lateral (x) position with
// exponential damping (THREE.MathUtils.damp), so slides feel smooth rather
// than rigidly locked. It looks slightly ahead of the cat via lookAhead.

import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Create the game camera.
 * @returns {{ camera: THREE.PerspectiveCamera, follow: (catPosition: THREE.Vector3, dt: number) => void }}
 */
export function createGameCamera() {
  const { fov, near, far, offset, followDamping, lookAhead } = CONFIG.camera;

  const camera = new THREE.PerspectiveCamera(
    fov,
    window.innerWidth / window.innerHeight,
    near,
    far,
  );
  camera.position.set(offset.x, offset.y, offset.z);

  // Smoothed look-at target (starts where the camera initially looks).
  const lookTarget = new THREE.Vector3(lookAhead.x, lookAhead.y, lookAhead.z);

  /**
   * Damped third-person follow. Call once per frame.
   * @param {THREE.Vector3} catPosition current cat world position
   * @param {number} dt frame delta in seconds
   */
  function follow(catPosition, dt) {
    // Horizontal follow: ease x toward cat's x + configured offset.
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      catPosition.x + offset.x,
      followDamping,
      dt,
    );
    // Height and distance stay fixed relative to the cat's lane plane.
    camera.position.y = offset.y;
    camera.position.z = catPosition.z + offset.z;

    // Look slightly ahead of the cat so the player sees what's coming.
    lookTarget.x = THREE.MathUtils.damp(
      lookTarget.x,
      catPosition.x + lookAhead.x,
      followDamping,
      dt,
    );
    lookTarget.y = THREE.MathUtils.damp(
      lookTarget.y,
      catPosition.y + lookAhead.y,
      followDamping,
      dt,
    );
    lookTarget.z = THREE.MathUtils.damp(
      lookTarget.z,
      catPosition.z + lookAhead.z,
      followDamping,
      dt,
    );
    camera.lookAt(lookTarget);
  }

  return { camera, follow };
}