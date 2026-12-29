// Scene module — owns the renderer and the THREE.Scene (task 1.2).
//
// The renderer is created with shadow mapping enabled so kitchen lights and
// entities can cast/receive shadows later (tasks 1.3+). The scene only sets
// the background colour here; all geometry is added by builder modules.

import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Create a shadow-mapped WebGL renderer and append it to `mount`.
 * @param {HTMLElement} mount element to receive the canvas (e.g. #app)
 * @returns {THREE.WebGLRenderer}
 */
export function createRenderer(mount) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.appendChild(renderer.domElement);
  return renderer;
}

/**
 * Create the game scene with the configured background colour.
 * @returns {THREE.Scene}
 */
export function createScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CONFIG.colors.background);
  return scene;
}

/**
 * Keep renderer size and camera aspect in sync with the viewport.
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.PerspectiveCamera} camera
 * @returns {() => void} unsubscribe function (removes the resize listener)
 */
export function bindResize(renderer, camera) {
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}