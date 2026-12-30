# Design — Cat-astrophe: Kitchen Chaos

## Context

`cat-astrophe` is a greenfield 3D endless-runner arcade game built with Three.js and
Vite, with all 3D geometry generated procedurally (no external model files) and a
lightweight HTML/CSS HUD layered over the WebGL canvas.

Constraints that shaped the design:

- **No 3D asset files.** Every visual (cat, ceiling fan, mugs, glasses, plates,
  cucumbers, spray bottles, Roombas, and kitchen set) is assembled from Three.js
  primitives: `BoxGeometry`, `CylinderGeometry`, `SphereGeometry`, `TorusGeometry`,
  and `ConeGeometry`.
- **Vanilla JS + Vite.** No UI framework. A single `index.html` entry, a modular `src/`
  ES module tree, and Vite's dev server.
- **Locally runnable and testable** with only `three` and `vite` as npm dependencies.

## Goals / Non-Goals

**Goals**

- A complete, playable runner loop: slide → charge → whack → build combos & score;
  avoid hazards → lose life → spiral to the ceiling fan → brief invulnerability →
  continue; 0 lives → "Bad Kitty" report-card modal.
- Procedurally built low-poly cat, ceiling fan, collectibles, hazards, and a kitchen
  backdrop that scrolls to convey forward motion.
- Clean HUD (score, active combo multiplier, and 3 yarn-ball lives) and a "Bad Kitty"
  report-card game-over modal with final score, best combo, high score (`localStorage`),
  and restart.

**Non-Goals (deferred)**

- Sound / music, mobile/touch controls, progressive speed escalation over time,
  multiple cat skins or levels, pause menu, and settings.
  (These are natural follow-ups for future `/opsx:propose` cycles.)

## Decisions

### D1 — Architecture: Lightweight OOP coordinators + modular Three.js builders

Three.js owns the scene graph, materials, and WebGL renderer. A focused set of core
coordinators (`Game`, `GameLoop`, `ScoreSystem`) manages the fixed-timestep/delta loop,
game state transitions, and combo scoring, delegating 3D mesh construction and entity
updates to dedicated modules parameterized by `config.js`.

**Alternatives considered:** a full entity-component-system (ECS) framework (overkill for
a small set of primitives) or flat global functions in `main.js` (harder to isolate
state resets and combo tracking on restart).

Rationale: keeps dependencies strictly to `three` + `vite`, isolates game-over/restart
cleanup inside `Game` and `ScoreSystem`, and keeps every file small enough to maintain
easily.

### D2 — Module layout

```
cat-astrophe/
  index.html                  # mounts #app, HUD overlay + "Bad Kitty" modal markup
  package.json                # deps: three ; devDeps: vite ; scripts: dev/build/preview
  .gitignore
  README.md
  src/
    main.js                   # entry: instantiates Game and boots the app
    config.js                 # all tunable constants, speeds, point values, and bounds
  core/
    Game.js                 # top-level coordinator: scene lifecycle, entities, state, restart
    GameLoop.js             # requestAnimationFrame driver with clamped delta time
  game/
    ScoreSystem.js          # score, combo multiplier, best combo, and guarded localStorage
    spawner.js              # interleaved spawning of scoring items and hazards
    scene/
    scene.js                # Three.js WebGLRenderer, shadows, lights, resize handler
    camera.js               # third-person camera setup + damped horizontal follow
    kitchen.js              # counter, procedural marble texture, backsplash, cabinets, fan
    chargeIndicator.js      # glowing 3D charge arc/ring around the cat
  entities/
    cat.js                  # cat mesh, lateral sliding, paw swing, spiral-to-fan animation
    items.js                # mug, wine glass, plate builders + knock-off physics
    hazards.js              # cucumber, spray bottle, Roomba builders + Roomba patrol
    input.js                  # keyboard state (Left/Right arrows, Spacebar hold/release)
    ui.js                     # HUD score/combo/lives updates and report-card modal wiring
  styles/
    hud.css                   # HUD + "Bad Kitty" report-card modal styling
```

*(Note: exact filenames under `src/` map cleanly to these responsibilities so `main.js`
remains a thin bootstrap entry point.)*

### D3 — Scene graph, world layout & scoring flow

Units are meters-ish; the kitchen counter surface is the reference plane.

- **Counter & bounds:** Counter top is a `BoxGeometry` slab with its top face at
  `y = COUNTER_TOP_Y` (`0`). The cat sits at `y ≈ COUNTER_TOP_Y + catHalfHeight`, with
  horizontal `x` clamped to `[-COUNTER_HALF_WIDTH, +COUNTER_HALF_WIDTH]`.
- **Scrolling axis:** Collectibles and hazards spawn ahead at `z = SPAWN_Z` and
  translate toward the player (`+z`) at `WORLD_SPEED`. Items passing `z > PLAYER_Z +
  DESPAWN_MARGIN` without being whacked are recycled silently without breaking combos.
- **Whack & combo physics:** Releasing Spacebar checks scoring items within the paw's
  forward reach cone. Struck items receive lateral velocity, upward pop, and angular
  spin, falling under gravity once past the counter edge. `ScoreSystem` increments the
  combo multiplier on consecutive hits and awards multiplied points; whiffs or hazard
  collisions reset the active combo to `1x`.
- **Hazard collision & invulnerability:** Overlapping a cucumber, spray bottle, or
  patrolling Roomba (when not invulnerable) deducts 1 life, triggers a spiral launch arc
  up toward the spinning ceiling fan, resets the active combo, and grants a timed
  blinking invulnerability window upon landing.
- **Camera:** Positioned behind and slightly above the cat, easing horizontally with
  damping to keep the cat framed while conveying speed via the scrolling kitchen set.

**Rationale:** scrolling objects along a single `z` axis while keeping the cat's `z`
position anchored simplifies hitboxes, keeps camera framing steady, and guarantees
infinite play without floating-point precision drift.