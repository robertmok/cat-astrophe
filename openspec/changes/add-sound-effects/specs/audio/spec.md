# Spec Delta — audio (new capability)

## ADDED Requirements

### Requirement: Procedural sound effects via plinkfx

The game SHALL play short synthesized sound effects using the already-installed
`plinkfx` dependency for gameplay and UI events, with no audio asset files and
no network fetches. All sound names, per-event volumes, master volume, and the
retrigger-guard interval SHALL be tunable through `CONFIG.audio`, and event →
sound mapping SHALL use only names that exist in plinkfx's `Name` union. The
wrapper module `src/audio.js` SHALL be the only module that imports plinkfx.

#### Scenario: A mapped event plays its sound

- **GIVEN** audio is unlocked and not muted
- **WHEN** a gameplay event with a `CONFIG.audio.events` entry fires
- **THEN** the mapped plinkfx sound plays at the configured volume
- **AND** an event with no config entry produces no sound and no error

#### Scenario: An unknown event name is silent

- **GIVEN** code calls `playEvent()` with a name absent from
  `CONFIG.audio.events`
- **WHEN** the call is made
- **THEN** no sound plays and no error is thrown

### Requirement: Audio unlock on first user gesture

The game SHALL NOT attempt audio playback before a user gesture. The audio
module SHALL install a one-shot capture-phase pointer/key listener that unlocks
the audio context on the first gesture, run start SHALL unlock defensively,
and the run's sounds SHALL be preloaded in idle slices after boot so first
plays do not hitch.

#### Scenario: Nothing plays before a gesture

- **GIVEN** the page has just loaded and the player has not clicked or pressed
  any key
- **WHEN** the title screen renders
- **THEN** no audio is attempted and no autoplay-policy warning appears in the
  console

#### Scenario: First gesture unlocks audio

- **GIVEN** the page has just loaded
- **WHEN** the player clicks the Start button on the title screen
- **THEN** the audio context is unlocked and the run-start sound plays

### Requirement: Mute state gate and persistence

The audio module SHALL gate all playback behind a muted flag initialized from
localStorage, SHALL persist mute changes to the same storage location, and
SHALL drop duplicate plays of the same event within the configured
retrigger-guard interval so dense multi-hit sweeps do not stack.

#### Scenario: Muted playback is silent

- **GIVEN** the muted flag is true
- **WHEN** any gameplay event fires
- **THEN** no sound plays

#### Scenario: Mute survives reload

- **GIVEN** the player muted audio
- **WHEN** the page is reloaded
- **THEN** audio starts muted with the persisted state

#### Scenario: Dense sweeps do not stack

- **GIVEN** a max-charge sweep strikes several items within the retrigger
  interval
- **WHEN** their strike sounds would fire back-to-back
- **THEN** repeats of the same event inside the guard interval are dropped and
  genuinely spaced repeats still play