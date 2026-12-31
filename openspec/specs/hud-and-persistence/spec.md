# hud-and-persistence Specification

## Purpose

Define the player-facing feedback layer of Cat-astrophe that sits on top of the core game loop. This capability covers the HTML/CSS overlay HUD showing the current score, active combo multiplier, and remaining lives as yarn-ball icons; the "Bad Kitty" report-card modal presented on game over with final score, best combo, and high score; and persistence of the high score in localStorage so the player's best run survives page reloads.

## Requirements

### Requirement: HUD display

An HTML/CSS overlay SHALL display the current score, active combo multiplier, and three yarn-ball life icons that update in real time. Each readout SHALL carry a text label beside its value — "Score" and "Combo" beside the numbers, "Lives" beside the yarn-ball icons — in the rounded cute font stack shared with the title screen. The combo label and value SHALL hide and show together. The HUD MUST not obstruct the 3D gameplay view and MUST remain readable against the scene background.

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

#### Scenario: Labels identify each readout

- **GIVEN** the game is running
- **WHEN** the player views the HUD
- **THEN** "Score" appears beside the score number, "Combo" beside the multiplier, and "Lives" beside the yarn-ball icons
- **AND** all HUD text renders in the rounded cute font stack

#### Scenario: Combo label hides with its value

- **GIVEN** the combo multiplier is ×1 at run start
- **THEN** neither the "Combo" label nor the multiplier value is shown
- **WHEN** a streak builds the multiplier to ×2 or more
- **THEN** the label and value appear together
- **WHEN** the streak resets to ×1
- **THEN** both are hidden again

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

### Requirement: Star duration countdown

While the rainbow invulnerability window from the invulnerability star is
active, the HUD SHALL show a star-duration indicator anchored beneath the cat:
a gold star badge carrying a "Star" label plus a progress bar that drains
monotonically from full to empty over the configured duration, so the player
can see how long the invulnerability will last. The indicator MUST NOT
obstruct the 3D gameplay view.

#### Scenario: Indicator appears for the duration of the star window

- **GIVEN** the game is running and the cat is not invulnerable
- **WHEN** the cat collects the invulnerability star
- **THEN** the star-duration indicator appears beneath the cat
- **AND** its bar starts full and drains toward empty over the 6-second window

### Requirement: Indicator lifecycle and accessibility

The star-duration indicator SHALL hide when the invulnerability window expires,
on run restart, and on the title and game-over screens, and SHALL follow the
cat while shown. It SHALL be
decorative-only (`aria-hidden`) — the rainbow coat already communicates the
active state — and any animation it shows SHALL honor
`prefers-reduced-motion` (no pulsing or transition; the width update itself is
informational).

#### Scenario: Indicator hidden outside the window

- **GIVEN** the star-duration indicator is showing
- **WHEN** the run restarts or returns to the title screen
- **THEN** the indicator is hidden and does not obstruct the view

#### Scenario: Indicator is decorative for assistive tech

- **GIVEN** the star-duration indicator is showing
- **WHEN** a screen reader reads the HUD region
- **THEN** the indicator is not announced, because the rainbow coat already
  signals the active invulnerability
