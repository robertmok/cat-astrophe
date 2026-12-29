# Design — Cat-astrophe: Kitchen Chaos

## Context

`cat-astrophe` is a greenfield project (currently only a VS Code workspace file). This
change builds the entire first playable slice from scratch: a 3D endless-runner arcade
game using Three.js and Vite, with all 3D geometry generated procedurally (no external
model files) and a thin HTML/CSS HUD on top of a WebGL canvas.

Constraints that shaped the design:

- **No 3D asset files.** Every visual (cat, fan, mugs, glasses, plates, cucumbers,
  spray bottles, Roombas, kitchen set) must be assembled from Three.js primitives:
  `BoxGeometry`, `CylinderGeometry`, `SphereGeometry`, `TorusGeometry`, and `ConeGeometry`
  (cone used in place of lathe for profiled shapes like glass bowls).
- **Vanilla JS + Vite.** No framework. A single `index.html` entry, a `src/` module tree,
  ES modules, and Vite's dev server.
- **Must be locally runnable and testable** with no build/network dependencies at author
  time (Vite + Three.js as npm deps).

## Goals / Non-Goals

**Goals**

- A complete, playable loop: slide → charge → whack → score; avoid hazards → lose life →
  spiral to the fan → brief invulnerability → continue; 0 lives → game-over report card.
- Procedurally built low-poly cat, fan, collectibles, hazards, and a kitchen backdrop
  that scrolls to sell forward motion.
- Clean HUD (score + 3 yarn-ball lives) and a "Bad Kitty" report-card game-over modal with
  final score, high score (localStorage), and restart.

**Non-Goals (deferred)**

- Sound / music, mobile/touch controls, difficulty ramp / speed scaling over time,
  multiple cat skins or levels, pause menu, settings, accessibility audio cues.
  (These are natural follow-ups and out of scope for this change.)

## Decisions

### D1 — Architecture: three.js as a library, thin vanilla JS layer

Three.js owns the render loop, scene graph, and math. A small set of ES modules own game
state and rules, importing from a shared `config.js`. No framework, no class-heavy
hierarchy — plain objects + functions with a single `requestAnimationFrame` loop in
`main.js`.

**Alternatives considered:** a class-per-entity ECS (overkill for ~5 entity types), a
framework like React wrapping the canvas (adds a runtime the spec doesn't ask for).

Rationale: keeps the dependency set to just `three` + `vite`, matches the "vanilla
JavaScript" constraint, and keeps each concern in a file small enough to review.

### D2 — Module layout

```
cat-astrophe/
  index.html            # mounts #app, links HUD markup + <script type="module" src="/src/main.js">
  package.json          # deps: three ; devDeps: vite ; scripts: dev/build/preview
  .gitignore
  README.md
  src/
    main.js             # entry: boot, wiring, requestAnimationFrame loop, state machine
    config.js           # all tunable numbers + constants
    state.js            # game-state object + transitions (menu/playing/spiraling/game-over)
    camera.js           # third-person camera setup + subtle follow
    cat.js              # build cat mesh, slide animation, paw-swing + charge arc
    fan.js              # spinning ceiling fan + hit target for the spiral
    scene.js            # scene root, lights, renderer, kitchen set, scrolling, resize
    kitchen.js          # counter, backsplash tiles, overhead cabinets
    objects.js          # mug / glass / plate / cucumber / spray / Roomba builders + spawn
    hazards.js          # Roomba patrol movement + hazard collision policy
    physics.js          # lateral velocity + spin + gravity fall off the counter edge
    input.js            # keyboard state (arrows, Space hold/release edge detection)
    ui.js               # HUD updates, report-card modal, high score persistence
  styles/
    hud.css             # HUD + modal styling
```

Each module is independently importable; `main.js` is the only module that starts the loop.

### D3 — Scene graph & world layout

Units are meters-ish; the counter is the origin plane.

- Counter top: a wide, long `BoxGeometry` slab. Top face at `y = COUNTER_TOP_Y` (0).
- Player (cat) sits on top at `y ≈ COUNTER_TOP_Y + catHalfHeight`. Cat x is clamped to
  `[-COUNTER_HALF_WIDTH, +COUNTER_HALF_WIDTH]`.
- Collectibles/hazards spawn at `z = SPAWN_Z` (e.g. `-40`) and move toward the player at
  `WORLD_SPEED`. When `z > PLAYER_Z + DESPAWN_MARGIN` and not yet knocked, they are
  "missed" and recycled.
- **Knock-off direction:** whacked objects get a lateral velocity (sign = swipe
  direction), a `+Y` pop, and angular velocity. Once `y < -FALL_LIMIT` they are scored
  & recycled.
- Camera: behind and slightly above the cat, looking at the cat with a small forward
  offset. Cat at `(catX, COUNTER_TOP_Y + h, PLAYER_Z)`, camera at
  `(catX * 0.35, COUNTER_TOP_Y + 3.2, PLAYER_Z + 6.5)`, look-at
  `(catX * 0.2, COUNTER_TOP_Y + 1.0, PLAYER_Z - 1.5)`.

**Rationale:** a single scrolling axis (`z`) with a fixed cat z-position is the cheapest
way to sell an "endless" runner and keeps the collision box simple.
