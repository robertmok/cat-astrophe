// Input module — keyboard state for lateral movement and chargeable swipe.
// Left/Right (or A/D): hold for lateral slide, released to stop.
// Space: hold to charge the paw swipe, release to swing.

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const SPACE_KEYS = new Set(['Space']);
const PREVENT_DEFAULT = new Set([...LEFT_KEYS, ...RIGHT_KEYS, ...SPACE_KEYS]);

export function createInput({ onPress, onRelease } = {}) {
  const held = new Set();
  let spaceHeld = false;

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

  // Blur guard: if the window loses focus mid-hold, drop all keys so the
  // cat doesn't keep sliding (or charging) with no keys down.
  function handleBlur() {
    const wasSpace = spaceHeld;
    held.clear();
    spaceHeld = false;
    if (wasSpace) onRelease?.();
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', handleBlur);

  return {
    /** -1 (left), 0 (none/both), 1 (right) */
    direction() {
      const left = [...LEFT_KEYS].some((code) => held.has(code));
      const right = [...RIGHT_KEYS].some((code) => held.has(code));
      if (left && !right) return -1;
      if (right && !left) return 1;
      return 0;
    },

    /** True while Space is held (charge in progress). */
    spaceHeld: () => spaceHeld,

    dispose() {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      held.clear();
      spaceHeld = false;
    },
  };
}