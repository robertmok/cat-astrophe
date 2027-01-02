# Tasks

## 1. Audio module & config (capability: audio)

- [ ] 1.1 Add the `CONFIG.audio` block in `src/config.js` per design decision 2 (masterVolume, storageKey, retriggerGuardMs, event map with verified plinkfx sound names only); verify `npm run dev` still boots with no errors
- [ ] 1.2 Create `src/audio.js` with `createAudio()`: lazy plinkfx import, `playEvent(name, overrides?)` gated on unlocked + not-muted state, per-event `CONFIG.audio.events` lookup (unknown event names are a silent no-op), and the per-event retrigger guard; verify no audio attempts before unlock
- [ ] 1.3 Add unlock handling to `src/audio.js`: one capture-phase `pointerdown`/`keydown` listener calling plinkfx's `unlockAudio()` once then removing itself, plus the exported `unlock()` used by `beginRun()`; verify on a fresh page load that the first click/keypress unlocks and nothing plays before it
- [ ] 1.4 Add mute persistence to `src/audio.js`: initialize muted from `localStorage[CONFIG.audio.storageKey]`, `setMuted(isMuted)` writes through; verify a reload restores the muted state
- [ ] 1.5 Add `preload()` of the run sounds in idle slices after boot (design decision 3); verify no first-strike playback hitch in a short play-through

## 2. Gameplay event wiring (capability: game-core)

- [ ] 2.1 Play `runStart` from `beginRun()` in `src/core/Game.js` (after the state transition to `playing`, so a double-start guard can't double-fire); verify the round-start sting plays exactly once per run start
- [ ] 2.2 Play `swipe` (`swing`) on normal swipe release and `swipeMax` (`jump-soft`) on max-charge sweep release in `releaseSwing()`; verify a maxed sweep and a tap each get their distinct sound and a whiffed swing plays `whiff` when the reach window closes with zero strikes
- [ ] 2.3 Play `hit` (`glass-break`) in `strike()` for every scoring-item type, on both normal swipes and max-charge sweeps (single event, no per-type map); verify a mug, a wine glass, and a plate struck by either swipe type all play `glass-break`
- [ ] 2.4 Play `sweepBonus` where the max-charge multi-hit bonus is paid (alongside the existing sweep-bonus callback path); verify a two-item maxed sweep plays the coin-bag chime and a single-item sweep does not
- [ ] 2.5 Play `speedUp` (`puzzle-solved`) when the per-frame `scrollSpeed()` read in the update loop increases while `state === 'playing'` — cache the previous frame's speed and fire only on an increase; verify the chime plays once per ramp step, stays silent at the `maxSpeed` cap, and plays nothing on restart (score reset drops speed to base) or on the title screen
- [ ] 2.6 Play `hazardHit` (`cat-meow`) on hazard↔cat collision; verify any hazard hitting the cat plays `cat-meow` exactly once, including during the hit-spiral launch, and that a collision ignored during invulnerability is silent
- [ ] 2.7 Play `powerupStar` (`invincible`) and `powerupLife` (`heart`) in `applyPowerup()`; verify the star pickup plays `invincible` and each heart pickup plays `heart`, including a heart consumed at max lives
- [ ] 2.8 Play `gameOver` on the game-over transition and `newHighScore` (`highscore`) slightly after when the run sets a new best (design decision 6); verify both the plain game-over and the new-high-score fanfare, and that neither plays on a restart that isn't a final result

## 3. Mute toggle (capability: hud-and-persistence)

- [ ] 3.1 Add a `#mute-btn` button to `index.html` with accessible label ("Mute sound" / "Unmute sound"), `aria-pressed`, and 🔊/🔇 label swap; style it in `styles/hud.css` with `pointer-events: auto`, a ≥56px tap target, and visibility consistent with the HUD lifecycle; verify it is reachable and labeled on desktop and touch
- [ ] 3.2 Wire the button in `src/ui.js` / `src/main.js` to `audio.setMuted(...)` following the existing callback wiring pattern, playing `uiClick` when un-muting; verify toggling silences all events immediately, un-muting restores them, and the pressed state survives a reload

## 4. Integration verification

- [ ] 4.1 `npm run build` completes cleanly and the bundle contains only the plinkfx sounds referenced by `CONFIG.audio` (spot-check the emitted chunk for unused sounds being tree-shaken)
- [ ] 4.2 Full manual play-through: fresh load → first gesture unlocks → title Start plays `round-start` → swipe plays `swing`, max-charge release plays `jump-soft`, item strikes play `glass-break`, ramp step-ups play `puzzle-solved`, hazard hits play `cat-meow`, star/heart pickups play `invincible`/`heart` → game over (once plain, once with a new high score) → mute toggle silences and persists across reload → no autoplay-policy console warnings and no audio errors in devtools