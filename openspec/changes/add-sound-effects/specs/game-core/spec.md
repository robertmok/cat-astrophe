# Spec Delta — game-core

## ADDED Requirements

### Requirement: Gameplay sound feedback

The game SHALL play a distinct short sound effect, via the `audio` capability,
for each of the following events: run start; normal paw-swipe release;
max-charge sweep release; a swing whose reach window closes with no strikes;
any scoring-item strike (the same sound for every item type, on both normal
swipes and max-charge sweeps); payment of the max-charge multi-hit sweep
bonus; a speed-ramp step-up of the run speed; hazard↔cat collision; powerup
pickup (invulnerability and heart); the game-over transition; and a new
high-score fanfare played after the game-over sound when the run set a best.
Sounds SHALL NOT fire for events the player did not cause, e.g. ignored
re-hits during invulnerability, a speed drop caused by restarting, or a
double-start attempt on the title screen.

#### Scenario: Run start sting

- **GIVEN** the player activates Start on the title screen
- **WHEN** the run begins
- **THEN** the round-start sound plays exactly once

#### Scenario: Restart sting

- **GIVEN** the game-over report card is showing
- **WHEN** the player activates Restart
- **THEN** the round-start sound plays exactly once as the fresh run resumes

#### Scenario: Swipe sounds distinguish tap from max charge

- **GIVEN** the game is running and audio is unlocked
- **WHEN** the player releases a normal swipe
- **THEN** the normal swipe sound plays
- **AND** when the player releases a max-charge sweep, the heavier sweep
  sound plays instead

#### Scenario: Whiffed swing gets a whoosh

- **GIVEN** the player releases a swipe and no scoring item is struck within
  the reach window
- **WHEN** that window closes
- **THEN** the whiff sound plays

#### Scenario: Item strikes share one sound

- **GIVEN** the game is running
- **WHEN** the paw strikes any scoring item — a mug, a wine glass, or a
  plate — on either a normal swipe or a max-charge sweep
- **THEN** the same strike sound plays regardless of item type or swipe type

#### Scenario: Sweep bonus chime

- **GIVEN** a max-charge sweep strikes two or more items
- **WHEN** the multi-hit bonus is paid
- **THEN** the bonus chime plays
- **AND** a single-item swipe pays no bonus and plays no chime

#### Scenario: Speed ramp step-up chime

- **GIVEN** the game is running and the score has not yet crossed a speed
  ramp step
- **WHEN** the score crosses a step and the run speed increases
- **THEN** the speed-up chime plays once
- **AND** the chime stays silent at the maximum speed cap, on restart (the
  speed drops back to base), and on the title screen

#### Scenario: Hazard collision meow

- **GIVEN** the game is running with lives remaining
- **WHEN** any hazard collides with the cat
- **THEN** the cat meow sound plays once, including when the collision
  launches the hit spiral
- **AND** a collision ignored during an invulnerability window plays no sound

#### Scenario: Powerup pickup chimes

- **GIVEN** the game is running
- **WHEN** the cat collects the star powerup
- **THEN** the invincibility sound plays
- **AND** when the cat collects the heart powerup, the heart-pickup sound
  plays, including a heart consumed at max lives

#### Scenario: Game over and new high score

- **GIVEN** the run has ended
- **WHEN** the game-over transition fires
- **THEN** the game-over sound plays
- **AND** when the run set a new high score, the high-score fanfare plays
  after it
- **AND** a restart that is not a final result plays neither sound