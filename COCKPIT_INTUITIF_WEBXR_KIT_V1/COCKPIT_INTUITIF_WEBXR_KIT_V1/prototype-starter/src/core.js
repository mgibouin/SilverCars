// Assemblage du noyau de simulation, SANS DOM ni A-Frame : utilisé tel quel par le navigateur
// (src/main.js) et par les tests Node (tests/*.test.mjs).

import { createBus } from './eventBus.js';
import { createScheduler } from './scheduler.js';
import { createContract } from './contract.js';
import { createProfile } from './profile.js';
import { createLogger } from './logger.js';
import { createControls } from './controls.js';
import { createDrive } from './drive.js';
import { createAgent } from './agent.js';
import { createScenarioRunner } from './scenario.js';
import { createEnvironment } from './environment.js';

// Actions du conducteur : bloquées pendant une pause (H04). « Stop » reste toujours possible.
const DRIVER_ACTIONS = new Set(['agent.button', 'agent.submit', 'agent.choose', 'agent.repeat', 'agent.explain', 'control.press', 'control.focus']);
const VIK_ROUTED = { 'agent.button': 'mic', 'agent.stop': 'interrupt', 'agent.choose': 'choose', 'agent.submit': 'text' };
// Commandes qui restent actives quand le prototype est en pause : levier (reprise), Start & Stop (retour au début).
const PAUSE_CONTROLS = new Set(['CTRL_GEAR_SELECTOR', 'CTRL_START_STOP']);
const DEBOUNCED_ACTIONS = new Set(['agent.button', 'agent.choose', 'agent.repeat', 'agent.explain', 'control.press']);

export function createCore({ data, content, env }) {
  const { texts, controls: controlsCatalogue, intents, activationVerbs, timings } = content;

  const scheduler = createScheduler(env);
  const bus = createBus({ now: scheduler.now });
  const contract = createContract(data);
  const profile = createProfile({ bus, config: data.config });
  const logger = createLogger({ bus, contract, profile });
  const controls = createControls({ bus, catalogue: controlsCatalogue });
  // L'agent s'abonne à control.toggled AVANT le scénario (ordre des événements du dossier).
  const agent = createAgent({ bus, scheduler, texts, controlsCatalogue, intents, activationVerbs, timings, profile });
  const scenario = createScenarioRunner({ bus, scheduler, agent, controls, contract });
  bus.setErrorHandler((err, evt) => scenario.fail(err, evt));
  // Environnement 360° : abonné après le scénario (il suit scenario.start / paused / resumed / reset).
  // Démarrage du véhicule (Start & Stop, levier de vitesse) : abonné avant l'environnement, qui le suit.
  // Pendant le trajet, le levier met le prototype en pause (et le reprend) ; Start & Stop revient au début.
  const drive = createDrive({ bus, pause: {
    toggle: () => scenario.togglePause({ source: 'user', reason: 'gear_selector' }),
    resume: () => scenario.resume({ source: 'user' }),
    isPaused: () => scenario.state === 'PAUSED',
  } });
  const environment = createEnvironment({ bus, plan: content.environment, scheduler });

  // T15 : un double appui rapide sur la même cible ne compte qu'une fois.
  const lastActionAt = new Map();
  function isDebounced(action, key, at) {
    if (!DEBOUNCED_ACTIONS.has(action)) return false;
    const id = `${action}:${key ?? ''}`;
    const now = at ?? scheduler.now();
    const previous = lastActionAt.get(id);
    lastActionAt.set(id, now);
    return previous != null && now - previous < timings.debounceMs;
  }

  /**
   * Point d'entrée unique de toutes les entrées (souris, contrôleur XR, clavier, panneau).
   * at : horodatage d'origine (vue spectateur : actions du casque rejouées avec leur heure, l'anti-rebond décide pareil).
   */
  // Observateurs des actions ACCEPTÉES (vue spectateur : src/spectator/source.js). Branchés ici, dans le moteur, et
  // non en remplaçant core.act : les modules d'entrée gardent leur propre référence à act dès leur démarrage.
  const actListeners = [];
  function onAct(fn) { actListeners.push(fn); return () => actListeners.splice(actListeners.indexOf(fn) >>> 0, 1); }
  function act(action, args = {}, opts = {}) {
    const at = opts.at ?? scheduler.now();
    const result = actInner(action, args, { at });
    if (result !== false) for (const fn of actListeners) { try { fn({ action, args, at }); } catch (err) { console.warn('[act]', err); } }
    return result;
  }

  function actInner(action, args, { at }) {
    const source = args.source ?? 'user';
    const pauseControl = action === 'control.press' && scenario.state === 'PAUSED' && PAUSE_CONTROLS.has(args.target);
    if (DRIVER_ACTIONS.has(action) && !scenario.acceptsDriverInput() && !pauseControl) {
      if (action !== 'control.focus') bus.emit('input.ignored', { action, reason: `scenario_${scenario.state.toLowerCase()}` }, 'system');
      return false;
    }
    if (isDebounced(action, args.target ?? args.intentId, at)) {
      bus.emit('input.ignored', { action, target: args.target ?? args.intentId ?? null, reason: 'debounce' }, 'system');
      return false;
    }
    // Mode agent VIK : les gestes vers l'agent sont relayés à VIK (src/vik/vikController.js), pas à l'agent simulé.
    if (profile.agentMode() === 'vik' && VIK_ROUTED[action]) {
      if (action === 'agent.stop') agent.cancel({ source, channel: args.channel ?? 'button' });
      // Le texte saisi n'est pas journalisé (données personnelles) : il ne transite que vers VIK.
      if (action === 'agent.submit') { vikText?.(String(args.text ?? '')); bus.emit('vik.request', { action: 'text', chars: String(args.text ?? '').length }, source); return true; }
      bus.emit('vik.request', { action: VIK_ROUTED[action], option: args.intentId ?? args.option ?? null }, source);
      return true;
    }
    switch (action) {
      case 'agent.button': return agent.activate({ source, channel: args.channel ?? 'agent_button' });
      case 'control.locate': return agent.locateExternal(args.target, { origin: args.origin ?? 'vik' });
      case 'profile.agent': return profile.setAgentMode(args.mode, 'researcher');
      case 'agent.submit': return agent.submit(args.text, { source, channel: args.channel ?? 'text' });
      case 'agent.choose': return agent.choose(args.intentId, { source, channel: args.channel ?? 'chip' });
      case 'agent.repeat': return agent.repeat({ source, channel: args.channel ?? 'button' });
      case 'agent.explain': return agent.explain({ source, channel: args.channel ?? 'button' });
      case 'agent.stop': return agent.cancel({ source, channel: args.channel ?? 'button' });
      case 'control.press': return controls.press(args.target, { source, device: args.device ?? 'unknown' });
      case 'control.focus': return controls.focus(args.target, { source, device: args.device ?? 'unknown' });
      case 'scenario.start': return scenario.start(args.scenarioId, { source: 'researcher' });
      case 'scenario.reset': return scenario.reset({ source: 'researcher' });
      case 'scenario.pause': return scenario.togglePause({ source: 'researcher' });
      case 'camera.recenter':
        bus.emit('camera.recenter', { heightM: args.heightM }, args.source ?? 'researcher');
        bus.emit('camera.recentered', { heightM: args.heightM, mode: args.mode ?? 'desktop' }, 'system');
        return true;
      case 'environment.toggle': return environment.toggle('researcher');
      case 'environment.quality': return environment.setQuality(args.quality, 'researcher');
      // Vue 3 du dossier : contrôle visuel de la bande LED par l'expérimentateur (aucun lien avec un risque).
      case 'led.test':
        bus.emit('led.test', { direction: args.direction ?? null, level: args.level ?? null }, 'researcher');
        return true;
      case 'profile.mode': return profile.setMode(args.mode, 'researcher');
      case 'profile.voice': return profile.setVoice(args.wanted, 'researcher');
      case 'experiment.export': {
        bus.emit('experiment.export', {}, 'researcher');
        const json = logger.exportJSON();
        bus.emit('test.exported', { eventCount: logger.count() }, 'system');
        return json;
      }
      default:
        bus.emit('input.ignored', { action, reason: 'unknown_action' }, 'system');
        return false;
    }
  }

  // Canal direct (hors journal) pour le texte libre envoyé à VIK — branché par src/vik/vikController.js.
  let vikText = null;

  /** A01 : la personne prend place ; la scène est prête. */
  function boot() {
    bus.emit('driver.enter', {}, 'user');
    bus.emit('scene.ready', { cameraHeightM: data.config.world?.defaultCameraHeightM ?? 1.55 }, 'system');
    scenario.ready();
    environment.boot();
  }

  return { bus, scheduler, contract, profile, logger, controls, agent, scenario, environment, drive, act, onAct, boot, content,
    setVikTextSink(fn) { vikText = fn; } };
}
