import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Kitchen set (task 1.3).
 *
 * Everything is procedural: primitives + canvas-generated textures, no asset
 * files. The set is intentionally built as a single repeating "segment" so that
 * task 1.5 can clone it and recycle segments for the endless scroll.
 *
 * createKitchen(scene) -> { update(dt) }
 */

/**
 * 512x512 canvas texture that reads as marble: warm base, soft grey veins
 * drawn with bezier curves, then granite specks on top.
 */
function createMarbleTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base slab colour, tinted toward the palette counter tone.
  ctx.fillStyle = '#f2f0ea';
  ctx.fillRect(0, 0, size, size);

  // Veins.
  ctx.strokeStyle = 'rgba(150, 150, 160, 0.35)';
  for (let i = 0; i < 12; i += 1) {
    ctx.lineWidth = 0.6 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.random() * size, Math.random() * size);
    ctx.bezierCurveTo(
      Math.random() * size,
      Math.random() * size,
      Math.random() * size,
      Math.random() * size,
      Math.random() * size,
      Math.random() * size,
    );
    ctx.stroke();
  }

  // Granite specks.
  for (let i = 0; i < 4000; i += 1) {
    const shade = 120 + Math.floor(Math.random() * 100);
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade + 8}, 0.18)`;
    ctx.fillRect(
      Math.random() * size,
      Math.random() * size,
      1 + Math.random() * 1.5,
      1 + Math.random() * 1.5,
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // One tile repeat every ~4 world units so the pattern is not stretched.
  texture.repeat.set(1, CONFIG.scroll.segmentLength / 4);
  return texture;
}

/**
 * One counter segment: a marble slab whose top face sits exactly at y = 0
 * (the plane the cat stands on), a cabinet base underneath, and tiled
 * backsplashes lining the side walls. Spans CONFIG.scroll.segmentLength along
 * z, centred on the origin, so clones tile seamlessly end to end.
 */
function createCounter() {
  const { halfWidth } = CONFIG.counter;
  const { wallGap } = CONFIG.kitchen;
  const length = CONFIG.scroll.segmentLength;
  const group = new THREE.Group();
  group.name = 'counter';

  const marble = new THREE.MeshStandardMaterial({
    map: createMarbleTexture(),
    roughness: 0.45,
    metalness: 0.05,
  });

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2, 0.5, length),
    marble,
  );
  slab.position.y = -0.25; // top surface at y = 0
  slab.receiveShadow = true;
  group.add(slab);

  const cabinetBase = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 2, 2.0, length),
    new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.7 }),
  );
  cabinetBase.position.y = -1.5;
  cabinetBase.receiveShadow = true;
  group.add(cabinetBase);

  // Backsplash tiles lining the side walls' inner faces. The cat can only
  // move along the counter and never enters the gap beside it, so tiles
  // floating in that gap read as clutter; mounted on the wall they read as
  // a tiled wainscot band.
  const tileGeometry = new THREE.BoxGeometry(0.94, 0.94, 0.08);
  const tileMaterial = new THREE.MeshStandardMaterial({
    color: 0xe8e2d6,
    roughness: 0.3,
  });
  const columns = Math.ceil(length / 1.0);
  const rows = Math.ceil(2.0 / 1.0);
  const wallFaceX = halfWidth + wallGap; // inner face of the side walls

  for (const side of [-1, 1]) {
    for (let col = 0; col < columns; col += 1) {
      for (let row = 0; row < rows; row += 1) {
        const tile = new THREE.Mesh(tileGeometry, tileMaterial);
        tile.rotation.y = (side * Math.PI) / 2;
        tile.position.set(
          side * (wallFaceX - 0.04), // proud of the wall by half the tile depth
          0.5 + row * 1.0,
          -length / 2 + col * 1.0 + 0.5,
        );
        tile.receiveShadow = true;
        group.add(tile);
      }
    }
  }

  return group;
}

/**
 * 256x256 canvas texture for the gap floor: a 2x2 checkered tile pattern
 * (gameplay-updates task 10.1) — terracotta and cream tiles with grout lines,
 * plus a light per-tile brightness jitter and faint specks so the floor reads
 * as real ceramic instead of flat CG. The checker has period one cell per UV
 * axis, so it wraps seamlessly at any repeat count.
 */
function createFloorTexture() {
  const size = 256;
  const cell = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const { floorTileA, floorTileB, floorGrout } = CONFIG.colors.kitchen;
  const cssHex = (n) => `#${n.toString(16).padStart(6, '0')}`;

  // Grout base showing through between the tiles.
  ctx.fillStyle = cssHex(floorGrout);
  ctx.fillRect(0, 0, size, size);

  const tileColors = [cssHex(floorTileA), cssHex(floorTileB)];
  const inset = 5; // grout line half-width in px
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      // Checker alternation; phase is consistent across canvas wraps.
      ctx.fillStyle = tileColors[(row + col) % 2];
      ctx.fillRect(
        col * cell + inset,
        row * cell + inset,
        cell - inset * 2,
        cell - inset * 2,
      );
      // Slight per-tile lightening so adjacent tiles don't read as one blob.
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.03 + Math.random() * 0.06).toFixed(3)})`;
      ctx.fillRect(
        col * cell + inset,
        row * cell + inset,
        cell - inset * 2,
        cell - inset * 2,
      );
    }
  }

  // Faint warm specks over everything for ceramic grain.
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(120, 90, 60, ${(0.03 + Math.random() * 0.05).toFixed(3)})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Checkered tile floor for the gaps between each counter edge and its side
 * wall (gameplay-updates task 10.1). Before this the gaps were open air: the
 * dark scene background showed through and read as black voids beside the
 * counter. One slab per segment spans the full corridor width (the side
 * walls' outer faces) with its top just below the cabinet-base bottom (-2.5)
 * so the two are never coplanar — no z-fighting where they overlap.
 */
function createFloor() {
  const { halfWidth } = CONFIG.counter;
  const { wallGap, wallThickness } = CONFIG.kitchen;
  const length = CONFIG.scroll.segmentLength;
  const group = new THREE.Group();
  group.name = 'floor';

  const width = (halfWidth + wallGap + wallThickness) * 2; // full corridor width
  const thickness = 0.3;
  const topY = -2.55; // 0.05 below the cabinet-base bottom: clean, no z-fight

  const texture = createFloorTexture();
  // Each canvas covers a 2x2 world-unit patch (two checker cells per axis).
  // The z repeat is a whole number of cells per segment (segmentLength is a
  // multiple of 2), so recycled segments butt up with tiles in alignment.
  texture.repeat.set(width / 2, length / 2);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width, thickness, length),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }),
  );
  floor.position.y = topY - thickness / 2;
  floor.receiveShadow = true;
  group.add(floor);

  return group;
}

/**
 * Side walls (game-improvements task 2.2): one box per side spanning the full
 * segment length, from below the counter base up to the ceiling. The inner
 * face sits at ±(halfWidth + wallGap), leaving visible air between each wall
 * and the counter edge; the gap also clears the overhead cabinets' outer face
 * so nothing intersects.
 */
function createWalls() {
  const { halfWidth } = CONFIG.counter;
  const { ceilingHeight, wallGap, wallThickness } = CONFIG.kitchen;
  const length = CONFIG.scroll.segmentLength;
  const group = new THREE.Group();
  group.name = 'walls';

  // Span from y = -3 (below the cabinet base at -2.5) to the ceiling.
  const wallHeight = ceilingHeight + 3;
  const geometry = new THREE.BoxGeometry(wallThickness, wallHeight, length);
  const material = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.kitchen.wall,
    roughness: 0.9,
  });

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(geometry, material);
    wall.position.set(
      side * (halfWidth + wallGap + wallThickness / 2),
      ceilingHeight - wallHeight / 2,
      0,
    );
    wall.receiveShadow = true;
    group.add(wall);
  }

  return group;
}

/**
 * Wall cabinets running along both sides of one segment, hung near the
 * ceiling, with recessed door panels and brass pull handles (game-improvements
 * task 2.3). The body stays exactly `segmentLength` long and origin-centred so
 * clones tile seamlessly; doors are distributed evenly within that span.
 */
function createCabinets() {
  const { halfWidth } = CONFIG.counter;
  const { ceilingHeight, wallGap } = CONFIG.kitchen;
  const length = CONFIG.scroll.segmentLength;
  const group = new THREE.Group();
  group.name = 'cabinets';

  const material = new THREE.MeshStandardMaterial({
    color: 0x7a5c42,
    roughness: 0.65,
  });
  const geometry = new THREE.BoxGeometry(0.8, 1.4, length);

  // Door detail (task 2.3). The darker panels sit proud of the cabinet face
  // with gaps between them, reading as framed doors; handles are small brass
  // bars near each door's inner edge. All geometry is shared across doors and
  // across clones (Object3D.clone reuses geometry/material).
  const doorMaterial = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.kitchen.cabinetDoor,
    roughness: 0.6,
  });
  const handleMaterial = new THREE.MeshStandardMaterial({
    color: CONFIG.colors.kitchen.cabinetHandle,
    roughness: 0.35,
    metalness: 0.6,
  });
  const doorSpacing = 2.0;
  const doorCount = Math.round(length / doorSpacing);
  const doorGeometry = new THREE.BoxGeometry(0.04, 1.1, doorSpacing - 0.3);
  const handleGeometry = new THREE.BoxGeometry(0.05, 0.28, 0.05);

  for (const side of [-1, 1]) {
    const cabinet = new THREE.Mesh(geometry, material);
    cabinet.position.set(
      side * (halfWidth + wallGap - 0.4), // outer face flush with the wall
      ceilingHeight - 1.4 - 0.6,
      0,
    );
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    group.add(cabinet);

    // Inner face of the cabinet (the side facing the counter).
    const faceX = side * (halfWidth + wallGap - 0.8);
    for (let i = 0; i < doorCount; i += 1) {
      // Evenly spaced along z, centred on the origin like the body.
      const doorZ = -length / 2 + doorSpacing * (i + 0.5);

      const door = new THREE.Mesh(doorGeometry, doorMaterial);
      door.position.set(faceX + side * 0.02, cabinet.position.y, doorZ);
      door.castShadow = true;
      group.add(door);

      const handle = new THREE.Mesh(handleGeometry, handleMaterial);
      handle.position.set(
        faceX + side * 0.06,
        cabinet.position.y,
        doorZ + (doorSpacing - 0.3) / 2 - 0.18,
      );
      handle.castShadow = true;
      group.add(handle);
    }
  }

  return group;
}

/**
 * End-cap wall (seam cover for the recycled walls/cabinets).
 *
 * The wall and cabinet segments recycle when they pass the camera, so for a
 * end of the track is an open cut edge. This static slab closes off the
 * corridor just behind the track's farthest reach, so the track always
 * ends against a finished wall instead of an open edge. It spans the full
 * corridor width (the side walls' outer faces) and the full wall height,
 */
function createEndWall() {
  const { halfWidth } = CONFIG.counter;
  const { ceilingHeight, wallGap, wallThickness } = CONFIG.kitchen;
  const { segmentLength, segmentCount, recycleMargin } = CONFIG.scroll;
  const group = new THREE.Group();
  group.name = 'endWall';

  // Centre of the slab: just behind the track's farthest reach. A wrapped
  // segment lands at recycleMargin - trackLength and extends half a segment
  // beyond that, so the track's far end never gets past
  // recycleMargin - trackLength - segmentLength / 2.
  const trackLength = segmentLength * segmentCount;
  const z = recycleMargin - trackLength - segmentLength / 2 - 1;

  const wallHeight = ceilingHeight + 3; // matches createWalls' span
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(
      (halfWidth + wallGap + wallThickness) * 2, // full corridor width, outer wall faces
      wallHeight,
      wallThickness,
    ),
    new THREE.MeshStandardMaterial({
      color: CONFIG.colors.kitchen.wall,
      roughness: 0.9,
    }),
  );
  wall.position.set(0, ceilingHeight - wallHeight / 2, z);
  wall.receiveShadow = true;
  group.add(wall);

  return group;
}

/**
 * Ceiling fan. Returns the group plus an update hook so the blades can be spun
 * from the main loop once real delta time exists (task 5.1).
 */
function createCeilingFan() {
  const group = new THREE.Group();
  group.name = 'ceilingFan';

  const metal = new THREE.MeshStandardMaterial({
    color: 0x8a8f96,
    roughness: 0.4,
    metalness: 0.6,
  });

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), metal);
  rod.position.y = 0.4;
  rod.castShadow = true;
  group.add(rod);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.25, 16), metal);
  hub.castShadow = true;
  group.add(hub);

  // Blades live in their own group so rotation.y only spins the blades. The
  // name lets cloned segments be re-found via traverse after cloning.
  const blades = new THREE.Group();
  blades.name = 'fanBlades';
  const bladeGeometry = new THREE.ConeGeometry(0.28, 2.0, 3);
  // Lay the cone flat along +X, then push it out from the hub.
  bladeGeometry.rotateZ(-Math.PI / 2);
  bladeGeometry.translate(1.3, 0, 0);
  const bladeMaterial = new THREE.MeshStandardMaterial({
    color: 0x9a7b5f,
    roughness: 0.8,
  });

  for (let i = 0; i < 4; i += 1) {
    const blade = new THREE.Mesh(bladeGeometry, bladeMaterial);
    blade.rotation.y = (i / 4) * Math.PI * 2;
    blade.rotation.z = 0.12; // slight pitch so the spin reads visually
    blade.castShadow = true;
    blades.add(blade);
  }

  group.add(blades);

  return {
    group,
    update(dt) {
      blades.rotation.y += CONFIG.kitchen.fanSpeed * dt;
    },
  };
}

/**
 * Builds one segment's worth of set dressing (counter, cabinets, ceiling fan),
 * clones it into a track of `CONFIG.scroll.segmentCount` segments, adds the
 * track to the scene, and returns an update hook that scrolls and recycles it.
 *
 * The illusion of an endless kitchen: the cat stays at a fixed z, segments
 * slide toward the camera, and any segment that passes the camera wraps around
 * to the far end of the track. Clones share geometry, materials, and textures
 * with the template, so the extra segments cost almost nothing. Lighting stays
 * scene-level so shadows behave identically on every clone.
 *
 * @param {THREE.Scene} scene scene to add the kitchen to
 * @returns {{ group: THREE.Group, update: (dt: number) => void }}
 */
export function createKitchen(scene) {
  const group = new THREE.Group();
  group.name = 'kitchen';

  const { segmentLength, segmentCount } = CONFIG.scroll;

  // Template segment: everything origin-centred and segmentLength long, so
  // clones butt up end-to-end with no gaps.
  const template = new THREE.Group();
  template.name = 'segmentTemplate';
  template.add(createCounter());
  template.add(createFloor());
  template.add(createWalls());
  template.add(createCabinets());

  const fan = createCeilingFan();
  fan.group.position.y = CONFIG.kitchen.fanHeight;
  template.add(fan.group);

  // Lay the track out along -Z (away from the camera) and start the first
  // segment on the origin so the player begins standing on real geometry.
  const trackLength = segmentLength * segmentCount;
  const segments = [];
  for (let i = 0; i < segmentCount; i += 1) {
    const segment = template.clone(true);
    segment.position.z = -i * segmentLength;
    group.add(segment);
    segments.push(segment);
  }
  template.position.set(0, -100, 0); // park the template out of sight
  template.visible = false;
  group.add(template);

  // Cloned fans no longer point at the template's blades, so find each clone's
  // own blade group by name for spinning.
  const bladeGroups = [];
  for (const segment of segments) {
    segment.traverse((node) => {
      if (node.name === 'fanBlades') {
        bladeGroups.push(node);
      }
    });
  }

  scene.add(group);

  // Static end-cap covering the walls/cabinets recycle seam (see createEndWall).
  scene.add(createEndWall());

  // Warm ambient fill so nothing goes fully black under the counters.
  const ambient = new THREE.AmbientLight(
    CONFIG.colors.ambientLight,
    0.5,
  );
  scene.add(ambient);

  // Key light. Orthographic shadow camera sized to cover the immediate play area.
  const sun = new THREE.DirectionalLight(CONFIG.colors.sunLight, 1.5);
  sun.position.set(4, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(CONFIG.perf.shadowMapSize, CONFIG.perf.shadowMapSize);
  sun.shadow.camera.left = -12;
  sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12;
  sun.shadow.camera.bottom = -12;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 40;
  scene.add(sun);
  scene.add(sun.target);

  return {
    group,
    update(dt, speed = CONFIG.scroll.baseSpeed) {
      // Scroll: segments slide toward the camera (+Z) at the run's current
      // speed — base speed ramped by score (CONFIG.scroll.ramp), passed in by
      // Game.js so the set never desyncs from the items on it.
      const step = speed * dt;
      for (const segment of segments) {
        segment.position.z += step;

        // Recycle: once a segment's centre passes recycleMargin — far enough
        // behind the camera that the whole segment is off-screen (see the
        // formula in config.js) — wrap it to the far end of the track.
        if (segment.position.z > CONFIG.scroll.recycleMargin) {
          segment.position.z -= trackLength;
        }
      }

      // Spin every clone's fan blades (the template's fan.update is inert
      // here since clones carry their own blade groups).
      const spin = CONFIG.kitchen.fanSpeed * dt;
      for (const blades of bladeGroups) {
        blades.rotation.y += spin;
      }
    },
  };
}