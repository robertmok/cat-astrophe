# Design

## Context

See `proposal.md` — Why. Relevant current state:

- `plinkfx@0.3.0` exports from the package root: `play(soundOrName, options)`
  returning a `Voice`, `unlockAudio()`, `preload(names, takes)`, `volume`,
  `muted`, `stopAll()`, plus the full `Name` union (`dist/index.d.ts`). All
  sounds are procedural — no assets, no fetches, tree-shakeable.
- Sound names are pinned by the product owner and all verified against the
  `Name` union in `node_modules/plinkfx/dist/sounds.gen.d.ts` (the union uses
  kebab-case spellings): `round-start`, `swing`, `jump-soft`, `glass-break`,
  `cat-meow`, `puzzle-solved`, `heart`, `invincible`, `game-over`,
  `highscore`, plus `whoosh` (whiff), and
  `click-soft` (UI click) for events without a pinned name.
- `src/core/Game.js` already has clean seams for every event: `beginRun()`
  (line ~777, and `restart()` for the same round-start sting on the way back
  from game over), `releaseSwing()` (~229), `strike(item, dx, cone)` (~515),
  `applyPowerup(type)` (~691), hazard↔cat collision handling, the
  game-over/report flow (`endRun`, new-high-score check alongside
  `ScoreSystem` persistence), and the per-frame `const speed = scrollSpeed()`
  read (~834) — the natural place to detect a speed-ramp step-up.
- `src/config.js` is the single tunables module (`CONFIG.lanes`,
  `CONFIG.scoring`, `CONFIG.powerups`, …); every new knob goes there.
- `src/ui.js` owns all DOM writes with dirty-checked `textContent` sync and
  already receives callbacks (`onStateChange`, `onSweepBonus`, …) wired in
  `src/main.js` — the mute button follows the same wiring pattern.
- `localStorage` persistence already exists for the high score; the mute flag
  rides along with the same pattern.

## Goals / Non-Goals

**Goals:**

- Every meaningful gameplay event has a short, distinct, tunable sound.
- Audio never violates browser autoplay policy and never throws on the
  title screen or before unlock.
- One mute toggle, persisted, accessible; zero new dependencies.

**Non-Goals:**

- No music or looping ambience, no positional/panned audio.
- No audio settings panel beyond the single mute toggle.
- No changes to gameplay rules, scoring, or input.
- No sound-name pitch shifting beyond an optional per-event `rate` in config.

## Decisions

### 1. One wrapper module (`src/audio.js`), no direct plinkfx imports elsewhere

`createAudio()` returns `{ playEvent(name, overrides?), setMuted(isMuted),
isMuted(), unlock() }` and is the only module that imports plinkfx. Rationale:
keeps the mute gate, unlock bookkeeping, and retrigger guard in one place;
`Game.js` stays dependency-clean and testable by callback injection.

### 2. Event → sound map lives in `CONFIG.audio`

```js
audio: {
  masterVolume: 0.9,
  storageKey: 'cat-astrophe-muted',
  retriggerGuardMs: 60,
  events: {
    runStart:     { sound: 'round-start',   volume: 0.9 },
    swipe:        { sound: 'swing',         volume: 0.7 },
    swipeMax:     { sound: 'jump-soft',     volume: 0.8 },
    whiff:        { sound: 'whoosh',        volume: 0.5 },
    hit:          { sound: 'glass-break',   volume: 0.8 },
    sweepBonus:   { sound: 'puzzle-solved', volume: 0.8 },
    hazardHit:    { sound: 'cat-meow',      volume: 0.9 },
    powerupStar:  { sound: 'invincible',    volume: 0.8 },
    powerupLife:  { sound: 'heart',         volume: 0.8 },
    gameOver:     { sound: 'game-over',     volume: 0.9 },
    newHighScore: { sound: 'highscore',     volume: 0.9 },
    uiClick:      { sound: 'click-soft',    volume: 0.6 },
  },
}
```

Sound names are owner-pinned (all verified members of the plinkfx `Name`
union, kebab-case). Item strikes use a single `hit` event → `glass-break` for
every scoring item type, normal swipe or max-charge sweep — no per-type map,
so new item types need no audio changes.

`speedUp` was removed after implementation (post-review): the ramp steps every
250 points, so early runs fired the `puzzle-solved` chime every few seconds
while the score was climbing quickly — too frequent to read as a milestone.
The event, its `puzzle-solved` mapping, and the HUD speed-up banner are gone;
the speed ramp stays silent and reads as escalation on screen alone. The
`puzzle-solved` sound itself was repurposed for the sweep-bonus chime (task
2.4, remapped from `coin-bag` post-review).

### 3. Unlock on first gesture, preload after boot

`src/audio.js` registers one capture-phase `pointerdown`/`keydown` listener
that calls plinkfx's `unlockAudio()` once and removes itself; `beginRun()`
additionally calls `unlock()` defensively (the Start button click is a
gesture, so this always succeeds in practice). After boot, the wrapper calls
`preload()` with the run sounds in idle slices so first strikes don't hitch.
All playback is a no-op until unlocked.

### 4. Mute is a wrapper-level gate + persisted flag

The wrapper holds the muted state (initialized from
`localStorage[CONFIG.audio.storageKey]`), so muting also stops the retrigger
bookkeeping from mattering. It does **not** rely on plinkfx's exported `muted`
flag alone — that keeps behavior explicit and testable. The HUD button
(`#mute-btn` in `index.html`, styled in `styles/hud.css`) uses `aria-pressed`
and swaps 🔊/🔇 labels; `src/ui.js` binds it and persists on toggle, following
the existing `onSweepBonus` callback wiring in `src/main.js`.

### 5. Overlap control: per-event retrigger guard

A small per-event guard (`retriggerGuardMs`, default 60 ms) drops duplicate
plays of the same event within the window — covers dense max-charge sweeps
striking several plates at once. It is time-based, not a voice cap, so it can
never suppress genuinely spaced repeats.

### 6. Game-over fanfare ordering

On the game-over transition: play `gameOver` immediately; if the run also set
a new high score, play `highscore` slightly after (a short scheduled offset in
the wrapper) so the two don't mask each other.

## Verification

No test runner exists in this repo; verification is `npm run build` (clean
bundle, plinkfx tree-shaken to just the sounds used) plus a manual
play-through checklist embedded in `tasks.md` section 4.