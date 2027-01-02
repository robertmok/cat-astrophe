# Proposal — Add Sound Effects (plinkfx)

## Why

The game is completely silent. The original build explicitly deferred audio
(see `openspec/changes/archive/2026-12-30-cat-astrophe-kitchen-chaos/design.md`:
"Sound / music … (These are natural follow-ups for future cycles)"). Meanwhile
`plinkfx@^0.3.0` is already declared in `package.json` dependencies but unused
anywhere in `src/` — a 3.1 kB procedural SFX player (274 CC0 synthesized
sounds, no audio files, no network) with exactly the arcade sounds this game
needs (cat meow, glass break, coin, jump, hurt, round start, high score…).
Adding sound closes the loop on the deferred non-goal with **zero new
dependencies** and gives every hit, sweep, hazard, and powerup the feedback
the arcade feel currently lacks.

## What Changes

- **New** `src/audio.js`: a thin wrapper around plinkfx that owns the mute
  gate, per-event volumes, browser autoplay-unlock, and preloading. Gameplay
  modules never import plinkfx directly — they call `playEvent(name)`.
- **New** `CONFIG.audio` block in `src/config.js`: the event → plinkfx sound
  name map, per-event volume tunables, master volume, and the mute-persistence
  storage key.
- **Modified** `src/core/Game.js`: fire sound events at existing seams —
  run start (`round-start`, from `beginRun()` and again from `restart()` so
  resuming from the game-over screen stings the same way), swipe release
  (`swing` / `jump-soft` on max
  charge / `whoosh` on whiff), item strikes (single `glass-break` for any
  scoring item, normal or max-charge sweep), max-charge sweep bonus
  (`puzzle-solved`), hazard collision
  (`cat-meow`), powerup pickup (`invincible` for the star, `heart` for the
  heart), game-over report (`game-over`, plus `highscore` when the
  run sets a new best).
- **Modified** `src/ui.js`, `index.html`, `styles/hud.css`: a mute toggle
  button in the HUD with accessible label and pressed state; the muted flag
  persists to localStorage next to the high score.
- **Modified** `src/audio.js` + boot path: call plinkfx's `unlockAudio()` on
  the first user gesture (the title-screen Start already guarantees a gesture)
  and `preload()` the small set of sounds used during a run so first plays
  don't hitch.

## Impact

- Affected specs:
  - `audio` (new capability): unlock-on-gesture, mute + persistence,
    volume/config contract, event-driven playback.
  - `game-core` (delta): gameplay sound feedback attached to swipe, strikes,
    sweep bonus, speed ramp steps, hazard hits, powerups, run start, and
    game over.
  - `hud-and-persistence` (delta): mute toggle button and its persistence.
- Affected code: new `src/audio.js`; edits to `src/config.js`,
  `src/core/Game.js`, `src/ui.js`, `index.html`, `styles/hud.css`. plinkfx
  becomes the first runtime dependency besides `three` to actually be used.
- Non-goals (deferred): music/looping soundtrack, positional or panned audio,
  per-hit pitch randomization beyond a single optional rate jitter, an audio
  settings panel (one mute toggle only), and vibration/haptics.
- Risks:
  - Browser autoplay policy blocks audio before a gesture — mitigated by
    unlocking on the first pointerdown/keydown and gating all playback.
  - Dense multi-hit sweeps could stack overlapping strikes — mitigated by a
    short per-event retrigger guard and modest per-sound volumes in
    `CONFIG.audio`.