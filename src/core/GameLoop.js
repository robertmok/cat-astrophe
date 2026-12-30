/**
 * Frame driver for the game.
 *
 * Owns the only requestAnimationFrame-style clock in the project and hands the
 * coordinator a single clamped delta. The clamp matters: a backgrounded tab, a
 * breakpoint, or a long garbage-collection pause would otherwise deliver a
 * multi-second delta, which teleports hazards past the cat and through the
 * collision check (the collision test is positional, not swept).
 *
 * The renderer is used purely as the animation-loop host — `setAnimationLoop`
 * keeps the game in step with the display and stays XR-compatible, and passing
 * `null` is the only reliable way to stop it.
 */

/** Longest delta the simulation is allowed to advance in one frame, in seconds. */
const MAX_FRAME_DELTA = 0.1;

/**
 * Create a loop that calls `update(dt)` once per frame.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Renderer hosting the animation loop.
 * @param {(dt: number, elapsedMs: number) => void} options.update Per-frame callback.
 */
export function createGameLoop({ renderer, update }) {
  let previousTime = 0;
  let running = false;
  // True until the next frame has established a baseline, so the first frame
  // after a start/restart reports a zero delta instead of a huge one.
  let needsBaseline = true;

  function frame(time) {
    let dt = 0;
    if (needsBaseline) {
      needsBaseline = false;
    } else {
      dt = Math.min((time - previousTime) / 1000, MAX_FRAME_DELTA);
    }
    previousTime = time;
    update(dt, time);
  }

  function start() {
    if (running) return;
    running = true;
    needsBaseline = true;
    renderer.setAnimationLoop(frame);
  }

  function stop() {
    if (!running) return;
    running = false;
    renderer.setAnimationLoop(null);
  }

  return {
    start,
    stop,
    /** Drop the clock baseline so the next frame reports dt 0. */
    resetTime() {
      needsBaseline = true;
    },
    isRunning() {
      return running;
    },
    dispose() {
      stop();
    },
  };
}