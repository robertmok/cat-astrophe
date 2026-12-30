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
    baseSpeed: 6.0, // counter-world units per second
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
    seedSpacing: 15, // z-gap between items pre-placed at boot
    // --- Non-overlapping spawn placement (game-improvements task 3.x) ---
    // Minimum center-to-center separation for a new spawn: exceeds the largest
    // item/hazard extents (roomba 0.4 half + plate/mug radius + margin) so two
    // records never intersect at spawn time.
    clearanceX: 1.2,
    clearanceZ: 4.0,
    overlapRetries: 8, // bounded lane re-picks before the max-separation fallback
  },

  // --- Cat lateral movement (task 2.x) ---
  movement: {
    slideSpeed: 8.0, // max lateral speed while holding Left/Right
    accel: 40.0, // eased acceleration toward slideSpeed
    decel: 30.0, // eased deceleration when released
  },

  // --- Chargeable paw swipe (task 2.x) ---
  paw: {
    chargeTime: 1.0, // seconds of holding Space for a full charge
    cooldown: 0.35, // seconds after a swing before re-charging
    reach: 2.5, // swipe reach in front of the cat
    reachAngle: Math.PI / 4, // half-angle of the reach cone
    impulse: 6.0, // lateral velocity imparted to a struck item (task 2.5)
    pop: 4.0, // upward velocity imparted to a struck item (task 2.5)
    spin: 12.0, // angular velocity imparted to a struck item, rad/s (task 2.5)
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
    roomba: {
      patrolSpeed: 1.4, // lateral speed in world units per second
      patrolRange: 0.9, // half-width of the side-to-side patrol; the centre is shifted inward at spawn so the window stays inside the counter
    },
    // --- Hazard collision (tasks 4.3–4.4) ---
    lives: 3, // hits the player can take before the run ends
    invulnTime: 1.5, // seconds of post-hit invulnerability
    blinkInterval: 0.1, // seconds between invulnerability blink toggles
    launchHeight: 5.2, // hazard knock-away apex; matches kitchen.fanHeight
    launchSpin: 12, // radians per second imparted to a struck hazard
    // Half-extents used for the hazard-vs-cat AABB test (x/z are symmetric).
    extents: {
      cucumber: 0.25,
      sprayBottle: 0.25,
      roomba: 0.4,
    },
    // --- Cat spiral launch (tasks 4.3 / 5.1) ---
    spiral: {
      duration: 1.4, // seconds for the full up-and-back spiral arc
      apexHeight: 5.2, // matches kitchen.fanHeight — the cat spirals up to the fan
      turns: 2.5, // full revolutions during the arc
      radius: 0.8, // horizontal spiral radius at the apex, shrinking to 0 on landing
    },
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
    },
    items: {
      mug: 0xcf4a4a, // warm red ceramic
      wineGlass: 0x8f5bbd, // purple glass
      plate: 0x6fa8dc, // soft blue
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
  },

  // --- Persistence ---
  storageKey: 'cat-astrophe-high-score',
};