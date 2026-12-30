// Cat-astrophe: Kitchen Chaos — entry point (thin bootstrap, task 5.1).
//
// All simulation, state, and the frame clock live in core/Game.js; this file
// only mounts the game into the page. HUD wiring (task 6.1) will use the
// game's scoreSystem / onStateChange hooks when it lands.

import { createGame } from './core/Game.js';

const app = document.getElementById('app');

const game = createGame({
  mount: app,
  // Task 6.2 will fill this in: show the report-card modal with the
  // { score, bestCombo, highScore } report and wire the restart button.
});

game.start();

// Handy for debugging from the console.
window.game = game;