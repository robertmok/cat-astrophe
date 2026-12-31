# title-screen Specification

## Purpose

Define the pre-play title screen for Cat-astrophe: Kitchen Chaos — the entry
point the player sees on page load, presenting the game title, instructions on
how to play, and a start action that begins the run, plus HUD visibility rules
before the run starts.

## Requirements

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

### Requirement: Start action begins the run

Activating the Start action on the title screen (clicking/tapping the Start
button or pressing the designated key) SHALL dismiss the title screen and begin
a fresh run with the HUD visible. Gameplay input SHALL be ignored while the
title screen is showing.

#### Scenario: Starting the game

- **GIVEN** the title screen is visible
- **WHEN** the player activates the Start action
- **THEN** the title screen is dismissed
- **AND** a fresh run begins with score 0, 3 lives, and a cleared counter
- **AND** the HUD becomes visible

#### Scenario: Input ignored on title screen

- **GIVEN** the title screen is visible
- **WHEN** the player presses gameplay keys (arrows or Spacebar) without
  activating Start
- **THEN** the cat does not move, charge, or swing
- **AND** the run does not begin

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
