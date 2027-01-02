// Central tunables for Cat-astrophe: Kitchen Chaos.
// All distances are world units, times are in seconds, angles in radians
// unless a name says otherwise. Adjust here, not in gameplay modules.

export const CONFIG = {
  // --- Kitchen counter / lanes ---
  counter: {
    halfWidth: 3.0, // counter edges the cat is clamped between
  },
  lanes: {
    count: 3, // logical lanes for item/hazard spawning
  },

  // --- Endless scroll (task 1.5) ---
  scroll: {
    baseSpeed: 7.5, // counter-world units per second
    // --- Progressive speed ramp (gameplay-updates task 11.1) ---
    // Score-driven escalation: scroll speed = baseSpeed +
    // floor(score / stepScore) * stepSize, capped at maxSpeed. Steps (not a
    // continuous ramp) keep the escalation readable and the tunables obvious.
    // 250-point steps of +0.6 u/s reach the 19.5 cap (2.6× base) at 5,000
    // points. The cap keeps the run playable: the spawner's interval shrinks
    // with speed (spawner.ramp) so item *spacing* stays roughly constant —
    // without it, faster scrolling would only stretch spacing instead of
    // raising the challenge. Hazard density also scales via
    // hazards.spawnChanceRamp. The ramp lives in Game.js (`scrollSpeed`) and
    // flows through the kitchen scroll, the spawner, and the cat's gait.
    ramp: {
      stepScore: 250, // points needed per speed step
      stepSize: 0.6, // world units/s added per step
      maxSpeed: 19.5, // ceiling (2.6× base) reached at 5,000 points
    },
    segmentLength: 16, // length of one recyclable kitchen segment
    segmentCount: 6, // segments kept alive; covers +L behind to -(count-2)*L ahead
    // Segment centres past this +z wrap around. Must exceed the camera's z
    // (cat z 2 + camera.offset.z 7.5 = 9.5) plus half a segment length (8),
    // i.e. > 17.5, so a segment is fully behind the camera before it
    // teleports — otherwise its near edge pops at the screen edge.
    recycleMargin: 20,
  },

  // --- Item spawning (task 3.2) ---
  spawner: {
    spawnZ: -60, // items appear this far ahead (-z is "in front of the cat")
    despawnZ: 12, // items past this +z (behind the camera) are culled
    intervalMin: 0.8, // min seconds between spawns (rate limiting)
    intervalMax: 1.6, // max seconds between spawns
    // --- Speed-coupled spawn rate (gameplay-updates task 11.1) ---
    // The interval is scaled by baseSpeed / currentSpeed, so item spacing on
    // the counter stays constant as the speed ramp steps up and the challenge
    // comes from reaction time instead of stretched-out rows. `floor` (0.3)
    // is a safety clamp: with the current cap the smallest scale is
    // 7.5 / 19.5 ≈ 0.385, so it only binds if `maxSpeed` is raised or the
    // cap removed — then intervals stop shrinking instead of collapsing.
    ramp: { floor: 0.3 },
    seedSpacing: 15, // z-gap between items pre-placed at boot
    // --- Multi-lane spawn patterns (gameplay-updates task 3.2) ---
    // One spawn tick places a pattern of 1–3 items into distinct lanes.
    // maxItems must stay <= lanes.count, otherwise the pattern would need to
    // double up on a lane (spawner clamps the pick regardless).
    pattern: { minItems: 1, maxItems: 3 },
    // --- Non-overlapping spawn placement (game-improvements task 3.x) ---
    // Minimum center-to-center separation for a new spawn: exceeds the largest
    // item/hazard extents (roomba 0.4 half + plate/mug radius + margin) so two
    // records never intersect at spawn time. findSpawnX sweeps every lane in
    // turn and picks at random among the lanes that clear both values; if every
    // lane is blocked the best-separated lane wins.
    clearanceX: 1.2,
    clearanceZ: 4.0,
  },

  // --- Cat lateral movement (task 2.x) ---
  movement: {
    slideSpeed: 8.0, // max lateral speed while holding Left/Right
    accel: 40.0, // eased acceleration toward slideSpeed
    decel: 30.0, // eased deceleration when released
  },

  // --- Chargeable paw swipe (task 2.x) ---
  paw: {
    chargeTime: 0.6, // seconds of holding Space for a full charge (gameplay-updates task 13.2: 1.0 → 0.6, a maxed sweep is a snappier hold)
    // indicatorDelay: seconds the swipe input must be held before the charge
    // ring appears (gameplay-updates task 13.1). Display-only: charging starts
    // on the press, so a quick tap still swipes — it just never flashes the
    // indicator. Kept well below chargeTime so deliberate holds are unaffected.
    indicatorDelay: 0.12,
    // Dead time between the strike animation ending and the paw being
    // chargeable again. Deliberately short: a longer gap makes quick tapping
    // feel like the game is eating presses, because `beginCharge` refuses a
    // press outright while the cooldown is live.
    cooldown: 0.18,
    reach: 2.9, // swipe reach in front of the cat
    reachAngle: Math.PI / 4, // half-angle of the reach cone
    impulse: 6.0, // lateral velocity imparted to a struck item (task 2.5)
    pop: 4.0, // upward velocity imparted to a struck item (task 2.5)
    spin: 12.0, // angular velocity imparted to a struck item, rad/s (task 2.5)
    // hitWindow: seconds after release the reach cone stays live for the hit
    // test. It deliberately outlives the strike animation (Game.js SWING_TIME)
    // so a swipe is judged against item positions over a forgiving window
    // instead of a single frame — the paw holds its follow-through pose while
    // the cone is still hunting, and the swing's bookkeeping (multi-hit bonus,
    // whiff combo reset) settles when the window closes.
    hitWindow: 0.24,
    // --- Enlarged hitbox + max-charge sweep (gameplay-updates task 4.x) ---
    // hitboxScale multiplies the reach cone's lateral tolerance so near-miss
    // items sitting at the visual cone edge are still struck by every swipe.
    // 1.75 opens the cone to ~79° of half-angle, which is what lets an item
    // one lane off get caught; Game.js still clamps it under a right angle.
    hitboxScale: 1.75,
    // maxCharge: normalized charge value (0..1, see updatePaw) at which a
    // swipe counts as maxed. Releasing at or above it performs the multi-hit
    // sweep instead of the single-target cone swipe. With chargeTime 0.6 a
    // maxed swipe means a full-length hold.
    maxCharge: 1.0,
    // zoneLanes: width in lanes of the max-charge sweep's highlight zone,
    // centred on the cat (clamped to the counter).
    zoneLanes: 2,
    // maxChargeCooldown: the longer, dedicated cooldown a maxed sweep triggers
    // in place of `cooldown`. It deliberately does NOT block charging — a tap
    // or a short swipe still works while it runs (see `chargeLockCap`).
    maxChargeCooldown: 1.6,
    // chargeLockCap: the ceiling the charge bar climbs to while
    // maxChargeCooldown is running. Held below `maxCharge` so a hold cannot
    // reach the maxed threshold and hand out a free sweep; releasing from the
    // ceiling is an ordinary single-target swipe. The ceiling lifts the moment
    // the cooldown expires, so a hold spanning the expiry still tops out.
    chargeLockCap: 0.8,
    // --- Grace band behind the cat (gameplay-updates task 12.x) ---
    // The reach cone only opens forward, so an item is hittable for just as
    // long as it takes to cross `reach` — about 0.39 s at base speed 7.5,
    // about 0.15 s at the 19.5 cap. This shallow band behind the group origin
    // extends the hittable window backward: an item that has just slipped past
    // still counts until it leaves the band. `graceReach` is the depth behind
    // the cat; `graceHalfWidth` keeps the band narrow laterally so it reads as
    // "just missed" rather than "the whole counter behind me" (a touch wider
    // than half a lane, so items at the lane edge still count). Both the hit
    // tests and the in-range marker read these through the one cone
    // descriptor, so the glow can never promise a hit the swipe wouldn't land.
    graceReach: 1.2,
    graceHalfWidth: 1.2,
  },

  // --- Camera (task 1.2) ---
  camera: {
    fov: 60,
    near: 0.1,
    far: 200,
    offset: { x: 0, y: 5.0, z: 7.5 }, // behind/above the cat
    followDamping: 6.0, // exponential damping factor for horizontal follow
    lookAhead: { x: 0, y: 0.5, z: -4 }, // look target relative to camera
  },

  // Audio (add-sound-effects task 1.1) — the single tunables home for sound:
  // event → plinkfx sound name (all verified members of plinkfx's `Name`
  // union, kebab-case), per-event volumes, master volume, and the per-event
  // retrigger guard that keeps dense max-charge sweeps from stacking.
  // src/audio.js is the only module that reads this / imports plinkfx.
  audio: {
    masterVolume: 0.9, // scales every per-event volume at play time
    storageKey: 'cat-astrophe-muted', // localStorage key for the mute flag
    retriggerGuardMs: 60, // drops same-event replays inside this window
    events: {
      runStart: { sound: 'round-start', volume: 0.9 },
      swipe: { sound: 'swing', volume: 0.7 },
      swipeMax: { sound: 'jump-soft', volume: 0.8 },
      whiff: { sound: 'whoosh', volume: 0.5 },
      hit: { sound: 'glass-break', volume: 0.8 },
      sweepBonus: { sound: 'puzzle-solved', volume: 0.8 },
      hazardHit: { sound: 'cat-meow', volume: 0.9 },
      powerupStar: { sound: 'invincible', volume: 0.8 },
      powerupLife: { sound: 'heart', volume: 0.8 },
      gameOver: { sound: 'game-over', volume: 0.9 },
      newHighScore: { sound: 'highscore', volume: 0.9 },
      uiClick: { sound: 'click-soft', volume: 0.6 },
    },
  },

  // --- Kitchen set dressing (task 1.3) ---
  kitchen: {
    ceilingHeight: 6.0,
    fanHeight: 5.2, // spinning ceiling fan hub height
    fanSpeed: 4.0, // radians per second
    // Side walls (game-improvements task 2.x): clear air between each counter
    // edge and the wall's inner face. This gap reads as the floor between the
    // counter and each wall, so it stays comfortably wide. The overhead
    // cabinets hang flush against the wall's inner face (see createCabinets).
    wallGap: 2.5,
    wallThickness: 0.3,
  },

  // --- Hazard spawning (task 4.1) ---
  hazards: {
    types: ['cucumber', 'sprayBottle', 'roomba'],
    spawnChance: 0.35, // chance a spawn tick also releases a hazard
    // Hazard density ramp (gameplay-updates task 11.1): the effective chance
    // is spawnChance + (maxChance - spawnChance) * min(1, score /
    // spawnChanceRampScore), so hazards go from 35% to 55% of ticks by 10,000
    // points. Applied in Game.js's spawnHazard hook, which owns the score read.
    spawnChanceRampScore: 10000, // score at which the chance reaches its max
    maxSpawnChance: 0.55,
    roomba: {
      // Lateral speed in world units per second. The patrol span itself is
      // derived from the two lanes the Roomba occupies at spawn (see
      // createRoomba in entities/hazards.js), so there is no range tunable.
      patrolSpeed: 2.8,
    },
    // --- Hazard collision (tasks 4.3–4.4) ---
    lives: 3, // hits the player can take before the run ends
    invulnTime: 1.5, // seconds of post-hit invulnerability
    blinkInterval: 0.1, // seconds between invulnerability blink toggles
    launchHeight: 5.2, // hazard knock-away apex; matches kitchen.fanHeight
    launchSpin: 12, // radians per second imparted to a struck hazard
    // Half-extents used for the hazard-vs-cat AABB test (x/z are symmetric).
    // The cucumber and spray bottle are deliberately wider than their meshes:
    // lanes are 2.0 units wide, so at mesh-sized extents (0.42 + catHalfWidth
    // 0.6 ≈ 1.0) the hit zone stops at the lane edge and a cat standing just
    // past a boundary slips through. At 0.7 the zone (1.3) reaches 0.3 into
    // the neighbour lane, catching boundary-sitters while a cat centred in an
    // unoccupied lane (2.0 from the hazard) stays safe. The roomba keeps its
    // mesh-matched extent — it patrols two lanes and is already the widest.
    extents: {
      cucumber: 0.7,
      sprayBottle: 0.7,
      roomba: 0.4,
    },
    // Cat half-width for the lateral side of the same AABB test. Deliberately
    // wider than the cat's ~0.4-wide body mesh: lanes are 2.0 units wide, so
    // with a 0.4 cat half-width a hazard's hit zone (0.4 + 0.4 = 0.8) leaves a
    // slip-through gap at every lane boundary. At 0.6 the zone (1.0+) reaches
    // the lane edge, so a hazard covers its whole lane — while standing mid-way
    // in the kept-clear lane (2.0 from any hazard centre) stays safe.
    catHalfWidth: 0.6,
    // --- Cat spiral launch (tasks 4.3 / 5.1) ---
    spiral: {
      duration: 1.4, // seconds for the full up-and-back spiral arc
      apexHeight: 5.2, // matches kitchen.fanHeight — the cat spirals up to the fan
      turns: 2.5, // full revolutions during the arc
      radius: 0.8, // horizontal spiral radius at the apex, shrinking to 0 on landing
    },
  },

  // --- Powerups (powerup-items task 1.3) ---
  powerups: {
    types: ['invulnerability', 'lifeUp'], // pickup kinds (powerup-items task 1.1)
    spawnChance: 0.05, // chance a spawn tick also releases a powerup
    invulnTime: 6, // seconds of rainbow invulnerability from the star
    maxLives: 3, // life-up clamps here — the HUD shows three yarn balls
    // Sine bounce (task 2.5): pickups hover and bounce so they read as
    // collectibles rather than counter clutter.
    hover: 0.25, // base height above the counter
    bounceAmplitude: 0.2, // world units of bounce
    bouncePeriod: 0.5, // seconds per bounce cycle
    spin: 2.2, // radians per second of idle rotation
    // Collection effects (tasks 4.x / 5.x)
    hueCycle: 2, // seconds for the rainbow coat to sweep one full hue
    particleCount: 24, // instanced particles per collection burst
    particleLife: 0.5, // seconds a burst lives before removal
    particleSpeed: 3.2, // launch speed of the fountain burst
    // Forgiving pickup AABB (half-extent): powerups are a treat, not a trap —
    // slightly larger than the hazard extents so grazing one still collects.
    extents: 0.55,
  },

  // --- Performance (task 7.2) ---
  perf: {
    // Directional-light shadow map resolution. 2048² was crisp but expensive
    // on integrated GPUs; 1024² keeps soft PCF shadows cheap at this scene
    // scale (counter ~6 units wide, shadow camera spans 24).
    shadowMapSize: 1024,
  },

  // --- Palette ---
  colors: {
    background: 0x2b2119,
    counter: 0xd9d2c5,
    cat: {
      fur: 0xf59e42,
      darkFur: 0xc97a2b,
      eye: 0x2b2119,
      // Face + "socks" detail. Kept out of the hit-flash swap in cat.js: the
      // blink only whitens fur/darkFur, so the cream muzzle and pink nose stay
      // put while the coat flashes — the cat reads as blinking, not melting.
      muzzle: 0xfff3e2,   // cream snout, paw tips, tail tip
      nose: 0xe5738a,     // pink nose + blush
      innerEar: 0xf2a6b5, // soft pink ear insides
      whisker: 0xffffff,  // pops against the dark background
    },
    items: {
      mug: 0xcf4a4a, // warm red ceramic
      wineGlass: 0x8f5bbd, // purple glass
      wine: 0x8e1f47, // deep wine red poured in the glass (task 14.1)
      plate: 0x6fa8dc, // soft blue
      // Powerups (powerup-items task 1.3): emissive tints so the pickups glow
      // against the warm kitchen light without needing their own light sources.
      invulnerability: 0xffd54a, // star gold
      lifeUp: 0xff5b8a, // heart pink
    },
    hazards: {
      cucumber: 0x7cb342, // garden green
      sprayBottle: 0x26a69a, // teal plastic body
      roomba: 0x4a4a4a, // charcoal disc
    },
    // Side walls + cabinet detail (game-improvements task 2.x)
    kitchen: {
      wall: 0xe8dcc8, // warm cream plaster
      cabinetDoor: 0x5f4632, // recessed door panels, darker than the cabinet body
      cabinetHandle: 0xc9a24b, // brass pull handles
      // Checkered tile floor filling the wall gaps (gameplay-updates task 10.1)
      floorTileA: 0xd98a63, // warm terracotta
      floorTileB: 0xf4e6cf, // soft cream
      floorGrout: 0xc9bda6, // warm greige grout lines
    },
    ambientLight: 0xfff2e0,
    sunLight: 0xfff0dd,
  },

  // --- Knock-off item physics (task 3.3) ---
  physics: {
    gravity: 18.0, // m/s² pulling whacked items down off the counter
    floorY: -6.0, // below this Y the item has fallen past the counter and despawns
    outOfBoundsX: 10.0, // |x| beyond this means it left the play field sideways
  },

  // --- Scoring (task 3.4) ---
  scoring: {
    basePoints: { mug: 100, wineGlass: 150, plate: 75 },
    comboMax: 10, // combo multiplier cap
    // Fraction of a sweep's earned points paid as a lump bonus when one
    // max-charge sweep strikes two or more items (gameplay-updates task 4.7).
    // A sweep landing a single item earns no bonus; the per-hit combo path is
    // unchanged — the bonus is paid once, at swing end, on top of the strikes.
    sweepMultiHitBonus: 0.5,
  },

  // --- Visual scale (gameplay-updates task 5.1) ---
  // Applied to the pooled Groups in entities/items.js and entities/hazards.js
  // so scoring items and hazards read clearly from the spawn depth. Geometry
  // and materials stay shared; hit testing is lane-based, not mesh-based.
  visuals: {
    itemScale: 1.35,
    // Per-type overrides. The plate is a flat, wide disc: at the shared scale
    // its rim (~0.57 radius) fully covers the in-range paw-print marker
    // (~0.53 radius) laid beneath it, so it gets a smaller override and the
    // print peeks out around the plate. Hit testing is lane/cone-based
    // (CONFIG.paw), not mesh-based, so the plate's hitbox is unchanged. Keep
    // the override above 1.0 so the plate's top face (0.07 × scale) stays
    // above the marker's MARKER_Y (0.07) — the print then reads as *under*
    // the plate instead of drawing through it (1.05 puts the top at ~0.074).
    itemScaleByType: {
      plate: 1.05,
    },
    hazardScale: 1.15,
    // Per-type overrides. The cucumber and spray bottle are slim props that
    // read as specks at the spawn depth, so they get a bigger bump than the
    // chunky two-lane roomba, which is already the widest hazard on the
    // counter. The bump also grew (task 4.9) to match their widened hit
    // extents. Types missing here fall back to `hazardScale`.
    hazardScaleByType: {
      cucumber: 2.3,
      sprayBottle: 2.2,
      roomba: 1.15,
    },
  },

  // --- Persistence ---
  storageKey: 'cat-astrophe-high-score',
};