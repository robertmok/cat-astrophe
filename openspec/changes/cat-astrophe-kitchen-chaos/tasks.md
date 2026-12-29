# Tasks — Cat-astrophe: Kitchen Chaos

## 1. Scaffold and scene foundation (game-core: Scene and camera setup)

- [x] 1.1 Initialize Vite + vanilla JS project: `package.json` (`three`, `vite` dev dep), `index.html` with canvas mount and HUD markup, `src/main.js` entry, `src/config.js`, `styles/hud.css`, `.gitignore`, `README.md`
- [x] 1.2 Build the scene and camera modules (`src/scene/scene.js`, `src/scene/camera.js`): renderer with shadow mapping, third-person camera behind/above the cat with damped horizontal follow
- [x] 1.3 Build the procedural kitchen (`src/scene/kitchen.js`): marble/granite counter (procedural canvas texture), tiled backsplash, overhead cabinets, warm directional light with shadows + ambient, spinning ceiling fan (cylinder + cone blades)
- [x] 1.4 Build the cat (`src/entities/cat.js`) from primitives: body (box/rounded), head, ears (cones), tail, eyes, sliding posture, and a paw limb usable for the swing
- [x] 1.5 Implement endless scroll: world objects translate toward the camera; kitchen set (backsplash/cabinets/fan) parallax-recycles; verify forward motion feel

## 2. Core movement and paw mechanic (game-core: Lateral sliding control, Chargeable paw swipe)

- [x] 2.1 Input module (`src/input.js`): Left/Right hold with eased lateral movement clamped to counter edges; Spacebar hold/release events
- [x] 2.2 Cat lateral controller in the game loop: acceleration/deceleration, edge clamp, tail/head sway while sliding
- [x] 2.3 Paw-swing controller: charge state while Space held (0→1), release triggers swing with reach cone in front of cat, short cooldown, charge reset
- [x] 2.4 Charge visual (`src/scene/chargeIndicator.js`): glowing 3D arc/ring around the cat scaling/brightening with charge, paw pullback animation on release
- [x] 2.5 Swing hit test: raycast/AABB cone check against scoring items only; on hit apply lateral impulse + angular spin to the struck item (and reset combo on swing whiff)

## 3. Scoring items and combos (game-core: Scoring items and combos)

- [ ] 3.1 Build item builders (`src/entities/items.js`): mug (cylinder + torus handle), wine glass (cylinder stem + cone cup), plate (cylinder disc) with distinct colors
- [ ] 3.2 Spawn director (`src/game/spawner.js`): spawn mugs/glasses/plates ahead at random lanes, rate-limited, alternating with hazards (see 4)
- [ ] 3.3 Whacked-item physics: lateral velocity, spin, gravity fall once off counter edge; despawn below floor with object disposal (geometry/material) or pooling
- [ ] 3.4 Build `ScoreSystem` (`src/game/ScoreSystem.js`): award multiplied points on whack/off-counter exit, increment consecutive whack combo multiplier, track best combo, and silently despawn missed items behind the cat without penalty

## 4. Hazards and lives (game-core: Hazards and lives)

- [ ] 4.1 Build hazard builders (`src/entities/hazards.js`): green cucumber (cylinder + rounded ends), spray bottle (cylinder + nozzle cone), Roomba (low cylinder + dome + wheel details)
- [ ] 4.2 Roomba side-to-side patrol within counter bounds while scrolling toward the player; hazards ignore paw swipes
- [ ] 4.3 Hazard collision with cat (not while invulnerable): deduct 1 of 3 lives, reset active combo, trigger cat spiral-launch animation arcing up toward the ceiling fan, brief spin, then land and resume
- [ ] 4.4 Invulnerability window after landing: timer + visual blink, hazard pass-through during window
- [ ] 4.5 Balanced spawn mixing: hazards and items interleaved so runs are fair at start speed

## 5. Core loop and game-over flow (game-core: Game over and restart)

- [ ] 5.1 Build core game coordinators (`src/core/Game.js`, `src/core/GameLoop.js`): `requestAnimationFrame` delta loop and playing / cat-hit (animation) / game-over state transitions; halt updates on game-over
- [ ] 5.2 Restart: clear spawned objects, reset score/combo/lives/cat position, hide modal, resume loop cleanly (no leaked listeners or objects)

## 6. HUD and persistence (hud-and-persistence)

- [ ] 6.1 HUD DOM + CSS (`src/ui.js`, `styles/hud.css`): score display, active combo indicator, and 3 yarn-ball life icons (SVG/CSS), non-occluding, readable over the 3D scene; updates live on whack, combo reset, and hit
- [ ] 6.2 "Bad Kitty" report-card modal: hidden during play, shows final score + best combo + high score, restart button wired to 5.2
- [ ] 6.3 High score in `localStorage` (guarded for privacy modes): load on boot, save when final score exceeds stored value, display in modal

## 7. Polish and verification

- [ ] 7.1 `npm run dev` smoke test: boot scene, slide, charge/swing, whack items & build combos, take a hit, spiral to fan, game-over modal, restart — all per spec scenarios
- [ ] 7.2 Perf pass: shadow map size, object pooling where cheap, verify smooth 60fps on a mid-range laptop
- [ ] 7.3 README: how to run, controls, scoring/combos, and the spec/openspec links
