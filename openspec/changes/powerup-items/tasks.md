# Tasks

## 1. Foundation: Item Types and Game State

> Implementation note: plain-JS project — there is no TypeScript step, so the
> "type definitions" are the JSDoc unions in `items.js` plus the `BUILDERS`
> map keys `'invulnerability'` / `'lifeUp'`. Invulnerability state is a
> countdown (`powerupInvulnT` in Game.js, `rainbowT` in cat.js) rather than an
> active/startTime pair — equivalent, and it ticks with the frame clock.

- [x] 1.1 Add powerup item type enum values (INVULNERABILITY, LIFE_UP) to the item type definition and verify TypeScript compilation succeeds
- [x] 1.2 Extend game state to include invulnerability tracking fields (invulnerabilityActive: boolean, invulnerabilityStartTime: number) and verify state initialization works correctly
- [x] 1.3 Create powerup configuration constants (spawn probability 0.05, invulnerability duration 6 seconds, life-up max lives 3) and verify constants are exported and accessible

## 2. Spawn System Integration

- [x] 2.1 Modify spawn logic to include powerup spawning at ~5% probability and verify powerups spawn at expected frequency during gameplay testing
- [x] 2.2 Implement lane-conflict avoidance to prevent powerups from spawning in lanes with existing hazards or items and verify no overlaps occur during gameplay
- [x] 2.3 Create 3D geometry for invulnerability powerup (glowing star/sphere with emissive material) and verify it renders correctly in scene
- [x] 2.4 Create 3D geometry for life-up powerup (heart shape with emissive material) and verify it renders correctly in scene
- [x] 2.5 Implement bounce animation for powerup items using sine wave (Y-axis, period 0.5s, amplitude 0.2 units) and verify animation is smooth and continuous

## 3. Collision Detection and Activation

- [x] 3.1 Extend collision detection system to recognize powerup items and verify collision events fire when cat passes through powerups
- [x] 3.2 Implement powerup activation handler that removes powerup from scene and applies effect and verify powerup is consumed on collection
- [x] 3.3 Add invulnerability activation logic (set invulnerabilityActive=true, record timestamp) and verify state updates correctly on collection
- [x] 3.4 Add life-up activation logic (restore life if below max, clamp to 3) and verify life counter updates in HUD

## 4. Invulnerability Effect Implementation

> Implementation note: the rainbow effect cycles the cat's per-instance
> `MeshStandardMaterial`s (`fur`/`darkFur`) through HSL in `cat.js` rather
> than building a custom `ShaderMaterial` — same 2-second full-body rainbow
> cycle and expiry restore, with no shader-compile risk in a plain-JS build.
> Tasks 4.1–4.3/4.6 are satisfied by `cat.startRainbow()` and the update-loop
> branch; 4.4/4.5 land as written.

- [x] 4.1 Create custom ShaderMaterial for invulnerability gradient animation with time, invulnerabilityActive, and baseColor uniforms and verify shader compiles without errors
- [x] 4.2 Implement HSL hue cycling in shader (2-second period, rainbow gradient) and verify gradient animates smoothly when active
- [x] 4.3 Apply invulnerability shader material to all cat body parts (body, head, legs, tail) when invulnerability activates and verify visual effect is visible
- [x] 4.4 Modify hazard collision logic to skip damage/spiral/combo-reset when invulnerabilityActive is true and verify invulnerable cat passes through hazards safely
- [x] 4.5 Implement invulnerability expiration logic (check elapsed time, reset material) and verify cat returns to normal appearance after duration elapses
- [x] 4.6 Animate shader time uniform in render loop when invulnerability is active and verify gradient cycles continuously

## 5. Life-Up Effect Implementation

- [x] 5.1 Create particle system using instanced meshes for life-up animation (20-30 particles) and verify particles render correctly
- [x] 5.2 Implement particle spawn logic with random velocities (outward and upward) and gravity and verify particles move realistically
- [x] 5.3 Implement particle fade-out over 0.5 seconds and removal from scene and verify particles disappear cleanly
- [x] 5.4 Trigger particle burst when life-up powerup is collected and verify animation plays on collection

## 6. Title Screen Instructions

- [x] 6.1 Update the title screen "how to play" instructions block to describe powerup items (collected by running through them, invulnerability grants temporary hazard immunity, life-up restores one life up to a maximum of three) and verify the powerup text is visible on the title screen when the page loads
- [x] 6.2 Verify the title screen remains usable on short viewports with the added powerup text (no clipping, scroll or compression works) by resizing the browser window

## 7. Integration and Verification

- [x] 7.1 Test complete powerup flow: spawn → collision → activation → effect → expiration and verify all steps work end-to-end
- [x] 7.2 Verify invulnerability powerup prevents hazard damage for full duration and verify no lives lost during active period
- [x] 7.3 Verify life-up powerup restores life correctly and verify HUD updates immediately
- [x] 7.4 Verify life-up powerup at max lives (3) is consumed but does not add extra life
- [x] 7.5 Test performance impact of gradient shader and particle effects and verify frame rate remains acceptable
- [x] 7.6 Verify powerup spawn frequency feels appropriate and verify powerups are rare but not too rare

## 8. Star Duration Indicator (HUD)

> Follow-up: the star's 6-second rainbow window was invisible except for the
> cat's coat, so players couldn't tell how long invulnerability would last.
> Reuses the existing HUD overlay (per the design's non-goal of a new UI
> system) — same label-beside-value pattern as Score/Combo/Lives, styled with
> the shared cute font stack and gold star accent.
>
> Follow-up 2 (post-8.3): the indicator was moved from the stats column to an
> anchor beneath the cat, reusing the `getCatAnchorScreen()` projection from
> gameplay-updates task 4.8 — now parameterized with a y-offset (pass 0 for a
> feet-level anchor) so the row tracks the cat's slide.

- [x] 8.1 Expose the remaining star invulnerability time on the game object (`src/core/Game.js`): add a `getPowerupInvulnTime()` accessor returning `powerupInvulnT` (already a countdown, reset to 0 on restart), and verify it reads `CONFIG.powerups.invulnTime` after collecting a star and 0 after expiry/restart
- [x] 8.2 Add the indicator markup and styles: a `#powerup-indicator` row (gold star badge + "Star" label + drain bar) in `index.html`, hidden by default and `aria-hidden` (decorative — the rainbow coat signals the state), plus `styles/hud.css` rules using the shared cute font stack, gold accent (`#ffd54a`/`#ffd166`), and a `prefers-reduced-motion` guard (no pulse/transition animation)
- [x] 8.3 Wire the indicator into the HUD sync (`src/ui.js`): show it and set the bar width from `game.getPowerupInvulnTime() / CONFIG.powerups.invulnTime` each frame while the window is active, dirty-checked on the visible/hidden transition; hide on expiry and on restart/title; verify the bar drains from full to empty over 6 seconds and disappears when the rainbow ends
- [x] 8.4 Verify end-to-end: collect a star mid-run, confirm the indicator appears immediately, drains monotonically, hides at expiry, and stays hidden across restart and on the title/game-over screens

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.