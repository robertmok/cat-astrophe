# Tasks

## 1. Foundation: Item Types and Game State

- [ ] 1.1 Add powerup item type enum values (INVULNERABILITY, LIFE_UP) to the item type definition and verify TypeScript compilation succeeds
- [ ] 1.2 Extend game state to include invulnerability tracking fields (invulnerabilityActive: boolean, invulnerabilityStartTime: number) and verify state initialization works correctly
- [ ] 1.3 Create powerup configuration constants (spawn probability 0.05, invulnerability duration 6 seconds, life-up max lives 3) and verify constants are exported and accessible

## 2. Spawn System Integration

- [ ] 2.1 Modify spawn logic to include powerup spawning at ~5% probability and verify powerups spawn at expected frequency during gameplay testing
- [ ] 2.2 Implement lane-conflict avoidance to prevent powerups from spawning in lanes with existing hazards or items and verify no overlaps occur during gameplay
- [ ] 2.3 Create 3D geometry for invulnerability powerup (glowing star/sphere with emissive material) and verify it renders correctly in scene
- [ ] 2.4 Create 3D geometry for life-up powerup (heart shape with emissive material) and verify it renders correctly in scene
- [ ] 2.5 Implement bounce animation for powerup items using sine wave (Y-axis, period 0.5s, amplitude 0.2 units) and verify animation is smooth and continuous

## 3. Collision Detection and Activation

- [ ] 3.1 Extend collision detection system to recognize powerup items and verify collision events fire when cat passes through powerups
- [ ] 3.2 Implement powerup activation handler that removes powerup from scene and applies effect and verify powerup is consumed on collection
- [ ] 3.3 Add invulnerability activation logic (set invulnerabilityActive=true, record timestamp) and verify state updates correctly on collection
- [ ] 3.4 Add life-up activation logic (restore life if below max, clamp to 3) and verify life counter updates in HUD

## 4. Invulnerability Effect Implementation

- [ ] 4.1 Create custom ShaderMaterial for invulnerability gradient animation with time, invulnerabilityActive, and baseColor uniforms and verify shader compiles without errors
- [ ] 4.2 Implement HSL hue cycling in shader (2-second period, rainbow gradient) and verify gradient animates smoothly when active
- [ ] 4.3 Apply invulnerability shader material to all cat body parts (body, head, legs, tail) when invulnerability activates and verify visual effect is visible
- [ ] 4.4 Modify hazard collision logic to skip damage/spiral/combo-reset when invulnerabilityActive is true and verify invulnerable cat passes through hazards safely
- [ ] 4.5 Implement invulnerability expiration logic (check elapsed time, reset material) and verify cat returns to normal appearance after duration elapses
- [ ] 4.6 Animate shader time uniform in render loop when invulnerability is active and verify gradient cycles continuously

## 5. Life-Up Effect Implementation

- [ ] 5.1 Create particle system using instanced meshes for life-up animation (20-30 particles) and verify particles render correctly
- [ ] 5.2 Implement particle spawn logic with random velocities (outward and upward) and gravity and verify particles move realistically
- [ ] 5.3 Implement particle fade-out over 0.5 seconds and removal from scene and verify particles disappear cleanly
- [ ] 5.4 Trigger particle burst when life-up powerup is collected and verify animation plays on collection

## 6. Title Screen Instructions

- [ ] 6.1 Update the title screen "how to play" instructions block to describe powerup items (collected by running through them, invulnerability grants temporary hazard immunity, life-up restores one life up to a maximum of three) and verify the powerup text is visible on the title screen when the page loads
- [ ] 6.2 Verify the title screen remains usable on short viewports with the added powerup text (no clipping, scroll or compression works) by resizing the browser window

## 7. Integration and Verification

- [ ] 7.1 Test complete powerup flow: spawn → collision → activation → effect → expiration and verify all steps work end-to-end
- [ ] 7.2 Verify invulnerability powerup prevents hazard damage for full duration and verify no lives lost during active period
- [ ] 7.3 Verify life-up powerup restores life correctly and verify HUD updates immediately
- [ ] 7.4 Verify life-up powerup at max lives (3) is consumed but does not add extra life
- [ ] 7.5 Test performance impact of gradient shader and particle effects and verify frame rate remains acceptable
- [ ] 7.6 Verify powerup spawn frequency feels appropriate and verify powerups are rare but not too rare

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.