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
import { buildLedPlan, createLedTimeline } from './ledTimeline.js';
import { createLedSound } from './ledSound.js';
import { createCarSounds, createAudioContextProvider, loadSample } from './carSounds.js';
import { createSpeedometer } from './speed.js';
import { createSteeringPlayer } from './steering.js';
import { navAt, formatDistance } from './navigation.js';
import { detectAt } from './detection.js';
import { attachSpectatorSource } from './spectator/source.js';
import { attachSpectatorViewer } from './spectator/viewer.js';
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
  // Mains en VR : toucher du bout du doigt ; pointeurs laser seulement avec ?pointeurs=on (src/ui/hands.js).
  const hands = attachHands({ scene, pointers: params.get('pointeurs') === 'on' });
  const envView = attachEnvironmentView({ core, scene, plan: CONTENT.environment });
  // Bande LED pilotée par les dangers de la vidéo (src/content/ledTimeline.fr.js) ; le panneau bascule en manuel.
  // Son de la bande : suit la zone allumée (vidéo ou manuel) ; autorisé au premier geste (clic, casque, commande).
  // Un seul contexte audio (bande LED + sons du véhicule).
  const audio = createAudioContextProvider();
  // Sons de l'équipe (assets/sounds/) : ping radar de la bande LED, clic du clignotant ; repli synthétisé sinon.
  // Ping radar : trois variantes (src/content/led.fr.js > LED_SOUND), choix mémorisé sur l'appareil ou ?radar=…
  const radarVariants = Object.fromEntries(Object.entries(CONTENT.ledSound.variants).map(([k, v]) => [k, loadSample(audio, v.sample)]));
  const radarChoice = {
    key: [params.get('radar'), localStorage.getItem('ci.radar.variant'), CONTENT.ledSound.default].find((k) => k && radarVariants[k]),
    set(k) { if (!radarVariants[k]) return false; this.key = k; try { localStorage.setItem('ci.radar.variant', k); } catch { /* privé */ } core.bus.emit('led.sound', { variant: k }, 'researcher'); return true; },
  };
  const samples = {
    radar: { get buffer() { return radarVariants[radarChoice.key]?.buffer ?? null; }, get error() { return radarVariants[radarChoice.key]?.error ?? null; } },
    indicator: loadSample(audio, CONTENT.carSounds.indicatorSample),
  };
  const ledSound = createLedSound({ alerts: CONTENT.ledAlerts, pan: CONTENT.ledGlide.pan, makeContext: audio, sample: samples.radar });
  // Sons du véhicule : mise sous tension (Start & Stop), passage en D (levier). src/carSounds.js, src/content/car.fr.js.
  let viewerRef = null; // vue spectateur : pas de sons pendant le rattrapage d'une séance en cours
  const carSounds = createCarSounds({ getContext: audio, settings: CONTENT.carSounds, muted: () => Boolean(viewerRef?.catchingUp), samples });
  core.bus.on('drive.state', (e) => {
    if (e.payload.state === 'started' && e.payload.from === 'off') carSounds.start();
    else if (e.payload.state === 'drive') carSounds.drive();
  });
  // Vitesse au combiné et dans l'affichage tête haute, d'après la vidéo (src/speed.js, src/content/speed.data.js).
  let modelApi = null;
  const speedometer = createSpeedometer({
    bus: core.bus, data: CONTENT.speed, getTime: () => envView?.video?.currentTime, apply: (kmh) => modelApi?.setSpeed?.(kmh),
  });
  // Volant et clignotants au fil de la vidéo (src/steering.js, src/content/steering.data.js) : lus à chaque image
  // (composant de scène : fonctionne aussi dans le casque, où requestAnimationFrame de la page est suspendu).
  const steering = createSteeringPlayer({
    bus: core.bus, data: CONTENT.steering, getTime: () => envView?.video?.currentTime,
    applyWheel: (deg) => modelApi?.setSteering?.(deg),
    onIndicator: (side) => modelApi?.setIndicator?.(side),
    onLamp: (side, lit) => { modelApi?.setIndicatorLamp?.(side, lit); carSounds.tick(lit); },
    // Clignotant à mettre soi-même (src/content/car.fr.js > MANUAL_INDICATOR) : fin = fin de la manœuvre mesurée.
    manual: CONTENT.manualIndicator && {
      ...CONTENT.manualIndicator,
      untilS: CONTENT.steering.indicators.find((m) => m.side === CONTENT.manualIndicator.side
        && m.fromS <= CONTENT.manualIndicator.holdAtS + 2 && m.toS > CONTENT.manualIndicator.holdAtS)?.toS ?? CONTENT.manualIndicator.holdAtS + 2,
    },
    onPrompt: (side, on) => modelApi?.setIndicatorPrompt?.(side, on),
    onReminder: () => carSounds.reminder(),
    pauseVideo: () => core.bus.emit('environment.command', { action: 'pause', reason: 'indicator_wait' }, 'system'),
    resumeVideo: () => core.bus.emit('environment.command', { action: 'resume', reason: 'indicator_done' }, 'system'),
  });
  // Écran central vivant : GPS et Détection 360° au fil de la vidéo (src/navigation.js, src/detection.js, src/ui/screenLive.js).
  // L'usager signalé par la bande LED est entouré dans le panneau de la couleur de l'alerte.
  let ledFocus = null;
  core.bus.on('led.rendered', (e) => {
    const p = e.payload;
    if (p.origin !== 'video') return;
    ledFocus = p.alertId && p.level ? { id: p.alertId, level: p.level } : null;
  });
  const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  let liveTick = 0;
  const liveFrame = () => {
    if (!modelApi?.setLive || core.drive.state === 'off') return;
    const t = core.drive.state === 'drive' && envView?.showing === 'video' ? (envView.video.currentTime || 0) : 0;
    const style = ledFocus && CONTENT.ledAlerts[ledFocus.level];
    const highlight = style ? { id: ledFocus.id, color: style.color, fill: hexA(style.color, 0.22) } : null;
    modelApi.setLive({ detection: detectAt(CONTENT.detection, t), highlight });
    if (liveTick++ % 3) return; // GPS : ≈ 3 fois par seconde suffit (flèche qui avance à 10 km/h)
    const L = CONTENT.route.labels;
    const nav = navAt(CONTENT.route, CONTENT.speed, t);
    nav.distLabel = nav.turn === 'arrive' && nav.distToTurnM < 8 ? L.arrived : formatDistance(nav.distToTurnM, L);
    nav.remainingLabel = `${Math.round(nav.remainingM / 10) * 10} m`;
    modelApi.setLive({ nav });
  };
  setInterval(liveFrame, 100);
  if (!AFRAME.components['ci-frame-tick']) AFRAME.registerComponent('ci-frame-tick', { tick() { this.fn?.(); } });
  scene.setAttribute('ci-frame-tick', '');
  scene.components['ci-frame-tick'].fn = () => steering.tick();
  core.bus.on('led.rendered', (e) => ledSound.update(e.payload.direction, e.payload.level));
  core.bus.on('scenario.paused', () => ledSound.setPaused(true));   // levier en plein trajet : pause
  // Pause au levier : le combiné et le sélecteur passent sur P ; à la reprise, D (src/ui/cockpitModel.js > setPaused).
  core.bus.on('scenario.paused', () => modelApi?.setPaused?.(true));
  core.bus.on('scenario.resumed', () => modelApi?.setPaused?.(false));
  core.bus.on('scenario.reset', () => modelApi?.setPaused?.(false));
  core.bus.on('scenario.resumed', () => ledSound.setPaused(false));
  core.bus.on('scenario.reset', () => ledSound.setPaused(false));
  // Le navigateur n'autorise le son qu'après un geste. Dans le casque, les appuis des manettes passent par la session
  // WebXR (select / squeeze), pas par la page : on débloque aussi le son sur ces gestes-là.
  const unlockAudio = () => { const c = audio(); if (c && c.state !== 'running') c.resume?.().catch?.(() => {}); ledSound.unlock(); };
  core.bus.on('control.press', unlockAudio);
  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, unlockAudio, { capture: true });
  scene.addEventListener('enter-vr', unlockAudio);
  scene.renderer.xr.addEventListener('sessionstart', () => {
    const session = scene.renderer.xr.getSession();
    for (const type of ['selectstart', 'select', 'squeezestart']) session?.addEventListener(type, unlockAudio);
    unlockAudio();
  });
  const ledTimeline = createLedTimeline({
    bus: core.bus,
    plan: buildLedPlan(CONTENT.ledTimeline.alerts, { ...CONTENT.ledTimeline, speed: CONTENT.speed }),
    getTime: () => envView?.video?.currentTime,
  });
  // Vue spectateur (?spectateur) : écran du vidéoprojecteur qui rejoue ce que fait le casque. Aucune interaction
  // locale, ni panneau, ni agent VIK (une seule liaison VIK : celle du casque).
  const spectator = params.has('spectateur') || params.has('spectator');
  let panel = null;
  if (!spectator) {
    attachVoice({ core });
    attachInputs({ core, scene, content: CONTENT, onTogglePanel: () => panel?.togglePanel() });
    panel = attachLabPanel({ core, content: CONTENT, keymap: KEYMAP, ledTimeline, ledSound, radarChoice });
  }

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
  if (spectator) {
    const viewer = attachSpectatorViewer({ core, scene, view, envView, ledTimeline, ledSound, radarChoice, content: CONTENT, params });
    viewerRef = viewer;
    if (params.has('debug')) Object.assign(window, { __spectator: viewer, __ledTimeline: ledTimeline, __ledSound: ledSound, __car: { sounds: carSounds, speedometer, steering, samples, radarChoice } });
    document.body.dataset.ready = 'true';
  } else {
    // Diffusion vers la vue spectateur (désactivable : ?diffusion=off). La pose n'est envoyée que si un écran regarde.
    if (params.get('diffusion') !== 'off') {
      const src = attachSpectatorSource({ core, scene, view, envView, ledTimeline, radarChoice, pointers: hands.pointers, vikMode: () => core.profile.agentMode() === 'vik' });
      if (params.has('debug')) window.__spectatorSource = src;
    }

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
    if (params.has('debug')) Object.assign(window, { __ledTimeline: ledTimeline, __ledSound: ledSound, __car: { sounds: carSounds, speedometer, steering, samples, radarChoice } });
    document.body.dataset.ready = 'true';
  }

  // Habitacle réaliste (GLB) : chargé après le démarrage ; en cas d'échec, l'habitacle primitif reste.
  if (params.get('model') !== 'off') {
    const api = await loadCockpitModel({ core, scene, profile: MODEL_PROFILE });
    if (params.has('debug')) window.__cockpitModel = api;
    if (api) {
      const regions = Object.fromEntries(Object.entries(api.ledRegions).map(([dir, meshes]) => [dir, meshes.map((m) => meshSegment(m, { glow: CONTENT.ledGlide.glow }))]));
      // Repère lumineux glissant : point central au repos dès que la voiture est démarrée (src/content/led.fr.js).
      const leds = createLedView({ config: data.config, regions, extraLevels: CONTENT.ledAlerts, glide: CONTENT.ledGlide });
      view.useModel(api, leds);
      leds.setRest(core.drive.state !== 'off');
      core.bus.on('drive.state', (e) => leds.setRest(e.payload.state !== 'off'));
      if (params.has('debug')) window.__leds = leds;
      // Écrans du cockpit v30 selon le démarrage du véhicule (Start & Stop, levier de vitesse).
      api.setPower?.(core.drive.state);
      modelApi = api;
      api.setSpeed?.(speedometer.kmh ?? 0);
      api.setSteering?.(steering.wheel);
      api.setIndicator?.(steering.side);
      core.bus.on('drive.state', (e) => api.setPower?.(e.payload.state));
      core.act('camera.recenter', { heightM: api.eye.y, mode: view.isXR() ? 'xr' : 'desktop', source: 'system' });
    }
  }
  document.body.dataset.model = document.getElementById('COCKPIT_MODEL') ? 'glb' : 'primitive';
}

boot();
