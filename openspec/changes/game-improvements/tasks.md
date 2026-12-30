# Tasks

## 1. Title screen (capability: title-screen)

- [ ] 1.1 Add `#title-screen` overlay markup to `index.html` (title, instructions block covering controls/scoring/hazards, Start button) and add `hidden` class to `#hud`; verify the overlay renders with readable text on page load and the HUD is not visible
- [ ] 1.2 Style `#title-screen` in `styles/hud.css` reusing the `#report-card` modal pattern; verify layout matches the report-card look and text stays readable
- [ ] 1.3 Add a `title` initial state to `src/core/Game.js` and a `beginRun()` method that hides the overlay, shows the HUD, and runs the existing `start()` body; verify the game does not enter `playing` until Start is activated
- [ ] 1.4 Update `src/main.js` to wire the Start button (click + Enter/Space keypress) to `game.beginRun()` instead of calling `game.start()` on load; verify gameplay input before Start is ignored and a fresh run (score 0, 3 lives, cleared counter) begins after Start

## 2. Kitchen walls, gap, and cabinet detail (capability: game-core)

- [ ] 2.1 Add `CONFIG.kitchen.wallGap` (and any wall color tunables to `CONFIG.colors`) in `src/config.js`; verify `npm run dev` still boots with no errors
- [ ] 2.2 Add a `createWalls()` builder to the template segment in `src/scene/kitchen.js` — two wall boxes spanning `segmentLength` up to `ceilingHeight` at `±(halfWidth + wallGap + thickness/2)`; verify from the gameplay camera a visible gap shows between each wall and the left/right counter edges with no intersection
- [ ] 2.3 Add cabinet detail in `src/scene/kitchen.js` (recessed door panels + handles on the overhead cabinets, geometry exactly `segmentLength` long and origin-centred); verify cloned segments tile with no seams at joins as the counter scrolls
- [ ] 2.4 Confirm shadows still frame correctly with the new walls (directional light ±12 shadow camera); verify visually in the browser that counter objects cast shadows and walls do not clip the scene

## 3. Non-overlapping spawn placement (capability: game-core)

- [ ] 3.1 Add `CONFIG.spawner.clearanceX` and `CONFIG.spawner.clearanceZ` in `src/config.js`; verify values exceed the largest item/hazard extents
- [ ] 3.2 Add `findSpawnX(items, z)` helper exported from `src/entities/hazards.js` (lane pick with bounded overlap retries against the shared `items` array, max-separation fallback); verify via `npm run dev` that no two items/hazards intersect at spawn position over a few minutes of play
- [ ] 3.3 Route x selection in `src/game/spawner.js` `spawnAt()` and the `spawnHazard` hook through the new helper (removing direct `randomLaneX` use at spawn sites); verify items and hazards never stack in the same lane at the spawn depth during play

## 4. Integration verification

- [ ] 4.1 Full play-through check: load page → title screen → Start → gameplay with gapped walls, detailed cabinets, and no overlapping spawns; confirm scoring, hazards, game-over report card, and high-score persistence still work as specced

## Workflow follow-up

- Run `openspec validate game-improvements --strict` and resolve any warnings before implementation begins.
- Archive the change after the implementation is merged and the specs are synced.