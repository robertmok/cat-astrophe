// Cat-astrophe: Kitchen Chaos — entry point (thin bootstrap).
//
// All simulation, state, and the frame clock live in core/Game.js; the HUD and
// the "Bad Kitty" report card live in ui.js. This file only creates both, wires
// the game-over report into the modal, and starts the run.

import { createGame } from './core/Game.js';
import { createHud } from './ui.js';

const app = document.getElementById('app');

const hud = createHud();

const game = createGame({
  mount: app,
  // Task 6.2: hand the endRun() report { score, bestCombo, highScore } to the
  // report-card modal. The modal's restart button calls game.restart() (5.2).
  onGameOver: (report) => hud.showReportCard(report),
});

// Wire the restart button and start the live HUD sync (score, combo, lives).
hud.bind(game);

game.start();

// Handy for debugging from the console.
window.game = game;
window.hud = hud;