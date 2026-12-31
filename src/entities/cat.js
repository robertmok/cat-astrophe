// Cat entity — built entirely from primitives (task 1.4).
//
// The cat runs toward -z; the camera trails behind at +z (see scene/camera.js).
// Sliding posture: body low to the counter, head slightly tucked.
// update(dt, lateralSpeed) drives idle tail sway plus a lean into the slide,
// which task 2.2 feeds with the lateral controller's actual speed.
//
// Two layers share the mesh, and the split matters:
//   * `group` is the gameplay anchor. Its x/z drive the swing reach cone, the
//     hazard AABB and the camera follow, so no animation ever writes to them.
//   * `rig` is the visible body, nested inside `group`. Every swipe/pounce pose
//     lives here, which is why a pounce reads as a leap without quietly
//     changing the cat's reach or making it untouchable.
//
// The paw pivot is exposed for the swing controller (task 2.3): Game owns its
// rotation.x (charge pull-back and strike), cat.js owns its rotation.y (the
// lateral sweep that makes the stroke readable from behind).

import * as THREE from 'three';
import { CONFIG } from '../config.js';

export function createCat() {
  const group = new THREE.Group();
  group.name = 'cat';
  // PLAYER_Z: the cat holds a fixed z while the world scrolls past (tasks 1.5+).
  group.position.set(0, 0, 2);
  // Start pose snapshot, restored by reset() on restart (task 5.2).
  const startPos = group.position.clone();

  // Visible body. Poses move this; `group` above stays put (see header).
  const rig = new THREE.Group();
  rig.name = 'catRig';
  group.add(rig);

  const fur = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.fur });
  const darkFur = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.darkFur });
  const eyeMat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.eye });
  // Face + "sock" detail. Deliberately outside the hit-flash swap in update():
  // only fur/darkFur whiten on the blink, so the face stays put.
  const muzzleMat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.muzzle });
  const noseMat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.nose });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.innerEar });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.cat.whisker });
  const highlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  // Original fur colours, cached so the hit-flash blink (task 4.4) can restore them
  const furColor = fur.color.getHex();
  const darkFurColor = darkFur.color.getHex();

  // --- Body: rounded loaf, belly on the counter ---
  // A capsule laid along z replaces the old box: rounded shoulders and rump
  // read as a cat instead of a brick, and the belly line is unchanged (centre
  // 0.55, radius 0.35 → belly still sits at y = 0.2 where the hind legs
  // comment below expects it).
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.7, 6, 16), fur);
  body.position.set(0, 0.55, 0.1);
  body.rotation.x = Math.PI / 2; // capsule axis y → along z
  rig.add(body);

  // Slightly deeper chest so the head doesn't grow out of a tube: a soft
  // sphere blended into the front of the capsule.
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 16), fur);
  chest.position.set(0, 0.52, -0.45);
  chest.scale.set(0.95, 0.9, 1);
  rig.add(chest);

  // --- Head group (bobs subtly in update) ---
  const head = new THREE.Group();
  head.position.set(0, 0.78, -0.85);
  rig.add(head);

  // Rounded skull: a slightly squashed sphere instead of the old box. The
  // scale keeps it a touch wider than tall, which is the cat shape.
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 20), fur);
  skull.scale.set(0.95, 0.88, 0.95);
  head.add(skull);

  // Ears: cones swept back (sliding posture), each with a pink inner-ear cone
  // parented to it so the two can never drift apart.
  const earGeo = new THREE.ConeGeometry(0.16, 0.35, 4);
  const innerEarGeo = new THREE.ConeGeometry(0.09, 0.2, 4);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, darkFur);
    ear.position.set(side * 0.22, 0.4, 0.08);
    ear.rotation.set(0.45, 0, side * -0.2); // tilt back and slightly out
    const innerEar = new THREE.Mesh(innerEarGeo, innerEarMat);
    innerEar.position.set(0, -0.03, -0.06); // inset toward the face (-z)
    ear.add(innerEar);
    head.add(ear);
  }

  // Eyes on the front face (facing -z): flattened domes rather than full
  // spheres — an unscaled sphere sitting on the skull surface bulged out like
  // frog eyes. Squashing z to 0.5 and sinking the centre ~0.015 inside the
  // skull leaves a shallow, tall oval dome. The highlight is parented to the
  // head, NOT the eye: children inherit the eye's scale and would come out
  // as squashed ellipsoids.
  const eyeGeo = new THREE.SphereGeometry(0.09, 12, 12);
  const highlightGeo = new THREE.SphereGeometry(0.026, 8, 8);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.16, 0.1, -0.29);
    eye.scale.set(1, 1.2, 0.5);
    head.add(eye);
    const highlight = new THREE.Mesh(highlightGeo, highlightMat);
    // Sits proud of the dome surface (upper-outer glint), in head space.
    highlight.position.set(side * 0.195, 0.155, -0.332);
    head.add(highlight);
  }

  // Muzzle: cream snout on the lower front of the face.
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), muzzleMat);
  muzzle.position.set(0, -0.09, -0.3);
  muzzle.scale.set(1, 0.72, 0.7);
  head.add(muzzle);

  // Nose: small pink triangle-ish blob at the top of the muzzle.
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), noseMat);
  nose.position.set(0, -0.04, -0.41);
  nose.scale.set(1.3, 0.8, 0.8);
  head.add(nose);

  // Mouth: two small half-tori side by side — a "w" curve under the nose.
  // rotation.z = PI flips the half-circle so the arc opens upward (a smile).
  const mouthGeo = new THREE.TorusGeometry(0.042, 0.01, 6, 12, Math.PI);
  for (const side of [-1, 1]) {
    const mouthArc = new THREE.Mesh(mouthGeo, eyeMat);
    mouthArc.position.set(side * 0.04, -0.15, -0.4);
    mouthArc.rotation.z = Math.PI;
    head.add(mouthArc);
  }

  // Blush: soft pink patches on the cheeks.
  const blushGeo = new THREE.SphereGeometry(0.05, 10, 10);
  for (const side of [-1, 1]) {
    const blush = new THREE.Mesh(blushGeo, noseMat);
    blush.position.set(side * 0.26, -0.05, -0.24);
    blush.scale.set(1, 0.65, 0.45); // flattened onto the skull surface
    head.add(blush);
  }

  // Whiskers: two thin cylinders per side, fanning up and down from the
  // muzzle and sweeping back slightly (-z) with the sliding posture.
  const whiskerGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.34, 4);
  for (const side of [-1, 1]) {
    for (const tilt of [-0.18, 0.3]) {
      const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
      whisker.position.set(side * 0.28, -0.07, -0.3);
      whisker.rotation.set(0.25, 0, side * (Math.PI / 2 - tilt));
      head.add(whisker);
    }
  }

  // --- Tail: pivot at the rear so it can sway around the attachment point ---
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.7, 0.85);
  rig.add(tailPivot);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.0, 8), darkFur);
  // Tilted 45° (was 60°) and seated deeper: at the old angle the cylinder's
  // BASE floated just outside the rear cap of the body capsule, so from the
  // chase camera the dark end-disc read as a hole in the back. Now the base
  // is buried and the tip clears the topline against the background.
  tail.position.set(0, 0.38, 0.2);
  tail.rotation.x = Math.PI / 4; // points up and back (+z)
  // Cream tail tip, parented to the tail so it inherits the sway.
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), muzzleMat);
  tailTip.position.set(0, 0.5, 0); // cylinder top (+y in local space)
  tail.add(tailTip);
  tailPivot.add(tail);

  // --- Forelimbs: a mirrored pair on shoulder pivots; cylinder points forward (-z) ---
  // Game rotates rotation.x for the charge-and-swing; the pose code below adds
  // a rotation.y sweep so the stroke crosses the camera's view instead of
  // hiding inside it.
  //
  // Both limbs share one shoulder offset and differ only in the sign of x. The
  // pair is the same arm seen from either side, so a hand-copied position is a
  // latent bug: they once sat 0.17 apart in y, which reads from behind as one
  // paw raised and one dragging. Keeping the offset in one place is what stops
  // them drifting apart again.
  const FORELIMB = { x: 0.28, y: 0.35, z: -0.55 };
  const forelimbGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.55, 8);
  // Cream "sock" at the end of each forelimb. Added to the pivot (not the
  // limb mesh) so the Game-owned rotation.x swing carries it along.
  const pawTipGeo = new THREE.SphereGeometry(0.1, 10, 10);
  const PAW_TIP = { x: 0, y: 0, z: -0.5 };

  // Right: the strike paw. Game owns its rotation.x, so poses only sweep it on y.
  const pawPivot = new THREE.Group();
  pawPivot.position.set(FORELIMB.x, FORELIMB.y, FORELIMB.z);
  rig.add(pawPivot);

  const paw = new THREE.Mesh(forelimbGeo, fur);
  paw.position.set(0, 0, -0.27);
  paw.rotation.x = -Math.PI / 2; // cylinder axis y → forward (-z)
  pawPivot.add(paw);

  const pawTip = new THREE.Mesh(pawTipGeo, muzzleMat);
  pawTip.position.set(PAW_TIP.x, PAW_TIP.y, PAW_TIP.z);
  pawPivot.add(pawTip);

  // Left: mirrored, and on its own pivot so a pounce can extend both arms
  // instead of leaving one tucked under the chest mid-leap. It carries the
  // rotation.x reaches, which the right paw cannot.
  const leftPawPivot = new THREE.Group();
  leftPawPivot.position.set(-FORELIMB.x, FORELIMB.y, FORELIMB.z);
  rig.add(leftPawPivot);

  const leftPaw = new THREE.Mesh(forelimbGeo, fur);
  leftPaw.position.set(0, 0, -0.27);
  leftPaw.rotation.x = -Math.PI / 2;
  leftPawPivot.add(leftPaw);

  const leftPawTip = new THREE.Mesh(pawTipGeo, muzzleMat);
  leftPawTip.position.set(PAW_TIP.x, PAW_TIP.y, PAW_TIP.z);
  leftPawPivot.add(leftPawTip);

  // --- Hind legs: two, planted on the counter behind the body ---
  // The cat previously had front limbs only, so the rear silhouette was a
  // single tail reading as one leg sticking out of the backside. Each leg hangs
  // from a hip pivot rather than being parented straight to `rig`: the gait
  // swings the hip, which keeps the foot on an arc around the joint the way a
  // real leg does, instead of spinning the mesh about its own middle.
  // The belly sits at y = 0.2, so a 0.45-tall leg centred at y = 0.22 reaches
  // the counter and tucks its top inside the body. It lands 5mm below the
  // surface on purpose — an exact fit would z-fight with the counter's top face.
  const hindLegGeo = new THREE.CylinderGeometry(0.13, 0.1, 0.45, 8);
  // Cream hind paw at the bottom of each leg, parented to the hip so the gait
  // swing carries it along.
  const hindPawGeo = new THREE.SphereGeometry(0.11, 10, 10);
  // Thigh: a sphere centred ON the hip pivot. Two jobs — it fills the harsh
  // seam where the thin leg cylinder met the curved body capsule, and it
  // reads as a haunch. Centred on the pivot means the gait swing (a rotation
  // about this point) never moves it, so the seam stays covered mid-stride.
  const thighGeo = new THREE.SphereGeometry(0.16, 12, 12);
  const hindLegPivots = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.name = 'hindHip';
    hip.position.set(side * 0.26, 0.44, 0.6); // hip joint, inside the belly
    const thigh = new THREE.Mesh(thighGeo, fur);
    hip.add(thigh);
    const hindLeg = new THREE.Mesh(hindLegGeo, fur);
    hindLeg.position.set(0, -0.22, 0); // hang below the hip
    hip.add(hindLeg);
    const hindPaw = new THREE.Mesh(hindPawGeo, muzzleMat);
    hindPaw.position.set(0, -0.42, 0.02);
    hip.add(hindPaw);
    rig.add(hip);
    hindLegPivots.push(hip);
  }

  group.traverse((node) => {
    if (node.isMesh) node.castShadow = true;
  });

  // --- Animation state ---
  let elapsed = 0;
  let lean = 0;
  // Post-hit invulnerability window (task 4.4): while invulnT > 0 the cat
  // blinks white and hazards cannot cost another life.
  let invulnT = 0;
  let blinkT = 0;
  // Powerup rainbow window (powerup-items task 4.x): while rainbowT > 0 the
  // coat cycles hue and outranks the post-hit white blink. Game.js owns the
  // damage bypass; this side is purely visual, like hitFlash.
  let rainbowT = 0;
  // Spiral launch (task 4.3): null while grounded; an object while the cat
  // arcs up to the ceiling fan and back down (driven by Game's cat-hit state).
  let spiral = null;

  // --- Swipe / pounce poses ---
  // Both are short, self-cancelling clips played on `rig`. `null` means the cat
  // is in its idle pose. `dir` is +1/-1 and picks which way the cat turns, so
  // back-to-back swipes alternate instead of repeating one stiff motion.
  let pose = null;

  // Pose tunables. Kept here rather than in config.js: these are presentation
  // timings with no gameplay effect, and config.js is the contract for the
  // things the simulation actually reads.
  const POSE = {
    swipeTime: 0.34,     // seconds a normal tap swipe takes end to end
    swipeTwist: 0.62,    // radians the torso yaws into the swipe
    swipePawSweep: 1.15, // radians the paw arcs across the chest
    swipeBrace: 0.72,    // radians the off-strike foreleg plants outward
    swipeBracePlant: 0.24, // how far that foreleg drops to brace (radians)
    swipeLift: 0.12,     // how far the cat rises off the counter (world units)
    pounceTime: 0.52,    // seconds the maxed pounce takes end to end
    pounceCrouch: 0.22,  // fraction of the clip spent winding up
    pounceHeight: 0.95,  // apex of the leap (world units)
    pounceLunge: 0.75,   // forward travel at the apex (-z, world units)
    pounceDive: 0.5,     // nose-down pitch at the apex (radians)
  };

  // Hind-leg gait tunables. `strideRate` is strides per world unit travelled,
  // not strides per second, so the phase is derived from the distance the
  // counter actually scrolls (the ramped speed passed into `update`, task
  // 11.1) rather than from wall time. That keeps the feet from sliding across
  // the surface and turns the legs over automatically as the speed ramp
  // steps. `gaitSwing` is the peak hip rotation in radians; the two legs run
  // half a cycle apart so one is always planted (a trot), which reads better
  // than a gallop at this size.
  const GAIT = {
    strideRate: 1.15,  // strides per world unit; ~8.6 strides/sec at baseSpeed 7.5
    gaitSwing: 0.42,   // peak hip rotation, radians
    gaitBlend: 9,      // how fast the gait fades in/out when a pose starts/stops
  };

  // Accumulated stride phase, in radians of one leg's cycle. Advanced by
  // distance travelled so the gait tracks the counter instead of the clock.
  let gaitPhase = 0;
  // 0..1 envelope on the gait. Damped so the legs ease into and out of the run
  // rather than snapping when a swipe or pounce takes over the rig.
  let gaitBlend = 0;

  // Smoothstep: eases both ends so a pose never snaps in or out of its rest
  // frame. `t` is 0..1 and is clamped, so callers can overshoot deliberately.
  function ease(t) {
    const c = THREE.MathUtils.clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  // Start a normal tap swipe. `dir` +1 turns the cat toward +x, -1 toward -x.
  function startSwipe(dir) {
    if (spiral) return; // never fight the fan tumble for the rig
    pose = { kind: 'swipe', t: 0, dir: dir < 0 ? -1 : 1 };
  }

  // Start the maxed-charge pounce: crouch, leap off the counter, dive at the
  // items, land. Purely visual — see the header note on `rig`.
  function startPounce() {
    if (spiral) return;
    pose = { kind: 'pounce', t: 0, dir: pose ? pose.dir : 1 };
  }

  // Drop any playing pose and snap the rig back to its rest transform. Called
  // when something outranks the animation (the spiral) or on restart.
  function cancelPose() {
    pose = null;
    rig.position.set(0, 0, 0);
    rig.rotation.set(0, 0, 0);
    rig.scale.set(1, 1, 1);
    leftPawPivot.rotation.set(0, 0, 0);
    head.position.y = 0.78;
    head.rotation.set(0, 0, 0); // the pose turns the head; unwinding must not strand it
    pawPivot.rotation.y = 0; // Game still owns rotation.x
    // The gait owns the hips, so clearing `pose` lets it swing back in rather
    // than stranding them wherever a clip left them.
    gaitBlend = 0;
    for (const hip of hindLegPivots) hip.rotation.set(0, 0, 0);
  }

  // True while a swipe/pounce clip is playing. Callers use it to tell whether
  // the rig is mid-animation or sitting in its idle pose.
  function isPosing() {
    return pose !== null;
  }

  function updatePose(dt) {
    pose.t += dt;
    const dur = pose.kind === 'pounce' ? POSE.pounceTime : POSE.swipeTime;
    const t = pose.t / dur;

    if (t >= 1) {
      cancelPose(); // clip finished; the idle pose takes over from rest
      return;
    }

    if (pose.kind === 'swipe') updateSwipePose(t);
    else updatePouncePose(t);
  }

  // Normal swipe. This is the clip that fixes the invisible tap.
  //
  // The paw's own stroke rotates about x, and from a camera sitting directly
  // behind the cat that motion runs straight down the view axis — the paw just
  // gets smaller and disappears behind the body. So the clip adds the motion
  // the camera *can* see: the torso yaws, the head leads the turn, and the paw
  // sweeps laterally across the chest. The strike reads even though the
  // underlying rotation.x stays hidden.
  function updateSwipePose(t) {
    const { dir } = pose;
    // Wind out fast, hold, then unwind — two smoothsteps rather than one sine,
    // so the strike lands on a beat instead of drifting through it.
    const wind = ease(t / 0.3);
    const unwind = 1 - ease((t - 0.55) / 0.45);
    const twist = wind * unwind;

    rig.rotation.y = dir * POSE.swipeTwist * twist;
    rig.rotation.x = -0.1 * twist;      // nose commits down into the swipe
    rig.position.y = POSE.swipeLift * Math.sin(t * Math.PI); // small hop
    rig.position.z = -0.18 * twist;    // lean toward the counter

    // The head leads the body a touch; that lag is what sells the turn.
    head.rotation.y = dir * 0.3 * twist;
    head.rotation.x = -0.15 * twist;

    // The paw arcs across the body: cocked inboard on the wind-up, then driven
    // outboard through the strike. This is the visible half of the swing.
    pawPivot.rotation.y = dir * POSE.swipePawSweep * (wind - 0.55 * unwind);

    // The left foreleg is the brace, and the brace is what makes the strike
    // legible: a stroke only reads against a limb that stays behind it. It
    // plants *outboard* (+rotation.y swings the tip to -x on this pivot, away
    // from the torso) and lifts a touch, so the whole limb clears the body's
    // silhouette against the counter instead of sliding along inside it.
    //
    // It runs on its own envelope, a beat ahead of the strike and holding
    // through it, rather than off `twist`. Driven by `twist` it was a symmetric
    // out-and-back nudge at a third the strike's travel — below the size where
    // the eye reads it as motion at all, which is why the left leg looked
    // inert next to the right.
    const brace = ease(t / 0.22) * (1 - ease((t - 0.62) / 0.38));
    leftPawPivot.rotation.y = POSE.swipeBrace * brace;
    leftPawPivot.rotation.x = POSE.swipeBracePlant * brace;

    // Tail whips opposite the turn for follow-through.
    tailPivot.rotation.y -= dir * 0.5 * twist;
  }

  // Maxed pounce: crouch → launch up and forward → dive at the items → land
  // with a squash. The dive and the forward lunge are what make it read as an
  // attack on the items rather than just a jump.
  function updatePouncePose(t) {
    const crouchEnd = POSE.pounceCrouch;

    if (t < crouchEnd) {
      // Wind-up: drop onto the forepaws and coil.
      const c = ease(t / crouchEnd);
      rig.position.y = -0.16 * c;
      rig.rotation.x = 0.22 * c; // rear up, nose down
      rig.scale.set(1 + 0.08 * c, 1 - 0.12 * c, 1 + 0.06 * c);
      leftPawPivot.rotation.x = -0.5 * c;
      pawPivot.rotation.y = 0.3 * c;
      return;
    }

    // Airborne: 0 at launch, 1 at landing.
    const a = (t - crouchEnd) / (1 - crouchEnd);
    // Skewed sine for height: the cat spends longer coming down than going up,
    // since a fall reads heavier than a jump.
    const arc = Math.sin(Math.pow(a, 0.85) * Math.PI);
    const dive = ease(a / 0.45) * (1 - ease((a - 0.7) / 0.3));

    rig.position.y = POSE.pounceHeight * arc;
    rig.position.z = -POSE.pounceLunge * arc; // lunge toward -z, at the items
    rig.rotation.x = -POSE.pounceDive * dive + 0.25 * (1 - arc);

    // Stretch out at the apex, squash on landing.
    const stretch = 1 + 0.14 * arc;
    const land = ease((a - 0.82) / 0.18);
    rig.scale.set(
      stretch - 0.16 * land,
      stretch - 0.22 * land,
      stretch + 0.05 * land,
    );

    // Both arms reach for the target at the apex, then tuck back on landing.
    const reach = arc * (1 - land);
    leftPawPivot.rotation.x = -1.15 * reach;
    leftPawPivot.rotation.y = -0.25 * reach;
    pawPivot.rotation.y = 0.55 * reach;
    tailPivot.rotation.y = 0.4 * arc;
  }

  // Trot cycle for the hind legs. The swing is scaled by `gaitBlend` so the legs
  // ease out as a swipe or pounce takes the rig and ease back in when it ends,
  // instead of cutting from mid-stride to frozen. Positive `rotation.x` swings
  // the foot toward -z, i.e. forward toward the items.
  function updateGait(dt, scrollSpeed) {
    // Advance by distance scrolled, not by time, so the feet track the
    // counter — at whatever speed the run is currently scrolling (task 11.1).
    gaitPhase += scrollSpeed * GAIT.strideRate * dt;
    // Wrap to keep the phase bounded over a long run.
    if (gaitPhase > Math.PI * 2) gaitPhase -= Math.PI * 2;

    // A pose or the spiral owns the rig, so fade the gait out.
    const target = pose || spiral ? 0 : 1;
    gaitBlend = THREE.MathUtils.damp(gaitBlend, target, GAIT.gaitBlend, dt);

    if (gaitBlend < 0.001) {
      // Fully faded: hold the rest pose and stop writing every frame.
      for (const hip of hindLegPivots) hip.rotation.x = 0;
      return;
    }

    for (let i = 0; i < hindLegPivots.length; i++) {
      // Half a cycle apart, so one hind leg is always planted (a trot).
      const phase = gaitPhase + i * Math.PI;
      hindLegPivots[i].rotation.x = Math.sin(phase) * GAIT.gaitSwing * gaitBlend;
    }
  }

  function update(dt, lateralSpeed = 0, scrollSpeed = CONFIG.scroll.baseSpeed) {
    elapsed += dt;

    if (spiral) {
      updateSpiral(dt);
      return; // pose animations pause mid-flight; the spiral owns the group
    }

    if (pose) updatePose(dt);

    // Hind-leg trot. Runs alongside the poses — it fades itself out while one is
    // playing, so it never has to fight the rig for control of the legs.
    updateGait(dt, scrollSpeed);

    // Idle undulation. Skipped while a pose is playing, otherwise the tail
    // sway and head bob below would overwrite the pose's values every frame.
    if (!pose) {
      // Tail sway: idle undulation + extra swing while sliding
      tailPivot.rotation.y = Math.sin(elapsed * 3) * 0.25;
      tailPivot.rotation.x = -lateralSpeed * 0.04; // tail trails opposite the slide

      // Subtle head bob (slower than the tail so it reads as breathing/effort)
      head.position.y = 0.78 + Math.sin(elapsed * 5) * 0.02;
    }

    // --- Idle glance at the camera ---
    // The chase cam trails directly behind, so normal running shows only the
    // back of the head. Idle, the head scans left and right over the shoulder
    // (up to ~0.7 rad ≈ 40° each way). Two sine waves with incommensurate
    // periods (2π/0.55 ≈ 11 s vs 2π/0.23 ≈ 27 s) sum into a sweep that never
    // visibly repeats, so the gaze wanders instead of ticking like a clock.
    // Damped rather than assigned: cancelPose zeroes head.rotation when a
    // swipe/pounce starts, so damping lets the gaze glide forward into the
    // strike and glide back after, instead of snapping twice per pose.
    const glanceTarget = pose
      ? 0
      : Math.sin(elapsed * 0.55) * 0.5 + Math.sin(elapsed * 0.23 + 1.3) * 0.2;
    head.rotation.y = THREE.MathUtils.damp(head.rotation.y, glanceTarget, 4, dt);

    // Lean into the slide, eased toward the target roll
    const maxLean = 0.25;
    const targetLean = THREE.MathUtils.clamp(
      -lateralSpeed / CONFIG.movement.slideSpeed, -1, 1,
    ) * maxLean;
    lean = THREE.MathUtils.damp(lean, targetLean, 10, dt);
    group.rotation.z = lean;

    // --- Hit-flash blink (task 4.4) / powerup rainbow (powerup-items 4.x) ---
    if (rainbowT > 0) {
      // The rainbow outranks the white blink: while it plays, the coat cycles
      // hue — fur sweeps the full wheel, darkFur rides half a step behind for
      // a two-tone gradient. HSL keeps the cycle saturated and bright so the
      // cat stays visibly "powered up" against the warm kitchen light.
      rainbowT = Math.max(0, rainbowT - dt);
      const hue = (elapsed / CONFIG.powerups.hueCycle) % 1;
      fur.color.setHSL(hue, 0.85, 0.6);
      darkFur.color.setHSL((hue + 0.5) % 1, 0.7, 0.45);
      if (rainbowT === 0) {
        // Guarantee the original colours come back even if the window just expired
        fur.color.setHex(furColor);
        darkFur.color.setHex(darkFurColor);
      }
    } else if (invulnT > 0) {
      invulnT = Math.max(0, invulnT - dt);
      blinkT += dt;
      const flashOn = Math.floor(blinkT / CONFIG.hazards.blinkInterval) % 2 === 0;
      fur.color.setHex(flashOn ? 0xffffff : furColor);
      darkFur.color.setHex(flashOn ? 0xffffff : darkFurColor);
      if (invulnT === 0) {
        // Guarantee the original colours come back even if the window just expired
        fur.color.setHex(furColor);
        darkFur.color.setHex(darkFurColor);
      }
    }
  }

  // Start a post-hit invulnerability window: the cat blinks white for
  // `duration` seconds (task 4.4); the Game coordinator skips hazard
  // collisions meanwhile.
  function hitFlash(duration) {
    invulnT = duration;
    blinkT = 0;
  }

  // Start a powerup rainbow window (powerup-items task 4.x): the coat cycles
  // hue for `duration` seconds (update() owns the cycle and restores the
  // original fur colours on expiry). The Game coordinator bypasses hazard
  // collisions for the same window; this is the visual half.
  function startRainbow(duration) {
    rainbowT = duration;
  }

  // --- Spiral launch (task 4.3) ---
  // The cat arcs up toward the ceiling fan, tumbles a couple of
  // revolutions, then drops back onto the counter at the same spot. Purely
  // kinematic: a sine arc lifts the cat to the fan apex while a horizontal
  // spiral of shrinking radius carries the tumble. Game's cat-hit state
  // drives this via startSpiral() and watches isSpiraling() to know when
  // the cat has landed.
  // Return the cat to its start pose for a fresh run (task 5.2): cancels an
  // in-flight spiral, clears the invulnerability blink (restoring fur colours),
  // and resets position/rotation of the group and its animated pivots.
  function reset() {
    spiral = null;
    invulnT = 0;
    blinkT = 0;
    rainbowT = 0; // a powerup rainbow ends with the run; colours restored below
    fur.color.setHex(furColor);
    darkFur.color.setHex(darkFurColor);
    cancelPose(); // clears any half-played swipe/pounce off the rig
    group.position.copy(startPos);
    group.rotation.set(0, 0, 0);
    tailPivot.rotation.set(0, 0, 0);
  }

  function startSpiral() {
    if (spiral) return;
    cancelPose(); // the fan tumble owns the group; a pose would fight it
    spiral = { t: 0, startX: group.position.x, startZ: group.position.z };
    group.rotation.set(0, 0, 0);
  }

  function isSpiraling() {
    return spiral !== null;
  }

  function updateSpiral(dt) {
    const { duration, apexHeight, turns, radius } = CONFIG.hazards.spiral;
    const { startX, startZ } = spiral;
    spiral.t += dt;
    const t = Math.min(spiral.t / duration, 1);

    // Sine arc: 0 at launch and landing, 1 (apex) at the midpoint.
    const arc = Math.sin(t * Math.PI);
    group.position.y = apexHeight * arc;

    // Inward spiral in the x/z plane, radius shrinking to zero on landing.
    const angle = t * turns * Math.PI * 2;
    const r = radius * arc;
    group.position.x = startX + Math.cos(angle) * r;
    group.position.z = startZ + Math.sin(angle) * r;

    // Fast tumble while airborne — reads as cartoon comedy, not violence.
    group.rotation.y = angle;
    group.rotation.z = Math.sin(t * Math.PI * 4) * 0.35 * arc;

    if (t >= 1) {
      // Land exactly where the spiral began.
      spiral = null;
      group.position.set(startX, 0, startZ);
      group.rotation.set(0, 0, 0);
    }
  }

  return {
    group, body, head, tailPivot, pawPivot, leftPawPivot,
    update, hitFlash, startRainbow, startSpiral, isSpiraling, reset,
    startSwipe, startPounce, isPosing,
  };
}