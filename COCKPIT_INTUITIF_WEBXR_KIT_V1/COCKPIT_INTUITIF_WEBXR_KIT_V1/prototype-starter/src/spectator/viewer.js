// Vue spectateur — côté ÉCRAN (ordinateur relié au vidéoprojecteur), adresse : …/prototype-starter/?spectateur
// (demande de l'équipe, 14/12/2026).
//
// La page charge la même scène que le casque et REJOUE ce qu'il fait (src/spectator/source.js) :
//   - ses actions, avec leur heure d'origine : écrans, voyants, guidage de VIK, démarrage, bande LED réagissent pareil ;
//   - la pose de sa tête (caméra, légèrement lissée pour le confort du public) et le rayon de ses manettes ;
//   - le temps de la vidéo 360° (recalage continu : écart corrigé en douceur, saut si l'écart dépasse 0,4 s).
// Aucune interaction locale : souris, clavier et panneau expérimentateur sont inactifs ici.
//
// Réglages par l'adresse : &fov=75 (champ vertical, degrés) · &lissage=60 (ms, 0 = aucun) · &infos=off (sans bandeau).
// Touche H : afficher / masquer le bandeau d'informations. F11 : plein écran (survit au rechargement de la page).

export function attachSpectatorViewer({ core, scene, view, envView, ledTimeline, ledSound, radarChoice = null, content, params }) {
  const THREE = AFRAME.THREE;
  const $ = (id) => document.getElementById(id);
  const fov = Number(params.get('fov')) || 75;
  const smoothMs = params.has('lissage') ? Math.max(0, Number(params.get('lissage')) || 0) : 60;
  const initialAgentMode = core.profile.agentMode();

  document.body.classList.add('spectator');
  scene.setAttribute('vr-mode-ui', 'enabled', false);
  const camEl = $('CAMERA_DRIVER');
  camEl.removeAttribute('look-controls');
  camEl.removeAttribute('wasd-controls');
  camEl.setAttribute('camera', 'fov', fov);
  for (const id of ['CONTROLLER_LEFT', 'CONTROLLER_RIGHT']) $(id)?.setAttribute('visible', false);

  // ---------- rayons des manettes ----------
  const rays = {};
  for (const side of ['left', 'right']) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x7fd3ff, transparent: true, opacity: 0.85, depthTest: false }));
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }));
    line.renderOrder = dot.renderOrder = 999;
    line.frustumCulled = false;
    line.visible = dot.visible = false;
    scene.object3D.add(line, dot);
    rays[side] = { line, dot };
  }

  // ---------- mains suivies (squelette couleur peau : 25 articulations, os des doigts) ----------
  const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [8, 9], [0, 10], [10, 11], [11, 12], [12, 13], [13, 14],
    [0, 15], [15, 16], [16, 17], [17, 18], [18, 19], [0, 20], [20, 21], [21, 22], [22, 23], [23, 24], [5, 10], [10, 15], [15, 20]];
  const skin = new THREE.Color('#D9B39A');
  const handViews = {};
  for (const side of ['left', 'right']) {
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0075, 10, 8), new THREE.MeshBasicMaterial({ color: skin }), 25);
    const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BONES.length * 6), 3)),
      new THREE.LineBasicMaterial({ color: skin }));
    dots.frustumCulled = lines.frustumCulled = false;
    dots.visible = lines.visible = false;
    scene.object3D.add(dots, lines);
    handViews[side] = { dots, lines };
  }
  const tmpM4 = new THREE.Matrix4();
  function drawHands() {
    for (const side of ['left', 'right']) {
      const j = target?.hands?.[side];
      const { dots, lines } = handViews[side];
      dots.visible = lines.visible = Boolean(j);
      if (!j) continue;
      for (let k = 0; k < 25; k++) dots.setMatrixAt(k, tmpM4.makeTranslation(j[k * 3], j[k * 3 + 1], j[k * 3 + 2]));
      dots.instanceMatrix.needsUpdate = true;
      const pa = lines.geometry.attributes.position;
      BONES.forEach(([a, b], i) => { pa.setXYZ(i * 2, j[a * 3], j[a * 3 + 1], j[a * 3 + 2]); pa.setXYZ(i * 2 + 1, j[b * 3], j[b * 3 + 1], j[b * 3 + 2]); });
      pa.needsUpdate = true;
    }
  }

  // ---------- état reçu ----------
  let epoch = 0;          // décalage d'horodatage par séance rejouée (anti-rebond indépendant d'une séance à l'autre)
  let session = null;
  let source = null;
  let target = null;      // dernière pose de tête reçue
  let lastPoseAt = 0;
  let xr = false;
  let lastVideo = null;
  const head = { p: new THREE.Vector3(), q: new THREE.Quaternion(), ready: false };

  function resetLocal() {
    epoch += 1e7;
    core.scenario.reset({ source: 'system' });
    core.profile.setAgentMode(initialAgentMode, 'system');
    view.showExternal?.(null);
    ledTimeline?.setMode('auto');
    head.ready = false;
  }

  let pending = 0; // messages d'historique encore à rejouer (rattrapage : pas de sons du véhicule)
  function apply(msg) {
    try { handle(msg); } finally { if (msg.t !== 'init' && msg.t !== 'pose' && pending > 0) pending -= 1; }
    renderStatus();
  }
  function handle(msg) {
    switch (msg.t) {
      case 'init':
        source = msg.source;
        xr = msg.xr;
        if (session !== null || msg.session) resetLocal();
        session = msg.session;
        target = null;
        pending = msg.count ?? 0;
        break;
      case 'act':
        core.act(msg.action, msg.args ?? {}, { at: (msg.at ?? 0) + epoch });
        break;
      case 'agentMode': core.profile.setAgentMode(msg.mode, 'system'); break;
      case 'external': view.showExternal?.(msg.ext); showAgent(msg.ext); break;
      case 'ledMode': ledTimeline?.setMode(msg.mode, 'system'); break;
      case 'settings':
        if (msg.projection) envView?.setProjection?.(msg.projection);
        if (msg.radar && radarChoice && msg.radar !== radarChoice.key) radarChoice.set(msg.radar);
        break;
      case 'pose':
        target = msg;
        xr = msg.xr;
        lastPoseAt = performance.now();
        if (typeof msg.light === 'number') view.setLightLevel?.(msg.light);
        syncVideo(msg.video);
        break;
      default: break;
    }
  }

  // ---------- vidéo : même instant que dans le casque ----------
  function syncVideo(v) {
    lastVideo = v;
    const video = envView?.video;
    if (!v || !video || envView.showing !== 'video' || video.paused || !v.playing) { if (video) video.playbackRate = 1; return; }
    const drift = v.t + 0.05 - video.currentTime; // ≈ temps de transport du message
    if (Math.abs(drift) > 0.4) { video.currentTime = v.t + 0.05; video.playbackRate = 1; } else video.playbackRate = 1 + Math.max(-0.08, Math.min(0.08, drift * 0.5));
  }

  // ---------- caméra : pose de la tête du casque ----------
  const tmpM = new THREE.Matrix4();
  const tp = new THREE.Vector3();
  const tq = new THREE.Quaternion();
  const ts = new THREE.Vector3(1, 1, 1);
  let lastFrame = performance.now();
  function frame() {
    const now = performance.now();
    const dt = Math.min(100, now - lastFrame);
    lastFrame = now;
    if (target?.head) {
      tp.fromArray(target.head, 0);
      tq.fromArray(target.head, 3);
      if (!head.ready || !smoothMs) { head.p.copy(tp); head.q.copy(tq); head.ready = true; } else {
        const k = 1 - Math.exp(-dt / smoothMs);
        head.p.lerp(tp, k);
        head.q.slerp(tq, k);
      }
      // Pose MONDE voulue pour la caméra → pose locale de CAMERA_DRIVER (enfant de la place conducteur).
      const cam3 = camEl.getObject3D('camera');
      if (cam3) { cam3.position.set(0, 0, 0); cam3.quaternion.identity(); }
      const parent = camEl.object3D.parent;
      parent.updateMatrixWorld();
      tmpM.compose(head.p, head.q, ts).premultiply(new THREE.Matrix4().copy(parent.matrixWorld).invert());
      tmpM.decompose(camEl.object3D.position, camEl.object3D.quaternion, camEl.object3D.scale);
      camEl.object3D.rotation.setFromQuaternion(camEl.object3D.quaternion);
    }
    for (const side of ['left', 'right']) {
      const c = target?.[side];
      const { line, dot } = rays[side];
      line.visible = dot.visible = Boolean(c);
      if (!c) continue;
      const o = new THREE.Vector3().fromArray(c.pose, 0);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().fromArray(c.pose, 3));
      if (c.tip) { line.visible = false; dot.visible = true; dot.position.fromArray(c.tip); continue; } // sans pointeur
      const end = c.hit ? new THREE.Vector3().fromArray(c.hit) : o.clone().addScaledVector(dir, 1.2);
      line.geometry.attributes.position.setXYZ(0, o.x, o.y, o.z);
      line.geometry.attributes.position.setXYZ(1, end.x, end.y, end.z);
      line.geometry.attributes.position.needsUpdate = true;
      dot.visible = Boolean(c.hit);
      dot.position.copy(end);
    }
    drawHands();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- bandeau d'informations (public) ----------
  const hud = $('spectator-hud');
  if (hud) hud.hidden = params.get('infos') === 'off';
  window.addEventListener('keydown', (e) => { if (e.key === 'h' || e.key === 'H') hud.hidden = !hud.hidden; });
  function showAgent(ext) {
    const el = $('sp-agent');
    if (!el) return;
    el.textContent = ext?.title ?? 'Assistant';
    el.classList.toggle('on', Boolean(ext?.activity?.active));
  }
  core.bus.on('led.rendered', (e) => {
    const el = $('sp-danger');
    if (!el) return;
    const { direction, level, label } = e.payload;
    const alert = level && content.ledAlerts[level];
    el.hidden = !direction;
    if (direction) {
      el.textContent = `${alert?.label ?? level} · ${content.ledZones[direction]}${label ? ` — ${label}` : ''}`;
      el.style.setProperty('--led', alert?.color ?? '#fff');
    }
  });
  function renderStatus() {
    const el = $('sp-status');
    if (!el) return;
    const live = target && performance.now() - lastPoseAt < 2000;
    el.textContent = core.scenario.state === 'PAUSED' && source ? '⏸ Pause'
      : !ws || ws.readyState !== 1 ? 'Connexion au serveur…'
      : !source ? 'En attente du casque…'
        : live ? (xr ? '● En direct du casque (VR)' : '● En direct (hors VR)') : 'Casque connecté · en attente d’images';
    el.classList.toggle('live', Boolean(live && xr));
    const t = lastVideo?.t;
    $('sp-time').textContent = typeof t === 'number' && lastVideo.showing === 'video' ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '';
  }
  setInterval(renderStatus, 500);

  // Son de la bande LED sur l'écran spectateur : il faut un premier clic (règle des navigateurs).
  const start = $('spectator-start');
  if (start) {
    start.hidden = false;
    start.addEventListener('click', () => { ledSound?.unlock(); start.hidden = true; });
  }

  // ---------- liaison avec le relais ----------
  let ws = null;
  let retryMs = 1000;
  function connect() {
    try {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/spectator/ws?role=viewer`);
    } catch { setTimeout(connect, retryMs); return; }
    ws.addEventListener('open', () => { retryMs = 1000; renderStatus(); });
    ws.addEventListener('message', (e) => { try { apply(JSON.parse(e.data)); } catch (err) { console.warn('[spectateur]', err); } });
    ws.addEventListener('close', () => { renderStatus(); setTimeout(connect, retryMs); retryMs = Math.min(retryMs * 2, 8000); });
  }
  connect();

  return {
    get catchingUp() { return pending > 0; },
    get state() {
      return { source, session, xr, connected: ws?.readyState === 1, head: head.ready ? head.p.toArray().map((v) => Math.round(v * 1000) / 1000) : null,
        video: envView?.video ? { t: envView.video.currentTime, paused: envView.video.paused } : null };
    },
  };
}
