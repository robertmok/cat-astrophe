// HUD + report-card wiring (tasks 6.1–6.3).
//
// Binds the static markup in index.html to live game state:
//   - #score        running score
//   - #combo        active multiplier value
//   - #combo-row    label + value row, hidden while the multiplier reads ×1
//   - #lives        three .yarn-ball icons; spent lives get the .lost class
//                   (grayscale dim, see styles/hud.css)
//   - #powerup-indicator  star duration countdown (powerup-items task 8.3):
//                   shown while game.getPowerupInvulnTime() > 0, anchored
//                   beneath the cat via game.getCatAnchorScreen(0); the bar's
//                   width drains from full to empty over the star window
//   - #bonus-popup  "Sweep Bonus +N!" flash for the max-charge multi-hit
//                   bonus (gameplay-updates task 4.8); event-driven via
//                   showBonusPopup(), positioned over the cat's head from
//                   game.getCatAnchorScreen() each frame while it shows
//   - #report-card  the "Bad Kitty" modal, populated from ScoreSystem's
//                   endRun() report { score, bestCombo, highScore,
//                   isNewHighScore } — a fresh best also lights up the
//                   "NEW!" badge and the gold celebration on the value
//
// The game never touches the DOM itself — it exposes scoreSystem, getLives(),
// restart(), and the onGameOver callback, and this module reads those. Sync is
// dirty-checked so the per-frame pass only writes to the page when a displayed
// value actually changed.

/**
 * Create the HUD/report-card controller. Call bind(game) once the game
 * instance exists to wire the restart button and start syncing.
 */
import { CONFIG } from './config.js';

export function createHud() {
  const scoreEl = document.getElementById('score');
  const comboEl = document.getElementById('combo');
  const comboRowEl = document.getElementById('combo-row');
  const livesEl = document.getElementById('lives');
  const yarnBalls = Array.from(document.querySelectorAll('#lives .yarn-ball'));
  const powerupRowEl = document.getElementById('powerup-indicator');
  const powerupBarEl = document.getElementById('powerup-bar');
  const bonusEl = document.getElementById('bonus-popup');

  const modalEl = document.getElementById('report-card');
  const finalScoreEl = document.getElementById('final-score');
  const bestComboEl = document.getElementById('best-combo');
  const highScoreEl = document.getElementById('high-score');
  const newBestBadgeEl = document.getElementById('new-best-badge');
  const restartBtn = document.getElementById('restart-btn');
  const muteBtn = document.getElementById('mute-btn');
  const muteIconEl = document.getElementById('mute-icon');

  /**
   * Reflect the wrapper's muted flag in the toggle (add-sound-effects
   * task 3.2): pressed state, accessible label, and 🔊/🔇 icon swap.
   * @param {boolean} isMuted
   */
  function renderMuteBtn(isMuted) {
    muteBtn.setAttribute('aria-pressed', String(isMuted));
    muteBtn.setAttribute('aria-label', isMuted ? 'Unmute sound' : 'Mute sound');
    muteIconEl.textContent = isMuted ? '\u{1F507}' : '\u{1F50A}'; // 🔇 / 🔊
  }

  // Feet-level anchor offset for the star indicator (powerup-items 8.3): the
  // cat's group origin sits at its paws, and the CSS transform parks the row
  // just below the projected point.
  const CAT_FEET_ANCHOR_Y = 0;

  // Last rendered values — sync() skips DOM writes when nothing changed.
  let shownScore = -1;
  let shownCombo = -1;
  let shownLives = -1;
  let shownInvuln = false; // star indicator visible? (powerup-items task 8.3)
  let shownBarPct = -1; // last-written bar width in 0.1% steps; skips redundant style writes
  let bonusTimer = 0;
  let bonusVisible = false;

  /** Park an absolutely-positioned element at a CSS-pixel anchor. */
  function positionAtAnchor(el, { x, y }) {
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }

  /**
   * Flash the multi-hit sweep bonus popup (gameplay-updates task 4.8) above
   * the cat: shown once per award, riding with the cat's slide until the pop
   * animation ends. Back-to-back bonuses restart the animation.
   * @param {number} points - bonus points just awarded
   * @param {{x: number, y: number}} [screenPos] - initial CSS-pixel anchor;
   *   sync() keeps repositioning from game.getCatAnchorScreen() while shown
   */
  function showBonusPopup(points, screenPos = null) {
    bonusEl.textContent = `Sweep Bonus +${points}!`;
    if (screenPos) positionAtAnchor(bonusEl, screenPos);
    clearTimeout(bonusTimer);
    bonusEl.classList.remove('hidden', 'pop');
    void bonusEl.offsetWidth; // force reflow so the animation restarts
    bonusEl.classList.add('pop');
    bonusVisible = true;
    // The keyframes fade out at the same duration; hiding here guarantees the
    // element is gone even under prefers-reduced-motion (animation: none).
    bonusTimer = setTimeout(() => {
      bonusEl.classList.add('hidden');
      bonusVisible = false;
    }, 900);
  }

  /**
   * Push current game state into the HUD (dirty-checked). Safe to call every
   * frame; also called directly after events so changes land immediately.
   * @param {ReturnType<import('./core/Game.js').createGame>} game
   */
  function sync(game) {
    const { score, combo } = game.scoreSystem.snapshot();
    const lives = game.getLives();

    if (score !== shownScore) {
      scoreEl.textContent = String(score);
      shownScore = score;
    }

    if (combo !== shownCombo) {
      comboEl.textContent = `\u00d7${combo}`; // ×N
      // Label and value hide together; the combo only matters while a
      // streak is live (task 6.1).
      comboRowEl.classList.toggle('hidden', combo <= 1);
      shownCombo = combo;
    }

    if (lives !== shownLives) {
      // Lives count down from the right: icon i is spent once i >= lives.
      yarnBalls.forEach((ball, i) => ball.classList.toggle('lost', i >= lives));
      livesEl.setAttribute('aria-label', `${lives} lives remaining`);
      shownLives = lives;
    }

    // Star duration indicator (powerup-items task 8.3): visible only while the
    // rainbow window runs, anchored beneath the cat (feet-level projection,
    // re-done every frame so the row tracks its slide); the bar drains from
    // full to empty over CONFIG.powerups.invulnTime. Hide/restart fall out of
    // the same check: game.restart() zeroes the countdown, and the title/
    // game-over screens hide #hud outright.
    const invulnT = game.getPowerupInvulnTime();
    const invulnActive = invulnT > 0;
    if (invulnActive !== shownInvuln) {
      powerupRowEl.classList.toggle('hidden', !invulnActive);
      if (invulnActive) {
        powerupBarEl.style.width = '100%'; // fresh window starts full
        shownBarPct = 100;
      } else {
        shownBarPct = -1; // force a rewrite when the next window opens
      }
      shownInvuln = invulnActive;
    }
    if (invulnActive) {
      const pct = Math.max(0, Math.min(1, invulnT / CONFIG.powerups.invulnTime));
      // Quantized to 0.1% steps and dirty-checked: the bar only needs a
      // style write when the displayed value actually changes (~167 writes
      // per star window instead of one per frame).
      const barPct = Math.round(pct * 1000) / 10;
      if (barPct !== shownBarPct) {
        powerupBarEl.style.width = `${barPct}%`;
        shownBarPct = barPct;
      }
      positionAtAnchor(powerupRowEl, game.getCatAnchorScreen(CAT_FEET_ANCHOR_Y));
    }

    // Ride the bonus popup above the cat while it shows (task 4.8): the cat
    // slides across the counter, so the anchor is re-projected every frame
    // rather than fixed at award time.
    if (bonusVisible) positionAtAnchor(bonusEl, game.getCatAnchorScreen());
  }

  /**
   * Fill and reveal the "Bad Kitty" report card (task 6.2). The high score
   * here is the post-run value from ScoreSystem.endRun(), which has already
   * persisted it to localStorage when beaten (task 6.3). A fresh best adds
   * the gold celebration class to the value and reveals the "NEW!" badge
   * (styles/hud.css); both are toggled off for a plain game over. The modal
   * is display:none between runs, so the CSS animations restart on reveal.
   * @param {{ score: number, bestCombo: number, highScore: number, isNewHighScore: boolean }} report
   */
  function showReportCard(report) {
    finalScoreEl.textContent = String(report.score);
    bestComboEl.textContent = `\u00d7${report.bestCombo}`;
    highScoreEl.textContent = String(report.highScore);
    const isHighScoreBeaten = report.isNewHighScore === true;
    newBestBadgeEl.classList.toggle('hidden', !isHighScoreBeaten);
    highScoreEl.classList.toggle('new-best', isHighScoreBeaten);
    modalEl.classList.remove('hidden');
    restartBtn.focus(); // keyboard players can hit Restart without a mouse
  }

  /**
   * Wire the restart button (task 6.2 → game.restart(), task 5.2), the mute
   * toggle (add-sound-effects task 3.2), and start the per-frame HUD sync loop.
   * @param {ReturnType<import('./core/Game.js').createGame>} game
   * @param {ReturnType<import('./audio.js').createAudio>} [audio] - the audio
   *   wrapper; without it the mute button is left unwired rather than throwing.
   */
  function bind(game, audio) {
    // game.restart() clears the counter, resets score/combo/lives, hides this
    // modal, and resumes the loop — the button only needs to ask for it. The
    // click chime rides the button itself; keyboard Enter/Space on the focused
    // button lands in this same listener, so both paths hear it.
    restartBtn.addEventListener('click', () => {
      audio?.playEvent('uiClick');
      game.restart();
    });

    // Mute toggle (add-sound-effects task 3.2): flip the wrapper's persisted
    // flag; un-muting clicks the confirmation. The button rides the HUD's
    // show/hide lifecycle — #hud is hidden on the title and game-over screens.
    if (muteBtn && audio) {
      renderMuteBtn(audio.isMuted()); // reflect the stored flag on boot
      muteBtn.addEventListener('click', () => {
        const nextMuted = !audio.isMuted();
        audio.setMuted(nextMuted);
        renderMuteBtn(nextMuted);
        if (!nextMuted) audio.playEvent('uiClick');
      });
    }

    // The HUD syncs on its own animation frame. GameLoop remains the only
    // simulation clock; this loop just polls the exposed state and is free
    // while nothing changes (the dirty check above skips all DOM writes).
    function frame() {
      sync(game);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  return { sync, showReportCard, showBonusPopup, bind };
}