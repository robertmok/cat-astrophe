# Spec Delta

## MODIFIED Requirements

### Requirement: Lateral sliding control

The player SHALL move the cat horizontally across the counter width by holding
Left or Right arrow keys, the on-screen Left or Right touch buttons, or both,
with smooth eased motion clamped to the counter edges. Releasing all slide
inputs SHALL stop the slide. The cat SHALL keep advancing down the counter
continuously (endless runner) while the world scrolls toward the player.

#### Scenario: Smooth clamped sliding

- **GIVEN** the game is running
- **WHEN** the player holds the Right arrow key
- **THEN** the cat accelerates smoothly to the right and is clamped at the
  counter edge
- **AND** releasing the key stops the cat from moving further

#### Scenario: Touch slide matches keyboard slide

- **GIVEN** the game is running on a touch device
- **WHEN** the player holds the on-screen Left button
- **THEN** the cat slides with the same speed, easing, and edge clamp as
  when holding ArrowLeft

### Requirement: Chargeable paw swipe

Holding Spacebar or the on-screen swipe button SHALL charge the paw swipe,
visualized by a glowing charge ring around the cat. Releasing SHALL trigger a
paw swing that strikes scoring items within the paw's reach. The swipe SHALL
use an enlarged hitbox: items within reach and lateral tolerance are struck
even if outside the visual reach cone. Charge state SHALL reset after each
swing, and a brief cooldown SHALL precede re-charging.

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

#### Scenario: Enlarged hitbox catches near misses

- **GIVEN** a scoring item sits at the edge of, but not inside, the visual
  reach cone
- **WHEN** the swipe is performed
- **THEN** the item is still struck and knocked away

### Requirement: Scoring items and combos

Mugs, wine glasses, and plates SHALL spawn ahead of the player and approach as
the world scrolls. Each spawn event SHALL place a pattern of one to three
items across distinct lanes. Items SHALL render at a clearly larger scale so
they are readable from spawn distance. Items SHALL be whackable for points and
MUST not cause any penalty when missed. Consecutive whacks SHALL build a combo
multiplier, reset by a hazard hit or a swing without hitting an item.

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

#### Scenario: Spawn events place lane patterns

- **GIVEN** the game is running
- **WHEN** a spawn event fires
- **THEN** one to three scoring items appear ahead of the cat in distinct
  lanes
- **AND** each item scrolls toward the camera with the counter

#### Scenario: Items are readable at spawn distance

- **GIVEN** the game is running
- **WHEN** items appear at the spawn depth
- **THEN** their shapes are identifiable without zooming, at the increased
  visual scale

## ADDED Requirements

### Requirement: Max-charge multi-hit sweep

Holding the swipe input for at least the full charge time SHALL mark the
charge as maxed. Releasing a maxed charge SHALL perform a wide sweep that
strikes every scoring item within a 2-lane-wide zone in front of the cat,
centered on the cat's current position. While the charge is maxed, the game
SHALL display a visible highlight zone on the counter showing the area the
sweep will cover. A non-maxed swipe SHALL keep single-target behavior.

#### Scenario: Maxed charge sweeps a 2-lane zone

- **GIVEN** scoring items exist in two lanes within the swipe reach
- **WHEN** the player holds the swipe input for at least the full charge time
  and releases
- **THEN** every scoring item inside the 2-lane-wide highlighted zone is
  struck and knocked away in the same swipe

#### Scenario: Highlight zone visible while maxed

- **GIVEN** the player is holding the swipe input
- **WHEN** the charge reaches maximum
- **THEN** a visible 2-lane-wide highlight zone appears on the counter in
  front of the cat
- **AND** the zone disappears when the charge is released below maximum or
  the swipe completes

#### Scenario: Partial charge stays single-target

- **GIVEN** scoring items exist in multiple lanes within reach
- **WHEN** the player releases the swipe input before the charge is maxed
- **THEN** only the nearest item within the reach cone is struck

### Requirement: Max-charge swipe cooldown

After a max-charge sweep, the paw SHALL enter a max-charge cooldown longer
than the standard post-swipe cooldown. The max-charge cooldown SHALL NOT
block the swipe input: a tap or a short hold SHALL still charge and release
an ordinary single-target swipe while it runs. It SHALL instead cap how far
the charge can build, below the maxed threshold, so no swipe performed during
the cooldown can qualify as a max-charge sweep. That cap SHALL lift when the
cooldown expires, so a hold spanning the expiry may still reach full charge.
The charge indicator SHALL display the cooldown state and its progress so the
player knows when the paw can charge again. A normal (non-maxed) swipe SHALL
NOT trigger the max-charge cooldown.

#### Scenario: Maxed sweep triggers the cooldown

- **GIVEN** the player releases a max-charge sweep
- **WHEN** the sweep resolves
- **THEN** the paw enters a cooldown longer than the standard post-swipe
  cooldown
- **AND** the paw cannot perform another max-charge sweep until that cooldown ends

#### Scenario: Normal swipe works during the cooldown

- **GIVEN** the paw is on max-charge cooldown
- **WHEN** the player taps or briefly holds the swipe input and releases
- **THEN** the charge builds and a single-target swipe is performed
- **AND** only the standard post-swipe cooldown applies to it

#### Scenario: Charge is capped below maxed during the cooldown

- **GIVEN** the paw is on max-charge cooldown
- **WHEN** the player holds the swipe input until the charge stops building
- **THEN** the charge has not reached the maxed threshold
- **AND** releasing performs a single-target swipe rather than a sweep
- **AND** once the cooldown expires the charge may continue to full

#### Scenario: Cooldown indicator is visible

- **GIVEN** the paw is on max-charge cooldown
- **WHEN** the charge indicator is rendered
- **THEN** it shows the cooldown state and its progress
- **AND** it returns to the normal ready state when the paw can charge again

#### Scenario: Normal swipe skips the long cooldown

- **GIVEN** the player releases the swipe before the charge is maxed
- **WHEN** the swipe resolves
- **THEN** only the standard post-swipe cooldown applies
- **AND** the max-charge cooldown is not triggered

### Requirement: Multi-lane spawn patterns respect separation

Items placed by the same spawn-event pattern SHALL NOT overlap each other or
any already-spawned item or hazard, per the non-overlapping spawn placement
rules. When a pattern includes a hazard (such as a Roomba that spans two
lanes), the pattern placement SHALL reserve every lane the hazard occupies so
no scoring item is placed under or beside it in a way that makes the
encounter unavoidable.

#### Scenario: Pattern items do not overlap

- **GIVEN** a spawn event selects a 3-item pattern
- **WHEN** the three items are placed across distinct lanes
- **THEN** no two placed items overlap at spawn time

#### Scenario: Roomba pattern reserves its lanes

- **GIVEN** a spawn event places a Roomba hazard spanning two lanes
- **WHEN** the remaining pattern items are placed
- **THEN** no scoring item is placed in either lane the Roomba occupies at
  the same depth

### Requirement: Cat appearance and idle glance

The cat SHALL be rendered as a rounded, well-formed quadruped — a capsule
body, a spherical skull with a full face (muzzle, eyes, blush, whiskers,
inner ears), and cream-colored socks on the paws — that reads cleanly from
the trailing chase camera with no visible seams or artifacts. The eyes SHALL
render as shallow domes set into the skull rather than protruding spheres.
The hind-leg/body junction SHALL stay covered at every gait angle. The tail
base SHALL be embedded in the body so no tail cross-section is visible from
behind. When idle, the cat's head SHALL perform a slow glance that sweeps
toward the camera in both directions on a non-repeating rhythm and returns
smoothly to center, without conflicting with pose animations that reset head
rotation.

#### Scenario: Rounded silhouette from the chase camera

- **GIVEN** the game is running and the camera trails the cat
- **WHEN** the cat is seen from behind
- **THEN** its body reads as a single rounded form with a full, well-formed
  face and no gaps, floating parts, or seam artifacts

#### Scenario: Hind-leg seams stay covered

- **GIVEN** the cat is running with a full leg cycle
- **WHEN** the hind legs rotate through any gait angle
- **THEN** the hip joints remain covered and no leg/body seam is visible

#### Scenario: Eyes read as domes

- **GIVEN** the cat's face is visible to the camera
- **WHEN** the player looks at the cat's eyes
- **THEN** the eyes appear as shallow domes set into the skull, not balls
  protruding from the face

#### Scenario: Tail reads as a tail

- **GIVEN** the camera views the cat from behind
- **WHEN** the cat's tail is visible
- **THEN** the tail emerges from the body as a continuous curve
- **AND** no dark disc or hole is visible where the tail meets the body

#### Scenario: Idle glance sweeps both ways

- **GIVEN** the cat is idle (not sliding or swinging)
- **WHEN** time passes
- **THEN** the head turns toward the camera in alternating directions on a
  slow, non-repeating rhythm
- **AND** the head returns smoothly to center between glances
- **AND** the glance does not conflict with pose animations that reset head
  rotation