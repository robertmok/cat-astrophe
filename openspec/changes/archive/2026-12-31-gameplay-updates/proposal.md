# Proposal

## Why

The game is keyboard-only, so it is unplayable on phones and tablets even
though the scene and HUD are fully responsive; and single-item spawns plus a
single-target swipe make the pacing feel sparse and the fully-charged paw
swing — the game's biggest move — no more rewarding than a tap. Mobile
support and richer spawn/swipe patterns are the next step toward a complete,
juicier run.

## What Changes

- **New** on-screen touch controls: Left/Right slide buttons and a
  hold-to-charge / release-to-swipe paw button, rendered as an HTML overlay
  on touch devices and wired into the existing input contract
  (`direction()`, `onPress`/`onRelease`) so gameplay code is unchanged.
  Keyboard controls keep working exactly as today.
- **Changed** spawning: each spawn event may now place a pattern of 1–3
  items across distinct lanes (instead of always one record per tick), with
  the existing overlap-aware placement (`findSpawnX`, clearance checks)
  extended so pattern members never overlap each other or existing records.
  A Roomba hazard reserves two lanes when it participates in a pattern.
- **Changed** the chargeable paw swipe: a fully-charged (maxed) swipe now
  hits every scoring item inside a 2-lane-wide highlighted zone in front of
  the cat, using an enlarged hitbox for generous detection. A visible
  highlight zone is shown while the charge is maxed. Non-maxed swipes keep
  the current single-target cone behavior (with the same enlarged hitbox).
- **Changed** max-charge recovery: after a maxed swipe the paw enters a
  dedicated (longer, tunable) max-charge cooldown; swipe charging is blocked
  until it expires, and the charge indicator shows a cooldown/progress state
  so the player knows when the paw is ready again. Normal swipes keep the
  standard cooldown only.
- **Changed** item presentation: scoring items and hazards render visually
  larger (a global visual scale bump) so they read better at spawn distance.
- **Changed** the cat's look and idle behavior: the cat is rebuilt as a
  rounded, well-formed quadruped (capsule body, sphere skull, full face,
  cream socks) that reads cleanly from the trailing chase camera, and when
  idle it performs a slow, two-sided head glance toward the camera.
  Screenshot feedback drove three follow-up fixes: haunch spheres over the
  hip joints, flattened eye domes, and a re-seated tail.

- **Changed** HUD readout labels: the score and combo numbers and the
  yarn-ball lives each get a text label beside them — "Score", "Combo",
  "Lives" — so the HUD reads clearly at a glance, all set in a rounded
  cute font shared with the title heading; the combo label hides together
  with the ×1 multiplier.

## Capabilities

### New Capabilities

- `touch-controls`: On-screen mobile controls — Left/Right slide buttons and
  a charge/swipe button — their visibility rules, and their equivalence to
  the keyboard input contract.

### Modified Capabilities

- `game-core`:
  - *Lateral sliding control*: touch Left/Right buttons count as holding
    Left/Right (original keyboard behavior preserved).
  - *Chargeable paw swipe*: swipes gain an enlarged hitbox for generous
    detection; charge/release/cooldown behavior unchanged.
  - *Scoring items and combos*: spawn events place 1–3-item lane patterns
    that honor non-overlapping placement, and items render larger.
  - *Cat appearance and idle glance*: the cat renders as a rounded, seam-free
    quadruped with a full face; idle, it glances toward the camera in both
    directions.
- `title-screen`:
  - *Title screen on boot*: the instructions block documents the touch
    controls alongside the keyboard scheme.
- `hud-and-persistence`:
  - *HUD display*: each readout carries a text label beside its value
    ("Score", "Combo", "Lives") in a rounded cute font stack; the combo
    label hides together with its value at ×1.

### New Capabilities (added requirements on existing specs)

- `touch-controls` (new capability): on-screen Left/Right slide buttons and
  charge/swipe button, visibility rules, keyboard equivalence, multi-touch,
  and cancel/blur guards.
- `game-core`:
  - *Max-charge multi-hit sweep*: a fully-charged release strikes every
    scoring item in a 2-lane-wide highlighted zone; the zone is visualized at
    max charge; non-maxed swipes stay single-target.
  - *Max-charge swipe cooldown*: after a maxed sweep the paw enters a longer
    cooldown during which charging is blocked and the charge indicator shows
    cooldown progress; normal swipes don't trigger it.
  - *Multi-lane spawn patterns respect separation*: pattern members never
    overlap, and pattern-placed hazards reserve all lanes they occupy.

## Impact

- `index.html` + `styles/hud.css`: touch-control button markup (inside the
  HUD overlay so it inherits the hidden-until-start behavior) and CSS with
  `touch-action: none`, `user-select: none`, and a coarse-pointer media
  query; title-screen instruction copy.
- `src/input.js`: pointer-based button surface feeding the same
  `direction()` / `spaceHeld` / `onPress` / `onRelease` contract, with
  pointercancel/blur guards.
- `src/core/Game.js`: swing hit test branches on max charge (2-lane zone,
  enlarged hitbox); charge start gated by the max-charge cooldown timer; no
  changes to state machine.
- `src/game/spawner.js` + `src/entities/hazards.js`: lane-pattern selection
  and multi-lane placement using the existing `findSpawnX`/clearance
  bookkeeping.
- `src/entities/items.js` + `src/entities/hazards.js`: visual scale bump on
  the pooled/shared geometry (scale the group, resources stay shared).
- `src/scene/chargeIndicator.js`: maxed-charge state adds the 2-lane
  highlight zone visualization; cooldown state renders a dimmed, refilling
  ring showing max-charge cooldown progress.
- `src/config.js`: new tunables (`spawner.pattern`, `paw.hitboxScale`,
  `paw.maxCharge`, `paw.zoneLanes`, `paw.maxChargeCooldown`, item/hazard
  visual scale).
- `src/entities/cat.js`: model rebuilt (capsule body, sphere skull, face
  details, cream socks); idle glance animation; haunch spheres, eye domes,
  and tail re-seating.
- `index.html` + `src/ui.js` + `styles/hud.css`: HUD readout labels —
  sibling label spans beside `#score` / `#combo` / `#lives`, `#combo-row`
  hides as a unit at ×1, and a shared `--font-cute` CSS variable carries
  the title heading's rounded font stack to the HUD.