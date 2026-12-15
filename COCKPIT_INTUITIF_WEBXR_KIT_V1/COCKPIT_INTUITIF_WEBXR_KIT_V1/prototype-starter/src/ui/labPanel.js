// Panneau expérimentateur (EXPERIMENTER_PANEL) : déclencher, interrompre, rejouer, régler, exporter.
// Indépendant des interactions conducteur ; repliable (touche L) pour ne pas gêner la personne testée.
// Invisible en casque : TODO lot 3 (commande expérimentateur pendant une session VR).

const MODE_LABELS = { discreet: 'Discret', standard: 'Standard', explanatory: 'Explicatif' };

export function attachLabPanel({ core, content, keymap, ledTimeline = null, ledSound = null, radarChoice = null }) {
  const { bus, scenario, agent, controls, profile, logger } = core;
  const { texts } = content;
  const $ = (id) => document.getElementById(id);
  const lab = $('lab');
  const status = (message) => { $('status').textContent = message; };

  // ---------- bande LED : une ligne par zone, un bouton par niveau d'alerte (src/content/led.fr.js) ----------
  const ledGrid = $('led-alerts');
  if (ledGrid && content.ledAlerts) {
    for (const [direction, zone] of Object.entries(content.ledZones)) {
      const row = document.createElement('div');
      row.className = 'led-row';
      row.append(Object.assign(document.createElement('span'), { className: 'led-zone', textContent: zone }));
      for (const [level, alert] of Object.entries(content.ledAlerts)) {
        const btn = Object.assign(document.createElement('button'), { type: 'button', textContent: alert.label });
        btn.dataset.lab = 'led';
        btn.dataset.direction = direction;
        btn.dataset.level = level;
        btn.style.setProperty('--led', alert.color);
        btn.title = `${zone} · ${alert.label}`;
        row.append(btn);
      }
      ledGrid.append(row);
    }
    bus.on('led.rendered', (e) => {
      const { direction, level, origin, label } = e.payload;
      const alert = level && content.ledAlerts[level];
      $('led-status').textContent = direction
        ? `${content.ledZones[direction]} · ${alert?.label ?? level}${origin === 'video' && label ? ` — ${label}` : ''}`
        : 'éteinte';
      ledGrid.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.direction === direction && b.dataset.level === level));
    });
  }

  // Mode de la bande : automatique (dangers de la vidéo, src/content/ledTimeline.fr.js) ou manuel (grille ci-dessus).
  const ledMode = $('led-mode');
  const showLedMode = () => {
    if (!ledMode) return;
    const auto = ledTimeline?.mode === 'auto';
    ledMode.textContent = auto ? 'Mode : automatique (vidéo)' : 'Mode : manuel';
    ledMode.classList.toggle('on', auto);
  };
  if (ledMode) {
    ledMode.hidden = !ledTimeline;
    ledMode.addEventListener('click', () => { ledTimeline?.setMode(ledTimeline.mode === 'auto' ? 'manual' : 'auto'); });
    bus.on('led.mode', showLedMode);
    showLedMode();
  }

  const soundBtn = $('led-sound');
  if (soundBtn) {
    soundBtn.hidden = !ledSound;
    const showSound = () => { soundBtn.textContent = ledSound?.enabled ? 'Son : activé' : 'Son : coupé'; soundBtn.classList.toggle('on', !!ledSound?.enabled); };
    soundBtn.addEventListener('click', () => { ledSound?.unlock(); ledSound?.setEnabled(!ledSound.enabled); showSound(); });
    showSound();
  }

  // Son du radar : variante au choix (même tonalité), écoute immédiate au changement.
  const radarSel = $('radar-variant');
  if (radarSel && radarChoice) {
    for (const [k, v] of Object.entries(content.ledSound.variants)) radarSel.append(new Option(v.label, k));
    radarSel.value = radarChoice.key;
    radarSel.addEventListener('change', () => { ledSound?.unlock(); radarChoice.set(radarSel.value); ledSound?.preview('GRAVE', 3); });
    $('radar-preview')?.addEventListener('click', () => { ledSound?.unlock(); ledSound?.preview(radarSel.dataset.level ?? 'GRAVE', 3); });
    for (const b of document.querySelectorAll('[data-radar-level]')) b.addEventListener('click', () => { ledSound?.unlock(); ledSound?.preview(b.dataset.radarLevel, 3); });
  }

  // ---------- boutons ----------
  const handlers = {
    start: (btn) => core.act('scenario.start', { scenarioId: btn.dataset.scenario }),
    pause: () => core.act('scenario.pause'),
    reset: () => core.act('scenario.reset'),
    'agent-button': () => core.act('agent.button', { channel: 'researcher_panel' }),
    'press-fog': () => core.act('control.press', { target: 'FOG_LIGHT_BUTTON', device: 'researcher_panel' }),
    stop: () => core.act('agent.stop', { channel: 'researcher_panel' }),
    recenter: () => core.act('camera.recenter', { heightM: Number($('height').value) }),
    export: () => download(core.act('experiment.export')),
    'env-toggle': () => core.act('environment.toggle'),
    led: (btn) => {
      ledTimeline?.setMode('manual'); // un appui manuel reprend la main sur la vidéo
      core.act('led.test', { direction: btn.dataset.direction ?? null, level: btn.dataset.level ?? null });
    },
    'toggle-panel': () => togglePanel(),
  };
  document.querySelectorAll('[data-lab]').forEach((btn) => {
    btn.addEventListener('click', () => handlers[btn.dataset.lab]?.(btn));
  });

  function togglePanel() {
    const hide = !lab.hidden;
    lab.hidden = hide;
    $('lab-reopen').hidden = !hide;
  }

  // ---------- demande du conducteur (voix simulée) ----------
  $('say-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('say-input');
    if (!input.value.trim()) return;
    core.act('agent.submit', { text: input.value, channel: 'simulated_voice' });
    input.value = '';
  });
  const quick = $('quick-phrases');
  for (const phrase of content.quickPhrases) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = `« ${phrase} »`;
    btn.addEventListener('click', () => core.act('agent.submit', { text: phrase, channel: 'simulated_voice' }));
    quick.append(btn);
  }

  // ---------- réglages ----------
  const mode = $('mode');
  for (const m of profile.modes()) mode.append(new Option(MODE_LABELS[m] ?? m, m));
  mode.value = profile.mode();
  mode.addEventListener('change', () => core.act('profile.mode', { mode: mode.value }));

  const voice = $('voice');
  voice.checked = profile.voiceWanted();
  if (!profile.voiceSupported()) {
    voice.disabled = true;
    $('voice-status').textContent = '(non disponible ici)';
  }
  voice.addEventListener('change', () => core.act('profile.voice', { wanted: voice.checked }));

  const height = $('height');
  const showHeight = () => { $('height-out').textContent = `${Number(height.value).toFixed(2).replace('.', ',')} m`; };
  height.value = String(core.contract.config.world?.defaultCameraHeightM ?? 1.55);
  showHeight();
  height.addEventListener('input', () => { showHeight(); core.act('camera.recenter', { heightM: Number(height.value) }); });

  // Environnement 360° et habitacle.
  const envQuality = $('env-quality');
  envQuality.value = core.environment.quality;
  envQuality.addEventListener('change', () => core.act('environment.quality', { quality: envQuality.value }));
  const ENV_LABELS = { still: 'image fixe (à l’arrêt)', playing: 'lecture', paused: 'en pause', ended: 'fin du segment', blocked: 'lecture bloquée par le navigateur : cliquez dans la scène', unavailable: 'vidéo indisponible (npm run video)' };
  bus.on('environment.state', (e) => {
    $('env-status').textContent = `${ENV_LABELS[e.payload.status] ?? e.payload.status} · ${e.payload.quality ?? ''}`;
    envQuality.value = e.payload.quality ?? envQuality.value;
  });
  bus.on('cockpit.model.loaded', (e) => {
    $('model-status').textContent = `Habitacle : modèle 3D de l’équipe${e.payload.model ? ` « ${e.payload.model} »` : ''} (${e.payload.triangles.toLocaleString('fr-FR')} triangles, ${e.payload.ledSegments} segments LED).`;
    // La place conducteur vient du modèle : la hauteur des yeux par défaut aussi.
    height.min = (e.payload.eyeHeightM - 0.25).toFixed(2);
    height.max = (e.payload.eyeHeightM + 0.25).toFixed(2);
    height.value = String(e.payload.eyeHeightM);
    showHeight();
  });
  bus.on('cockpit.model.unavailable', (e) => {
    $('model-status').textContent = `Habitacle : volumes simplifiés (modèle 3D non chargé : ${e.payload.reason}).`;
  });

  $('key-list').append(...keymap.map((k) => {
    const li = document.createElement('li');
    li.innerHTML = `<kbd></kbd> <span></span>`;
    li.querySelector('kbd').textContent = k.label;
    li.querySelector('span').textContent = `${k.text}${k.who === 'E' ? ' (expérimentateur)' : ''}`;
    return li;
  }));

  // ---------- état, journal en direct, résumé ----------
  const SCENARIO_LABELS = { IDLE: 'chargement', READY: 'prêt', RUNNING: 'en cours', RESOLVED: 'résolu', REVIEW: 'terminé (bilan)', PAUSED: 'en pause' };
  function renderReadout() {
    $('ro-scenario').textContent = `${scenario.current ?? 'aucun'} · ${SCENARIO_LABELS[scenario.state] ?? scenario.state}`;
    $('ro-agent').textContent = agent.state;
    // Commandes du scénario, puis le nombre de commandes de l'inventaire v30 allumées (elles sont 60+).
    const snap = controls.snapshot();
    const main = Object.keys(content.contractControls ?? content.controls).map((id) => `${content.controls[id].label} ${snap[id] ? '●' : '○'}`);
    const others = Object.entries(snap).filter(([id, on]) => on && !(id in (content.contractControls ?? {})));
    if (content.contractControls) main.push(`autres ${others.length ? `● ${others.map(([id]) => content.controls[id].label).join(', ')}` : '○'}`);
    $('ro-controls').textContent = main.join(' · ');
  }

  const liveLog = $('live-log');
  let pending = false;
  function renderLog() {
    pending = false;
    const rows = logger.last(12).reverse().map((e) => {
      const li = document.createElement('li');
      const step = e.stepId ? ` [${e.stepId}]` : '';
      const ids = e.interactionIds.length ? ` ${e.interactionIds.join(',')}` : '';
      li.textContent = `${String(e.atMs).padStart(6, ' ')} ms  ${e.type}${step}${ids}  · ${e.source}`;
      if (e.type === 'input.ignored') li.className = 'muted';
      return li;
    });
    liveLog.replaceChildren(...rows);
    renderReadout();
  }
  bus.on('*', () => { if (!pending) { pending = true; requestAnimationFrame(renderLog); } });

  bus.on('scenario.start', () => { status(texts.lab.s1Started); $('summary').hidden = true; });
  bus.on('scenario.reset', () => { status(texts.lab.reset); $('summary').hidden = true; });
  bus.on('scenario.paused', (e) => status(e.payload.reason === 'error' ? texts.lab.error : texts.lab.paused));
  bus.on('scenario.resumed', () => status(texts.lab.resumed));
  bus.on('input.ignored', (e) => {
    if (e.payload.reason === 'not_implemented_in_lot_1') status(texts.lab.notInLot1);
  });
  bus.on('scenario.complete', (e) => {
    const s = e.payload;
    const seconds = (ms) => (ms == null ? '—' : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);
    $('summary').hidden = false;
    $('summary').textContent = [
      `${texts.lab.s1Complete} Durée ${seconds(s.durationMs)}`,
      s.foundWithHelp ? `trouvé avec le halo (halo → appui ${seconds(s.timeFromHighlightMs)})` : 'trouvé sans aide',
      `aide ${s.helpRequests} · répéter ${s.repeats} · pourquoi ${s.explains} · stop ${s.cancels}`,
      `clarifications ${s.clarifications} · refus ${s.refusals} · mauvais boutons ${s.wrongPresses}`,
    ].join('\n');
    status(texts.lab.s1Complete);
  });
  // ---------- export ----------
  function download(json) {
    if (typeof json !== 'string') return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cockpit-journal-${scenario.current ?? 'session'}-${logger.count()}evt.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  status(profile.voiceSupported() ? texts.lab.ready : `${texts.lab.ready} ${texts.lab.voiceUnsupported}`);
  renderReadout();
  return { togglePanel, status };
}
