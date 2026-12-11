// Agent simulé : il écoute, interprète par dictionnaire, répond, MONTRE une commande.
// Il n'active jamais rien et n'agit jamais sur la conduite (dossier §07, règles 1 à 4).
//
// États (data/state_machines.json > agent) :
//   SILENT → LISTENING → INTERPRETING → RESPONDING → WAITING_USER → SILENT
//   + CANCELLED (bref, puis SILENT) et ERROR.

import { parseIntent, intentById } from './intents.js';

export const AGENT_STATES = Object.freeze(['SILENT', 'LISTENING', 'INTERPRETING', 'RESPONDING', 'WAITING_USER', 'CANCELLED', 'ERROR']);

const REQUEST_KINDS = new Set(['locate', 'boundary', 'unavailable', 'unknown']);

export function createAgent({ bus, scheduler, texts, controlsCatalogue, intents, activationVerbs, timings, profile }) {
  let state = 'SILENT';
  let guide = null;    // guidage actif : { target, intentId, text }
  let pending = null;  // intention en cours d'interprétation
  let lastText = null; // dernière phrase dite / affichée (pour « répète »)
  const timers = { step: null, halo: null, listen: null, settle: null };

  // ---------- utilitaires ----------
  function setState(next, reason = null) {
    if (next === state) return;
    const from = state;
    state = next;
    bus.emit('agent.state.changed', { from, to: next, reason }, 'system');
  }
  function clearTimer(key) {
    if (timers[key] == null) return;
    scheduler.cancel(timers[key]);
    timers[key] = null;
  }
  function clearTimers() { Object.keys(timers).forEach(clearTimer); }
  const busy = () => state === 'INTERPRETING' || state === 'RESPONDING';
  function ignore(action, reason) {
    bus.emit('input.ignored', { action, reason }, 'system');
    return false;
  }

  function respond(text, kind, extra = {}) {
    lastText = text;
    const speak = extra.speak ?? profile.voiceEnabled();
    bus.emit('agent.respond', { kind, text, mode: profile.mode(), ...extra, speak }, 'system');
  }

  function clearGuide(reason) {
    if (!guide) return;
    const { target } = guide;
    guide = null;
    clearTimer('halo');
    bus.emit('control.highlight.clear', { target, reason }, 'system');
  }

  // A04 : le halo s'éteint à l'action ou après délai.
  function armHalo() {
    clearTimer('halo');
    timers.halo = scheduler.later(() => {
      timers.halo = null;
      if (!guide) return;
      if (guide.external) { clearGuide('timeout'); return; } // l'agent externe parle lui-même
      clearGuide('timeout');
      clearTimer('step');
      respond(texts.agent.haloTimeout, 'closing', { speak: false });
      setState('SILENT', 'halo_timeout');
    }, timings.haloTimeoutMs);
  }

  // Une écoute sans demande se referme d'elle-même : pas d'état bloqué.
  function armListen() {
    clearTimer('listen');
    timers.listen = scheduler.later(() => {
      timers.listen = null;
      if (state !== 'LISTENING') return;
      respond(texts.agent.closed, 'closing', { speak: false });
      setState('SILENT', 'listen_timeout');
    }, timings.listenTimeoutMs);
  }

  function settle(nextState, reason) {
    clearTimer('step');
    timers.step = scheduler.later(() => {
      timers.step = null;
      setState(nextState, reason);
      if (nextState === 'LISTENING') armListen();
    }, timings.respondMs);
  }

  // ---------- B01 : activation (bouton AIDE, voix simulée) ----------
  function activate({ source = 'user', channel = 'agent_button' } = {}) {
    if (state === 'LISTENING' || busy()) return ignore('agent.activate', `agent_${state.toLowerCase()}`);
    clearTimers();
    pending = null;
    clearGuide('new_request');
    bus.emit('agent.activate', { channel }, source);
    setState('LISTENING');
    bus.emit('agent.listening', {}, 'system');
    respond(texts.agent.prompt, 'prompt');
    armListen();
    return true;
  }

  // ---------- B02 : demande (texte / voix simulée / bouton de réponse) ----------
  function submit(text, { source = 'user', channel = 'text' } = {}) {
    if (busy()) return ignore('agent.intent', `agent_${state.toLowerCase()}`);
    const intent = parseIntent(text, { intents, activationVerbs });
    // Journal : jamais le texte libre (donnée potentiellement personnelle), seulement sa longueur et le mot-clé reconnu.
    return handle(intent, { source, channel, textLength: String(text ?? '').length });
  }

  function choose(intentId, { source = 'user', channel = 'chip' } = {}) {
    if (busy()) return ignore('agent.intent', `agent_${state.toLowerCase()}`);
    return handle(intentById(intentId, intents), { source, channel });
  }

  function handle(intent, { source, channel, textLength = null }) {
    // Une demande formulée sans avoir appuyé sur AIDE (voix simulée) ouvre implicitement l'écoute.
    if (REQUEST_KINDS.has(intent.kind) && (state === 'SILENT' || state === 'CANCELLED')) {
      clearTimers();
      bus.emit('agent.activate', { channel, implicit: true }, source);
      setState('LISTENING');
      bus.emit('agent.listening', {}, 'system');
    }
    const payload = { channel, kind: intent.kind, intent: intent.id, matched: intent.matched ?? null };
    if (textLength != null) payload.textLength = textLength;
    bus.emit('agent.intent', payload, source);

    switch (intent.kind) {
      case 'stop': return cancel({ source, channel });
      case 'repeat': return repeat({ source, channel });
      case 'explain': return explain({ source, channel });
      default: return interpret(intent);
    }
  }

  function interpret(intent) {
    clearTimer('listen');
    clearTimer('step');
    clearTimer('settle');
    clearGuide('new_request');
    pending = intent;
    setState('INTERPRETING');
    timers.step = scheduler.later(() => {
      timers.step = null;
      resolve(intent);
    }, timings.interpretMs);
    return true;
  }

  // ---------- B03 / A04 / B06 / G04 : réponse ----------
  function resolve(intent) {
    pending = null;
    setState('RESPONDING');

    if (intent.kind === 'locate') {
      const control = controlsCatalogue[intent.target];
      bus.emit('agent.intent.resolved', { intent: intent.id, target: intent.target, activationRequested: Boolean(intent.activationRequested) }, 'system');
      const answer = control.answer[profile.mode()] ?? control.answer.standard;
      const text = (intent.activationRequested ? texts.agent.activationPrefix : '') + answer;
      respond(text, 'locate', { target: intent.target });
      guide = { target: intent.target, intentId: intent.id, text };
      bus.emit('control.highlight', { target: intent.target }, 'system');
      armHalo();
      settle('WAITING_USER', 'guidance_shown');
      return;
    }

    if (intent.kind === 'boundary') {
      bus.emit('agent.intent.resolved', { intent: intent.id }, 'system');
      bus.emit('agent.boundary', { requested: intent.matched }, 'system');
      respond(texts.agent.boundary, 'boundary');
      bus.emit('agent.refused', { reason: 'driving_action_forbidden' }, 'system');
      settle('SILENT', 'boundary_answered');
      return;
    }

    if (intent.kind === 'unavailable') {
      // Fonction absente : on le dit, aucun bouton arbitraire n'est allumé.
      bus.emit('agent.intent.resolved', { intent: intent.id }, 'system');
      respond(texts.agent.unavailable, 'unavailable');
      settle('LISTENING', 'offer_catalogue');
      return;
    }

    // Demande non reconnue : clarification + catalogue, aucune action présumée.
    bus.emit('agent.clarify', { reason: intent.reason ?? 'no_match' }, 'system');
    respond(texts.agent.clarify, 'clarify');
    bus.emit('agent.clarification', { offered: Object.keys(controlsCatalogue) }, 'system');
    settle('LISTENING', 'clarification');
  }

  // ---------- B04 / B05 : répéter, expliquer, interrompre ----------
  function repeat({ source = 'user', channel = 'button' } = {}) {
    if (busy()) return ignore('agent.repeat', `agent_${state.toLowerCase()}`);
    bus.emit('agent.repeat', { channel }, source);
    if (guide) {
      respond(guide.text, 'locate', { target: guide.target, repeat: true });
      bus.emit('control.highlight', { target: guide.target, repeat: true }, 'system');
      armHalo();
      return true;
    }
    respond(lastText ?? texts.agent.nothingToRepeat, lastText ? 'repeat' : 'info');
    if (state === 'LISTENING') armListen();
    return true;
  }

  function explain({ source = 'user', channel = 'button' } = {}) {
    if (busy()) return ignore('agent.explain', `agent_${state.toLowerCase()}`);
    const about = guide?.target ?? null;
    bus.emit('agent.explain', { channel, about }, source);
    respond(about ? controlsCatalogue[about].explain : texts.agent.explainNone, 'explanation', about ? { target: about } : {});
    bus.emit('agent.explanation', { about }, 'system');
    if (guide) armHalo();
    if (state === 'LISTENING') armListen();
    return true;
  }

  // L'interruption est toujours possible, même pendant INTERPRETING / RESPONDING.
  function cancel({ source = 'user', channel = 'button', reason = 'user' } = {}) {
    if (state === 'CANCELLED') return ignore('agent.cancel', 'already_cancelled');
    if (state === 'SILENT' && !guide && !pending) return ignore('agent.cancel', 'nothing_to_cancel');
    clearTimers();
    pending = null;
    clearGuide('cancel');
    bus.emit('agent.cancel', { channel, reason }, source);
    bus.emit('agent.interrupted', {}, 'system');
    respond(texts.agent.cancelled, 'cancelled', { speak: false });
    setState('CANCELLED', reason);
    timers.settle = scheduler.later(() => {
      timers.settle = null;
      setState('SILENT', 'after_cancel');
    }, timings.cancelledMs);
    return true;
  }

  // ---------- guidage demandé par un agent EXTERNE (VIK) : halo seul, sans dialogue du simulé ----------
  function locateExternal(target, { origin = 'vik' } = {}) {
    if (!(target in controlsCatalogue)) return ignore('control.locate', 'unknown_control');
    clearGuide('new_request');
    guide = { target, intentId: 'external', text: '', external: true };
    bus.emit('control.highlight', { target, origin }, 'system');
    // Demande de l'équipe (11/12/2026) : la commande montrée par VIK clignote jusqu'à ce que le conducteur l'actionne
    // (pas de délai) ; elle s'éteint aussi sur une nouvelle demande, un arrêt ou un reset.
    return true;
  }

  // ---------- le conducteur a appuyé lui-même sur la commande montrée ----------
  bus.on('control.toggled', (evt) => {
    if (guide?.external && evt.payload.target === guide.target) { clearGuide('pressed'); return; }
    const awaited = guide?.target ?? (pending?.kind === 'locate' ? pending.target : null);
    if (!awaited || evt.payload.target !== awaited) return;
    clearTimers();
    pending = null;
    clearGuide('pressed');
    respond(texts.agent.found, 'found');
    setState('SILENT', 'control_found');
  });

  function reset() {
    clearTimers();
    pending = null;
    clearGuide('reset');
    lastText = null;
    setState('SILENT', 'reset');
  }

  function markError() {
    clearTimers();
    setState('ERROR', 'internal_error');
  }

  return {
    activate,
    submit,
    choose,
    repeat,
    explain,
    cancel,
    reset,
    markError,
    locateExternal,
    get state() { return state; },
    get guideTarget() { return guide?.target ?? null; },
    get lastText() { return lastText; },
  };
}
