# Proposal: add-kitchen-chaos-game

## Why

`cat-astrophe` is currently an empty scaffold: the only dependency is `three@^0.188.0`, and there is no Vite, no app shell, and no code. This change ships the first playable feature — **Cat-astrophe: Kitchen Chaos**, a self-contained 3D endless-runner arcade game.

The core constraint: everything is built from **procedural, low-poly Three.js geometry** so the repo stays dependency-light (no external 3D model files), loads instantly, and has no asset pipeline.

## What Changes

- Bootstrap the Vite + vanilla-JS app shell: `index.html`, `vite.config.js`, `src/main.js`, base styles, and `dev`/`build`/`preview` scripts (Vite added as a dev dependency).
- Render a stylized kitchen: endless marble/granite counter, tiled backsplash, overhead cabinets, warm directional + ambient lighting with shadows, and a spinning ceiling fan.
- Provide a third-person chase camera positioned behind and slightly above the cat.
- Implement a controllable stylized cat with smooth left/right sliding across the counter width.
- Implement a charged paw-swipe (hold Space to charge, release to swing) with a visible 3D charge arc/ring.
- Spawn scoring items (mugs, wine glasses, plates) ahead of the player that approach and can be whacked off the counter for points.
- Spawn hazards (green cucumbers, spray bottles, side-to-side patrolling Roombas) that trigger a comical spiral launch toward the ceiling fan, cost one of three lives, and grant brief invulnerability.
- Add an HTML/CSS HUD (score + 3 yarn-ball life icons) and a "Bad Kitty" report-card game-over modal with final score, persisted high score (localStorage), and restart.

## Capabilities (new)

- `kitchen-scene` — 3D environment, chase camera, lighting, ceiling fan, endless counter.
- `player-controls` — cat model, horizontal sliding, charge/swipe paw mechanic.
- `gameplay` — scoring items, hazards, collision, lives, invulnerability, spiral-launch animation.
- `hud` — HUD overlay, game-over report-card modal, high-score persistence, restart.

## Impact

- **New code**: full client-side game under `src/` (renderer bootstrap, scene, cat, entities, game loop/state, input, UI) plus Vite config and app shell.
- **New UI**: HTML/CSS overlay for the HUD and the game-over modal.
- **Data**: high score persisted in `localStorage` under the key `cat-astrophe.highScore`.
- **Dependencies**: `three` (already present, runtime) and Vite (added as dev). No physics-engine or other runtime libraries.
- **No** backend, network, or asset-pipeline changes.

## Out of Scope

- Multiplayer, sound effects, and session-to-session difficulty progression.
- A physics-engine library (Rapier/Cannon) — collisions use lightweight AABB/sphere checks.
- Mobile/touch controls (keyboard only for v1).
- External model/texture assets — all geometry is procedural.
