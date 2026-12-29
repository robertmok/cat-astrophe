# Proposal — Cat-astrophe: Kitchen Chaos

## Why

The project is an empty greenfield workspace. We want a complete, playable 3D
endless-runner arcade game ("Cat-astrophe: Kitchen Chaos") built from Three.js
primitives only — no downloaded 3D models — so the entire visual world is
procedural and the dependency footprint stays tiny (`three` + `vite`).

## What Changes

- **New** Vite + vanilla JS application scaffold (`index.html`, `package.json`,
  `src/` module tree, `styles/hud.css`, `README.md`, `.gitignore`).
- **New** 3D scene: third-person camera behind/above a cat sliding down an
  endless marble/granite kitchen counter with tiled backsplash, overhead
  cabinets, warm directional + ambient lighting with shadows, and a spinning
  ceiling fan.
- **New** gameplay: Arrow-key lateral sliding; Spacebar charge-and-release paw
  swipe (with a glowing charge arc/ring visual); mugs, wine glasses, and plates
  that can be whacked off the counter for points and combo multipliers; green
  cucumbers, spray bottles, and patrolling Roomba hazards that cost a life on
  contact (comical spiral into the ceiling fan + brief invulnerability).
- **New** HTML/CSS HUD: score, active combo multiplier, 3 yarn-ball life icons,
  and a "Bad Kitty" report-card game-over modal with final score, best combo,
  high score (localStorage), and restart.

## Impact

- Affected specs:
  - `game-core` (new capability): scene, camera, lighting, controls, paw-swing
    mechanic, scoring items, combo system, hazards, lives/invulnerability,
    game-over flow.
  - `hud-and-persistence` (new capability): HUD display, report-card modal,
    high-score persistence.
- Affected code: entire repo is new; no existing code, APIs, or data to migrate.
- Non-goals (deferred): audio, mobile/touch controls, difficulty scaling, pause,
  extra skins/levels.
- Risks: Three.js shadow/perf tuning on low-end GPUs; collision fairness at
  high speeds (mitigated by slightly forgiving hit volumes — see design).
