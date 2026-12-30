# hud-and-persistence Specification

## Purpose

Define the player-facing feedback layer of Cat-astrophe that sits on top of the core game loop. This capability covers the HTML/CSS overlay HUD showing the current score, active combo multiplier, and remaining lives as yarn-ball icons; the "Bad Kitty" report-card modal presented on game over with final score, best combo, and high score; and persistence of the high score in localStorage so the player's best run survives page reloads.

## Requirements

### Requirement: HUD display

An HTML/CSS overlay SHALL display the current score, active combo multiplier,
and three yarn-ball life icons that update in real time as score changes,
combos build or reset, and lives are lost. The HUD MUST not obstruct the 3D
gameplay view and MUST remain readable against the scene background.

#### Scenario: Score and combo update on whack

- **GIVEN** the game is running with score 0
- **WHEN** a scoring item is whacked off the counter
- **THEN** the HUD score updates to reflect the new total
- **AND** the HUD displays the updated combo multiplier

#### Scenario: Life icons update on hit

- **GIVEN** the cat has 3 lives shown as yarn-ball icons
- **WHEN** a hazard collision consumes a life
- **THEN** one yarn-ball icon is removed or dimmed to reflect 2 remaining lives
- **AND** the HUD combo indicator resets

### Requirement: High score persistence

The highest score achieved SHALL be persisted in localStorage (guarded against
storage access errors in restricted/private browser modes) and displayed in
the game-over modal, updating whenever a run's final score exceeds the stored
high score.

#### Scenario: High score saved on new record

- **GIVEN** the stored high score is 100 and the player finishes a run at 150
- **WHEN** the game-over modal appears
- **THEN** both the final score (150) and the high score (150) are displayed
- **AND** localStorage now holds 150

#### Scenario: High score retained when not beaten

- **GIVEN** the stored high score is 300 and the player finishes a run at 120
- **WHEN** the game-over modal appears
- **THEN** the high score displays 300

### Requirement: Game-over modal

The "Bad Kitty" report card SHALL be a modal containing the final score, the
best combo achieved during the run, the high score, and a working restart
button. It SHALL be hidden during normal play and dismissed on restart.

#### Scenario: Modal visible only at game over

- **GIVEN** the game is running normally
- **WHEN** the player plays without losing all lives
- **THEN** the report-card modal is not visible
- **AND** after the third life is lost the modal becomes visible