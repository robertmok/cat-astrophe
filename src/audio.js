// Cat-astrophe — audio wrapper (add-sound-effects tasks 1.2–1.5).
//
// The ONLY module that imports plinkfx. Owns the mute gate, the browser
// autoplay-unlock bookkeeping, the per-event retrigger guard, and preloading;
// gameplay modules call playEvent(name) and never touch plinkfx directly
// (design decision 1). Every playback path is try/catch-wrapped so an odd
// sound name or a locked context degrades to silence, never a thrown error —
// that's what makes the spec's "unknown event is silent" scenario hold even
// though plinkfx's resolver throws on unknown names.
//
// Autoplay policy: nothing is played until a user gesture unlocks the context.
// A one-shot capture-phase pointerdown/keydown listener unlocks on the first
// gesture anywhere; beginRun() also calls unlock() defensively (the Start
// button click IS a gesture, so this always succeeds in practice). plinkfx is
// imported eagerly here but its AudioContext work only starts on unlock.

import { play, unlockAudio, preload, stopAll } from 'plinkfx';
import { CONFIG } from './config.js';

/** Read the persisted mute flag; a missing/corrupt value means "not muted". */
function readStoredMuted() {
  try {
    return localStorage.getItem(CONFIG.audio.storageKey) === 'true';
  } catch {
    return false; // storage blocked (private mode etc.) — start unmuted
  }
}

export function createAudio() {
  let unlocked = false;
  let muted = readStoredMuted();
  let preloaded = false;
  /** event name → performance.now() of its last accepted play (retrigger guard) */
  const lastPlayedAt = new Map();

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try {
      unlockAudio();
    } catch {
      /* context refused — playback stays gated silent, never throws */
    }
    if (!preloaded) {
      preloaded = true;
      // Render the run's sounds ahead of time in idle slices (plinkfx slices
      // internally) so first strikes don't hitch.
      const names = [
        ...new Set(Object.values(CONFIG.audio.events).map((e) => e.sound)),
      ];
      try {
        preload(names);
      } catch {
        /* preloading is an optimization; playback re-renders on demand */
      }
    }
  }

  // One-shot capture-phase listener: the first pointer/key gesture anywhere
  // unlocks audio, then both listeners remove themselves (task 1.3).
  function onFirstGesture() {
    unlock();
    window.removeEventListener('pointerdown', onFirstGesture, true);
    window.removeEventListener('keydown', onFirstGesture, true);
  }
  window.addEventListener('pointerdown', onFirstGesture, true);
  window.addEventListener('keydown', onFirstGesture, true);

  /**
   * Play a configured event. Silent no-ops when locked, muted, unknown to
   * CONFIG.audio.events, or inside the retrigger-guard window.
   * @param {string} name key of CONFIG.audio.events
   * @param {{volume?: number, delayMs?: number}} [overrides] per-call tweaks;
   *   delayMs schedules the play later (used to offset the high-score fanfare
   *   behind game-over, design decision 6).
   */
  function playEvent(name, overrides = {}) {
    if (!unlocked || muted) return;
    const entry = CONFIG.audio.events[name];
    if (!entry) return; // unknown event name: silent no-op (spec scenario)

    const now = performance.now();
    if (now - (lastPlayedAt.get(name) ?? -Infinity) < CONFIG.audio.retriggerGuardMs) {
      return; // dense multi-hit sweep: drop the duplicate, keep spaced repeats
    }
    lastPlayedAt.set(name, now);

    const fire = () => {
      // Re-checked at fire time: a delayed play (the high-score fanfare) must
      // still honour a mute toggled during the delay window (design 4).
      if (muted) return;
      try {
        play(entry.sound, {
          volume: (overrides.volume ?? entry.volume) * CONFIG.audio.masterVolume,
        });
      } catch {
        /* resolver errors etc.: stay silent */
      }
    };
    const delayMs = overrides.delayMs ?? 0;
    if (delayMs > 0) setTimeout(fire, delayMs);
    else fire();
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    if (muted) {
      try {
        stopAll(); // silence anything already ringing; the gate takes it from here
      } catch {
        /* ignore */
      }
    }
    try {
      localStorage.setItem(CONFIG.audio.storageKey, String(muted));
    } catch {
      /* storage blocked — the in-memory gate still works this session */
    }
  }

  return {
    playEvent,
    setMuted,
    isMuted: () => muted,
    unlock,
  };
}