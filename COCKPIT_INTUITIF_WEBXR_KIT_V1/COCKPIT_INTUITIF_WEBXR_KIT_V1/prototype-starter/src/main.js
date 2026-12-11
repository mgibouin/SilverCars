// Point d'entrée navigateur : charge le contrat data/*.json, assemble le noyau, branche la 3D
// (habitacle GLB + environnement 360°), la voix facultative, les entrées et le panneau expérimentateur.
//
// Paramètres d'URL utiles : ?debug (noyau exposé dans window.__cockpit) · ?video=2k|4k|off · ?model=off|citadine
//                            ?probe (sphère miroir pour régler l'orientation des reflets)
//                            ?vik   (agent vocal VIK de l'équipe : états dans le cockpit, script même avec Gemini)
//                            ?vikUrl=ws://… (autre adresse du hub VIK, ex. le faux studio des tests)
//                            ?vrExposure ?vrGain ?vrSaturation ?vrTone ?grade=vr (couleurs en casque : src/ui/grading.js)

import { CONTENT } from './content/index.js';
import { loadContractData } from './contract.js';
import { createCore } from './core.js';
import { createLedView, meshSegment } from './led.js';
import './ui/components.js';
import { attachGrading } from './ui/grading.js';
import { attachHands } from './ui/hands.js';
import { attachCockpitView } from './ui/cockpitView.js';
import { attachEnvironmentView } from './ui/environmentView.js';
import { loadCockpitModel, MODEL_PROFILES } from './ui/cockpitModel.js';
import { attachVoice } from './ui/voice.js';
import { attachInputs, KEYMAP } from './ui/inputs.js';
import { attachLabPanel } from './ui/labPanel.js';
import { VICS } from './content/vics.fr.js';
import { createScript, compileScriptForGemini } from './vik/vikScript.js';
import { inventoryContext } from './content/inventory.fr.js';
import { connectHub, connectOscBridge } from './vik/vikHub.js';
import { createVikController } from './vik/vikController.js';
import { attachVikView } from './vik/vikView.js';

const params = new URLSearchParams(location.search);
// Habitacle : nouveau cockpit Stellantis par défaut ; ?model=citadine = ancien cockpit ; ?model=off = habitacle primitif.
const MODEL_PROFILE = MODEL_PROFILES[params.get('model')] ?? MODEL_PROFILES.pebble;

async function boot() {
  const status = document.getElementById('status');
  let data;
  try {
    data = await loadContractData();
  } catch (err) {
    // Échec explicite : pas de scène « qui marche à moitié » sans contrat.
    status.textContent = `${CONTENT.texts.lab.dataMissing} (${err.message})`;
    document.body.dataset.ready = 'error';
    console.error('[cockpit] contrat data/*.json non chargé :', err);
    return;
  }

  const core = createCore({ data, content: CONTENT });

  const scene = document.querySelector('a-scene');
  if (!scene.hasLoaded) await new Promise((resolve) => scene.addEventListener('loaded', resolve, { once: true }));

  const view = attachCockpitView({ core, scene, content: CONTENT, leds: createLedView({ config: data.config, extraLevels: CONTENT.ledAlerts }) });
  const grading = attachGrading({ scene });
  attachHands({ scene });
  attachEnvironmentView({ core, scene, plan: CONTENT.environment });
  attachVoice({ core });
  let panel = null;
  attachInputs({ core, scene, content: CONTENT, onTogglePanel: () => panel?.togglePanel() });
  panel = attachLabPanel({ core, content: CONTENT, keymap: KEYMAP });

  // VR : la tête réelle est amenée à la place des yeux du conducteur (src/ui/cockpitView.js, recenter).
  // Recalage à l'entrée (deux fois : la première pose de la tête arrive après quelques images), après un
  // recentrage du casque (bouton Meta, appui long → « reset ») et à l'appui sur un joystick (manettes).
  const heightM = () => Number(document.getElementById('height')?.value) || data.config.world?.defaultCameraHeightM || 1.55;
  const recenterXR = (source = 'system') => {
    if (scene.renderer?.xr?.isPresenting) core.act('camera.recenter', { heightM: heightM(), mode: 'xr', source });
  };
  scene.addEventListener('enter-vr', () => {
    if (!scene.is('vr-mode')) return;
    setTimeout(recenterXR, 400);
    setTimeout(recenterXR, 1500);
  });
  scene.renderer.xr.addEventListener('sessionstart', () => {
    scene.renderer.xr.getReferenceSpace()?.addEventListener('reset', () => setTimeout(recenterXR, 100));
  });
  for (const id of ['CONTROLLER_LEFT', 'CONTROLLER_RIGHT']) {
    document.getElementById(id)?.addEventListener('thumbstickdown', () => recenterXR('participant'));
  }
  scene.addEventListener('exit-vr', () => core.act('camera.recenter', { heightM: heightM(), mode: 'desktop', source: 'system' }));

  // Résilience (§08) : toute erreur non prévue met la scène en pause, reset accessible.
  window.addEventListener('error', (e) => core.scenario.fail(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => core.scenario.fail(e.reason));

  core.boot();
  if (params.has('debug')) { window.__cockpit = core; window.__grading = grading; }
  // Agent vocal VIK : la liaison s'ouvre avec ?vik, ou dès qu'on choisit « VIK » dans le panneau.
  let vikReady = null;
  const startVik = () => {
    vikReady ??= (async () => {
      const agentFile = await fetch('/vik/agent.vik.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      let hub = null;
      const ctl = createVikController({
        core, mapping: VICS,
        script: agentFile ? createScript(agentFile) : null,
        // Script de l'équipe + emplacements des commandes du cockpit v30 (Louis décrit le bon endroit).
        scriptContext: agentFile ? `${compileScriptForGemini(agentFile)}

${inventoryContext(CONTENT.contractControls)}` : '',
        injectScript: VICS.injectScriptForGemini,
        auto: true,
        send: (cmd) => hub?.send(cmd) ?? false,
      });
      // Par défaut : le relais du serveur (/vik/events), même origine que la page → fonctionne en local (http)
      // comme depuis le casque en réseau (https/wss), sans régler VIK. ?vikUrl=… pour viser un autre hub.
      const relay = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/vik/events`;
      hub = connectHub({ url: params.get('vikUrl') || relay, onMessage: ctl.handle, onLink: ctl.setLink });
      connectOscBridge({ onMessage: ctl.handleOsc });
      attachVikView({ core, ctl, view, mapping: VICS });
      if (params.has('debug')) window.__vik = ctl;
      return ctl;
    })();
    return vikReady;
  };
  // Par défaut (mode automatique) : la liaison VIK s'ouvre au démarrage ; dès que le studio VIK est ouvert, le bouton
  // vocal du volant parle à VIK, sinon à l'agent simulé. ?agent=simule : agent simulé forcé (expériences sans VIK).
  const forced = params.get('agent');
  if (forced === 'simule' || forced === 'simulated') {
    core.bus.on('profile.agent.changed', (e) => { if (e.payload.agentMode === 'vik') startVik().then((ctl) => ctl.setAuto(false)); });
  } else {
    startVik().then((ctl) => { if (params.has('vik') || params.has('vics') || forced === 'vik') { ctl.setAuto(false); core.profile.setAgentMode('vik', 'researcher'); } });
  }
  document.body.dataset.ready = 'true';

  // Habitacle réaliste (GLB) : chargé après le démarrage ; en cas d'échec, l'habitacle primitif reste.
  if (params.get('model') !== 'off') {
    const api = await loadCockpitModel({ core, scene, profile: MODEL_PROFILE });
    if (params.has('debug')) window.__cockpitModel = api;
    if (api) {
      const regions = Object.fromEntries(Object.entries(api.ledRegions).map(([dir, meshes]) => [dir, meshes.map(meshSegment)]));
      view.useModel(api, createLedView({ config: data.config, regions, extraLevels: CONTENT.ledAlerts }));
      // Écrans du cockpit v30 selon le démarrage du véhicule (Start & Stop, levier de vitesse).
      api.setPower?.(core.drive.state);
      core.bus.on('drive.state', (e) => api.setPower?.(e.payload.state));
      core.act('camera.recenter', { heightM: api.eye.y, mode: view.isXR() ? 'xr' : 'desktop', source: 'system' });
    }
  }
  document.body.dataset.model = document.getElementById('COCKPIT_MODEL') ? 'glb' : 'primitive';
}

boot();
