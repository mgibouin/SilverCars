// Chef d'orchestre VIK ↔ cockpit. Sans DOM : testable dans Node avec un faux hub.
//
// Qui exécute le script d'interaction de l'agent ?
//   - moteur « local » (ou simulé) : VIK lui-même → le prototype applique ses événements decision / signal / stage ;
//   - moteur « gemini »            : VIK n'applique PAS les patterns → le prototype exécute le script sur la
//                                    transcription (user.text), avec la même règle que VIK (src/vik/vikScript.js),
//                                    et l'envoie aussi à Gemini en « context » au début de la conversation.
// Dans les deux cas, les effets passent par les mêmes règles du cockpit : un signal MONTRE une commande, jamais ne
// l'active (dossier §07). Le journal ne garde aucune transcription ni aucun nom (seulement des longueurs et des IDs).

import { initialVikState, reduceVik } from './vikHub.js';
import { translateVicsMessage } from '../adapters/vics.js';
import { parseIntent } from '../intents.js';

export function createVikController({ core, mapping, script = null, scriptContext = '', send = () => false, injectScript = true, auto = true }) {
  const { bus } = core;
  let state = initialVikState();
  let stage = script?.startStage ?? '';
  let inject = injectScript;
  let lastScriptLine = '';
  let autoMode = auto;
  // Message d'accueil de l'agent (persona « greeting ») : VIK le dit lui-même au démarrage d'une conversation.
  const greeting = String(script?.agent.settings.greeting ?? '').trim();
  let scriptPending = false;   // script à envoyer à Gemini APRÈS l'accueil (sinon il couperait l'accueil)
  const listeners = new Set();

  // Mode automatique : VIK dès que le studio est joignable et ouvert ; l'agent simulé sinon (le cockpit reste utilisable).
  const available = () => state.link === 'open' && state.app;
  function autoSelect() {
    if (!autoMode) return;
    const want = available() ? 'vik' : 'simulated';
    if (core.profile.agentMode() !== want) core.profile.setAgentMode(want, 'system');
  }

  // Conversation ouverte dans le studio (micro actif) : tout état autre que repos, fin ou erreur.
  const inConversation = () => !['idle', 'ended', 'error'].includes(state.state);
  const scriptMode = () => (state.engine === 'gemini' ? 'prototype' : 'vik');
  const notify = () => listeners.forEach((fn) => fn(view()));
  const view = () => ({ ...state, stage: scriptMode() === 'prototype' ? stage : state.stage, scriptMode: scriptMode(), scriptLoaded: Boolean(script), lastScriptLine, inject, auto: autoMode });

  function command(cmd, reason) {
    const sent = send(cmd);
    bus.emit('vik.command', { type: cmd.type, sent, reason }, 'system');
    return sent;
  }

  // ---------- effets du script → cockpit ----------
  function locate(rule, origin, key) {
    bus.emit('vik.effect', { origin, key, action: rule?.action ?? null, target: rule?.target ?? null, status: rule?.status ?? 'inconnu' }, 'system');
    if (rule?.action === 'locate' && rule.status === 'pret') core.act('control.locate', { target: rule.target, origin });
  }
  function applySignal(name, value, origin) {
    const t = translateVicsMessage({ type: 'signal', name, value }, mapping);
    bus.emit('vik.signal', { origin, name, value }, 'system');
    if (t) locate(t, origin, `${name}:${value}`);
  }
  function applyEntry(entry, origin) {
    if (!entry || entry.table !== 'commandes') return;
    locate(translateVicsMessage({ type: 'decision', entry }, mapping), origin, entry.key);
  }
  function applyEffects(effects, origin) {
    for (const step of effects) {
      if (step.do === 'signal') applySignal(step.name, step.value, origin);
      else if (step.do === 'go' && script?.hasStage(step.stage)) { stage = step.stage; bus.emit('vik.stage', { stage, origin }, 'system'); }
      else if (step.do === 'choices') { state = { ...state, question: step.question, choices: step.options }; }
      else if (step.do === 'mood') { state = { ...state, mood: step.mood }; }
      else if (step.do === 'say') { lastScriptLine = step.text; }
      else if (step.do === 'answer') { lastScriptLine = `(réponse libre) ${step.instruction}`; }
      else if (step.do === 'osc') bus.emit('vik.osc', { origin, address: step.address }, 'system');
    }
  }

  function sendScript() {
    scriptPending = false;
    command({ type: 'context', text: scriptContext }, 'script_for_gemini');
    bus.emit('vik.script.injected', { chars: scriptContext.length }, 'system');
  }

  // ---------- messages du hub ----------
  function handle(msg) {
    const prev = state.state;
    state = reduceVik(state, msg);
    if (state.state !== prev) bus.emit('vik.state', { state: state.state, prev, engine: state.engine || null }, 'system');

    switch (msg.type) {
      case 'hello': bus.emit('vik.hello', { app: state.app, engine: state.engine || null, scriptMode: scriptMode() }, 'system'); break;
      case 'start':
        stage = script?.startStage ?? '';
        if (scriptMode() === 'prototype' && script) {
          // Gemini Live interrompt sa génération en cours dès qu'il reçoit un message : envoyé maintenant, le script
          // couperait l'accueil que VIK vient de lui demander. On attend la fin de l'accueil.
          if (inject && scriptContext) { if (greeting) scriptPending = true; else sendScript(); }
          const d = script.onMoment('start', { stage });
          if (d) applyEffects(script.effects(d), 'prototype');
        }
        break;
      case 'user.text': {
        if (scriptPending) sendScript(); // la personne a parlé avant la fin de l'accueil
        const text = String(msg.text ?? '');
        bus.emit('vik.user.text', { chars: text.length, typed: Boolean(msg.typed) }, 'system');
        const guidedBefore = core.agent.guideTarget;
        if (scriptMode() === 'prototype' && script && text.trim()) {
          const d = script.decide(text, { stage, speaker: msg.speaker ?? null });
          bus.emit('vik.decision', { origin: 'prototype', kind: d.kind, pattern: d.pattern?.id ?? null, score: d.score, entry: d.entry }, 'system');
          applyEffects(script.effects(d, { said: text, speaker: msg.speaker ?? '' }), 'prototype');
          applyEntry(d.entry, 'prototype');
        }
        // Commande nommée par la personne (« où est le frein à main ? ») que le script de l'équipe ne montre pas :
        // le prototype la montre lui-même (dictionnaire des commandes du cockpit, inventaire v30 compris).
        if (scriptMode() === 'prototype' && text.trim() && core.agent.guideTarget === guidedBefore) {
          const intent = parseIntent(text, { intents: (core.content?.intents ?? []).filter((i) => i.kind === 'locate') });
          if (intent.kind === 'locate' && intent.target !== guidedBefore) {
            bus.emit('vik.decision', { origin: 'prototype', kind: 'cockpit', pattern: intent.id, score: null, entry: null }, 'system');
            core.act('control.locate', { target: intent.target, origin: 'prototype' });
          }
        }
        break;
      }
      case 'decision':
        if (scriptMode() === 'vik') {
          bus.emit('vik.decision', { origin: 'vik', kind: msg.kind ?? '', pattern: msg.pattern?.id ?? null, score: msg.score ?? null, entry: msg.entry ?? null }, 'system');
          applyEntry(msg.entry, 'vik');
        }
        break;
      case 'signal': if (scriptMode() === 'vik') applySignal(msg.name, msg.value, 'vik'); break;
      case 'stage': if (scriptMode() === 'vik') bus.emit('vik.stage', { stage: msg.stage, origin: 'vik' }, 'system'); break;
      case 'bot.end':
        bus.emit('vik.bot.end', { chars: String(msg.text ?? '').length }, 'system');
        if (scriptPending) sendScript();
        break;
      case 'interrupted': if (scriptPending) sendScript(); break;
      case 'ended': scriptPending = false; break;
      case 'ui.choices': bus.emit('vik.choices', { count: (msg.options || []).length }, 'system'); break;
      case 'error': bus.emit('vik.error', { code: msg.code ?? '', fatal: Boolean(msg.fatal) }, 'system'); break;
      default: break;
    }
    if (msg.type === 'hello' || msg.type === 'error') autoSelect();
    notify();
  }

  /** Message OSC relayé par tools/serve.mjs : « /commande phares » = signal commande:phares. */
  function handleOsc({ address, args = [] }) {
    const name = String(address || '').split('/').filter(Boolean).pop() ?? '';
    applySignal(name, String(args[0] ?? ''), 'osc');
    notify();
  }

  function setLink(link) {
    state = { ...state, link };
    if (link !== 'open') state.app = false;
    bus.emit('vik.link', { link }, 'system');
    autoSelect();
    notify();
  }

  // ---------- commandes venues du cockpit ----------
  bus.on('vik.request', (e) => {
    const { action, option } = e.payload;
    if (action === 'mic') {
      // Bouton vocal du volant = Start / Stop du studio VIK. Aucune conversation → Start (VIK dit son accueil) ;
      // conversation en cours, quel que soit son état → Stop. VIK ne démarre jamais sans cet appui.
      if (inConversation()) command({ type: 'stop' }, 'mic_button');
      else command({ type: 'start' }, 'mic_button');
    } else if (action === 'interrupt') command({ type: 'interrupt' }, 'stop');
    else if (action === 'stop') command({ type: 'stop' }, 'researcher');
    else if (action === 'start') command({ type: 'start' }, 'researcher');
    else if (action === 'choose' && option) {
      // VIK renvoie ensuite le choix comme user.text : le script s'y applique alors normalement.
      command({ type: 'choose', option }, 'chip');
    }
  });
  // Ce que fait le conducteur, transmis à l'agent comme contexte (Gemini : contexte ; local : patterns « signal »).
  bus.on('control.toggled', (e) => {
    if (core.profile.agentMode() === 'vik' && inConversation()) command({ type: 'signal', name: 'cockpit', value: `${e.payload.target}:${e.payload.enabled ? 'on' : 'off'}` }, 'driver_action');
  });

  // Texte libre (voix simulée saisie par l'expérimentateur) : envoyé tel quel à VIK, jamais journalisé.
  core.setVikTextSink?.((text) => { if (text.trim()) command({ type: 'text', text }, 'typed'); });

  return {
    handle,
    handleOsc,
    setLink,
    subscribe(fn) { listeners.add(fn); fn(view()); return () => listeners.delete(fn); },
    setInject(on) { inject = Boolean(on); notify(); },
    /** auto : VIK si disponible, sinon simulé ; false : l'expérimentateur a choisi l'agent à la main. */
    setAuto(on) { autoMode = Boolean(on); autoSelect(); notify(); },
    get auto() { return autoMode; },
    get state() { return view(); },
  };
}
