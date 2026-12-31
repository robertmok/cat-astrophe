# Spec Delta

## ADDED Requirements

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