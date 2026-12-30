# Design

## Context

See `proposal.md` — Why. Current state that shapes the approach:

- `src/main.js` calls `game.start()` immediately on load; `src/core/Game.js`
  has a string state machine (`state = 'playing'`, `setState()` with an
  `onStateChange` hook) but no pre-play state.
- `index.html` already uses hidden-overlay modals (`#report-card` with the
  `hidden` class) styled by `styles/hud.css`; `#hud` is visible from boot.
- `src/scene/kitchen.js` builds one template segment (counter slab + cabinet
  base + backsplash tiles at `±(halfWidth + 0.35)` + wall cabinets at
  `±(halfWidth + 1.2)` + fan) and clones it `CONFIG.scroll.segmentCount`
  times. There is **no actual side-wall mesh** — the "wall" impression comes
  only from backsplash tiles and cabinets, which sit close to the counter
  edge with no gap.
- `src/game/spawner.js` places every item via `randomLaneX()` at `spawnZ`
  with no knowledge of other live objects; `src/entities/hazards.js` owns
  `randomLaneX` and the `spawnHazard` hook pushes hazards into the **same
  shared `items` array**, so one overlap check can cover both.
- `CONFIG` (`src/config.js`) is the single tunables file — new constants go
  there per its own header comment.

## Goals / Non-Goals

**Goals:**
- A `title` state gating gameplay: DOM overlay, instructions, Start action,
  HUD hidden until start.
- Real side walls in the kitchen set with a config-driven visible gap to both
  counter edges, plus cabinet detail (doors/handles).
- Overlap-free spawn placement using the shared `items` array.

**Non-Goals:**
- No new game modes, levels, or difficulty changes.
- No external assets — everything stays Three.js primitives + canvas textures
  (the `game-core` primitive-only requirement still holds).
- No changes to scoring, hazards' behavior, camera, or physics.

## Decisions

### 1. Title screen: static DOM overlay + new `title` state in Game.js

Add `#title-screen` markup in `index.html` (mirroring the `#report-card`
pattern: `modal`-style overlay with a `hidden` class), shown by default on
boot; `#hud` gets the `hidden` class initially. `Game.js` gains a `title`
initial state (before `playing`); `main.js` no longer calls `game.start()`
directly — the title screen's Start button (or Enter/Space keypress) calls a
new `game.beginRun()` that hides the overlay, unhides the HUD, and starts the
run exactly as `start()` does today.

- *Why DOM overlay* instead of an in-scene 3D title: reuses the existing
  modal/CSS pattern, keeps text accessible and crisp, zero renderer work.
  *Alternative considered:* rendering the title inside the Three.js scene —
  rejected; text layout/accessibility in WebGL is worse and duplicates the
  modal pattern.
- Gameplay input stays inert in `title` because `beginCharge`/movement
  already guard on `state !== 'playing'` — the new state simply never becomes
  `playing` until Start.

### 2. Side walls with gap + cabinet detail in `kitchen.js`

Add a `createWalls()` builder to the template segment: two wall planes
(`BoxGeometry`) running the full `segmentLength`, from below counter level up
to `CONFIG.kitchen.ceilingHeight`, positioned at
`±(CONFIG.counter.halfWidth + CONFIG.kitchen.wallGap + wallThickness/2)`.
New tunables in `CONFIG.kitchen`: `wallGap` (clear air between counter edge
and wall inner face, ~1.2) and wall color/height derived from existing
constants. Cabinets stay overhead but get detail: the single box is replaced
by a body plus recessed door panels and small handles (boxes/cylinders) at
regular z intervals, all sharing the segment length so clones still tile
seamlessly.

- *Why a gap:* the backsplash tiles currently sit only 0.35 out from the
  counter edge; moving the wall further out (and keeping the backsplash as
  is) makes the counter visibly freestanding. *Alternative considered:*
  narrowing the counter — rejected; the counter half-width drives the clamp
  and lane math.
- Walls join the same template segment so the existing clone/recycle loop
  needs no changes.

### 3. Overlap-aware spawn placement via the shared `items` array

Add `CONFIG.spawner.clearanceX` and `clearanceZ` (minimum center-to-center
separation, derived from the largest item/hazard extents plus a margin,
~1.2/4.0). Introduce one shared helper — exported from `hazards.js` beside
`randomLaneX`, since that module already owns lane math — e.g.
`findSpawnX(items, z)`: pick a lane x, and if any entry in the shared `items`
array is within `clearanceZ` of the spawn z **and** `clearanceX` laterally,
re-pick (bounded retries, e.g. 8; fall back to the candidate with the
largest separation). Both `spawner.js` `spawnAt()` and the `spawnHazard` hook
route their x selection through it.

- *Why one helper keyed off the shared array:* hazards already live in
  `items`, so a single check covers item-vs-item, item-vs-hazard, and
  hazard-vs-hazard without cross-array bookkeeping.
- *Why bounded retries instead of guaranteed search:* the counter is 6 units
  wide with 3 lanes; free positions are abundant, and a bounded loop keeps the
  spawn cost constant. A guaranteed-fit fallback avoids an infinite loop if
  the counter ever saturates.
- The seed pass (`seed()` at 15-unit spacing) already exceeds `clearanceZ`,
  so it keeps working unchanged through the same helper.

## Post-review refinements

Applied after implementation feedback, before archive:

- **Title-screen styling diverged from Decision 1's report-card mirror.** Per
  player feedback the title screen became a pastel takeover instead of the
  report-card look: soft peach→pink→sky gradient backdrop with the kitchen
  faintly visible behind, a decorative inline-SVG cat mascot with bob/blink
  animation (disabled under `prefers-reduced-motion`), gradient-clipped
  rounded title type, and a pill Start button. All rules are scoped under
  `#title-screen` so the game-over report card keeps its dark-modal look.
- **Short-viewport handling added.** The shared `.modal` now scrolls
  (`overflow-y: auto`) and the card centers via `margin: auto` instead of flex
  `align-items: center`, which clipped overflowing content off-screen; a
  `max-height: 720px` media query compresses the title card. Captured as the
  "Title screen stays usable on short viewports" scenario in the
  `title-screen` spec delta.
- **Backsplash tiles moved (refines Decision 2's "keep as is").** The tiles
  originally sat at `±(halfWidth + 0.35)`, floating inside the new wall gap;
  they now sit flush on the walls' inner faces, and the end wall was
  repositioned/resized so the corridor closes cleanly at the vanishing point.

## Risks / Trade-offs

- [Title state bypass] Other code paths (`window.game` debug use, `hud.bind`)
  assume a run exists at boot → `beginRun()` reuses the existing `start()`
  body; debug `window.game.start()` remains a valid shortcut past the title.
- [Retry-starved spawns] Heavy traffic at `spawnZ` could push every candidate
  into overlap → bounded retries + max-separation fallback guarantee a spawn,
  worst case slightly closer than ideal, never infinite.
- [Wall gap breaks shadow framing] New wall geometry at larger |x| may clip
  the directional light's ±12 shadow camera → wall is outside the play area;
  shadow camera already spans ±12, so no change needed, but verify visually.
- [Clone tiling regression] Extra cabinet/wall geometry could produce visible
  seams at segment joins → keep all new geometry exactly `segmentLength` long
  and origin-centred like the existing builders.

## Migration Plan

None — no data, save format, or deployment changes. Rollback is a revert of
the code change; the archived `game-core` spec remains valid between states.

## Open Questions

- Exact title-screen wording and whether to show the high score there (the
  `title-screen` spec doesn't require it; cosmetic choice at apply time).
- Wall color/finish (palette choice; `CONFIG.colors` already centralizes it).