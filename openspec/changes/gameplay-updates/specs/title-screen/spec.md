# Spec Delta

## MODIFIED Requirements

### Requirement: Title screen on boot

The game SHALL present a title screen when the page loads, before any gameplay
begins. The title screen SHALL display the game title, a visible "how to play"
instructions block covering the control scheme (arrow keys to slide, hold and
release Spacebar to charge and swipe the paw, plus the on-screen Left/Right and
swipe buttons on touch devices), the goal (whack mugs, wine glasses, and plates
for points), the hazards to avoid (cucumbers, spray bottles, Roombas), and a
Start action.

#### Scenario: Page loads into the title screen

- **GIVEN** the dev server is running and the page is loaded
- **WHEN** the initial render completes
- **THEN** the title screen is visible with the game title and instructions
- **AND** gameplay has not started

#### Scenario: Instructions are readable

- **GIVEN** the title screen is visible
- **WHEN** the player reads the instructions block
- **THEN** it explains sliding, the charge-and-release swipe, scoring items,
  and hazards
- **AND** the text remains readable against the screen background

#### Scenario: Touch controls are documented

- **GIVEN** the title screen is visible on a touch device
- **WHEN** the player reads the instructions block
- **THEN** it mentions the on-screen Left/Right and swipe buttons
- **AND** the keyboard instructions remain listed

#### Scenario: Title screen stays usable on short viewports

- **GIVEN** the browser window is too short to show the title screen at its
  natural size
- **WHEN** the title screen is showing
- **THEN** the card compresses and/or the overlay scrolls
- **AND** no part of the title, instructions, or Start action is clipped or
  unreachable