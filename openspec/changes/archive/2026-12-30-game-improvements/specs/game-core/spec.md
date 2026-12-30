# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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