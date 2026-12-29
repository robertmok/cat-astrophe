// Cat-astrophe: Kitchen Chaos — entry point.
//
// Imports scene/camera modules (task 1.2), the kitchen set with endless-scroll
// recycling (tasks 1.3/1.5), and the procedural cat (task 1.4). Game/GameLoop
// coordination arrives with task 5.1, and HUD wiring with the HUD module.

import { createRenderer, createScene, bindResize } from './scene/scene.js';
import { createGameCamera } from './scene/camera.js';
import { createKitchen } from './scene/kitchen.js';
import { createCat } from './entities/cat.js';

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

// --- Resize handling is owned by bindResize() from scene.js (see above) ---

// --- Render loop (temporary; replaced by GameLoop in task 5.1) ---
let previousTime = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min((time - previousTime) / 1000, 0.1); // clamp so tab-switches don't jump
  previousTime = time;

  cat.update(dt);
  kitchen.update(dt);
  renderer.render(scene, camera);
});