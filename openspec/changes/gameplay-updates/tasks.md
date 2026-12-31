# Tasks

## 1. Config tunables (capability: game-core)

- [ ] 1.1 Add `CONFIG.paw.hitboxScale`, `CONFIG.paw.maxCharge`, and `CONFIG.paw.zoneLanes` in `src/config.js` (sibling to existing charge/cooldown tunables); verify `npm run dev` still boots with no errors
- [ ] 1.2 Add `CONFIG.spawner.pattern = { minItems: 1, maxItems: 3 }` in `src/config.js`; verify values are within lane count and the game boots

## 2. On-screen touch controls (capability: touch-controls)

- [ ] 2.1 Add three `<button>` elements (Left, Right, Swipe) inside the HUD overlay container in `index.html` with accessible labels (`aria-label`); verify they are hidden with the HUD on the title screen and appear only during a run
- [ ] 2.2 Style the buttons in `styles/hud.css`: `pointer-events: auto`, ≥56px tap targets, Left/Right bottom-left + Swipe bottom-right, `touch-action: none`, `user-select: none`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation` on body, and visibility gated behind `@media (pointer: coarse)`; verify on a touch device (or device emulation) that buttons don't obscure the cat or incoming items
- [ ] 2.3 Extend `src/input.js` to bind pointer events on the touch buttons into the existing held-directions set and the Space hold/release path (`onPress`/`onRelease`), with per-button pointer-id tracking for multi-touch and release on `pointerup`/`pointercancel`/`pointerleave`/blur; verify holding Left matches ArrowLeft behavior and holding Right while pressing Swipe charges and slides simultaneously
- [ ] 2.4 Verify cancelled touches (drag finger off a button) and window blur release all holds so the cat stops sliding and no charge sticks

## 3. Multi-lane spawn patterns (capability: game-core)

- [ ] 3.1 Extend `findSpawnX` in `src/entities/hazards.js` to accept provisional same-tick placements so pattern members check clearance against each other as well as existing records; verify no two spawned entities intersect at the spawn depth
- [ ] 3.2 Add pattern placement to `src/game/spawner.js`: pick 1–3 items per spawn tick into distinct lanes using `CONFIG.spawner.pattern`, keeping hazard cadence unchanged; verify over several minutes of play that spawns arrive in patterns of 1–3 without overlaps
- [ ] 3.3 Add lane-reservation bookkeeping so a hazard (Roomba spanning ~2 lanes) reserves its lanes for its depth window and pattern item placement skips them; verify Roomba encounters stay avoidable with a clear lane

## 4. Enlarged hitbox and max-charge multi-hit sweep (capability: game-core)

- [ ] 4.1 Apply `CONFIG.paw.hitboxScale` to the swipe hit test in `src/core/Game.js` so near-miss items at the reach-cone edge are struck; verify items on the cone boundary get whacked
- [ ] 4.2 Branch the release handler on `charge >= CONFIG.paw.maxCharge`: perform a multi-hit sweep striking every scoring item within the 2-lane-wide zone centered on the cat's position, awarding points through the existing combo path; verify one maxed swipe clears items in two lanes and a partial swipe still hits only one target
- [ ] 4.3 Add the highlight-zone visualization to `src/scene/chargeIndicator.js`: translucent 2-lane-wide zone on the counter in front of the cat, styled with the existing hot/pulse treatment, tracking the cat's x and visible only while charge is maxed; verify it appears at max charge, follows the cat, and disappears on release/complete
- [ ] 4.4 Add `CONFIG.paw.maxChargeCooldown` in `src/config.js` and gate charging in `src/core/Game.js`: after a max-charge sweep the paw enters the longer max-charge cooldown instead of the standard one, and swipe presses are ignored while it is active; verify a second maxed swipe cannot charge until the cooldown ends and normal swipes still use only the standard cooldown
- [ ] 4.5 Add a cooldown state to `src/scene/chargeIndicator.js`: during the max-charge cooldown the ring renders dimmed and refills as the cooldown progresses, then returns to the normal ready state; verify the indicator shows cooldown progress after a maxed sweep and clears when the paw can charge again

## 5. Larger item and hazard visuals (capability: game-core)

- [ ] 5.1 Add `CONFIG.visuals.itemScale` (~1.35) and `CONFIG.visuals.hazardScale` (~1.15) and apply them via `group.scale.setScalar(...)` in `src/entities/items.js` and `src/entities/hazards.js` at pool creation, keeping shared geometry/materials intact; verify items are identifiable at spawn distance and pooled recycling still works

## 6. Title-screen instructions (capability: title-screen)

- [ ] 6.1 Update the title-screen instructions block in `index.html` / `styles/hud.css` to document the touch controls (Left/Right buttons, hold-and-release swipe button) alongside the keyboard scheme; verify the copy is readable on short viewports and the Start action is unaffected

## 7. Integration verification

- [ ] 7.1 Full play-through on desktop (keyboard only, buttons hidden) and on a touch device/emulator: title → run → patterned spawns → max-charge sweep with zone visual → max-charge cooldown with indicator → game-over; confirm scoring, combos, hazards, and high-score persistence still behave as specced

## Workflow follow-up

- Run `openspec validate gameplay-updates --strict` and resolve any warnings before implementation begins.
- Archive the change after the implementation is merged and the specs are synced.