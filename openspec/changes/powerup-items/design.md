# Design

## Context

Cat-astrophe is a Three.js endless runner with an existing item/hazard spawn system, collision detection, and lives management. The game currently has scoring items (mugs, wine glasses, plates) and hazards (cucumbers, spray bottles, Roombas) that spawn in patterns across three lanes. Powerup items will integrate into this existing architecture as a new item category.

## Goals / Non-Goals

**Goals:**
- Integrate powerup items into the existing lane-based spawn system
- Implement two distinct powerup effects (invulnerability and life-up)
- Provide clear visual feedback for powerup collection and active effects
- Maintain the game's performance and visual quality

**Non-Goals:**
- Adding additional powerup types beyond invulnerability and life-up
- Changing the core swipe or movement mechanics
- Modifying the hazard behavior or scoring system
- Creating a new UI system for powerup indicators (will reuse existing HUD)

## Decisions

### Decision: Powerup spawn frequency

**Choice:** Powerups spawn at ~5% probability per spawn tick (compared to ~30% for scoring items and score-dependent hazard density).

**Rationale:** This frequency makes powerups rare enough to feel special and valuable without being frustratingly absent. At typical spawn rates (1-2 seconds per tick), this yields roughly one powerup every 20-40 spawn events, or approximately one powerup per 30-60 seconds of gameplay.

**Alternatives considered:**
- Higher frequency (10-15%): Would reduce the sense of rarity and make powerups less impactful
- Lower frequency (2-3%): Would make powerups too rare and reduce their gameplay value
- Guaranteed spawn after time threshold: Would feel less organic and predictable

### Decision: Powerup visual design

**Choice:** Create distinct 3D primitive-based geometries for each powerup type with a shared bounce animation:
- **Invulnerability powerup**: Glowing star shape (sphere with emissive material)
- **Life-up powerup**: Heart shape (two spheres merged with a cone)

Both will use bright, saturated colors and emissive materials to stand out from scoring items and hazards. The bounce animation will use a simple sine wave on the Y-axis with a period of ~0.5 seconds and amplitude of ~0.2 units.

**Rationale:** Distinct shapes and colors ensure players can quickly identify powerups from a distance. Emissive materials make them glow, reinforcing their special nature. The bounce animation adds visual interest and distinguishes them from static items.

**Alternatives considered:**
- Reusing existing item geometries: Would cause confusion with scoring items
- Complex custom geometries: Would violate the "primitive-only" constraint
- No animation: Would make powerups less visually appealing and harder to notice

### Decision: Invulnerability gradient animation implementation

**Choice:** Use a custom shader material that blends between the cat's base color and a rainbow gradient based on a time uniform. The gradient will cycle through hues (red → orange → yellow → green → blue → purple → red) over a 2-second period while invulnerability is active.

**Rationale:** Shader-based gradients provide smooth, performant color transitions and are more visually striking than simple color changes. The cycling gradient clearly indicates an active effect and makes the cat feel "powerful."

**Implementation approach:**
- Create a custom ShaderMaterial with uniforms for `time`, `invulnerabilityActive`, and `baseColor`
- Use HSL color space in the shader to smoothly cycle through hues
- Blend between base color and gradient color based on `invulnerabilityActive`
- Apply to all cat body parts (body, head, legs, tail)
- Animate the time uniform in the render loop when invulnerability is active

**Alternatives considered:**
- Simple color tinting: Less visually interesting and doesn't convey "invulnerability" as clearly
- Multiple material swaps: Would be less smooth and more expensive to manage
- Particle effects: Would add complexity without clear benefit over the gradient

### Decision: Life-up animation

**Choice:** Create a brief particle burst effect (20-30 small spheres) that emanates from the cat's position when collecting a life-up powerup. Particles will be heart-shaped (or small spheres tinted pink/red) and will fade out over 0.5 seconds while moving outward and upward.

**Rationale:** Particle effects provide immediate, celebratory feedback for life recovery. They're visually distinct from the gradient effect and clearly indicate a positive event. The short duration prevents visual clutter.

**Implementation approach:**
- Create a particle system using instanced meshes for performance
- Spawn 20-30 particles at the cat's position with random velocities (outward and upward)
- Apply gravity to particles for realistic fall
- Fade particle opacity over 0.5 seconds
- Remove particles from scene when animation completes

**Alternatives considered:**
- Simple flash effect: Less celebratory and harder to notice
- Text popup ("+1 LIFE"): Would require UI system changes
- Cat animation: Would conflict with existing movement animations

### Decision: Powerup collision detection

**Choice:** Reuse the existing item collision detection system, treating powerups as a new item type that triggers effects instead of scoring or damage. Collision will be detected when the cat's bounding box overlaps the powerup's bounding box.

**Rationale:** The existing collision system is well-tested and performant. Extending it with a new item type is cleaner than creating a separate detection system.

**Implementation approach:**
- Add powerup types to the existing item type enum
- In the collision handler, check item type and apply appropriate effect
- Remove powerup from scene immediately after activation
- Trigger visual/audio feedback for activation

### Decision: Invulnerability state management

**Choice:** Store invulnerability as a simple timer in the game state. When activated, set a timestamp and check elapsed time in the update loop. When expired, reset the cat's material to normal.

**Rationale:** A timestamp-based timer is simple, accurate, and doesn't require frame-by-frame counting. It naturally handles frame rate variations.

**Implementation approach:**
- Add `invulnerabilityActive: boolean` and `invulnerabilityStartTime: number` to game state
- On powerup activation: set `invulnerabilityActive = true`, record `Date.now()`
- In update loop: check if `Date.now() - invulnerabilityStartTime >= duration`
- On expiration: set `invulnerabilityActive = false`, reset cat material

**Alternatives considered:**
- Countdown timer decremented each frame: More prone to drift with variable frame rates
- Separate invulnerability object: Unnecessary complexity for a simple boolean state

### Decision: Star duration indicator in the HUD

**Choice:** Reuse the existing HTML/CSS HUD overlay (consistent with the
non-goal of building a new UI system) and add a small indicator row anchored
beneath the cat: a gold star badge with a "Star" label plus a progress bar
whose width drains from 100% to 0% over the star's 6-second window. The row
tracks the cat each frame via the same screen-projection pattern as the bonus
popup — `getCatAnchorScreen()` (gameplay-updates task 4.8), parameterized with
a y-offset so the star indicator can anchor at the cat's feet. The game object
exposes the countdown already tracked for the rainbow effect (`powerupInvulnT`
in Game.js) through a new `getPowerupInvulnTime()` accessor, following the same
read-only accessor pattern as `getLives()`. `src/ui.js`'s per-frame sync
shows/hides the row, writes the bar width, and repositions it. The indicator is
`aria-hidden` (decorative — the rainbow coat already communicates the active
state) and honors `prefers-reduced-motion` (no pulse or width transition; only
the informational width update remains).

**Rationale:** The invulnerability risk ("players feel invincible") is
mitigated by making the temporary nature explicit — a draining bar is the
clearest at-a-glance countdown. Anchoring it beneath the cat keeps the
countdown in the player's line of sight during the window, when their eyes are
on the cat, not the HUD corner. Reusing the HUD keeps the styling conventions
(cute font stack, label-beside-value rows, gold accents) and adds no new
rendering surface.

**Alternatives considered:**
- A static row beside the Score/Combo readouts in the HUD column: simpler, but
  the countdown sits far from the action — superseded by the beneath-the-cat
  anchor
- In-world 3D ring around the cat: more immersive but harder to read during
  fast slides and adds per-frame 3D work
- Numeric countdown text only ("Star 4.2s"): readable but less immediately
  graspable than a draining bar, and chatty next to the cat
- Reusing the combo-row styling exactly: rejected — the gold star badge needs
  its own accent to read as a powerup, not a streak

## Risks / Trade-offs

**Risk:** Powerups spawning too frequently could reduce challenge and make the game too easy.
→ **Mitigation:** Start with conservative 5% spawn rate and monitor player feedback. Can be tuned via configuration without code changes.

**Risk:** Gradient shader could impact performance on lower-end devices.
→ **Mitigation:** Use efficient shader code, limit gradient to cat body only (not environment), and test on target devices. Fallback to simple color tint if performance is poor.

**Risk:** Particle effects for life-up could cause frame drops if too many particles are active.
→ **Mitigation:** Limit particle count to 30, use instanced meshes for efficiency, and remove particles quickly (0.5s lifetime).

**Risk:** Invulnerability could make players feel invincible and reduce tension.
→ **Mitigation:** Keep duration short (5-8 seconds) and ensure visual feedback is clear so players understand the temporary nature.

**Trade-off:** Powerups consume a lane slot, which could reduce scoring item or hazard density during their spawn.
→ **Acceptance:** This is intentional—powerups create interesting trade-offs (risk/reward positioning) and the infrequent spawn rate means this is rarely an issue.

## Migration Plan

This is a purely additive feature with no migration required. The changes will be:
1. Add new item types to the enum
2. Extend the spawn system to include powerups
3. Add powerup effect logic to collision handlers
4. Add visual effects (gradient shader, particle system)
5. Update game state to track invulnerability

No database changes, no breaking changes to existing systems, and the feature can be toggled via configuration if needed.