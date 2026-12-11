// Toutes les temporisations passent par ici : reset = aucun minuteur fantôme (T15),
// pause = minuteurs figés puis repris avec le temps restant (H04).
// `env` est injectable : navigateur (setTimeout réel) ou horloge simulée pour les tests.

export function createScheduler(env = defaultEnv()) {
  const timers = new Map(); // handle -> { fn, remaining, due, native }
  let seq = 0;
  let paused = false;

  function arm(handle, timer) {
    timer.due = env.now() + timer.remaining;
    timer.native = env.setTimeout(() => {
      timers.delete(handle);
      timer.fn();
    }, timer.remaining);
  }

  function later(fn, ms) {
    const handle = ++seq;
    const timer = { fn, remaining: Math.max(0, ms), due: 0, native: null };
    timers.set(handle, timer);
    if (!paused) arm(handle, timer);
    return handle;
  }

  function cancel(handle) {
    const timer = timers.get(handle);
    if (!timer) return;
    if (timer.native != null) env.clearTimeout(timer.native);
    timers.delete(handle);
  }

  function cancelAll() {
    for (const handle of [...timers.keys()]) cancel(handle);
  }

  function pause() {
    if (paused) return;
    paused = true;
    for (const timer of timers.values()) {
      if (timer.native == null) continue;
      env.clearTimeout(timer.native);
      timer.native = null;
      timer.remaining = Math.max(0, timer.due - env.now());
    }
  }

  function resume() {
    if (!paused) return;
    paused = false;
    for (const [handle, timer] of timers) arm(handle, timer);
  }

  return {
    later,
    cancel,
    cancelAll,
    pause,
    resume,
    now: () => env.now(),
    get paused() { return paused; },
    get pending() { return timers.size; },
  };
}

function defaultEnv() {
  return {
    now: () => performance.now(),
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (handle) => globalThis.clearTimeout(handle),
  };
}
