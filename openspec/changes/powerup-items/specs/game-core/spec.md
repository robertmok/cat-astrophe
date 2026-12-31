# Spec Delta

## ADDED Requirements

### Requirement: Powerup item spawning

Powerup items SHALL spawn on the counter at a much lower frequency than scoring
items and hazards to maintain their special value. When a powerup spawns, it
SHALL occupy one of the three lanes and follow the same non-overlapping placement
rules as other items. Powerup items SHALL NOT spawn in a lane already occupied by
a hazard or scoring item within the same spawn wave.

#### Scenario: Powerup spawns infrequently

- **GIVEN** the game is running with normal item and hazard spawning
- **WHEN** the spawn system selects what to spawn
- **THEN** powerup items appear at a much lower frequency than scoring items
  or hazards
- **AND** their rarity makes them feel special and valuable

#### Scenario: Powerup occupies a lane without overlap

- **GIVEN** a powerup item is selected to spawn
- **WHEN** the spawn system places it on the counter
- **THEN** it occupies one of the three lanes
- **AND** it does not overlap with any hazard or scoring item in that spawn wave
- **AND** it follows the same lane-based positioning as other items

### Requirement: Powerup item animation

Powerup items SHALL have a continuous bounce up-and-down animation while they
remain on the counter, making them visually distinct from static scoring items
and hazards and signaling their special nature to the player.

#### Scenario: Powerup bounces continuously

- **GIVEN** a powerup item has spawned on the counter
- **WHEN** it is visible and approaching the player
- **THEN** it bounces up and down in a continuous, smooth animation
- **AND** the animation persists until the item is collected or despawns

### Requirement: Invulnerability powerup effect

The invulnerability powerup SHALL grant the cat temporary invulnerability to
hazard damage for a configured duration. While active, the cat SHALL display a
dynamic gradient color animation on its body to visually indicate the active
invulnerability state. During this period, collisions with hazards SHALL NOT
consume lives or trigger the spiral animation.

#### Scenario: Invulnerability powerup activates

- **GIVEN** the cat has not already collected an invulnerability powerup
- **WHEN** the cat passes through an invulnerability powerup item
- **THEN** the powerup is consumed
- **AND** the cat becomes invulnerable to hazard damage for the configured duration
- **AND** the cat's body displays a dynamic gradient color animation

#### Scenario: Invulnerable cat passes through hazards

- **GIVEN** the cat has an active invulnerability powerup effect
- **WHEN** the cat collides with a cucumber, spray bottle, or Roomba
- **THEN** no life is lost
- **AND** the spiral animation does not trigger
- **AND** the combo does not reset
- **AND** the hazard passes harmlessly

#### Scenario: Invulnerability expires

- **GIVEN** the cat has an active invulnerability powerup effect
- **WHEN** the configured duration elapses
- **THEN** the invulnerability effect ends
- **AND** the cat's body returns to its normal appearance
- **AND** subsequent hazard collisions consume lives normally

### Requirement: Life-up powerup effect

The life-up powerup SHALL restore one lost life to the cat, up to the maximum
of three lives. When collected, the powerup SHALL trigger a visual animation
to indicate the life recovery. If the cat is already at maximum lives, the
powerup SHALL still be consumed but no life is restored.

#### Scenario: Life-up powerup activates below maximum

- **GIVEN** the cat has fewer than three lives
- **WHEN** the cat passes through a life-up powerup item
- **THEN** the powerup is consumed
- **AND** one life is restored
- **AND** a visual animation indicates the life recovery
- **AND** the life counter updates in the HUD

#### Scenario: Life-up powerup at maximum lives

- **GIVEN** the cat has three lives (maximum)
- **WHEN** the cat passes through a life-up powerup item
- **THEN** the powerup is consumed
- **AND** no additional life is restored
- **AND** the life counter remains at three

### Requirement: Powerup activation by contact

Powerup items SHALL be activated when the cat passes through them, without
requiring a paw swipe. The activation SHALL occur on collision detection,
same as scoring items are collected by contact.

#### Scenario: Powerup activates on pass-through

- **GIVEN** a powerup item is on the counter in the cat's lane
- **WHEN** the cat reaches the powerup's position
- **THEN** the powerup is activated
- **AND** its effect is applied immediately
- **AND** the powerup is removed from the counter

#### Scenario: Powerup does not require swipe

- **GIVEN** a powerup item is on the counter
- **WHEN** the cat passes through it without swiping
- **THEN** the powerup still activates
- **AND** the swipe action is not required for collection

## MODIFIED Requirements

### Requirement: Non-overlapping spawn placement

A newly spawned scoring item, hazard, or powerup item SHALL NOT overlap any
already-spawned item, hazard, or powerup: placement MUST keep both the lateral
(x) and depth (z) separation needed so no two active items, hazards, or powerups
intersect at spawn time. When a randomly chosen spawn position would overlap an
existing item, hazard, or powerup, the spawner SHALL retry or pick an alternate
lane/depth until a non-overlapping position is found.

#### Scenario: Hazard does not spawn inside an item

- **GIVEN** a scoring item was just spawned in a lane at the spawn depth
- **WHEN** the same spawn tick releases a hazard
- **THEN** the hazard is placed at a position that does not overlap the item
- **AND** both are individually reachable/avoidable by the player

#### Scenario: Consecutive spawns stay separated

- **GIVEN** the counter already holds spawned items, hazards, and powerups
- **WHEN** the rate-limited spawn timer fires another spawn
- **THEN** the new item, hazard, or powerup does not overlap any existing item,
  hazard, or powerup at its spawn position

### Requirement: Hazard collision and lives

Colliding with any hazard SHALL deduct one of three lives, trigger a comical
upward spiral animation launching the cat toward the ceiling fan, and reset
the active combo. The cat SHALL be granted a brief invulnerability period
after the animation completes. During an active invulnerability powerup effect,
hazard collisions SHALL NOT consume lives, trigger the spiral animation, or
reset the combo.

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

#### Scenario: Invulnerability powerup prevents hazard damage

- **GIVEN** the cat has an active invulnerability powerup effect
- **WHEN** the cat collides with a hazard
- **THEN** no life is lost
- **AND** the spiral animation does not trigger
- **AND** the combo is not reset