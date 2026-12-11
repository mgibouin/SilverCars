// Contrôleur de scénario (SCENARIO_CONTROLLER) — états de data/state_machines.json > scenario :
// IDLE → READY → RUNNING → RESOLVED → REVIEW, + PAUSED (pause expérimentateur ou erreur).
// Lot 1 : seul S1_FOG_LIGHTS est implémenté. Les autres scénarios sont refusés explicitement.

const IMPLEMENTED = new Set(['S1_FOG_LIGHTS']);

export function createScenarioRunner({ bus, scheduler, agent, controls, contract }) {
  let state = 'IDLE';
  let current = null;
  let stats = null;
  let resumeTo = null;
  let lastSummary = null;

  function setState(next, reason = null) {
    if (next === state) return;
    const from = state;
    state = next;
    bus.emit('scenario.state.changed', { from, to: next, reason }, 'system');
  }

  function resetWorld() {
    if (scheduler.paused) scheduler.resume();
    scheduler.cancelAll();
    agent.reset();
    controls.reset();
  }

  function ready() {
    setState('READY', 'boot');
  }

  function start(scenarioId, { source = 'researcher' } = {}) {
    if (!contract.scenario(scenarioId)) {
      bus.emit('input.ignored', { action: 'scenario.start', scenarioId, reason: 'unknown_scenario' }, 'system');
      return false;
    }
    if (!IMPLEMENTED.has(scenarioId)) {
      bus.emit('input.ignored', { action: 'scenario.start', scenarioId, reason: 'not_implemented_in_lot_1' }, 'system');
      return false;
    }
    resetWorld();
    resumeTo = null;
    bus.beginScenario(scenarioId);
    current = scenarioId;
    lastSummary = null;
    const target = contract.config.scenarioDefaults?.[scenarioId]?.target ?? null;
    stats = {
      target,
      firstHighlightAtMs: null,
      helpRequests: 0,
      repeats: 0,
      explains: 0,
      cancels: 0,
      clarifications: 0,
      refusals: 0,
      wrongPresses: 0,
    };
    bus.emit('scenario.start', { scenarioId, target }, source);
    setState('RUNNING', 'start');
    return true;
  }

  // Mesures UX (dossier §11) — comptées à partir des événements, jamais déduites.
  bus.on('*', (evt) => {
    if (!current || state !== 'RUNNING') return;
    switch (evt.type) {
      case 'agent.activate': stats.helpRequests++; break;
      case 'agent.repeat': stats.repeats++; break;
      case 'agent.explain': stats.explains++; break;
      case 'agent.cancel': stats.cancels++; break;
      case 'agent.clarify': stats.clarifications++; break;
      case 'agent.refused': stats.refusals++; break;
      case 'control.highlight':
        if (evt.payload.target === stats.target && stats.firstHighlightAtMs == null) stats.firstHighlightAtMs = evt.atMs;
        break;
      default: break;
    }
  });

  // Abonnement créé APRÈS l'agent : l'agent éteint d'abord le halo, puis le scénario se termine
  // (ordre du dossier : control.press → control.toggled → control.highlight.clear → scenario.complete).
  bus.on('control.toggled', (evt) => {
    if (!current || state !== 'RUNNING') return;
    if (evt.payload.target !== stats.target) {
      stats.wrongPresses++;
      return;
    }
    const foundWithHelp = stats.firstHighlightAtMs != null;
    lastSummary = {
      scenarioId: current,
      durationMs: evt.atMs,
      foundWithHelp,
      // Mesure du dossier §11 : control.highlight → control.press.
      timeFromHighlightMs: foundWithHelp ? evt.atMs - stats.firstHighlightAtMs : null,
      helpRequests: stats.helpRequests,
      repeats: stats.repeats,
      explains: stats.explains,
      cancels: stats.cancels,
      clarifications: stats.clarifications,
      refusals: stats.refusals,
      wrongPresses: stats.wrongPresses,
    };
    setState('RESOLVED', 'target_pressed');
    bus.emit('scenario.complete', lastSummary, 'system');
    setState('REVIEW', 'summary_available');
  });

  // H04 : positions, minuteurs et alertes figés ; reprise contrôlée.
  function pause({ source = 'researcher', reason = 'researcher' } = {}) {
    if (state === 'PAUSED' || state === 'IDLE') return false;
    scheduler.pause();
    resumeTo = state;
    bus.emit('experiment.pause', { reason }, source);
    setState('PAUSED', reason);
    bus.emit('scenario.paused', { reason }, 'system');
    return true;
  }

  function resume({ source = 'researcher' } = {}) {
    if (state !== 'PAUSED') return false;
    bus.emit('experiment.resume', {}, source);
    setState(resumeTo ?? 'READY', 'resume');
    resumeTo = null;
    scheduler.resume();
    bus.emit('scenario.resumed', {}, 'system');
    return true;
  }

  // H02 : tout revient à l'état initial ; aucun minuteur ne survit.
  function reset({ source = 'researcher' } = {}) {
    const previous = current;
    resetWorld();
    current = null;
    stats = null;
    resumeTo = null;
    bus.emit('scenario.reset', { previousScenarioId: previous }, source);
    bus.endScenario();
    setState('READY', 'reset');
    return true;
  }

  // Dossier §08 « Résilience » : erreur → PAUSED + diagnostic + reset accessible.
  function fail(err, evt = null) {
    bus.emit('system.error', { message: String(err?.message ?? err), during: evt?.type ?? null }, 'system');
    agent.markError();
    if (state !== 'PAUSED') {
      scheduler.pause();
      resumeTo = state;
      setState('PAUSED', 'error');
      bus.emit('scenario.paused', { reason: 'error' }, 'system');
    }
  }

  return {
    ready,
    start,
    pause,
    resume,
    togglePause: (opts) => (state === 'PAUSED' ? resume(opts) : pause(opts)),
    reset,
    fail,
    acceptsDriverInput: () => state !== 'PAUSED' && state !== 'IDLE',
    isImplemented: (id) => IMPLEMENTED.has(id),
    get state() { return state; },
    get current() { return current; },
    get lastSummary() { return lastSummary; },
  };
}
