// INPUT ADAPTERS (dossier §08) : souris, contrôleur XR, clavier → core.act(...).
// - un glisser de souris (pour regarder autour) ne déclenche pas de clic ;
// - focus clavier des objets 3D (Tab / Maj+Tab, Entrée) : cibles atteignables sans viser (A06) ;
// - raccourcis ignorés pendant la saisie dans le panneau expérimentateur.

import { isShown } from './components.js';

// Table modifiable. `who` : C = geste conducteur, E = expérimentateur.
export const KEYMAP = [
  { key: 'h', label: 'H', who: 'C', text: 'Appuyer sur AIDE', run: (act) => act('agent.button', { channel: 'keyboard' }) },
  { key: 'f', label: 'F', who: 'C', text: 'Appuyer sur les antibrouillards', run: (act) => act('control.press', { target: 'FOG_LIGHT_BUTTON', device: 'keyboard' }) },
  { key: 'Escape', label: 'Échap', who: 'C', text: 'Stop : interrompre l’aide', run: (act) => act('agent.stop', { channel: 'escape' }) },
  { key: 'Tab', label: 'Tab / Maj+Tab', who: 'C', text: 'Passer d’une commande 3D à l’autre', run: null },
  { key: 'Enter', label: 'Entrée', who: 'C', text: 'Activer la commande 3D sélectionnée', run: null },
  { key: '1', label: '1', who: 'E', text: 'Lancer S1', run: (act) => act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' }) },
  { key: ' ', label: 'Espace', who: 'E', text: 'Pause / reprise', run: (act) => act('scenario.pause') },
  { key: 'r', label: 'R', who: 'E', text: 'Réinitialiser', run: (act) => act('scenario.reset') },
  { key: 'l', label: 'L', who: 'E', text: 'Masquer / afficher le panneau', run: null },
];

const TEXT_ENTRY = 'input:not([type=checkbox]):not([type=range]), textarea, select, [contenteditable]';

export function attachInputs({ core, scene, content, onTogglePanel }) {
  const act = core.act;

  // ---------- souris : glisser ≠ cliquer ----------
  const drag = { x: 0, y: 0, moved: false, down: false };
  const canvas = scene.canvas;
  canvas.addEventListener('mousedown', (e) => { drag.x = e.clientX; drag.y = e.clientY; drag.moved = false; drag.down = true; });
  window.addEventListener('mousemove', (e) => {
    if (drag.down && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > content.timings.dragThresholdPx) drag.moved = true;
  });
  window.addEventListener('mouseup', () => { drag.down = false; });

  // ---------- clic / pointage 3D (souris ou contrôleur) ----------
  scene.addEventListener('ci-action', (e) => {
    const { action, target, intent, device } = e.detail;
    if (device === 'mouse' && drag.moved) {
      core.bus.emit('input.ignored', { action, target: target || null, reason: 'drag' }, 'system');
      return;
    }
    dispatch(action, { target, intent, device });
  });
  scene.addEventListener('ci-focus', (e) => {
    const { target, device } = e.detail;
    if (target && target in content.controls) act('control.focus', { target, device });
  });

  function dispatch(action, { target, intent, device }) {
    switch (action) {
      case 'control.press': return act('control.press', { target, device });
      case 'agent.button': return act('agent.button', { channel: device === 'keyboard' ? 'keyboard' : (target === 'AGENT_BUTTON_CONSOLE' ? 'agent_button_console' : 'agent_button') });
      case 'agent.choose': return act('agent.choose', { intentId: intent, channel: 'chip' });
      case 'agent.repeat':
      case 'agent.explain':
      case 'agent.stop': return act(action, { channel: 'chip' });
      default: return false;
    }
  }

  // ---------- focus clavier des objets 3D ----------
  let focusIndex = -1;
  let focused = null;
  function focusables() {
    return [...scene.querySelectorAll('[ci-clickable]')].filter((el) => {
      const c = el.components['ci-clickable'];
      return c && c.data.enabled && c.data.action !== 'none' && isShown(el);
    });
  }
  function moveFocus(step) {
    const list = focusables();
    if (!list.length) return;
    focused?.components['ci-clickable']?.setFocus(false);
    const current = list.indexOf(focused);
    focusIndex = ((current < 0 ? (step > 0 ? -1 : 0) : current) + step + list.length) % list.length;
    focused = list[focusIndex];
    focused.components['ci-clickable'].setFocus(true, 'keyboard');
  }
  function activateFocused() {
    if (!focused || !focusables().includes(focused)) return;
    const c = focused.components['ci-clickable'];
    dispatch(c.data.action, { target: c.data.target, intent: c.data.intent, device: 'keyboard' });
  }

  // ---------- raccourcis ----------
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.(TEXT_ENTRY)) return;
    const onButton = Boolean(e.target.closest?.('button, summary, a'));
    if (onButton && [' ', 'Enter', 'Tab'].includes(e.key)) return; // comportement natif du panneau
    if (e.key === 'Tab') { e.preventDefault(); moveFocus(e.shiftKey ? -1 : 1); return; }
    if (e.key === 'Enter') { activateFocused(); return; }
    if (e.key.toLowerCase() === 'l') { onTogglePanel?.(); return; }
    const entry = KEYMAP.find((k) => k.key === e.key || k.key === e.key.toLowerCase());
    if (!entry?.run || e.repeat) return;
    if (entry.key === ' ') e.preventDefault();
    entry.run(act);
  });

  return { keymap: KEYMAP };
}
