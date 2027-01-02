// Cat-astrophe: Kitchen Chaos — entry point (thin bootstrap).
//
// All simulation, state, and the frame clock live in core/Game.js; the HUD and
// the "Bad Kitty" report card live in ui.js. This file only creates both, wires
// the game-over report into the modal, and starts the run.

import { createGame } from './core/Game.js';
import { createHud } from './ui.js';
import { createAudio } from './audio.js';

const app = document.getElementById('app');

// Audio wrapper (add-sound-effects): the only plinkfx consumer in the app.
// Injected into the game (gameplay event seams) and the HUD (mute toggle);
// nothing is heard until the first user gesture unlocks the context.
const audio = createAudio();

const hud = createHud();

const game = createGame({
  mount: app,
  audio,
  // Task 6.2: hand the endRun() report { score, bestCombo, highScore,
  // isNewHighScore } to the report-card modal. The modal's restart button
  // calls game.restart() (5.2).
  onGameOver: (report) => hud.showReportCard(report),
  // Task 4.8: flash the HUD popup over the cat's head when a max-charge
  // sweep strikes 2+ items. `game` is resolved lazily — the callback only
  // fires during play, long after createGame() returns.
  onSweepBonus: (points) => hud.showBonusPopup(points, game.getCatAnchorScreen()),
});

// Wire the restart button, the mute toggle (add-sound-effects task 3.2), and
// start the live HUD sync (score, combo, lives).
hud.bind(game, audio);

// --- Title screen wiring (game-improvements task 1.4) ---
// The game boots into the `title` state; gameplay only begins when the player
// activates Start (click/tap) or presses Enter/Space. Gameplay keys are inert
// before that because every gameplay guard in Game.js checks state === 'playing'.
const startBtn = document.getElementById('start-btn');

function beginRun() {
  if (game.getState() !== 'title') return;
  game.beginRun();
}

startBtn.addEventListener('click', beginRun);

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'Enter' || event.code === 'Space') {
    event.preventDefault(); // don't scroll or re-trigger a focused button
    beginRun();
  }
});

// Keyboard players land on Start immediately.
startBtn.focus();

// Handy for debugging from the console.
window.game = game;
window.hud = hud;