# touch-controls Specification

## Purpose

Define the on-screen touch controls for Cat-astrophe: Kitchen Chaos — the
Left/Right slide buttons and the hold-to-charge swipe button presented as an
overlay on touch devices. The controls mirror the keyboard bindings one-for-one,
support multi-touch, and follow the HUD's show/hide lifecycle so they are only
present while a run is active.

## Requirements

### Requirement: On-screen touch controls

The game SHALL present on-screen controls on touch devices: a Left slide
button, a Right slide button, and a swipe button that charges the paw while
held and swings on release. Touch controls MUST NOT obscure the cat or
incoming items and MUST support multi-touch. Holding a slide button SHALL
behave like holding the corresponding keyboard key; holding the swipe button
SHALL behave like holding Spacebar. Keyboard controls SHALL continue to work
unchanged.

#### Scenario: Touch device shows the control buttons

- **GIVEN** the page is loaded on a touch device and the run has started
- **THEN** the Left, Right, and swipe buttons are visible as an overlay above
  the 3D scene
- **AND** the keyboard remains functional

#### Scenario: Holding a slide button moves the cat

- **GIVEN** the run is active on a touch device
- **WHEN** the player presses and holds the Left button
- **THEN** the cat slides left at the same speed and easing as holding
  ArrowLeft
- **AND** releasing the button stops the slide

#### Scenario: Swipe button charges and swings

- **GIVEN** the run is active on a touch device
- **WHEN** the player holds the swipe button
- **THEN** the paw charge builds exactly as when holding Spacebar
- **AND** releasing the button performs the swipe

#### Scenario: Multi-touch slide while charging

- **GIVEN** the player is holding the swipe button to charge
- **WHEN** the player additionally presses and holds the Right button
- **THEN** the cat slides right while the charge continues to build
- **AND** neither gesture interrupts the other

#### Scenario: Cancelled touch does not stick

- **GIVEN** the player is holding a touch button
- **WHEN** the touch is cancelled (pointercancel) or the page loses focus
- **THEN** the button state is released so the cat stops sliding and any
  charge is released

#### Scenario: Swipe button reads as a paw print

- **GIVEN** the run is active on a touch device
- **WHEN** the swipe button is rendered
- **THEN** it appears as a round badge with a paw-print mark, distinguishable
  from the Left and Right slide buttons
- **AND** it keeps its accessible label describing the hold-to-charge action

### Requirement: Touch controls hidden when not playing

The touch control buttons SHALL only be visible while a run is active. They
SHALL be hidden on the title screen and on the game-over screen, matching the
HUD's show/hide lifecycle.

#### Scenario: Buttons hidden on the title screen

- **GIVEN** the page has loaded on a touch device
- **WHEN** the title screen is showing
- **THEN** the touch control buttons are not visible

#### Scenario: Buttons hidden at game over

- **GIVEN** the run has ended on a touch device
- **WHEN** the game-over modal is showing
- **THEN** the touch control buttons are not visible