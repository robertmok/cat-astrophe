// Minimal typed object pool (task 7.2). Records are recycled per type so a
// busy counter never re-builds Groups/Meshes once the pool is warm:
//
//   const pool = createTypedPool({ mug: createMug, ... });
//   const item = pool.acquire('mug');  // fresh or recycled, reset to spawn state
//   pool.release(item);                // back for reuse
//
// Pools are unbounded (no eviction): peak concurrency per type is small (a
// handful of items + hazards on screen at once), and the whole point is that
// recycled records cost nothing to re-acquire.

/**
 * @param {Record<string, () => object>} builders - type name -> factory whose
 *   records expose `reset()` to restore their pristine spawn state.
 */
export function createTypedPool(builders) {
  const pools = new Map();

  function poolFor(type) {
    let pool = pools.get(type);
    if (!pool) {
      pool = [];
      pools.set(type, pool);
    }
    return pool;
  }

  return {
    /**
     * Take a record of `type`: a recycled one when available, otherwise a
     * fresh build. Always returned with `reset()` applied, so callers never
     * see stale hit/vx/vy/spin/rotation state.
     * @param {string} type
     */
    acquire(type) {
      const builder = builders[type];
      if (!builder) {
        throw new Error(`Unknown pooled type: ${type}`);
      }
      const item = poolFor(type).pop() ?? builder();
      item.reset();
      return item;
    },
    /** Return a despawned record for reuse. */
    release(item) {
      poolFor(item.type).push(item);
    },
    /** Records currently parked (useful for tests/debug). */
    freeCount(type) {
      return poolFor(type).length;
    },
  };
}