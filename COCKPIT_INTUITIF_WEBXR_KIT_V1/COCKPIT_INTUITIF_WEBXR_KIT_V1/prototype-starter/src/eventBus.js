// Bus d'événements : contrat commun du dossier §08.
// { id, type, atMs, scenarioId, source, payload } — atMs mesuré depuis le début du scénario,
// sans date absolue ni donnée personnelle.

export const SOURCES = Object.freeze(['user', 'researcher', 'simulation', 'simulated-perception', 'system']);

export function createBus({ now = () => performance.now() } = {}) {
  const listeners = new Map();
  let seq = 0;
  let t0 = now();
  let scenarioId = null;
  let errorHandler = (err) => console.error(err);

  function on(type, callback) {
    const set = listeners.get(type) ?? new Set();
    set.add(callback);
    listeners.set(type, set);
    return () => set.delete(callback);
  }

  function emit(type, payload = {}, source = 'system') {
    if (!SOURCES.includes(source)) throw new Error(`Source d'événement inconnue : « ${source} »`);
    const evt = Object.freeze({
      id: `evt-${String(++seq).padStart(4, '0')}`,
      type,
      atMs: Math.round(now() - t0),
      scenarioId,
      source,
      payload: Object.freeze({ ...payload }),
    });
    // '*' d'abord : le journal enregistre dans l'ordre réel d'émission.
    const targets = [...(listeners.get('*') ?? []), ...(listeners.get(type) ?? [])];
    for (const callback of targets) {
      try {
        callback(evt);
      } catch (err) {
        if (type === 'system.error') console.error(err);
        else errorHandler(err, evt);
      }
    }
    return evt;
  }

  return {
    on,
    emit,
    /** Démarre l'horloge relative d'un scénario (atMs = 0). */
    beginScenario(id) { scenarioId = id; t0 = now(); },
    /** Hors scénario : horloge relative au dernier reset. */
    endScenario() { scenarioId = null; t0 = now(); },
    setErrorHandler(fn) { errorHandler = fn; },
    get scenarioId() { return scenarioId; },
  };
}
