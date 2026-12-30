# Proposal

## Why

The game boots straight into live play with no way for a first-time player to
learn the controls, and the kitchen set reads as flat and cramped — the side
walls/cabinets sit flush against the counter edges with visible seams — while
spawning can place a scoring item and a hazard on top of each other, producing
unfair, unreadable encounters. These three issues are the most visible polish
gaps before the game feels complete.

## What Changes

- **New** title screen shown on page load: game title, on-screen instructions
  (arrow keys to slide, hold/release Spacebar to charge and swipe, avoid
  hazards, whack mugs/wine glasses/plates), and a "Start Game" action that
  begins the run. The HUD stays hidden until the run starts.
- **Improved** kitchen scene: add a proper side wall treatment with a visible
  gap between the wall and the left and right edges of the counter, and richer
  overhead cabinets (doors/handles/detailed geometry) so the set reads as a
  real kitchen rather than flush boxes.
- **Fixed** spawn overlap: scoring items and hazards MUST NOT spawn
  overlapping each other (same lane and z-range); spawner placement is
  collision-aware for both item-vs-item and hazard-vs-item/hazard-vs-hazard.

## Capabilities

### New Capabilities

- `title-screen`: The pre-play title screen — title, instructions on how to
  play, and the start action that transitions into gameplay; also governs HUD
  visibility before the run starts.

### Modified Capabilities

- `game-core`:
  - *Procedural kitchen context*: the scene requirement changes to include
    side walls with a visible gap between the wall and both sides of the
    counter, plus improved cabinet detail.
  - *Scoring items and combos* / *Hazard spawning and behavior*: spawn
    placement gains a non-overlap requirement — a newly spawned item or
    hazard must not overlap an already-spawned item or hazard.
  - *Scene and camera setup*: the boot scenario changes — the page now boots
    into the title screen; the scene becomes visible once the player starts.

## Impact

- `index.html` + `styles/hud.css` (or a new stylesheet): title-screen markup
  and styling; HUD hidden until start.
- `src/main.js` / `src/core/Game.js`: new pre-play state; start action wires
  the title screen into the existing state machine; `game.start()` deferred
  until the player begins.
- `src/scene/kitchen.js`: new/updated wall geometry with a gap to the counter
  edges, cabinet detail (door panels/handles), config-driven dimensions.
- `src/config.js`: new tunables (wall gap width, title-screen related,
  spawn clearance margin).
- `src/game/spawner.js` + `src/entities/hazards.js` spawn placement: overlap
  checks against existing live items/hazards before committing a spawn
  position.