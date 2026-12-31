# Spec Delta

## MODIFIED Requirements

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