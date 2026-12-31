# Design

## Context

See `proposal.md` — Why. Relevant current state:

- `src/input.js` is keyboard-only: `LEFT_KEYS` / `RIGHT_KEYS` / `SPACE_KEYS`
  sets, a `held` set, `spaceHeld` flag, and `onPress` / `onRelease` callbacks
  with a blur guard. `createInput` returns `direction()` plus the callbacks.
- `src/core/Game.js` owns the state machine (`title` → `playing` →
  `cat-hit` → `game-over`) and the swipe hit test against pooled scoring
  items; hazard collision is separate.
- Lane math lives in `src/entities/hazards.js`: `CONFIG.lanes.count = 3`,
  `CONFIG.counter.halfWidth = 3.0`, `randomLaneX()`, and the overlap-aware
  `findSpawnX()` with min center-to-center separation (added by the archived
  `2026-12-30-game-improvements` change). Roomba spans ~2 lanes; items span 1.
- `src/scene/chargeIndicator.js` renders the charge ring and already pulses
  at full charge (`PULSE_RATE 10`, `HOT_COLOR 0xfff3b0`).
- Items/hazards are pooled with module-level shared geometry + materials
  (`createTypedPool` / `createItemPool` / `createHazardPool`), so a visual
  size change should scale the pooled Group, not rebuild geometry.
- The HUD overlay in `index.html` / `styles/hud.css` already has a
  show/hide lifecycle tied to run state and `pointer-events: none`.

## Goals / Non-Goals

**Goals:**

- Bridge touch buttons into the existing `input.js` contract so `Game.js`
  slide/charge logic needs zero changes for input.
- Keep the multi-hit sweep, pattern spawning, and hitbox changes tunable via
  new `CONFIG` keys.
- Preserve all existing keyboard behavior and the shared-resource pooling
  architecture.

**Non-Goals:**

- No new rendering pipeline, no textures, no additional dependencies
  (vanilla JS + Three.js only).
- No virtual joystick or gesture-swipe on the canvas — discrete buttons only.
- No changes to hazard collision, lives, or combo scoring rules; the only
  HUD change is the readout labels (Decision 8).
- No desktop pointer (mouse-click) controls; buttons target touch devices.

## Decisions

### 1. Touch controls as DOM buttons inside the HUD overlay

Add three `<button>` elements (Left, Right, Swipe) inside the existing HUD
overlay container in `index.html`, so they inherit the HUD's
hidden-until-playing lifecycle and need no new show/hide wiring. CSS in
`styles/hud.css`:

- Buttons themselves get `pointer-events: auto` (the HUD root stays
  `pointer-events: none`), large tap targets (≥ 56px), bottom-corner layout:
  Left/Right bottom-left, Swipe bottom-right.
- `touch-action: none`, `user-select: none`, `-webkit-tap-highlight-color:
  transparent` on the controls; `touch-action: manipulation` on `body` so
  double-tap zoom can't interfere.
- Visibility via `@media (pointer: coarse)` — hidden on fine-pointer devices
  by default. This is preferred over feature-sniffing (`'ontouchstart' in
  window`) which misreports on touch laptops.

*Alternative considered:* canvas-drawn buttons with raycast hit testing.
Rejected — DOM buttons give free accessibility, sizing, and lifecycle
inheritance, and keep `input.js` free of Three.js knowledge.

### 2. Pointer bridging in `src/input.js`, not in button-specific code

Extend `createInput` (or add a sibling `bindTouchControls(input, elements)`)
so button handlers mutate the same state keyboard handlers use:

- `pointerdown` on Left/Right → add to the same held-directions set;
  `pointerup` / `pointercancel` / `pointerleave` → remove. Use per-button
  pointer-id tracking so multi-touch works (holding Right while pressing
  Swipe).
- `pointerdown` on Swipe → same path as Space keydown (invoke `onPress`);
  release → `onRelease`.
- Reuse the existing blur/visibility guard: on `blur`, release all touch
  holds too.

`direction()` then returns the combined keyboard+touch result with no changes
to `Game.js`. *Alternative:* dispatch synthetic KeyboardEvents — rejected as
fragile (key repeat semantics, `isTrusted` issues).

### 3. Lane-pattern spawning in `spawner.js` with occupancy bookkeeping

New `CONFIG.spawner.pattern = { minItems: 1, maxItems: 3 }` (weighted pick,
defaults tunable). On a spawn tick:

1. Pick pattern size N (1–3).
2. For each item: pick a lane not already used this tick, then compute x via
   the existing `findSpawnX` clearance logic — extend `hazards.js` to accept
   a list of provisional positions from the current pattern so members check
   against each other, not just previously spawned records.
3. Hazards remain on their own cadence, but when one spawns it marks its
   lane span (~2 lanes for Roomba) as reserved for that depth window, and
   pattern item placement skips reserved lanes at the same depth.

*Alternative:* spawn N singles on the same tick with no coordination —
rejected because it can stack overlapping items in adjacent lanes, violating
the non-overlap requirement.

### 4. Enlarged hitbox + max-charge multi-hit in `Game.js` + `chargeIndicator.js`

New `CONFIG.paw = { ...existing, hitboxScale: ~1.4, maxCharge: <full charge
time>, zoneLanes: 2 }`:

- Single-target hit test gains a `hitboxScale` multiplier on its lateral
  tolerance — applied to every swipe.
- On release with charge ≥ `maxCharge`, run a sweep instead: every scoring
  item whose lane center falls within ±1 lane of the cat's position (2 lanes
  wide centered on the cat) and inside the swipe depth reach is struck in
  one pass, each awarding points through the existing combo path.
- `chargeIndicator.js` gains a zone visualization: a translucent
  2-lane-wide plane/box on the counter in front of the cat, shown while
  charge is maxed (reusing the existing hot/pulse styling) and hidden on
  release/complete. The zone tracks the cat's x each frame.

*Alternative:* scaling the cat's paw mesh up as the hitbox proxy — rejected;
the spec settled on an enlarged hitbox, and the zone visual communicates the
multi-hit area better.

### 5. Visual scale bump via Group scaling

Add `CONFIG.visuals.itemScale` (~1.35) and `CONFIG.visuals.hazardScale`
(~1.15). Apply as `group.scale.setScalar(...)` when items/hazards are
created/pooled — geometry and materials stay shared. Hit testing is
unaffected (it uses lane x positions, not mesh bounds), and the enlarged
paw hitbox already tolerates the slightly larger footprint.

### 6. Max-charge cooldown with indicator

New `CONFIG.paw.maxChargeCooldown` (tunable, longer than the existing
standard swipe cooldown):

- `Game.js` tracks a max-charge cooldown timer. After a max-charge sweep
  resolves, the paw enters this longer cooldown instead of the standard
  post-swipe cooldown. Normal swipes keep the standard cooldown and never
  trigger the long one.
- Charge gating lives in `Game.js` (which owns charge state), not
  `input.js`: while the cooldown is active, the swipe press is ignored — no
  charge builds, no swipe fires. `input.js` keeps its contract-agnostic
  press/release behavior.
- `chargeIndicator.js` gains a cooldown display on the existing ring mesh
  (no new scene objects): during the cooldown the ring renders in a dimmed
  cooldown color and refills as the cooldown progresses, then returns to the
  normal ready state. The max-charge pulse/zone visuals stay as specced in
  Decision 4.

*Alternative:* hiding the swipe button during cooldown — rejected; the
indicator plus gating keeps the control discoverable and avoids syncing HUD
visibility with gameplay timers.

### 7. Cat model rebuild and idle glance (folded in after implementation feedback)

The original cat did not read as cute or well-formed from the trailing chase
camera. The rebuild keeps the existing contract — `group`, `head`, and `body`
exports, `castShadow` via the post-build `group.traverse`, hit-flash limited
to `fur`/`darkFur` — and swaps the primitives:

- Body is a capsule, skull a sphere; face details (muzzle, eyes, blush,
  whiskers, inner ears) hang off `head`; paws carry cream socks.
- Hind-leg seams are covered by haunch spheres centered exactly on each hip
  pivot, so the gait's rotation about that pivot leaves them stationary —
  full seam coverage at every leg angle with zero animation cost.
- Eyes are shallow domes (non-uniform scale, sunk into the skull). Their
  highlights are parented to `head`, not the eyes: children of a
  non-uniformly-scaled mesh inherit the scale and would render as squashed
  lenses.
- The tail's base is embedded inside the body capsule (tilt `π/4`, seated
  low). At the earlier steeper tilt the cylinder's end-disc floated outside
  the rear cap — a geometric bug, not a cosmetic one — and read as a hole
  from the high camera.
- The idle glance is a zero-centred two-frequency sine target
  (`sin(t*0.55)*0.5 + sin(t*0.23 + 1.3)*0.2`, ~40° each way, non-repeating
  rhythm). It is damped toward (rate 4) rather than assigned, because
  `cancelPose()` zeroes `head.rotation` at pose start and end and an assigned
  target would fight it.

### 8. HUD readout labels and a shared cute font (folded in after review)

The HUD showed bare numbers and yarn-ball icons with nothing saying what
they were. Each value keeps its existing id (`#score`, `#combo`) so the
dirty-checked sync in `src/ui.js` is untouched; the labels are sibling
`.hud-label` spans inside a `.hud-stat` flex row. Labels *inside* the value
elements would be erased the next time `textContent` is written — which
happens on every whack.

The combo label and value live in one `#combo-row` wrapper that hides as a
unit while the multiplier reads ×1, so no orphaned "Combo" label sits over
nothing. The title heading's rounded font stack moves into a `--font-cute`
custom property that both the heading and the HUD reference: a consistent
cute look across screens, and no web-font dependency — the game ships as
static files, so a font CDN would add a runtime network requirement.

## Risks / Trade-offs

- [Multi-hit sweep makes the game much easier at max charge] → Zone is only
  2 lanes wide (not full counter), max charge still requires a full hold,
  and a dedicated (longer) max-charge cooldown with an indicator limits how
  often it can be used; all values are tunable in `CONFIG`.
- [`pointer: coarse` hides controls on touch laptops that also have a
  keyboard] → Acceptable: keyboard works there; can revisit with a
  first-touch listener later.
- [Multi-touch edge cases (finger drags off button)] → `pointercancel` +
  `pointerleave` release handlers and the blur guard, mirroring keyboard
  blur behavior; spec scenario covers it.
- [Larger items may overlap lane boundaries visually] → Item scale bump is
  modest (~1.35×) and lane spacing (counter halfWidth 3.0 across 3 lanes)
  tolerates it; `findSpawnX` clearance uses scaled widths.
- [Pattern spawning raises item density → more hazards on screen feel
  unfair] → Hazard cadence unchanged; pattern reserved-lane rule keeps
  Roomba encounters avoidable.

## Migration Plan

Pure gameplay/UX change — no data or storage migration. High-score
localStorage format untouched. Rollback = revert the change commit; `CONFIG`
additions are additive and harmless if partially reverted.