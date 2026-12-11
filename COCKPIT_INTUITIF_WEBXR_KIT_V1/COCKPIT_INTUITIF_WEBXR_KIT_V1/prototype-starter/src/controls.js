// Commandes physiques simulées (A02, A03). Seul le conducteur (ou l'expérimentateur) appuie :
// une tentative d'activation par le système est refusée et tracée (règle non négociable n°1).

const ALLOWED_PRESS_SOURCES = new Set(['user', 'researcher']);

export function createControls({ bus, catalogue }) {
  const state = Object.fromEntries(Object.keys(catalogue).map((id) => [id, false]));

  function press(target, { source = 'user', device = 'unknown' } = {}) {
    if (!ALLOWED_PRESS_SOURCES.has(source)) {
      bus.emit('agent.refused', { target, reason: 'physical_activation_by_system_forbidden' }, 'system');
      return false;
    }
    if (!(target in state)) {
      bus.emit('input.ignored', { action: 'control.press', target, reason: 'unknown_control' }, 'system');
      return false;
    }
    bus.emit('control.press', { target, device }, source);
    // Touche sans état (volume, lève-vitre, zone d'écran…) : appui seulement, rien ne reste allumé.
    if (catalogue[target].momentary) {
      bus.emit('control.toggled', { target, enabled: true, momentary: true }, 'system');
      return true;
    }
    state[target] = !state[target];
    bus.emit('control.toggled', { target, enabled: state[target] }, 'system');
    return true;
  }

  /** Survol ou focus : retour visuel seulement, aucun changement d'état (T04). */
  function focus(target, { source = 'user', device = 'unknown' } = {}) {
    if (!(target in state)) return;
    bus.emit('control.hover', { target, device }, source);
    bus.emit('control.focused', { target, device }, 'system');
  }

  function reset() {
    for (const id of Object.keys(state)) state[id] = false;
  }

  return {
    press,
    focus,
    reset,
    isOn: (target) => Boolean(state[target]),
    snapshot: () => ({ ...state }),
  };
}
