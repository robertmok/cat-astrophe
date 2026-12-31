# Tasks

## 1. Config tunables (capability: game-core)

- [x] 1.1 Add `CONFIG.paw.hitboxScale`, `CONFIG.paw.maxCharge`, and `CONFIG.paw.zoneLanes` in `src/config.js` (sibling to existing charge/cooldown tunables); verify `npm run dev` still boots with no errors
- [x] 1.2 Add `CONFIG.spawner.pattern = { minItems: 1, maxItems: 3 }` in `src/config.js`; verify values are within lane count and the game boots

## 2. On-screen touch controls (capability: touch-controls)

- [x] 2.1 Add three `<button>` elements (Left, Right, Swipe) inside the HUD overlay container in `index.html` with accessible labels (`aria-label`); verify they are hidden with the HUD on the title screen and appear only during a run
- [x] 2.2 Style the buttons in `styles/hud.css`: `pointer-events: auto`, ≥56px tap targets, Left/Right bottom-left + Swipe bottom-right, `touch-action: none`, `user-select: none`, `-webkit-tap-highlight-color: transparent`, `touch-action: manipulation` on body, and visibility gated behind `@media (pointer: coarse)`; verify on a touch device (or device emulation) that buttons don't obscure the cat or incoming items
- [x] 2.3 Extend `src/input.js` to bind pointer events on the touch buttons into the existing held-directions set and the Space hold/release path (`onPress`/`onRelease`), with per-button pointer-id tracking for multi-touch and release on `pointerup`/`pointercancel`/`pointerleave`/blur; verify holding Left matches ArrowLeft behavior and holding Right while pressing Swipe charges and slides simultaneously
- [x] 2.4 Verify cancelled touches (drag finger off a button) and window blur release all holds so the cat stops sliding and no charge sticks
- [x] 2.5 Restyle the swipe button as a cute round paw badge in `index.html` + `styles/hud.css`: circular 88px target, procedural CSS paw print (main pad + four toe pads in palette pink, no image assets) with a small Paw caption, replacing the square target; keep the tap-target floor, `aria-label`, and pressed feedback — verify on a touch device (or device emulation)

## 3. Multi-lane spawn patterns (capability: game-core)

- [x] 3.1 Extend `findSpawnX` in `src/entities/hazards.js` to accept provisional same-tick placements so pattern members check clearance against each other as well as existing records; verify no two spawned entities intersect at the spawn depth
- [x] 3.2 Add pattern placement to `src/game/spawner.js`: pick 1–3 items per spawn tick into distinct lanes using `CONFIG.spawner.pattern`, keeping hazard cadence unchanged; verify over several minutes of play that spawns arrive in patterns of 1–3 without overlaps
- [x] 3.3 Add lane-reservation bookkeeping so a hazard (Roomba spanning ~2 lanes) reserves its lanes for its depth window and pattern item placement skips them; verify Roomba encounters stay avoidable with a clear lane
- [x] 3.4 Make the Roomba patrol span the full width of the two lanes it occupies (bounds derived from the lane span at spawn, inset by its footprint, replacing the fixed `patrolRange` wobble around a shifted centre) and raise `CONFIG.hazards.roomba.patrolSpeed`; verify over a play-through that it sweeps both its lanes edge to edge without leaving the counter or entering the kept-clear lane — rides along with 7.1

## 4. Enlarged hitbox and max-charge multi-hit sweep (capability: game-core)

- [x] 4.1 Apply `CONFIG.paw.hitboxScale` to the swipe hit test in `src/core/Game.js` so near-miss items at the reach-cone edge are struck; verify items on the cone boundary get whacked
- [x] 4.2 Branch the release handler on `charge >= CONFIG.paw.maxCharge`: perform a multi-hit sweep striking every scoring item within the 2-lane-wide zone centered on the cat's position, awarding points through the existing combo path; verify one maxed swipe clears items in two lanes and a partial swipe still hits only one target
- [x] 4.3 Add the highlight-zone visualization to `src/scene/chargeIndicator.js`: translucent 2-lane-wide zone on the counter in front of the cat, styled with the existing hot/pulse treatment, tracking the cat's x and visible only while charge is maxed; verify it appears at max charge, follows the cat, and disappears on release/complete
- [x] 4.4 Add `CONFIG.paw.maxChargeCooldown` in `src/config.js` and gate charging in `src/core/Game.js`: after a max-charge sweep the paw enters the longer max-charge cooldown instead of the standard one, and swipe presses are ignored while it is active; verify a second maxed swipe cannot charge until the cooldown ends and normal swipes still use only the standard cooldown
- [x] 4.5 Add a cooldown state to `src/scene/chargeIndicator.js`: during the max-charge cooldown the ring renders dimmed and refills as the cooldown progresses, then returns to the normal ready state; verify the indicator shows cooldown progress after a maxed sweep and clears when the paw can charge again
- [x] 4.6 Close the lane-boundary slip-through in the hazard↔cat collision pass (`src/core/Game.js`): replace the hardcoded 0.4 cat half-width with `CONFIG.hazards.catHalfWidth` (0.6) so a hazard's hit zone reaches the edge of its lane and a cat standing between two lanes gets hit; verify a hazard still only covers its own lanes and the kept-clear lane stays safe — rides along with 7.1
- [x] 4.7 Award a multi-hit bonus when one max-charge sweep strikes two or more items: add `CONFIG.scoring.sweepMultiHitBonus` (0.5), track the per-swing strike count and earned points in `src/core/Game.js` (`paw.sweepHits`/`paw.sweepPoints`), and pay `ScoreSystem.awardSweepBonus` at swing end; verify a two-item maxed sweep pays the bonus on its earned points and a single-item sweep pays none — rides along with 7.1
- [x] 4.8 Flash a bonus indicator when the multi-hit bonus pays: new `#bonus-popup` element in the HUD (`index.html`), `showBonusPopup(points)` in `src/ui.js` with a pop animation, positioned over the cat's head via a new `game.getCatAnchorScreen()` projection and re-tracked each frame while shown, and an `onSweepBonus` callback from `src/core/Game.js` wired in `src/main.js`; verify the popup shows the bonus amount above the cat on a two-item maxed sweep and not on a single-item one — rides along with 7.1
- [x] 4.9 Close the remaining lane-boundary slip-through for the slim hazards: widen `CONFIG.hazards.extents` for the cucumber and spray bottle (0.42/0.4 → 0.7) so their hit zones reach 0.3 past the lane edge into the neighbour lane, and bump their `CONFIG.visuals.hazardScaleByType` (1.9/1.8 → 2.3/2.2) so the silhouettes match the wider hitboxes; verify a cat standing just past a lane boundary is hit while a cat centred in the unoccupied lane stays safe — rides along with 7.1

## 5. Larger item and hazard visuals (capability: game-core)

- [x] 5.1 Add `CONFIG.visuals.itemScale` (~1.35) and `CONFIG.visuals.hazardScale` (~1.15) and apply them via `group.scale.setScalar(...)` in `src/entities/items.js` and `src/entities/hazards.js` at pool creation, keeping shared geometry/materials intact; verify items are identifiable at spawn distance and pooled recycling still works

## 6. Title-screen instructions (capability: title-screen)

- [x] 6.1 Update the title-screen instructions block in `index.html` / `styles/hud.css` to document the touch controls (Left/Right buttons, hold-and-release swipe button) alongside the keyboard scheme; verify the copy is readable on short viewports and the Start action is unaffected — implemented inline in the Slide/Swipe lines (index.html); no CSS change needed since the existing `.instructions p` styling covers the added copy

## 7. Integration verification

- [x] 7.1 Full play-through on desktop (keyboard only, buttons hidden) and on a touch device/emulator: title → run → patterned spawns → max-charge sweep with zone visual → max-charge cooldown with indicator → difficulty ramp (speed steps up and caps, spawn spacing constant, hazard density grows, all reset on restart) → game-over; confirm scoring, combos, hazards, and high-score persistence still behave as specced — verified by play-through, looks good

## 8. Cat appearance & idle polish (capability: game-core)

- [x] 8.1 Rebuild the cat model in `src/entities/cat.js` as a rounded,
  well-formed quadruped: capsule body, sphere skull, muzzle, eyes with
  highlights, blush, whiskers, inner ears, and cream socks on the paws;
  verify the silhouette reads as cute from the trailing chase camera
- [x] 8.2 Add the idle head glance: a damped two-frequency sine sweep
  (`sin(t*0.55)*0.5 + sin(t*0.23 + 1.3)*0.2`, ~40° each way, non-repeating)
  that returns smoothly to center and coexists with `cancelPose()`; verify
  the cat glances both directions while idle and the head resets cleanly when
  a pose starts/ends
- [x] 8.3 Add haunch spheres (fur, radius 0.16) centered on each hip pivot so
  the hind-leg seam stays covered at every gait angle; verify no leg/body gap
  appears through a full run cycle
- [x] 8.4 Flatten the eyes into shallow domes sunk into the skull
  (`scale(1, 1.2, 0.5)`, z −0.29) and reparent their highlights to `head` so
  they don't inherit the eye's non-uniform scale; verify the eyes read as
  domes, not protruding balls
- [x] 8.5 Re-seat the tail (tilt `π/4`, position `(0, 0.38, 0.2)`) so its
  base is embedded in the body capsule; verify no dark end-disc/hole is
  visible from behind

## 9. HUD labels & cute font (capability: hud-and-persistence)

- [x] 9.1 Add text labels beside each HUD readout: "Score" and "Combo" beside
  the numbers, "Lives" beside the yarn-ball icons, as sibling spans so the
  dirty-checked `textContent` sync never wipes them (index.html, styles/hud.css)
- [x] 9.2 Hide the combo label and value as one unit while the multiplier reads
  ×1 (toggle `#combo-row` in src/ui.js)
- [x] 9.3 Apply the title screen's rounded cute font stack to all HUD text via
  a shared `--font-cute` CSS variable — no web-font download (styles/hud.css)
- [x] 9.4 Verify: HUD renders labels in the cute font, combo row hides/shows
  as a unit, lives label sits beside the yarn balls (npm run build clean;
  visual check folds into task 7.1)

## 10. Tiled floor in the wall gaps (capability: game-core)

- [x] 10.1 Fill the gap between each counter edge and its side wall with a
  finished floor: new `createFloor()` builder in `src/scene/kitchen.js` adds
  one checkered tile slab per segment spanning the full corridor width, top
  0.05 below the cabinet-base bottom (no z-fighting), with a procedural
  terracotta/cream checker canvas texture (new `CONFIG.colors.kitchen.floor*`
  tunables) repeated once per world unit — integer repeats along z so
  recycled segments tile seamlessly; verify the dark void is gone from both
  gaps and the tiles scroll with the kitchen — visual check folds into 7.1

## 11. Progressive difficulty ramp (capability: game-core)

- [x] 11.1 Add score-driven difficulty escalation, tuned after play-testing
  showed the first pass (base 6.0, +0.5/500 pts, cap 10.0) too slow and easy
  even at 20,000 score. Final shape — three coupled, capped mechanics:
  - **Speed**: `CONFIG.scroll` base 7.5 u/s; `CONFIG.scroll.ramp`
    (`stepScore: 250`, `stepSize: 0.6`, `maxSpeed: 19.5`) → 2.6× base at
    5,000 points, via the `scrollSpeed()` helper in `src/core/Game.js` and a
    new `scoreSystem.getScore()`; threaded through `kitchen.update(dt,
    speed)`, `spawner.update(...)`, and the cat's gait.
  - **Spacing**: `spawner.update(dt, speed, intervalScale)` scales the spawn
    interval by `baseSpeed / currentSpeed` (floored at
    `CONFIG.spawner.ramp.floor` 0.3) so item spacing stays constant and the
    challenge is reaction time, not stretched rows.
  - **Hazard density**: effective spawn chance grows from
    `CONFIG.hazards.spawnChance` 0.35 toward `maxSpawnChance` 0.55 as score
    reaches `spawnChanceRampScore` 10,000, applied in Game.js's
    `spawnHazard` hook.
  - Restart resets the score, so all three drop back to base with no extra
    wiring; runtime play-feel checks ride along with 7.1.

## 12. Grace band & in-range hit marker (capability: game-core)

- [x] 12.1 Extend the paw's hittable band behind the cat: new `graceReach`
  (1.2 u) and `graceHalfWidth` (1.2 u) tunables in `CONFIG.paw`, carried on
  the `getSwingCone()` descriptor in `src/core/Game.js`. A new shared
  `inSwingBand()` predicate — forward reach cone **or** the shallow strip
  behind the group origin — is the single source of truth for band
  membership: `hitTestCone` ranks its candidates through it (grace candidates
  carry `facing: -1` so they lose to anything inside the forward cone,
  preserving the single-target "most centred wins" rule), `hitTestSweep`
  borrows the same strip for its depth check, and every hit still routes
  through `strike()`, so combo, bookkeeping, and hazard exclusion are
  untouched. The backward band is a z-extent concern, not a cone-angle
  widening — `CONE_ANGLE_MAX` still keeps the forward cone strictly ahead;
  verify a swipe performed as an item slips behind the cat still strikes it
  while it sits in the band, and that an item well behind does not — runtime
  check folds into 7.1
- [x] 12.2 Add the in-range hit marker: new `src/scene/inRangeIndicator.js`
  renders a soft ring glow flat on the counter under every item inside the
  band, fed each frame by the same `inSwingBand` membership set the hit tests
  use (`bandItems` in `update()`), so the glow can never promise a hit the
  swipe wouldn't land. Markers are pooled and keyed by item identity, chase
  the item's scrolling position, and fade in/out on entry/exit; canvas-texture
  ring with the plum border baked in (chargeIndicator.js conventions), normal
  blending so it reads against the pale counter; verify the glow appears as an
  item enters the band and clears when it is struck, leaves, or despawns —
  runtime check folds into 7.1

## 13. Charge indicator hold threshold (capability: game-core)

- [x] 13.1 Gate the charge ring's visibility on a hold threshold so a quick
  tap-swipe never flashes it: add `CONFIG.paw.indicatorDelay` (~0.12 s) in
  `src/config.js`, track hold time since the swipe press in `src/core/Game.js`
  (reset on `beginCharge`, accumulated in `updatePaw`), and pass
  `charging && held-long-enough` into `chargeIndicator.update` so the ring only
  shows once the threshold is crossed; the tap still charges and swipes exactly
  as before (TAP_PULLBACK_MIN unchanged), and the max-charge zone and cooldown
  displays are untouched; verify a quick tap shows no ring while a deliberate
  hold shows it within ~120 ms — runtime check folds into 7.1
- [x] 13.2 Speed up the charge: drop `CONFIG.paw.chargeTime` from 1.0 → 0.6 s
  in `src/config.js` so a full hold (and therefore a max-charge sweep) takes
  ~0.6 s; the max-charge zone, cooldown lengths, and `chargeLockCap` are
  untouched, and the 13.1 indicator delay (~0.12 s) stays well below the new
  charge time; verify a deliberate hold maxes in ~0.6 s and taps still read as
  taps — runtime check folds into 7.1

## 14. Wine glass visual polish (capability: game-core)

- [x] 14.1 Rebuild the wine glass in `src/entities/items.js` so it reads as
  a proper stemmed glass instead of a bare cone on a stick: add a footed
  base disc, a torus rim lip on the bowl's open edge, and an opaque wine
  cone nested inside the bowl on the same taper (new
  `CONFIG.colors.items.wine` tunable); make the glass material more
  glass-like (lower opacity, `DoubleSide`, `depthWrite: false` so the
  overlapping transparent parts blend instead of punching holes). Still
  primitives-only and shared-resource pooled; hitbox, scoring, and the
  in-range marker are untouched; verify the glass reads as a stemmed glass
  at spawn scale — visual check folds into 7.1
- [x] 14.2 Fix the seam between the stem and the bowl: the cone tip met the
  stem's flat top at a single point, leaving a visible notch. Extend the
  shared stem geometry to y = 0.5875 — the height where the bowl's taper
  (radius grows 0.4 per unit) equals the stem radius (0.035) — so the
  silhouette flares continuously from stem into bowl and the joint region
  blends denser, reading as thicker glass. Visual check folds into 7.1

## Workflow follow-up

- Run `openspec validate gameplay-updates --strict` and resolve any warnings before implementation begins.
- Archive the change after the implementation is merged and the specs are synced.

## Verification status

Implementation for sections 1, 3, 4 and 5 is complete and `npm run build` passes
(21 modules, no errors). The in-task "verify" clauses that need a human at the
controls were covered by the 7.1 full play-through, which is **done** — all of
the following checked out:

- Runtime playtest of the max-charge sweep (zone highlight appears and tracks
  the cat, a single maxed swipe clears both lanes, the dim ring refills and
  blocks re-charging) — sections 4.1–4.5.
- Several minutes of play watching for overlapping pattern spawns — 3.1/3.2,
  and Roomba lane reservations leaving a clear lane — 3.3.
- Roomba patrol sweeping its full two-lane span at the raised speed without
  leaving the counter — 3.4.
- Hazard hit zones covering their full lanes — and, for the enlarged cucumber
  and spray bottle, reaching past the lane edge — with no slip-through at lane
  boundaries, while the kept-clear lane stays dodgeable — 4.6, 4.9.
- A maxed sweep striking two items paying the multi-hit bonus on its earned
  points while a single-item sweep pays none, with the bonus popup flashing
  above the cat and tracking its slide — 4.7, 4.8.
- Items/hazards readable at spawn depth and pooled recycling — 5.1.

Section 6.1 (title-screen copy) is implemented: the Slide and Swipe lines now
mention the bottom-corner arrow buttons and the hold-and-release paw button
alongside the keyboard scheme, matching the title-screen spec's "mentions the
on-screen Left/Right and swipe buttons" scenario; the keyboard instructions
remain listed and the Start action is untouched.

The `openspec validate gameplay-updates --strict` warnings (three requirement
texts over 500 characters — "Chargeable paw swipe", "Scoring items and
combos", "In-range hit marker") are resolved by tightening each body below the
limit; the detail they carried is preserved by the existing scenarios under
each requirement.

Section 2 (touch controls) is implemented: markup in index.html, styling in
styles/hud.css (bottom-corner placement, 64px slide targets + round 88px paw
badge for Swipe, `pointer: coarse` gate), and pointer-event bridging in
src/input.js (per-button pointer-id
sets, drag-off rect test for slide holds, window pointerup/cancel sweep, blur
guard). Game.js shows `#touch-controls` on beginRun/restart and hides it on
enterGameOver. Its runtime checks — buttons don't obscure the cat or incoming
items, Left matches ArrowLeft, Right + Swipe charge and slide simultaneously,
drag-off and blur cancel every hold — ride along with the 7.1 play-through.

Section 8 (cat appearance & idle polish) is implemented and builds clean
(21 modules, `✓ built in 568ms`); its visual checks — rounded silhouette,
seam coverage through a full gait cycle, eye domes, tail — ride along with
the 7.1 play-through.

Section 9 (HUD labels & cute font) is implemented; its visual checks —
labels in the cute font, combo row hiding as a unit, lives label placement —
ride along with the 7.1 play-through.

Section 10 (tiled floor in the wall gaps) is implemented in
src/scene/kitchen.js with its palette tunables in src/config.js; its visual
checks — no dark void in either gap, tiles aligned across recycled segments,
floor scrolling with the kitchen — ride along with the 7.1 play-through.

Section 11 (progressive difficulty ramp) is implemented: `CONFIG.scroll` /
`CONFIG.scroll.ramp` / `CONFIG.spawner.ramp` / `CONFIG.hazards` density
tunables, the `scrollSpeed()` helper and per-frame threading in
src/core/Game.js (one speed shared by kitchen, spawner, and cat gait, plus
the speed-coupled interval scale and the score-ramped hazard chance),
`getScore()` in src/game/ScoreSystem.js, and speed arguments in
src/scene/kitchen.js, src/entities/cat.js, and src/game/spawner.js. Its
play-feel checks — speed stepping and cap, constant spawn spacing, growing
hazard density, and the reset-on-restart behaviour — ride along with the 7.1
play-through.

Section 12 (grace band & in-range hit marker) is implemented: `CONFIG.paw`
grace tunables, the shared `inSwingBand()` band test in src/core/Game.js (the
cone ranking, the sweep depth rule, and the marker's target pick all read it),
and src/scene/inRangeIndicator.js; `npm run build` passes. Its play-feel
checks — the glow appearing exactly when a swipe would land, the backward band
catching a just-missed item at base speed and at the speed cap, and the
combo/whiff semantics staying untouched — ride along with the 7.1 play-through.

Section 13 (charge indicator hold threshold) is implemented:
`CONFIG.paw.indicatorDelay` (0.12 s), the `paw.holdT` accumulator (reset in
`beginCharge`, grown in `updatePaw`'s charging branch), and the gated
`chargeShown` flag passed to `chargeIndicator.update` in src/core/Game.js;
`CONFIG.paw.chargeTime` is 0.6 s and `npm run build` passes (22 modules). The
cooldown pips are untouched — they read `maxCooldown` independently of the
`charging` flag, and the max-charge zone can't appear inside the 0.12 s window
anyway (it needs `charge >= 1.0`). Its play-feel checks — a quick tap shows no
ring but still swipes, a deliberate hold shows the ring within ~120 ms and
maxes in ~0.6 s — ride along with the 7.1 play-through.

Section 14 (wine glass visual polish) is implemented: footed base, torus
rim lip, and the nested wine cone in src/entities/items.js plus the new
`CONFIG.colors.items.wine` tunable; the glass material is now DoubleSide
with depthWrite off so the transparent parts blend cleanly. `npm run
build` passes. Its visual check — the glass reads as a stemmed glass at
spawn distance — rides along with the 7.1 play-through. The 14.2 seam fix
extends the stem to y = 0.5875 so it flares into the bowl with no notch at
the joint.

### Post-review refinements (applied after the first pass)

- **4.1 (snappier, more forgiving tap)** — the reach cone no longer dies with the
  strike animation. `CONFIG.paw.hitWindow` (0.24 s) is a dedicated timer that
  outlives `Game.js`'s `SWING_TIME` (now 0.09 s), so a swipe is judged against
  item positions over a forgiving window instead of the one or two frames the paw
  is visibly moving. Two bookkeeping outcomes that need the *final* strike tally
  moved with it into a new `settleSwing()`, called when the cone closes: the
  multi-hit sweep bonus (4.7) and the whiff combo reset (3.4). `releaseSwing`
  settles an outgoing swing before taking over, since a press is not blocked
  during the tail; the hazard-hit and restart cancels drop the window with the
  swing. `HIT_WINDOW` is clamped to at least `SWING_TIME` so the swing-end branch
  can still read `maxSweep` to choose its cooldown. Alongside it: a tap now winds
  the paw back to `TAP_PULLBACK_MIN` (0.4 rad) instead of ~0, so a quick tap
  reads as a swipe rather than a non-event; `cooldown` 0.35 → 0.18 and
  `RECOVERY_RATE` 10 → 16 cut the dead time between swipes (a longer cooldown
  made rapid tapping feel like the game was eating presses, since `beginCharge`
  refuses a press outright while it is live); and `reach` 2.5 → 2.9 with
  `hitboxScale` 1.4 → 1.75 (~79° half-angle, still clamped under a right angle)
  widens the cone so an item a lane off gets caught.

- **4.2** — an ordinary swipe is now strictly single-target: `hitTestCone` picks
  the one item sitting most squarely in the cone (ties broken by proximity) and
  `hitTest` refuses a second strike for the rest of that swing. Two items side
  by side therefore leave one survivor; only the maxed sweep clears both.
- **4.3** — the zone is no longer a translucent rectangle with rails. It is a
  procedural canvas paw print laid flat on the counter, pad at the cat and toes
  marking the far edge of the reach. The silhouette comes from one shared texture
  rather than a stack of circle meshes, so overlapping toes don't double-blend
  into visible seams. Drawn in normal blending (additive amber washed out against
  the pale counter), tinted `PAW_COLOR`, and it breathes with the charge pulse.
  The print is drawn **once per swept lane**, centred on each lane and sized to
  `PAW_LANE_FILL` of its width, so a cat standing between lanes can see which two
  it will clear instead of reading one wide blob straddling both.
- **4.4** — the max-charge cooldown does not refuse presses. `beginCharge` only
  gates on the standard cooldown / swing, and `updatePaw` caps the bar at
  `CONFIG.paw.chargeLockCap` (0.8) while `maxCooldown` is live, so a tap still
  swipes normally and only the maxed sweep stays locked. The cap lifts the moment
  the cooldown expires, so a hold spanning the expiry still tops out. The
  rejected-press red flash is gone with it — nothing is rejected any more — and
  the cooldown widget now keeps refilling while the player charges, since gating
  it on `!charging` fired the "paw is free again" pop at the instant of the press.
- **4.5** — the cooldown moved off the charge ring onto its own group at a fixed
  scale: a ring of twelve soft bean pips that refill one at a time, each filling
  pip swelling into place, a throbbing white-hot head marking progress, and a
  paw-print pop that bursts out of the ring when the paw comes back online.
- **Legibility pass on both silhouettes** — the original bubblegum pink sat too
  close to the pale counter in luminance to read. `PAW_COLOR`/`COOL_PIP` are now
  hot pink, and both the paw and the bean carry a deep-plum border baked into
  their canvas texture. Baking it there rather than adding outline geometry costs
  nothing per frame and survives tinting, since multiplying a dark outline by the
  material colour keeps it dark.

- **12.2 (single-target ring)** — the in-range marker now rings exactly the one
  item a normal swipe would strike, not every item sitting in the band. The cone
  ranking moved out of `hitTestCone` into `pickConeTarget(items, cone)`, and
  `update()` feeds `bandItems` with only that winner, so with the cat in the
  middle lane a side-lane sibling never glows, and the side-lane cat rings its
  own lane's best candidate. `hitTestCone` is a thin wrapper over
  `pickConeTarget` + `strike()`, so the marker and the hit test can never
  disagree; grace candidates still carry `facing: -1`, so the forward-cone
  winner takes precedence. The spec's "In-range hit marker" requirement is
  reworded to match, including a new "only the preferred target is marked"
  scenario.
- **12.2 (paw-print marker)** — the marker's ring texture is replaced by
  chargeIndicator.js's shared white paw texture (now exported from that module),
  tinted the same hot pink as the max-charge zone's print so the paw reads
  consistently everywhere, and the quad shrinks 1.6 → 1.2 so the print keeps
  the ring's ~1.06-world-unit footprint hugging the item's base. The spec's
  requirement is shape-agnostic ("visible in-range indicator"), so no spec
  wording change is needed.
- **5.1 (smaller plate)** — the plate gets a per-type visual override
  (`CONFIG.visuals.itemScaleByType.plate = 1.05` vs the shared 1.35, applied
  through a new `itemScaleFor` in `src/entities/items.js` mirroring hazards'
  `hazardScaleFor`) so its rim no longer fully covers the in-range paw-print
  marker laid beneath it — the print now peeks out around the plate. Hit
  testing is lane/cone-based (`CONFIG.paw`), not mesh-based, so the plate's
  hitbox is unchanged. The override stays above 1.0 so the plate's top face
  (0.07 × scale) remains above the marker's `MARKER_Y` (0.07), keeping the
  print reading as *under* the plate rather than drawing through it. The
   spec delta picks this up: "Scoring items and combos" now allows per-type
   scale overrides, and "In-range hit marker" gains a scenario locking in
   that the marker stays visible beneath a wide item.