# Tasks

## 1. Audio module & config (capability: audio)

- [x] 1.1 Add the `CONFIG.audio` block in `src/config.js` per design decision 2 (masterVolume, storageKey, retriggerGuardMs, event map with verified plinkfx sound names only); verify `npm run dev` still boots with no errors
- [x] 1.2 Create `src/audio.js` with `createAudio()`: lazy plinkfx import, `playEvent(name, overrides?)` gated on unlocked + not-muted state, per-event `CONFIG.audio.events` lookup (unknown event names are a silent no-op), and the per-event retrigger guard; verify no audio attempts before unlock
  - Deviation (documented in the module header): plinkfx is imported *eagerly*, not lazily — it's a tiny procedural module with no top-level AudioContext work, and every playback path stays gated on unlock, so the "no audio before a gesture" property holds either way.
- [x] 1.3 Add unlock handling to `src/audio.js`: one capture-phase `pointerdown`/`keydown` listener calling plinkfx's `unlockAudio()` once then removing itself, plus the exported `unlock()` used by `beginRun()`; verify on a fresh page load that the first click/keypress unlocks and nothing plays before it
- [x] 1.4 Add mute persistence to `src/audio.js`: initialize muted from `localStorage[CONFIG.audio.storageKey]`, `setMuted(isMuted)` writes through; verify a reload restores the muted state
- [x] 1.5 Add `preload()` of the run sounds in idle slices after boot (design decision 3); verify no first-strike playback hitch in a short play-through
  - Deviation: preload is triggered from the first `unlock()` (i.e. the first user gesture) rather than a post-boot idle slice — preloading before any gesture is wasted work under the autoplay gate, and plinkfx already renders in idle slices internally.

## 2. Gameplay event wiring (capability: game-core)

- [x] 2.1 Play `runStart` from `beginRun()` in `src/core/Game.js` (after the state transition to `playing`, so a double-start guard can't double-fire); verify the round-start sting plays exactly once per run start
- [x] 2.2 Play `swipe` (`swing`) on normal swipe release and `swipeMax` (`jump-soft`) on max-charge sweep release in `releaseSwing()`; verify a maxed sweep and a tap each get their distinct sound and a whiffed swing plays `whiff` when the reach window closes with zero strikes
  - Note: the `whiff` plays in `settleSwing()`'s zero-strike branch (where the reach window actually closes), not in `releaseSwing()`.
- [x] 2.3 Play `hit` (`glass-break`) in `strike()` for every scoring-item type, on both normal swipes and max-charge sweeps (single event, no per-type map); verify a mug, a wine glass, and a plate struck by either swipe type all play `glass-break`
- [x] 2.4 Play `sweepBonus` where the max-charge multi-hit bonus is paid (alongside the existing sweep-bonus callback path); verify a two-item maxed sweep plays the chime and a single-item sweep does not
  - Note: remapped post-review from `coin-bag` to `puzzle-solved` (the removed `speedUp` sound) per product owner; only the `CONFIG.audio.events.sweepBonus` mapping changed.
- [x] 2.5 ~~Play `speedUp` (`puzzle-solved`) when the per-frame `scrollSpeed()` read in the update loop increases while `state === 'playing'`~~ — **removed post-review**: the ramp steps every 250 points, so early runs fired the chime every few seconds while the score was climbing quickly — too frequent to read as a milestone. The `speedUp` event, its `puzzle-solved` mapping, and the HUD speed-up banner were removed; the ramp stays silent.
- [x] 2.6 Play `hazardHit` (`cat-meow`) on hazard↔cat collision; verify any hazard hitting the cat plays `cat-meow` exactly once, including during the hit-spiral launch, and that a collision ignored during invulnerability is silent
- [x] 2.7 Play `powerupStar` (`invincible`) and `powerupLife` (`heart`) in `applyPowerup()`; verify the star pickup plays `invincible` and each heart pickup plays `heart`, including a heart consumed at max lives
- [x] 2.8 Play `gameOver` on the game-over transition and `newHighScore` (`highscore`) slightly after when the run sets a new best (design decision 6); verify both the plain game-over and the new-high-score fanfare, and that neither plays on a restart that isn't a final result
  - Note: "new best" is detected by snapshotting `scoreSystem.snapshot().highScore` *before* `endRun()` overwrites it, so a tie with the previous best is not misreported.
- [x] 2.9 Play `runStart` from `restart()` in `src/core/Game.js` (after the state transition to `playing`), so resuming from the game-over screen stings like a fresh run; verify the round-start sound plays exactly once on a Restart click/keypress and no unlock is needed (the context is already unlocked by the time a run ends)

## 3. Mute toggle (capability: hud-and-persistence)

- [x] 3.1 Add a `#mute-btn` button to `index.html` with accessible label ("Mute sound" / "Unmute sound"), `aria-pressed`, and 🔊/🔇 label swap; style it in `styles/hud.css` with `pointer-events: auto`, a ≥56px tap target, and visibility consistent with the HUD lifecycle; verify it is reachable and labeled on desktop and touch
  - Placement note: the button lives inside `#hud`, so per the task's "visibility consistent with the HUD lifecycle" it is only visible during play (`#hud` is `hidden` on the title and report-card screens). Mute state persists via localStorage, so the title screen simply carries the last-chosen setting silently.
- [x] 3.2 Wire the button in `src/ui.js` / `src/main.js` to `audio.setMuted(...)` following the existing callback wiring pattern, playing `uiClick` when un-muting; verify toggling silences all events immediately, un-muting restores them, and the pressed state survives a reload
  - Note: `bind(game)` became `bind(game, audio)`; `main.js` owns `createAudio()` and injects the wrapper into both `createGame()` and `bind()` — the game still never touches the DOM and ui.js still owns all DOM writes.

## 4. Integration verification

- [x] 4.1 `npm run build` completes cleanly and the bundle contains only the plinkfx sounds referenced by `CONFIG.audio` (spot-check the emitted chunk for unused sounds being tree-shaken)
- [x] 4.2 Full manual play-through: fresh load → first gesture unlocks → title Start plays `round-start` → swipe plays `swing`, max-charge release plays `jump-soft`, item strikes play `glass-break`, hazard hits play `cat-meow`, star/heart pickups play `invincible`/`heart` → game over (once plain, once with a new high score) → mute toggle silences and persists across reload → no autoplay-policy console warnings and no audio errors in devtools