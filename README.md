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

## Project layout

```text
index.html          # canvas mount + HUD + report-card modal
src/
  main.js           # bootstrap: renderer, scene, camera, loop
  config.js         # all gameplay tunables in one place
  scene/            # scene, camera, kitchen set (tasks 1.2–1.3)
  entities/         # the cat (task 1.4)
  input.js          # keyboard handling (task 2.1)
styles/
  hud.css           # HUD overlay and report-card styling
openspec/
  changes/          # change proposals, design, specs, tasks
```

## Spec

Behavior is specified in `openspec/changes/cat-astrophe-kitchen-chaos/` (proposal, design, task list, and per-capability specs).