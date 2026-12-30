# cat-astrophe

**Kitchen Chaos** — a 3D endless runner where a cat ramps across a kitchen counter, swiping kitchen items off the edge. Built with vanilla JavaScript, [Three.js](https://threejs.org), and [Vite](https://vite.dev). Everything in the scene is procedural geometry and canvas textures — no 3D asset files.

## Getting started

```sh
npm install
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # production build into dist/
npm run preview  # preview the production build
```

## Controls

| Input | Action |
| --- | --- |
| Left / Right (hold) | Slide along the counter |
| Space (hold, release) | Charge and release a paw swipe |

## Scoring & combos

- **Mug** 100 pts · **Wine glass** 150 pts · **Plate** 75 pts (base values).
- Each consecutive whack raises the combo multiplier (×2, ×3, … up to ×10); the points you earn are `base × current multiplier`. The HUD shows the active multiplier once it goes above ×1.
- A swing that hits nothing, or taking a hazard hit, resets the combo to ×1. Items that scroll past you cost nothing — no penalty, no combo break.
- **Hazards** (cucumbers, spray bottles, Roombas) can't be swatted. Each hit costs one of your 3 yarn-ball lives and triggers the spiral-to-the-fan animation; at zero lives the run ends.
- Your **high score** is saved in `localStorage` (guarded, so privacy modes fall back to a session-only score) and shown on the Bad Kitty report card.

## Project layout

```text
index.html          # canvas mount + HUD + report-card modal
src/
  main.js           # bootstrap: creates the game + HUD, wires game-over
  ui.js             # HUD sync (score/combo/lives) + report-card wiring (6.x)
  config.js         # all gameplay tunables in one place
  input.js          # keyboard handling (task 2.1)
  core/
    Game.js         # game coordinator + state machine (task 5.1)
    GameLoop.js     # the single rAF clock (clamped delta)
  scene/
    scene.js        # renderer, shadow mapping, resize
    camera.js       # third-person camera + damped follow
    kitchen.js      # counter, procedural marble, backsplash, cabinets, fan
    chargeIndicator.js  # glowing charge ring around the cat (task 2.4)
  entities/
    cat.js          # the cat, sliding pose, spiral launch, hit blink
    items.js        # mug/wine glass/plate builders + knocked-item physics
    hazards.js      # cucumber/spray bottle/Roomba + lane maths
  game/
    spawner.js      # rate-limited item/hazard spawning, scroll, culling
    ScoreSystem.js  # points, combo, best combo, guarded localStorage high score
styles/
  hud.css           # HUD overlay and report-card styling
openspec/
  changes/          # change proposals, design, specs, tasks
```

## Spec

Behavior is specified in `openspec/changes/cat-astrophe-kitchen-chaos/` (proposal, design, task list, and per-capability specs).