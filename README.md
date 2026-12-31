# 🐱 cat-astrophe

**Kitchen Chaos** — a 3D endless runner where a cat ramps across a kitchen counter, swiping kitchen items off the edge. Built with vanilla JavaScript, [Three.js](https://threejs.org), and [Vite](https://vite.dev). Everything in the scene is procedural geometry and canvas textures — no 3D asset files.

---

## 🚀 Getting started

```sh
npm install
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # production build into dist/
npm run preview  # preview the production build
```

---

## ⌨️ Controls

| Input | Action |
| --- | --- |
| **← / →** (hold) | Slide along the counter |
| **Space** (hold, release) | Charge and release a paw swipe; hold longer for a multi-lane sweep |
| **On-screen buttons** | Touch controls mirror the keyboard (slide left/right, swipe) |

---

## 🏆 Scoring & combos

- ☕ **Mug** 100 pts · 🍷 **Wine glass** 150 pts · 🍽️ **Plate** 75 pts (base values).
- 🔥 Each consecutive whack raises the combo multiplier (×2, ×3, … up to ×10); the points you earn are `base × current multiplier`. The HUD shows the active multiplier once it goes above ×1.
- ❌ A swing that hits nothing, or taking a hazard hit, resets the combo to ×1. Items that scroll past you cost nothing — no penalty, no combo break.
- ⚠️ **Hazards** (🥒 cucumbers, 🧴 spray bottles, 🤖 Roombas) can't be swatted. Each hit costs one of your 3 yarn-ball lives and triggers the spiral-to-the-fan animation; at zero lives the run ends.
- 💾 Your **high score** is saved in `localStorage` (guarded, so privacy modes fall back to a session-only score) and shown on the Bad Kitty report card.

---

## 📈 Difficulty progression

- ⚡ **Speed ramp** — scroll speed increases in fixed steps (+0.6 u/s per 250 points) up to a cap of 19.5 u/s (2.6× base) at 5,000 points. The ramp applies uniformly to the kitchen scroll, item approach, and the cat's gait.
- 🎯 **Hazard density** — hazard spawn chance grows from 35% to 55% as your score climbs to 10,000 points, making late-game runs denser.
- 📏 **Constant item spacing** — the spawn interval shrinks as speed rises so item density on the counter stays readable; the challenge comes from reaction time, not clutter.

---

## 👊 Swipe mechanics

- 💫 **Charge ring** — holding Space charges the paw; a glow ring appears after a brief hold so quick taps never flash it.
- 🎁 **Grace band** — the reach cone extends a short distance behind the cat, so an item that has just slipped past still counts until it leaves the band.
- 🎯 **Enlarged hitbox** — near-miss items sitting at the visual cone edge are still struck by every swipe.
- 💥 **Max-charge sweep** — holding Space for the full charge time (0.6 s) performs a wide 2-lane sweep that strikes every scoring item in the highlighted zone. Sweeps that hit two or more items earn a bonus. After a sweep, the paw enters a longer cooldown during which the charge is capped below maxed, preventing a free sweep.
- ✨ **In-range marker** — the item a normal swipe would strike gets a visible glow on the counter beneath it, so you know when a swipe will connect.

---

## ⭐ Powerups

Two powerup types spawn at ~5% probability:

- ⭐ **Star (Invulnerability)** — grants 6 seconds of rainbow invulnerability. The cat's coat cycles through hues, hazard damage is skipped, and a HUD indicator beneath the cat shows the remaining time (a gold star badge with a draining bar).
- ❤️ **Heart (Life-Up)** — restores one yarn-ball life, clamped to the maximum of 3. Triggers a fountain particle burst on collection.

Powerups hover and bounce gently above the counter so they read as collectibles. Run through them to collect — no swipe needed.

---

## 📁 Project layout

```text
index.html          # canvas mount + HUD + report-card modal
src/
  main.js           # bootstrap: creates the game + HUD, wires game-over
  ui.js             # HUD sync (score/combo/lives/star-timer) + report-card wiring
  config.js         # all gameplay tunables in one place
  input.js          # keyboard + touch handling
  core/
    Game.js         # game coordinator + state machine + boot-time GPU warm-up
    GameLoop.js     # the single rAF clock (clamped delta)
  scene/
    scene.js        # renderer, shadow mapping, resize
    camera.js       # third-person camera + damped follow
    kitchen.js      # counter, procedural marble, backsplash, cabinets, fan, side walls, tiled floor
    chargeIndicator.js  # glowing charge ring around the cat
  entities/
    cat.js          # the cat, sliding pose, spiral launch, hit blink, rainbow invulnerability, idle glance
    items.js        # mug/wine glass/plate + powerup builders + knocked-item physics
    hazards.js      # cucumber/spray bottle/Roomba + lane maths
    particles.js    # instanced collection bursts (life-up fountain)
  game/
    spawner.js      # rate-limited item/hazard/powerup spawning, scroll, culling
    ScoreSystem.js  # points, combo, best combo, guarded localStorage high score
styles/
  hud.css           # HUD overlay, report-card, and star-indicator styling
openspec/
  specs/            # per-capability specs (game-core, hud-and-persistence, title-screen)
  changes/          # active change proposals (archive/ holds completed ones)
```

---

## 📋 Spec

Behavior is specified in `openspec/specs/` (per-capability specs for game-core, hud-and-persistence, and title-screen). Completed changes are archived in `openspec/changes/archive/`.