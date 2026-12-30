# game-core Specification

## Purpose
TBD - created by archiving change cat-astrophe-kitchen-chaos. Update Purpose after archive.

## Requirements

### Requirement: Scene and camera setup

The game SHALL render a Three.js scene containing a stylized cat positioned
in front of the camera's viewpoint on an endless kitchen counter, and the camera
SHALL be placed behind and slightly above the cat in a fixed third-person
perspective that tracks the cat's horizontal position with damping. The scene
SHALL include procedural kitchen context: a tiled backsplash, overhead
cabinets, warm directional lighting with enabled shadows plus ambient light,
and a spinning 3D ceiling fan located above the counter in front of the cat.
All geometry MUST be generated from Three.js primitives (box, cylinder,
sphere, cone, torus); no external model files MAY be loaded.

#### Scenario: Game boots into the scene

- **GIVEN** the dev server is running and the page is loaded
- **WHEN** the initial render completes
- **THEN** the cat is visible on a marble/granite counter from a behind-and-above camera angle
- **AND** the backsplash, cabinets, and ceiling fan are visible
- **AND** the ceiling fan is spinning

#### Scenario: Camera follows horizontal movement

- **GIVEN** the game is running
- **WHEN** the cat slides to the right edge of the counter
- **THEN** the camera eases to keep the cat centered in a third-person view
- **AND** forward motion is conveyed by the kitchen set and objects scrolling toward the camera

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

### Requirement: Hazards and lives

Green cucumbers, spray bottles, and moving Roomba hazards (low cylinders that
patrol side-to-side) SHALL spawn on the counter. Hazards SHALL ignore paw swipes
and remain dangerous until they pass behind the cat. Colliding with any hazard
SHALL deduct one of three lives, trigger a comical upward spiral animation
launching the cat toward the ceiling fan, reset the active combo, and grant a
brief invulnerability period after landing. The Roomba SHALL move side-to-side
independently of the scroll while on the counter.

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

#### Scenario: Roomba patrol

- **GIVEN** a Roomba is active on the counter
- **WHEN** it moves down the counter toward the player
- **THEN** it patrols side-to-side within the counter bounds while approaching the player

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