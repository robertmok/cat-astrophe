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
 * backsplashes flanking both sides. Spans CONFIG.scroll.segmentLength along
 * z, centred on the origin, so clones tile seamlessly end to end.
 */
function createCounter() {
  const { halfWidth } = CONFIG.counter;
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

  // Backsplashes, one per side of the counter.
  const tileGeometry = new THREE.BoxGeometry(0.94, 0.94, 0.08);
  const tileMaterial = new THREE.MeshStandardMaterial({
    color: 0xe8e2d6,
    roughness: 0.3,
  });
  const columns = Math.ceil(length / 1.0);
  const rows = Math.ceil(2.0 / 1.0);

  for (const side of [-1, 1]) {
    for (let col = 0; col < columns; col += 1) {
      for (let row = 0; row < rows; row += 1) {
        const tile = new THREE.Mesh(tileGeometry, tileMaterial);
        tile.rotation.y = (side * Math.PI) / 2;
        tile.position.set(
          side * (halfWidth + 0.35),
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
 * Wall cabinets running along both sides of one segment, hung near the
 * ceiling. They frame the play space and give the directional light something
 * to cast onto.
 */
function createCabinets() {
  const { halfWidth } = CONFIG.counter;
  const { ceilingHeight } = CONFIG.kitchen;
  const length = CONFIG.scroll.segmentLength;
  const group = new THREE.Group();
  group.name = 'cabinets';

  const material = new THREE.MeshStandardMaterial({
    color: 0x7a5c42,
    roughness: 0.65,
  });
  const geometry = new THREE.BoxGeometry(0.8, 1.4, length);

  for (const side of [-1, 1]) {
    const cabinet = new THREE.Mesh(geometry, material);
    cabinet.position.set(
      side * (halfWidth + 1.2),
      ceilingHeight - 1.4 - 0.6,
      0,
    );
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    group.add(cabinet);
  }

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
    update(dt) {
      // Scroll: segments slide toward the camera (+Z) at the base speed.
      const step = CONFIG.scroll.baseSpeed * dt;
      for (const segment of segments) {
        segment.position.z += step;

        // Recycle: once a segment is fully behind the camera, wrap it to the
        // far end of the track. The margin is large enough that the wrap
        // happens off-screen, so nothing pops.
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