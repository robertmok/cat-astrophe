# game-core Specification

## Purpose

Define the core gameplay of Cat-astrophe, a Three.js endless runner in which a stylized cat slides laterally across an endless kitchen counter viewed from a fixed behind-and-above third-person camera. This capability covers the procedural 3D scene (counter, backsplash, cabinets, spinning ceiling fan), the control scheme (arrow-key sliding plus a chargeable Spacebar paw swipe), scoring items and combo multipliers, hazard collisions with three lives and invulnerability windows, and the game-over/restart loop. All geometry is generated from Three.js primitives with no external model files.

## Requirements

### Requirement: Scene and camera setup

The game SHALL render a Three.js scene containing a stylized cat positioned
in front of the camera's viewpoint on an endless kitchen counter. The camera
SHALL be placed behind and slightly above the cat in a fixed third-person
perspective that tracks the cat's horizontal position with damping. The game
SHALL boot into the title screen (see the `title-screen` capability); the
gameplay scene SHALL become visible once the player starts a run.

#### Scenario: Game boots into the scene

- **GIVEN** the dev server is running and the page is loaded
- **WHEN** the title screen is showing
- **THEN** the gameplay scene is not yet the active view

#### Scenario: Scene visible after start

- **GIVEN** the player has activated the Start action on the title screen
- **WHEN** the run begins
- **THEN** the cat is visible on a marble/granite counter from a behind-and-above camera angle

#### Scenario: Camera follows horizontal movement

- **GIVEN** the game is running
- **WHEN** the cat slides to the right edge of the counter
- **THEN** the camera eases to keep the cat centered in a third-person view
- **AND** forward motion is conveyed by the kitchen set and objects scrolling toward the camera

### Requirement: Procedural kitchen context

The scene SHALL include procedural kitchen context around the counter: side
walls, tiled backsplashes, and detailed overhead cabinets, with a visible gap
between each side wall and the left and right edges of the counter so the
counter does not read as flush against the walls. A spinning 3D ceiling fan
SHALL be located above the counter in front of the cat. Lighting SHALL use a
warm directional light with enabled shadows plus an ambient light.

#### Scenario: Kitchen set is visible at boot

- **GIVEN** the dev server is running and the page is loaded
- **WHEN** the run has started and the initial render completes
- **THEN** the side walls, backsplashes, cabinets, and ceiling fan are visible
- **AND** the ceiling fan is spinning

#### Scenario: Wall-to-counter gap is visible

- **GIVEN** the run has started
- **WHEN** the player looks along the counter from the third-person camera
- **THEN** a visible gap separates the wall from the left and right edges of
  the counter
- **AND** no counter geometry intersects the walls

### Requirement: Primitive-only geometry

All geometry in the scene MUST be generated from Three.js primitives (box,
cylinder, sphere, cone, torus); no external model files MAY be loaded.

#### Scenario: Scene loads without external assets

- **GIVEN** the dev server is running with no external model files in the project
- **WHEN** the page loads and the scene initializes
- **THEN** every rendered mesh is built from Three.js primitives
- **AND** the network tab shows no requests for model files

### Requirement: Lateral sliding control

The player SHALL move the cat horizontally across the counter width by holding
Left or Right arrow keys, with smooth eased motion clamped to the counter
edges. The cat SHALL keep advancing down the counter continuously (endless
runner) while the world scrolls toward the player.

#### Scenario: Smooth clamped sliding

- **GIVEN** the game is running
- **WHEN** the player holds the Right arrow key
- **THEN** the cat accelerates smoothly to the right and is clamped at the counter edge
- **AND** releasing the key stops the cat from moving further

### Requirement: Chargeable paw swipe

Holding Spacebar SHALL charge the cat's paw swipe, visualized by a glowing
charge arc/ring around the cat (or an equivalent visible charge indicator).
Releasing Spacebar SHALL trigger a paw swing that affects scoring items within
the paw's reach in front of the cat. Charge state SHALL reset after each swing,
and the paw SHALL have a brief cooldown before it can be re-charged.

#### Scenario: Charge then release

- **GIVEN** the game is running and a mug is within paw reach in front of the cat
- **WHEN** the player holds Spacebar and then releases it
- **THEN** a charge indicator is visible while held
- **AND** on release the paw swings and the mug receives lateral velocity and spin

#### Scenario: Whacked objects fall off the counter

- **GIVEN** a scoring item has been whacked with a paw swing
- **WHEN** it exits the counter edge
- **THEN** it falls under gravity and spins away
- **AND** the player's score increases

### Requirement: Scoring items and combos

Mugs (cylinder body + torus handle), wine glasses, and plates SHALL spawn
ahead of the player on the counter and approach the player as the world
scrolls. They SHALL be whackable for points and MUST not cause any penalty
when missed. Consecutive whacks SHALL build a combo multiplier that increases
points awarded, while taking a hazard hit or swinging without hitting an item
SHALL reset the combo multiplier.

#### Scenario: Items spawn and approach

- **GIVEN** the game is running
- **WHEN** a scoring item is spawned ahead of the cat
- **THEN** it approaches the player over time at the scroll speed
- **AND** it stays upright on the counter surface until struck or despawned

#### Scenario: Consecutive whacks build a combo

- **GIVEN** the game is running
- **WHEN** the player whacks multiple scoring items consecutively without missing a swing or hitting a hazard
- **THEN** the combo multiplier increases and multiplies the points awarded per item
- **AND** the run's best combo streak is tracked

#### Scenario: Missed items despawn cleanly

- **GIVEN** a scoring item reaches the far end of the play area behind the cat
- **WHEN** it exits the play area
- **THEN** it is removed from the scene without affecting score or lives

### Requirement: Hazard spawning and behavior

Green cucumbers, spray bottles, and Roomba hazards (low cylinders) SHALL
spawn on the counter. Hazards SHALL ignore paw swipes and remain dangerous
until they pass behind the cat. The Roomba SHALL move side-to-side
independently of the scroll while on the counter.

#### Scenario: Swipes do not affect hazards

- **GIVEN** a hazard is within paw reach in front of the cat
- **WHEN** the player releases a paw swipe
- **THEN** the hazard is not knocked back, whacked, or despawned
- **AND** it remains dangerous to the cat

#### Scenario: Roomba patrol

- **GIVEN** a Roomba is active on the counter
- **WHEN** it moves down the counter toward the player
- **THEN** it patrols side-to-side within the counter bounds while approaching the player

### Requirement: Non-overlapping spawn placement

A newly spawned scoring item or hazard SHALL NOT overlap any already-spawned
item or hazard: placement MUST keep both the lateral (x) and depth (z)
separation needed so no two active items or hazards intersect at spawn time.
When a randomly chosen spawn position would overlap an existing item or
hazard, the spawner SHALL retry or pick an alternate lane/depth until a
non-overlapping position is found.

#### Scenario: Hazard does not spawn inside an item

- **GIVEN** a scoring item was just spawned in a lane at the spawn depth
- **WHEN** the same spawn tick releases a hazard
- **THEN** the hazard is placed at a position that does not overlap the item
- **AND** both are individually reachable/avoidable by the player

#### Scenario: Consecutive spawns stay separated

- **GIVEN** the counter already holds spawned items and hazards
- **WHEN** the rate-limited spawn timer fires another spawn
- **THEN** the new item or hazard does not overlap any existing item or
  hazard at its spawn position

### Requirement: Hazard collision and lives

Colliding with any hazard SHALL deduct one of three lives, trigger a comical
upward spiral animation launching the cat toward the ceiling fan, and reset
the active combo. The cat SHALL be granted a brief invulnerability period
after the animation completes.

#### Scenario: Hazard collision

- **GIVEN** the cat has 3 lives and is not invulnerable
- **WHEN** the cat collides with a cucumber, spray bottle, or Roomba
- **THEN** the cat performs an upward spiral animation toward the ceiling fan
- **AND** one yarn-ball life icon is consumed and the active combo resets
- **AND** the cat becomes briefly invulnerable after the animation completes

#### Scenario: Invulnerability pass-through

- **GIVEN** the cat is in its brief post-hit invulnerable window
- **WHEN** it overlaps a hazard again
- **THEN** no additional life is lost and no second spiral triggers

### Requirement: Game over and restart

When all three lives are lost, the game SHALL enter a game-over state that
stops gameplay updates and presents a "Bad Kitty" report-card modal showing
the final score, best combo, high score (persisted in localStorage), and a
restart button that resets the game to a fresh state with score 0 and 3 lives.

#### Scenario: Lives exhausted

- **GIVEN** the cat has 1 life remaining
- **WHEN** it collides with a hazard and that life is consumed
- **THEN** the game-over modal appears with final score, best combo, and high score
- **AND** gameplay updates are halted

#### Scenario: Restart

- **GIVEN** the game-over modal is visible
- **WHEN** the player clicks the restart button
- **THEN** the scene resets: score 0, combo 1x, 3 lives, cleared objects, and play resumes