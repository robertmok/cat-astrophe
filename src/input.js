// Input module — keyboard state for lateral movement and chargeable swipe,
// plus the on-screen touch buttons (gameplay-updates task 2.3).
// Left/Right (or A/D): hold for lateral slide, released to stop.
// Space: hold to charge the paw swipe, release to swing.
// The touch buttons feed the exact same held/press state the keyboard uses,
// so Game.js can't tell which surface a hold came from (design decision #2).

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
// Precomputed code arrays for direction(): the per-frame hot path must not
// spread the Sets into fresh arrays on every call.
const LEFT_CODES = [...LEFT_KEYS];
const RIGHT_CODES = [...RIGHT_KEYS];
const SPACE_KEYS = new Set(['Space']);
const PREVENT_DEFAULT = new Set([...LEFT_KEYS, ...RIGHT_KEYS, ...SPACE_KEYS]);

export function createInput({ onPress, onRelease, touch } = {}) {
  const held = new Set();
  let spaceHeld = false;

  // --- Touch button state (gameplay-updates task 2.3) ---
  // One entry per on-screen button. `ids` tracks the pointer ids currently
  // pressing it, so multi-touch gestures coexist: a finger can hold Right
  // while another holds the swipe button without either interrupting the
  // other. `kind` decides which shared state a hold drives: 'left'/'right'
  // feed direction(), 'swipe' feeds the spaceHeld/onPress/onRelease path.
  const touchButtons = [];

  function bindTouchButton(el, kind, ids) {
    if (!el) return; // button absent — keyboard-only page
    touchButtons.push({ el, kind, ids });
    el.addEventListener('pointerdown', (event) => {
      // preventDefault: no focus ring, no text selection, and no simulated
      // mouse/click events landing on the button after the pointer lifts.
      event.preventDefault();
      if (ids.has(event.pointerId)) return; // duplicate down for a tracked id
      const first = ids.size === 0;
      ids.add(event.pointerId);
      if (first) {
        el.classList.add('pressed');
        if (kind === 'swipe') {
          spaceHeld = true; // same contract flag the Space keydown sets
          onPress?.();
        }
      }
    });
    const release = (event) => releasePointer(el, kind, ids, event.pointerId);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
  }

  // Drop one pointer's hold. The swipe charge only ends when the LAST finger
  // leaves the button, mirroring keydown/keyup semantics.
  function releasePointer(el, kind, ids, pointerId) {
    if (!ids.delete(pointerId)) return;
    if (ids.size > 0) return;
    el.classList.remove('pressed');
    if (kind === 'swipe') {
      spaceHeld = false;
      onRelease?.();
    }
  }

  function clearTouchHolds() {
    for (const { el, ids } of touchButtons) {
      ids.clear();
      el.classList.remove('pressed');
    }
  }

  function handleKeyDown(event) {
    if (PREVENT_DEFAULT.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (SPACE_KEYS.has(event.code)) {
      spaceHeld = true;
      onPress?.();
    }
  }

  function handleKeyUp(event) {
    if (PREVENT_DEFAULT.has(event.code)) event.preventDefault();
    held.delete(event.code);
    if (SPACE_KEYS.has(event.code)) {
      spaceHeld = false;
      onRelease?.();
    }
  }

  // Window-level guards (gameplay-updates task 2.4):
  // - pointermove: touch pointers are implicitly captured by the button that
  //   received pointerdown, so dragging a finger off a slide button suppresses
  //   pointerleave and the hold would stick. The rect test releases slide
  //   holds the moment the finger leaves the button — the cat stops sliding.
  //   (The swipe button is deliberately exempt: an accidental stray shouldn't
  //   fire a swing; implicit capture keeps the charge until the finger lifts.)
  // - pointerup/pointercancel: sweep clears any tracked id whose release
  //   landed on another element (e.g. the button was hidden mid-run).
  function handlePointerMove(event) {
    for (const { el, kind, ids } of touchButtons) {
      if (kind === 'swipe' || !ids.has(event.pointerId)) continue;
      const rect = el.getBoundingClientRect();
      const inside =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!inside) releasePointer(el, kind, ids, event.pointerId);
    }
  }

  function handlePointerEnd(event) {
    for (const { el, kind, ids } of touchButtons) {
      releasePointer(el, kind, ids, event.pointerId);
    }
  }

  // Blur guard: if the window loses focus mid-hold, drop all keys AND touch
  // holds so the cat doesn't keep sliding (or charging) with nothing down.
  function handleBlur() {
    const wasSpace = spaceHeld;
    held.clear();
    spaceHeld = false;
    clearTouchHolds();
    if (wasSpace) onRelease?.();
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleBlur);

  if (touch) {
    bindTouchButton(touch.left, 'left', new Set());
    bindTouchButton(touch.right, 'right', new Set());
    bindTouchButton(touch.swipe, 'swipe', new Set());
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
  }

  return {
    /** -1 (left), 0 (none/both), 1 (right) */
    direction() {
      const left =
        LEFT_CODES.some((code) => held.has(code)) ||
        touchButtons.some((b) => b.kind === 'left' && b.ids.size > 0);
      const right =
        RIGHT_CODES.some((code) => held.has(code)) ||
        touchButtons.some((b) => b.kind === 'right' && b.ids.size > 0);
      if (left && !right) return -1;
      if (right && !left) return 1;
      return 0;
    },

    /** True while Space (or the swipe button) is held — charge in progress. */
    spaceHeld: () => spaceHeld,

    dispose() {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      held.clear();
      spaceHeld = false;
      clearTouchHolds();
    },
  };
}