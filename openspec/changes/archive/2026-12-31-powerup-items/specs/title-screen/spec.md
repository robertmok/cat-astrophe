# Spec Delta

## ADDED Requirements

### Requirement: Powerup instructions on the title screen

The title screen's "how to play" instructions block SHALL describe the powerup
items: that they are collected by running through them, that the invulnerability
powerup grants temporary immunity to hazards, and that the life-up powerup
restores one life up to a maximum of three lives.

#### Scenario: Powerup instructions are documented

- **GIVEN** the title screen is visible
- **WHEN** the player reads the instructions block
- **THEN** it explains that powerups are collected by running through them
- **AND** it describes the invulnerability powerup (temporary hazard immunity)
- **AND** it describes the life-up powerup (restores one life, up to a maximum
  of three)

#### Scenario: Powerup instructions remain readable on short viewports

- **GIVEN** the browser window is too short to show the title screen at its
  natural size
- **WHEN** the instructions block includes the powerup description
- **THEN** the powerup text remains readable and unclipped
- **AND** the card compresses and/or the overlay scrolls so no part of the
  instructions is unreachable