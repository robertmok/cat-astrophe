# Proposal

## Why

The current gameplay loop has only two types of interactive elements: scoring items that reward player skill and hazards that penalize mistakes. Adding powerup items introduces strategic depth and reward moments that break up the rhythm of the endless runner, giving players temporary advantages and life recovery opportunities that make runs feel more varied and rewarding.

## What Changes

- Add two new powerup item types: **invulnerability powerup** and **life-up powerup**
- Invulnerability powerup grants the cat temporary invulnerability to hazards with a dynamic gradient color animation on the cat during the duration
- Life-up powerup restores one life (up to a maximum of 3 lives) with a visual animation
- Powerup items spawn infrequently (much less often than scoring items or hazards) to maintain their special value
- Powerup items occupy one of the three lanes and follow the same collision system as other items (activated by passing through, not by swiping)
- Powerup items have a bounce up-and-down animation to make them visually distinct and attractive
- Spawn system must ensure powerup items do not overlap with hazards or scoring items within a spawn wave
- Title screen "how to play" instructions updated to describe the powerup items (collected by running through them; invulnerability grants temporary hazard immunity; life-up restores one life up to a maximum of three)
- HUD gains a **star duration indicator**: while the star's rainbow invulnerability window is active, a gold star badge with a "Star" label and a draining progress bar shows how much time remains; it hides when the window expires or the run ends

## Capabilities

### New Capabilities

None - this change modifies existing capabilities rather than introducing new ones.

### Modified Capabilities

- `game-core`: Adds powerup item types to the item spawn system, extends the item activation logic to include powerup effects, modifies the invulnerability system to support powerup-triggered invulnerability with visual feedback, and extends the lives system to support recovery through life-up powerups.
- `title-screen`: Adds a requirement that the "how to play" instructions block describes the powerup items and how to collect them.
- `hud-and-persistence`: Adds a requirement for the star duration indicator — a HUD readout showing the remaining time of the star's rainbow invulnerability window, hidden outside it.

## Impact

- **Game state**: New item type enum values, powerup effect state (invulnerability timer, gradient animation state)
- **Spawn system**: New spawn logic for infrequent powerup items, lane assignment without overlap conflicts
- **Visual effects**: Cat material/shader changes for gradient animation during invulnerability, new powerup item 3D geometry with bounce animation
- **Collision/activation**: Powerup items trigger effects on contact rather than scoring or damage
- **Lives system**: Support for life recovery up to maximum
- **Title screen**: Instructions block extended with powerup descriptions
- **HUD**: New star duration indicator (markup in `index.html`, styles in `styles/hud.css`, sync in `src/ui.js`) reading the remaining invulnerability time via a new `getPowerupInvulnTime()` accessor on the game object
- **No breaking changes**: This is purely additive to the existing game mechanics