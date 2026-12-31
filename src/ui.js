// HUD + report-card wiring (tasks 6.1–6.3).
//
// Binds the static markup in index.html to live game state:
//   - #score        running score
//   - #combo        active multiplier value
//   - #combo-row    label + value row, hidden while the multiplier reads ×1
//   - #lives        three .yarn-ball icons; spent lives get the .lost class
//                   (grayscale dim, see styles/hud.css)
//   - #bonus-popup  "Sweep Bonus +N!" flash for the max-charge multi-hit
//                   bonus (gameplay-updates task 4.8); event-driven via
//                   showBonusPopup(), positioned over the cat's head from
//                   game.getCatAnchorScreen() each frame while it shows
//   - #report-card  the "Bad Kitty" modal, populated from ScoreSystem's
//                   endRun() report { score, bestCombo, highScore }
//
// The game never touches the DOM itself — it exposes scoreSystem, getLives(),
// restart(), and the onGameOver callback, and this module reads those. Sync is
// dirty-checked so the per-frame pass only writes to the page when a displayed
// value actually changed.

/**
 * Create the HUD/report-card controller. Call bind(game) once the game
 * instance exists to wire the restart button and start syncing.
 */
export function createHud() {
  const scoreEl = document.getElementById('score');
  const comboEl = document.getElementById('combo');
  const comboRowEl = document.getElementById('combo-row');
  const livesEl = document.getElementById('lives');
  const yarnBalls = Array.from(document.querySelectorAll('#lives .yarn-ball'));
  const bonusEl = document.getElementById('bonus-popup');

  const modalEl = document.getElementById('report-card');
  const finalScoreEl = document.getElementById('final-score');
  const bestComboEl = document.getElementById('best-combo');
  const highScoreEl = document.getElementById('high-score');
  const restartBtn = document.getElementById('restart-btn');

  // Last rendered values — sync() skips DOM writes when nothing changed.
  let shownScore = -1;
  let shownCombo = -1;
  let shownLives = -1;
  let bonusTimer = 0;
  let bonusVisible = false;

  /** Park the popup at a CSS-pixel anchor (top-center of the text). */
  function positionBonusPopup({ x, y }) {
    bonusEl.style.left = `${x}px`;
    bonusEl.style.top = `${y}px`;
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
    if (screenPos) positionBonusPopup(screenPos);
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

    // Ride the bonus popup above the cat while it shows (task 4.8): the cat
    // slides across the counter, so the anchor is re-projected every frame
    // rather than fixed at award time.
    if (bonusVisible) positionBonusPopup(game.getCatAnchorScreen());
  }

  /**
   * Fill and reveal the "Bad Kitty" report card (task 6.2). The high score
   * here is the post-run value from ScoreSystem.endRun(), which has already
   * persisted it to localStorage when beaten (task 6.3).
   * @param {{ score: number, bestCombo: number, highScore: number }} report
   */
  function showReportCard(report) {
    finalScoreEl.textContent = String(report.score);
    bestComboEl.textContent = `\u00d7${report.bestCombo}`;
    highScoreEl.textContent = String(report.highScore);
    modalEl.classList.remove('hidden');
    restartBtn.focus(); // keyboard players can hit Restart without a mouse
  }

  /**
   * Wire the restart button (task 6.2 → game.restart(), task 5.2) and start
   * the per-frame HUD sync loop.
   * @param {ReturnType<import('./core/Game.js').createGame>} game
   */
  function bind(game) {
    // game.restart() clears the counter, resets score/combo/lives, hides this
    // modal, and resumes the loop — the button only needs to ask for it.
    restartBtn.addEventListener('click', () => game.restart());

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