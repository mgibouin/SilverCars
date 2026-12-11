// États de VIK DANS l'expérience VR : écran central (état + sous-titres), voyant qui suit la voix,
// choix de l'agent en boutons tactiles. Visible en casque comme sur écran.
// + section du panneau expérimentateur (liaison, moteur, qui exécute le script, décisions).

const ENGINE = { gemini: 'Gemini (en ligne)', local: 'local', '': '—' };

export function attachVikView({ core, ctl, view, mapping }) {
  const { profile, bus } = core;
  const $ = (id) => document.getElementById(id);
  let lastKey = '';

  const clip = (s, n) => (s.length > n ? `…${s.slice(-n)}` : s);

  function render(s) {
    if (profile.agentMode() !== 'vik') { if (lastKey) { lastKey = ''; view.showExternal(null); } return; }
    const st = mapping.states[s.state] ?? mapping.states.idle;
    let title = `${s.name || 'Agent VIK'} · ${st.label}`;
    let text;
    if (s.link !== 'open') { title = 'Agent VIK · hors ligne'; text = mapping.offline; } else if (!s.app) text = mapping.noStudio;
    else if (s.error && mapping.errors?.[s.error.code] && ['idle', 'ended', 'error'].includes(s.state)) text = mapping.errors[s.error.code];
    else {
      const heard = s.userPartial || s.userText;
      const parts = [];
      // Texte court = police plus grande sur l'écran réel (lisibilité à tester en casque).
      if (heard) parts.push(`Vous : « ${clip(heard, 50)} »`);
      if (s.botText) parts.push(clip(s.botText, 110));
      if (s.question) parts.push(s.question);
      text = parts.join('\n') || '…';
    }
    const chips = (s.choices || []).slice(0, 4).map((o) => ({ label: String(o), action: 'agent.choose', intent: String(o) }));
    // Échange en cours avec l'IA (voyants du modèle : micro de l'écran, témoins des touches vocales).
    const activity = { active: s.link === 'open' && !['idle', 'ended', 'error'].includes(s.state), listening: s.link === 'open' && s.state === 'listening' };
    const key = JSON.stringify([title, text, chips.map((c) => c.label), st.color, activity]);
    if (key === lastKey) return; // les niveaux (~30/s) ne redessinent pas l'écran
    lastKey = key;
    view.showExternal({ title, text, chips, color: s.link === 'open' ? st.color : mapping.states.error.color, activity });
  }

  ctl.subscribe((s) => {
    render(s);
    if (profile.agentMode() === 'vik') view.setLightLevel(s.state === 'speaking' ? s.levels.bot : s.levels.user);
    renderPanel(s);
  });
  bus.on('profile.agent.changed', () => { lastKey = 'force'; render(ctl.state); renderPanel(ctl.state); });

  // ---------- panneau expérimentateur ----------
  function renderPanel(s) {
    if (!$('vik-panel')) return;
    $('vik-link').textContent = s.link === 'open' ? (s.app ? 'connecté au studio' : 'connecté · studio fermé') : (s.link === 'connecting' ? 'connexion…' : 'non connecté');
    $('vik-engine').textContent = ENGINE[s.engine] ?? s.engine;
    $('vik-script').textContent = !s.scriptLoaded ? 'script non chargé (aucun .vik.json)'
      : s.scriptMode === 'prototype' ? 'exécuté par le prototype (Gemini n’applique pas les patterns)' : 'exécuté par VIK';
    // Erreur expliquée ici aussi : sur le cockpit v30, l'écran du modèle n'affiche pas de texte du prototype.
    const err = s.error && mapping.errors?.[s.error.code];
    $('vik-state').textContent = `${s.state}${s.stage ? ` · étape ${s.stage}` : ''}${err ? ` — ${err}` : ''}`;
    const d = core.logger.all().filter((e) => e.type === 'vik.decision').at(-1)?.payload;
    $('vik-decision').textContent = d ? `${d.pattern ?? d.kind}${d.score != null ? ` (${d.score})` : ''}${d.entry ? ` · ${d.entry.key}` : ''} · ${d.origin}` : '—';
    $('vik-line').textContent = s.lastScriptLine || '—';
    $('vik-inject').checked = s.inject;
    $('vik-agent-now').textContent = profile.agentMode() === 'vik' ? 'VIK' : 'simulé';
  }

  const select = $('agent-mode');
  const syncSelect = () => { if (select) select.value = ctl.auto ? 'auto' : profile.agentMode(); };
  select?.addEventListener('change', () => {
    if (select.value === 'auto') { ctl.setAuto(true); return; }
    ctl.setAuto(false);
    core.act('profile.agent', { mode: select.value });
  });
  bus.on('profile.agent.changed', syncSelect);
  syncSelect();
  for (const btn of document.querySelectorAll('[data-vik]')) {
    btn.addEventListener('click', () => bus.emit('vik.request', { action: btn.dataset.vik }, 'researcher'));
  }
  $('vik-inject')?.addEventListener('change', (e) => ctl.setInject(e.target.checked));
  fetch('/bridge/status').then((r) => r.json()).then((st) => {
    if ($('vik-osc')) $('vik-osc').textContent = st.oscPort ? `OSC reçu sur udp 127.0.0.1:${st.oscPort}` : `relais OSC inactif${st.oscError ? ` (${st.oscError})` : ''}`;
  }).catch(() => { if ($('vik-osc')) $('vik-osc').textContent = 'relais OSC indisponible (serveur sans pont)'; });

  render(ctl.state);
  renderPanel(ctl.state);
}
