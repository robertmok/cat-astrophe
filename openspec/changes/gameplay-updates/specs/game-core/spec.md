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
visualized by a glowing charge ring around the cat. The charge ring SHALL
appear only after the swipe input has been held beyond a brief threshold, so
a quick tap-swipe never flashes the indicator. Releasing SHALL trigger a
paw swing that strikes scoring items within the paw's reach, and the reach SHALL
stay live briefly after the strike animation ends. The hitbox SHALL be enlarged:
items within reach and lateral tolerance are struck even outside the visual cone.
The reach SHALL include a grace band just behind the cat: a scoring item that
has slipped just past the paw's origin SHALL still be struck while it remains
inside the band, extending the hittable window backward without widening the
forward cone. Charge SHALL reset after each swing, and a brief cooldown SHALL
precede re-charging.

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

#### Scenario: Reach stays live past the strike animation

- **GIVEN** the player has released the swipe button
- **WHEN** a scoring item scrolls into the paw's reach during the brief window
  after the strike animation has finished
- **THEN** the item is still struck
- **AND** a swing that connected to nothing resets the combo only once that
  window has closed, so a late arrival still saves the streak

#### Scenario: A brief tap still swipes

- **GIVEN** the player taps the swipe button for no more than a frame
- **WHEN** it is released
- **THEN** the paw winds back by a fixed minimum and swings, rather than barely
  moving
- **AND** the tap is a single-target swipe, not a max-charge sweep
- **AND** the charge indicator does not appear at any point during the tap

#### Scenario: Grace band catches a just-missed item

- **GIVEN** a scoring item has scrolled just behind the cat
- **WHEN** the swipe is performed while the item remains inside the grace band
- **THEN** the item is still struck and knocked away
- **AND** an item beyond the band's depth or width is not struck

### Requirement: Scoring items and combos

Mugs, wine glasses, and plates SHALL spawn ahead of the player and approach as
the world scrolls. Wine glasses SHALL render as stemmed glasses — a footed
base, a stem, a tapered bowl with a rim lip, and wine inside — built from
primitives only. Each spawn event SHALL place a pattern of one to three
items across distinct lanes. Items SHALL render at a clearly larger scale so
they are readable from spawn distance, with per-type overrides where a larger
scale would hide the in-range marker beneath a flat, wide item. Items SHALL be
whackable for points and MUST not cause any penalty when missed. Consecutive
whacks SHALL build a combo multiplier, reset by a hazard hit or a swing
without hitting an item.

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

#### Scenario: Wine glass reads as a stemmed glass

- **GIVEN** the game is running
- **WHEN** a wine glass is on the counter at its rendered visual scale
- **THEN** it shows a footed base, a stem, and a bowl with a rim lip
- **AND** wine is visible inside the bowl

#### Scenario: Spawn events place lane patterns

- **GIVEN** the game is running
- **WHEN** a spawn event fires
- **THEN** one to three scoring items appear ahead of the cat in distinct
  lanes
- **AND** each item scrolls toward the camera with the counter

#### Scenario: Items are readable at spawn distance

- **GIVEN** the game is running
- **WHEN** items appear at the spawn depth
- **THEN** their shapes are identifiable without zooming, at their rendered
  visual scale

### Requirement: Procedural kitchen context

The scene SHALL include procedural kitchen context around the counter: side
walls, tiled backsplashes, and overhead cabinets, with a visible gap between
each side wall and the counter edges. The gap SHALL be floored with a finished
tiled surface that scrolls with the kitchen segments. A spinning 3D ceiling
fan SHALL be above the counter in front of the cat. Lighting SHALL use a warm
directional light with shadows plus ambient light.

#### Scenario: Kitchen set is visible at boot

- **GIVEN** the dev server is running and the page is loaded
- **WHEN** the run has started and the initial render completes
- **THEN** the side walls, gap floor, backsplashes, cabinets, and ceiling fan
  are visible
- **AND** the ceiling fan is spinning

#### Scenario: Wall-to-counter gap is visible

- **GIVEN** the run has started
- **WHEN** the player looks along the counter from the third-person camera
- **THEN** a visible gap separates the wall from the left and right edges of
  the counter
- **AND** no counter geometry intersects the walls

#### Scenario: Tiled floor fills the wall-to-counter gap

- **GIVEN** the run has started
- **WHEN** the player looks along either gap between a counter edge and its
  side wall
- **THEN** a checkered tile floor surface is visible filling the gap, with no
  dark void showing through
- **AND** the floor tiles scroll toward the camera with the kitchen segments

## ADDED Requirements

### Requirement: Max-charge multi-hit sweep

Holding the swipe input for at least the full charge time SHALL mark the
charge as maxed. Releasing a maxed charge SHALL perform a wide sweep that
strikes every scoring item within a 2-lane-wide zone centered on the cat.
While the charge is maxed, the game SHALL display a visible highlight zone
showing the sweep's coverage. A sweep that strikes two or more items SHALL
award a bonus on the points it earned. A non-maxed swipe SHALL keep
single-target behavior.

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

#### Scenario: Multi-hit sweep earns a bonus

- **GIVEN** two or more scoring items inside the 2-lane sweep zone
- **WHEN** a maxed sweep strikes them
- **THEN** a bonus is awarded on the points that sweep earned
- **AND** a bonus indicator briefly appears near the cat showing the bonus amount
- **AND** a sweep striking a single item earns no bonus

### Requirement: Max-charge swipe cooldown

After a max-charge sweep, the paw SHALL enter a max-charge cooldown longer
than the standard post-swipe cooldown, during which the charge is capped
below the maxed threshold so no swipe performed while it runs can qualify as
a max-charge sweep. Ordinary swipes SHALL still charge and release during
the cooldown, and the cap SHALL lift when the cooldown expires. A normal
(non-maxed) swipe SHALL NOT trigger the max-charge cooldown.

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

#### Scenario: Normal swipe skips the long cooldown

- **GIVEN** the player releases the swipe before the charge is maxed
- **WHEN** the swipe resolves
- **THEN** only the standard post-swipe cooldown applies
- **AND** the max-charge cooldown is not triggered

### Requirement: Cooldown progress display

While the max-charge cooldown is running, the charge indicator SHALL display
the cooldown state and its progress so the player knows when the paw can
charge a max-charge sweep again, and SHALL return to the normal ready state
when the cooldown ends.

#### Scenario: Cooldown indicator is visible

- **GIVEN** the paw is on max-charge cooldown
- **WHEN** the charge indicator is rendered
- **THEN** it shows the cooldown state and its progress
- **AND** it returns to the normal ready state when the paw can charge again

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

### Requirement: Roomba patrols its full occupied lane span

A Roomba occupies two adjacent lanes. While it moves down the counter it
SHALL patrol the full width of those two lanes — its centre travelling
between the span's edges inset by its own footprint — sweeping across both
lanes rather than wobbling around the spawn point, while remaining inside
the counter bounds and never entering the unoccupied lane, so the encounter
stays dodgeable through the kept-clear lane.

#### Scenario: Roomba sweeps both of its lanes

- **GIVEN** a Roomba spawned occupying two adjacent lanes
- **WHEN** it patrols side-to-side while approaching the player
- **THEN** its centre reaches both edges of its two-lane span, inset by its
  footprint
- **AND** it never leaves the counter or crosses into the unoccupied lane

### Requirement: Hazard hit zones cover their lanes

A hazard's collision test SHALL cover the full width of the lane(s) the
hazard occupies, so a cat positioned between a hazard lane and an adjacent
lane is hit rather than slipping through a gap at the lane boundary. A cat
standing in the middle of a lane the hazard does not occupy SHALL remain
safe, keeping hazard encounters dodgeable through the kept-clear lane.

#### Scenario: No slip-through at lane boundaries

- **GIVEN** a hazard occupies a lane as it passes the cat
- **WHEN** the cat stands on or just past the boundary between that lane and
  a neighbour
- **THEN** the collision registers and the hazard's effect applies

#### Scenario: Clear lane stays dodgeable

- **GIVEN** a hazard occupies one or two lanes
- **WHEN** the cat stands in the middle of the unoccupied lane
- **THEN** no collision occurs and the hazard passes harmlessly

### Requirement: Cat appearance and idle glance

The cat SHALL be rendered as a rounded, well-formed quadruped — capsule body,
spherical skull with a full face, cream socks — that reads cleanly from the
trailing chase camera with no visible seams or artifacts, its eyes as shallow
domes and its tail base embedded in the body. When idle, its head SHALL
glance toward the camera in both directions on a slow, non-repeating rhythm,
returning smoothly to center without conflicting with pose animations that
reset head rotation.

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

### Requirement: Progressive speed ramp

The world scroll speed SHALL start at the base speed and increase in fixed
steps as the run's score grows, up to a configurable maximum. The ramped
speed SHALL apply uniformly to the kitchen scroll, the approach of spawned
items and hazards, and the cat's gait. A new run SHALL start back at the
base speed.

#### Scenario: Speed steps up with score

- **GIVEN** a run is in progress with a score below the next step threshold
- **WHEN** the run's score reaches a step threshold
- **THEN** the scroll speed increases by the configured step size
- **AND** items, hazards, kitchen segments, and the cat's gait all move at
  the new speed

#### Scenario: Speed is capped

- **GIVEN** the scroll speed has reached the configured maximum
- **WHEN** the score keeps increasing
- **THEN** the scroll speed stays at the maximum

#### Scenario: A new run restarts at base speed

- **GIVEN** a run ended with the speed ramped above the base
- **WHEN** the player starts a new run
- **THEN** the scroll speed is back at the base speed

### Requirement: Constant item spacing under the speed ramp

The spawn interval SHALL shrink as the scroll speed rises so the spacing
between spawn waves stays at the base-speed spacing and item density on the
counter does not thin out. The scaled interval SHALL be floored at a
configurable minimum.

#### Scenario: Spawn spacing stays constant as speed rises

- **GIVEN** the scroll speed has risen above the base speed
- **WHEN** a new spawn tick fires
- **THEN** the time until the next tick is scaled down by the speed ratio
- **AND** the spacing between spawn waves matches the base-speed spacing

#### Scenario: Interval scale is floored

- **GIVEN** the scroll speed is far above the base speed
- **WHEN** the spawn interval would shrink below the configured floor
- **THEN** the floor value is used instead

### Requirement: Score-driven hazard density

The chance a spawn tick also releases a hazard SHALL grow from the base
spawn chance toward a configurable maximum as the run's score climbs to a
configured threshold. The chance SHALL NOT exceed the maximum, and a new run
SHALL start back at the base chance.

#### Scenario: Hazard density grows with score

- **GIVEN** a run is in progress
- **WHEN** the score climbs toward the hazard density threshold
- **THEN** the chance a spawn tick also releases a hazard rises toward the
  configured maximum
- **AND** the chance never exceeds the maximum

#### Scenario: Hazard density resets on a new run

- **GIVEN** a run ended with hazard density grown above the base
- **WHEN** the player starts a new run
- **THEN** the hazard spawn chance is back at its base value

### Requirement: In-range hit marker

While the game is running, the single scoring item a normal swipe would strike —
the best-ranked candidate inside the paw's hittable band (the forward reach cone
or the grace band behind the cat) — SHALL be marked with a visible in-range
indicator on the counter beneath it, so the player can see exactly when a swipe
would land. The indicator SHALL be driven by the same target ranking the hit
test runs (never a second approximation of it), SHALL show at most one marker at
a time, SHALL follow the item as it moves, and SHALL clear when the item is no
longer the preferred target, is struck, or despawns.

#### Scenario: Glow appears when an item becomes hittable

- **GIVEN** a scoring item is approaching the cat
- **WHEN** it becomes the item a normal swipe would strike
- **THEN** a visible in-range marker appears beneath it on the counter

#### Scenario: Marker stays visible beneath a wide item

- **GIVEN** a plate is the preferred target
- **WHEN** the in-range marker is drawn on the counter beneath it
- **THEN** the marker stays visible around the plate's rim rather than being
  fully hidden by it

#### Scenario: Only the preferred target is marked

- **GIVEN** two scoring items are inside the hittable band at once
- **WHEN** the marker is drawn
- **THEN** only the item the normal swipe would strike is marked, and the other stays unmarked

#### Scenario: Glow tracks the item through the band

- **GIVEN** a scoring item is marked in range
- **WHEN** the item scrolls with the counter
- **THEN** the marker follows the item's position

#### Scenario: Glow clears when the item is no longer hittable

- **GIVEN** a scoring item is marked in range
- **WHEN** the item is struck, stops being the preferred target, or despawns
- **THEN** the marker fades away rather than persisting on the counter