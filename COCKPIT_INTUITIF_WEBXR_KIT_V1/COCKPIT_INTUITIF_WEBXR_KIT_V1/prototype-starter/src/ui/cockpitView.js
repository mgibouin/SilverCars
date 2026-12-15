// Rendu 3D : traduit les événements du bus en état visuel du cockpit.
// Ne prend AUCUNE décision : toute la logique est dans src/core.js et ses modules.
// Fonctionne avec l'habitacle primitif (repli, lot 1) ET avec le modèle GLB (useModel).

const COLORS = {
  cap: '#4A5878',
  capOn: '#6B7FA8',
  capGuided: '#7E9BEA',
  tellOff: '#2A3450',
  tellOn: '#5FD08A',
  halo: '#5B8CFF',
  haloOuter: '#A9C1FF',
  dashLabelBg: '#26355A',
  dashLabelText: '#DCE5F7',
  agentCap: '#3B5CCC',
  chip: '#22408D',
  chipText: '#FFFFFF',
  screenBg: '#0D1944',
};

const LIGHT_BY_STATE = {
  SILENT: '#5A6785',
  LISTENING: '#4C7DFF',
  INTERPRETING: '#4C7DFF',
  RESPONDING: '#8FB0FF',
  WAITING_USER: '#4C7DFF',
  CANCELLED: '#5A6785',
  ERROR: '#EEAF44',
};

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const nums = (value, fallback) => (value ?? fallback).split(' ').map(Number);

export function attachCockpitView({ core, scene, content, leds: initialLeds }) {
  const { bus, agent, scenario, controls } = core;
  const { texts, intents } = content;
  const $ = (id) => document.getElementById(id);
  let leds = initialLeds;
  let model = null; // API de src/ui/cockpitModel.js quand le GLB est chargé
  let external = null; // affichage piloté par un agent externe (VIK) : { title, text, chips, color }

  // ---------- 1. Composants posés par JS (voir components.js) ----------
  for (const el of scene.querySelectorAll('[data-action]')) {
    const [ringWidth, ringHeight, ringZ, ringY] = nums(el.dataset.ring, '0.1 0.06 0 0');
    el.setAttribute('ci-clickable', { action: el.dataset.action, target: el.dataset.target ?? '', ringWidth, ringHeight, ringZ, ringY });
    // Commande propre à un modèle (ex. touche vocale de la console) : inactive tant que le modèle ne la rattache pas.
    if (el.dataset.modelOnly !== undefined) { el.setAttribute('ci-clickable', 'enabled', false); el.object3D.visible = false; }
  }
  for (const el of scene.querySelectorAll('[data-label]')) {
    const onCap = el.classList.contains('on-cap');
    el.setAttribute('ci-panel', {
      text: texts.dashLabels[el.dataset.label] ?? el.dataset.label,
      width: onCap ? 0.07 : 0.14,
      height: onCap ? 0.036 : 0.026,
      fontPx: onCap ? 26 : 24,
      bg: onCap ? COLORS.agentCap : COLORS.dashLabelBg,
      color: onCap ? '#FFFFFF' : COLORS.dashLabelText,
      radiusPx: 6,
      weight: '700',
    });
  }

  const screen = $('ASSISTANT_SCREEN');
  const chips = ['CHIP_1', 'CHIP_2', 'CHIP_3', 'CHIP_4'].map($);

  /**
   * Disposition de l'écran assistant : message en haut, 4 boutons de réponse (2 × 2) en bas.
   * Primitif : écran flottant 0,305 × 0,262 m. Modèle : écran central tactile du tableau de bord.
   */
  function layoutAssistant(width, height, { bezel = true } = {}) {
    const pad = 0.006;
    const screenH = height * 0.56;
    const chipH = (height - screenH - pad * 3) / 2;
    const chipW = (width - pad * 3) / 2;
    $('ASSISTANT_BEZEL').object3D.visible = bezel;
    $('ASSISTANT_BEZEL').setAttribute('width', width);
    $('ASSISTANT_BEZEL').setAttribute('height', height);
    $('ASSISTANT_BEZEL').setAttribute('position', '0 0 -0.004');
    screen.setAttribute('position', `0 ${height / 2 - pad - screenH / 2} 0`);
    screen.setAttribute('ci-panel', {
      width: width - pad * 2, height: screenH, align: 'left', bg: COLORS.screenBg, border: '#2B3F7A', borderPx: 3,
      title: texts.stateLabels.SILENT, text: lastText, fontPx: 30, titlePx: 19, radiusPx: 12,
    });
    $('ASSISTANT_LIGHT').setAttribute('position', `${-width / 2 + pad + 0.012} ${height / 2 - pad - 0.011} 0.002`);
    const rowY = [height / 2 - pad * 2 - screenH - chipH / 2, height / 2 - pad * 3 - screenH - chipH * 1.5];
    chips.forEach((chip, i) => {
      chip.setAttribute('position', `${(i % 2 ? 1 : -1) * (chipW / 2 + pad / 2)} ${rowY[i < 2 ? 0 : 1]} 0.001`);
      chip.setAttribute('ci-panel', { width: chipW, height: chipH, margin: 0.06, bg: COLORS.chip, color: COLORS.chipText, fontPx: 22, radiusPx: 10 });
      chip.setAttribute('ci-clickable', { ringWidth: chipW * 0.95, ringHeight: chipH * 0.95, ringZ: -0.001 });
    });
    renderScreen();
    renderChips();
  }

  for (const chip of chips) chip.setAttribute('ci-clickable', { action: 'none', enabled: false });

  // Halo : deux contours (le « halo doux » du dossier), respiration lente sauf préférence « mouvement réduit ».
  const halo = $('FOG_LIGHT_HIGHLIGHT');
  const haloInner = document.createElement('a-entity');
  const haloOuter = document.createElement('a-entity');
  haloOuter.setAttribute('position', '0 0 -0.001');
  halo.append(haloOuter, haloInner);
  halo.setAttribute('animation__breathe', {
    property: 'scale', from: '1 1 1', to: '1.08 1.08 1', dur: 1500, dir: 'alternate', loop: true,
    easing: 'easeInOutSine', pauseEvents: 'ci-pause', resumeEvents: 'ci-resume', enabled: !reducedMotion(),
  });

  // ---------- 2. Écran assistant, voyant, boutons de réponse ----------
  let lastText = texts.screen.idleHint;
  /** Activité de l'IA pour les voyants du modèle (micro de l'écran, témoins des touches vocales). */
  function assistantActivity() {
    if (external) return external.activity ?? { active: false, listening: false };
    return { active: !['SILENT', 'CANCELLED', 'ERROR'].includes(agent.state), listening: agent.state === 'LISTENING' };
  }
  function renderScreen() {
    model?.setAssistantActivity?.(assistantActivity());
    if (external) {
      screen.setAttribute('ci-panel', { title: external.title, text: external.text });
      $('ASSISTANT_LIGHT').setAttribute('material', 'color', external.color);
      model?.setStatusColor(external.color);
      return;
    }
    const title = scenario.state === 'PAUSED' ? texts.stateLabels.PAUSED : (texts.stateLabels[agent.state] ?? '');
    screen.setAttribute('ci-panel', { title, text: lastText });
    const color = LIGHT_BY_STATE[agent.state] ?? LIGHT_BY_STATE.SILENT;
    $('ASSISTANT_LIGHT').setAttribute('material', 'color', color);
    model?.setStatusColor(agent.state === 'SILENT' || agent.state === 'CANCELLED' ? '#0A1430' : color);
  }

  const catalogueChips = Object.keys(content.controls)
    .map((target) => ({ target, intent: intents.find((i) => i.kind === 'locate' && i.target === target) }))
    .filter((x) => x.intent)
    .slice(0, 3)
    .map(({ target, intent }) => ({ label: content.controls[target].chip, action: 'agent.choose', intent: intent.id }));

  function chipsFor(state) {
    if (state === 'LISTENING') return [...catalogueChips, { label: texts.chips.close, action: 'agent.stop' }];
    if (state === 'WAITING_USER') {
      return [
        { label: texts.chips.repeat, action: 'agent.repeat' },
        { label: texts.chips.why, action: 'agent.explain' },
        { label: texts.chips.stop, action: 'agent.stop' },
      ];
    }
    return [];
  }

  function renderChips() {
    const list = external ? external.chips : (scenario.state === 'PAUSED' ? [] : chipsFor(agent.state));
    chips.forEach((chip, i) => {
      const spec = list[i];
      chip.object3D.visible = Boolean(spec);
      chip.setAttribute('ci-clickable', spec
        ? { action: spec.action, intent: spec.intent ?? '', target: '', enabled: true }
        : { enabled: false });
      if (spec) chip.setAttribute('ci-panel', 'text', spec.label);
    });
  }

  // ---------- 3. Commandes : témoin, appui, halo ----------
  const guided = { target: null };

  function capOf(target) { return $(target)?.querySelector('.cap'); }
  function paintControl(target) {
    const el = $(target);
    if (!el) return;
    const on = controls.isOn(target);
    if (model?.isBound(target)) {
      model.setOn(target, on);
      model.setGuided(target, guided.target === target);
      return;
    }
    const cap = capOf(target);
    if (cap && target !== 'AGENT_BUTTON') {
      cap.setAttribute('material', 'color', guided.target === target ? COLORS.capGuided : (on ? COLORS.capOn : COLORS.cap));
    }
    el.querySelector('.tell')?.setAttribute('material', 'color', on ? COLORS.tellOn : COLORS.tellOff);
  }

  function pressFeedback(target) {
    if (model?.isBound(target)) { model.press(target); return; }
    const cap = capOf(target);
    if (!cap) return;
    const p = cap.getAttribute('position');
    cap.setAttribute('animation__press', {
      property: 'position', from: `${p.x} ${p.y} ${p.z - 0.006}`, to: `${p.x} ${p.y} ${p.z}`, dur: 180, easing: 'easeOutQuad',
    });
  }

  function showHalo(target) {
    const el = $(target);
    if (!el) return;
    // data-halo = « largeur hauteur dx dy [dz] » dans le repère de la commande (orientée pour le modèle).
    const [w, h, dx, dy, dz = 0.034] = nums(el.dataset.halo, '0.1 0.066 0 0.01');
    const offset = new AFRAME.THREE.Vector3(dx, dy, dz).applyQuaternion(el.object3D.quaternion);
    halo.object3D.position.copy(el.object3D.position).add(offset);
    halo.object3D.quaternion.copy(el.object3D.quaternion);
    haloInner.setAttribute('ci-panel', { width: w, height: h, bg: 'transparent', border: COLORS.halo, borderPx: 9, radiusPx: 16 });
    haloOuter.setAttribute('ci-panel', { width: w + 0.012, height: h + 0.012, bg: 'transparent', border: COLORS.haloOuter, borderPx: 5, radiusPx: 22 });
    // Cockpit v30 : seule la zone d'éclairage du modèle signale la commande (bleu clignotant), pas de contour ajouté.
    halo.object3D.visible = model?.overlays !== false;
    const previous = guided.target;
    guided.target = target;
    if (previous && previous !== target) paintControl(previous);
    paintControl(target);
  }

  function hideHalo() {
    halo.object3D.visible = false;
    const previous = guided.target;
    guided.target = null;
    if (previous) paintControl(previous);
  }

  // ---------- 4. Abonnements ----------
  bus.on('agent.respond', (evt) => { lastText = evt.payload.text; renderScreen(); });
  bus.on('agent.state.changed', () => { renderScreen(); renderChips(); });
  bus.on('scenario.state.changed', () => { renderScreen(); renderChips(); });
  bus.on('control.highlight', (evt) => showHalo(evt.payload.target));
  bus.on('control.highlight.clear', () => hideHalo());
  bus.on('control.toggled', (evt) => { pressFeedback(evt.payload.target); paintControl(evt.payload.target); });
  bus.on('agent.activate', (evt) => pressFeedback(evt.payload.channel === 'agent_button_console' ? 'AGENT_BUTTON_CONSOLE' : 'AGENT_BUTTON'));
  bus.on('scenario.paused', () => halo.emit('ci-pause'));
  bus.on('scenario.resumed', () => halo.emit('ci-resume'));
  bus.on('scenario.reset', () => {
    hideHalo();
    Object.keys(content.controls).forEach(paintControl);
    leds.clear();
    lastText = texts.screen.idleHint;
    renderScreen();
    renderChips();
  });
  bus.on('scenario.start', () => {
    Object.keys(content.controls).forEach(paintControl);
    leds.clear();
    lastText = texts.screen.idleHint;
    renderScreen();
  });
  // Vue 3 du dossier : contrôle visuel de la bande LED (expérimentateur). led.rendered confirme le rendu.
  // led.timeline : même rendu, piloté par les dangers repérés dans la vidéo (src/ledTimeline.js).
  const renderLed = (evt, origin) => {
    const { direction, level, alertId = null, label = null } = evt.payload;
    const lit = direction && level ? leds.set(direction, level) : (leds.clear(), true);
    bus.emit('led.rendered', {
      direction: lit ? direction : null, level: lit ? level : null, segments: leds.litCount(), origin, alertId, label,
    }, 'system');
  };
  bus.on('led.test', (evt) => renderLed(evt, 'manual'));
  bus.on('led.timeline', (evt) => renderLed(evt, 'video'));

  // Combiné cohérent avec l'extérieur : à l'arrêt sur image fixe, « en roulage » quand le trajet vidéo défile.
  // Vitesse fictive = allure de la prise de vue (à pied, ≈ 5 km/h) — affichée comme simulation.
  bus.on('environment.state', (evt) => {
    const moving = evt.payload.status === 'playing';
    $('CLUSTER_DISPLAY')?.setAttribute('ci-cluster', moving
      ? { gear: 'D', speed: 5, caption: 'Trajet vidéo · simulation' }
      : { gear: 'P', speed: 0, caption: 'À l’arrêt · simulation' });
  });

  // A05 : hauteur des yeux et recentrage.
  const camera = $('CAMERA_DRIVER');
  const rig = $('DRIVER_RIG');
  const INITIAL_PITCH_DEG = -18; // regard vers le tableau de bord au démarrage (bureau)
  // Place des yeux dans le plan (x, z) : celle du modèle (DRIVER_EYE) ou celle de l'habitacle primitif.
  const seat = () => {
    const [x, z] = (rig.dataset.seat ?? '-0.37 0').split(' ').map(Number);
    return { x, z };
  };
  function recenter(heightM) {
    const s = seat();
    if (scene.renderer?.xr?.isPresenting) {
      // En VR, la pose de la tête est portée par la caméra three.js, enfant de CAMERA_DRIVER (qu'A-Frame remet
      // à zéro). On déplace la place conducteur pour que les yeux RÉELS arrivent à la place des yeux du modèle,
      // quelle que soit la taille de la personne, assise ou debout. Espace « local » : origine = tête au départ,
      // regard vers l'avant du véhicule ; le bouton Meta (appui long) recentre aussi (événement « reset »).
      const head = camera.getObject3D('camera')?.position ?? new AFRAME.THREE.Vector3();
      rig.object3D.position.set(s.x - head.x, heightM - head.y, s.z - head.z);
      return;
    }
    rig.object3D.position.set(s.x, 0, s.z);
    // En sortant de la VR, la caméra three.js garde la dernière pose de la tête : on l'efface.
    const cam3 = camera.getObject3D('camera');
    if (cam3) { cam3.position.set(0, 0, 0); cam3.quaternion.identity(); }
    camera.object3D.position.y = heightM;
    const look = camera.components['look-controls'];
    if (look) {
      look.pitchObject.rotation.x = AFRAME.THREE.MathUtils.degToRad(INITIAL_PITCH_DEG);
      look.yawObject.rotation.y = 0;
    }
  }
  bus.on('camera.recentered', (evt) => recenter(evt.payload.heightM));
  recenter(core.contract.config.world?.defaultCameraHeightM ?? 1.55);

  // Disposition initiale (habitacle primitif).
  layoutAssistant(0.305, 0.262, { bezel: true });
  leds.clear();

  return {
    recenter,
    isXR: () => Boolean(scene.renderer?.xr?.isPresenting),
    /** Écran et voyant pilotés par l'agent VIK (états, sous-titres, choix) ; null = agent simulé. */
    showExternal(d) { external = d; renderScreen(); renderChips(); },
    /** Voyant qui « respire » avec la voix (niveaux VIK, ~30 fois/s) : intensité seulement, sans redessiner l'écran. */
    setLightLevel(level) {
      model?.setStatusLevel?.(level);
      $('ASSISTANT_LIGHT').object3D.scale.setScalar(1 + Math.min(1, level) * 0.8);
    },
    /** Bascule sur l'habitacle GLB : écran central, LED segmentées, boutons du modèle. */
    useModel(api, newLeds) {
      model = api;
      if (newLeds) { leds = newLeds; leds.clear(); }
      // Écran du modèle affiché tel quel : ni écran d'assistant, ni voyant, ni boutons de réponse par-dessus.
      if (api.overlays === false) $('ASSISTANT_INDICATOR').object3D.visible = false;
      const s = api.overlays === false ? null : api.screens.center;
      if (s) {
        // La partie gauche de l'écran central est masquée par la jante depuis l'œil du conducteur :
        // le message et les boutons de réponse n'occupent que la partie visible (vérifié sur capture).
        const inset = s.insetLeft ?? 0;
        const right = new AFRAME.THREE.Vector3(1, 0, 0).applyQuaternion(s.quat);
        const group = $('ASSISTANT_INDICATOR');
        group.object3D.position.copy(s.center).addScaledVector(s.normal, s.lift ?? 0.003).addScaledVector(right, inset / 2);
        group.object3D.quaternion.copy(s.quat);
        layoutAssistant(s.width - inset - 0.01, s.height - 0.008, { bezel: false });
      }
      Object.keys(content.controls).forEach(paintControl);
      renderScreen();
    },
  };
}
