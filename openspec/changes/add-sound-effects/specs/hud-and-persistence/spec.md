# Spec Delta — hud-and-persistence

## ADDED Requirements

### Requirement: Mute toggle button in the HUD

The HUD SHALL include a mute toggle button with an accessible label that
reflects the current state ("Mute sound" / "Unmute sound") and an
`aria-pressed` state, styled with a large tap target and `pointer-events:
auto` inside the otherwise pointer-transparent HUD overlay. Toggling SHALL
switch the audio mute state immediately, persist it, and update the button
icon/label; un-muting SHALL play a confirmation click.

#### Scenario: Toggling mute takes effect immediately

- **GIVEN** a run is in progress and audio is unmuted
- **WHEN** the player activates the mute button
- **THEN** all subsequent sound events are silenced and the button shows the
  muted state

#### Scenario: Unmuting confirms with a click

- **GIVEN** audio is muted
- **WHEN** the player activates the mute button again
- **THEN** a short confirmation click plays and sounds resume

#### Scenario: Toggle state is accessible and persistent

- **GIVEN** the player toggles mute
- **WHEN** the page is reloaded
- **THEN** the button shows the persisted muted state and exposes it via
  `aria-pressed`