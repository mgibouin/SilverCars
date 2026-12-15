// Vue spectateur — côté CASQUE (demande de l'équipe, 14/12/2026).
// La page diffuse ce que fait la personne, pour qu'un ordinateur relié au vidéoprojecteur rejoue la même scène :
//   - chaque action acceptée (appui, levier, Start & Stop, VIK…) avec son heure ;
//   - le mode de l'agent (simulé / VIK), l'état affiché par VIK (sans transcription), le mode de la bande LED,
//     le calage de la vidéo 360° ;
//   - 30 fois par seconde, et seulement si un écran spectateur est connecté : pose de la tête, des manettes et de
//     leur rayon, temps de la vidéo.
// Rien n'est enregistré : le serveur garde l'historique de la séance en mémoire (rattrapage d'un spectateur en retard).
// Désactiver : ?diffusion=off dans l'adresse.

const round = (v) => Math.round(v * 1000) / 1000;
const NOT_MIRRORED = new Set(['experiment.export', 'camera.recenter', 'environment.quality']);

export function attachSpectatorSource({ core, scene, view, envView, ledTimeline, radarChoice = null, pointers = false, vikMode = () => false, rateHz = 30 }) {
  const THREE = AFRAME.THREE;
  const session = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  let ws = null;
  let viewers = 0;
  let poseTimer = null;
  let retryMs = 1000;
  const queue = [];

  function send(msg) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
    else if (msg.t !== 'pose') { queue.push(msg); if (queue.length > 2000) queue.shift(); }
  }

  function connect() {
    try {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/spectator/ws?role=source`);
    } catch { setTimeout(connect, retryMs); return; }
    ws.addEventListener('open', () => {
      retryMs = 1000;
      // Reconnexion : la séance est renvoyée en entier (le relais l'a peut-être perdue).
      ws.send(JSON.stringify({ t: 'hello', session }));
      for (const m of history) ws.send(JSON.stringify(m));
      queue.length = 0;
      sendSettings();
    });
    ws.addEventListener('message', (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      if (msg.t === 'viewers') { viewers = msg.n; syncPose(); }
    });
    ws.addEventListener('close', () => { viewers = 0; syncPose(); setTimeout(connect, retryMs); retryMs = Math.min(retryMs * 2, 8000); });
    ws.addEventListener('error', () => { /* suivi d'un close */ });
  }

  // Historique local de la séance (renvoyé à la reconnexion au relais).
  const history = [];
  function record(msg) {
    history.push(msg);
    if (history.length > 5000) history.shift();
    send(msg);
  }

  // ---------- actions ----------
  // Toutes les actions acceptées par le moteur, quel que soit le chemin (manettes, souris, clavier, panneau, VIK).
  core.onAct(({ action, args, at }) => {
    if (NOT_MIRRORED.has(action)) return;
    // Mode VIK : le texte saisi ne transite que vers VIK, jamais vers le spectateur (données personnelles).
    const clean = action === 'agent.submit' && vikMode() ? { ...args, text: '' } : args;
    record({ t: 'act', action, args: clean, at });
  });

  // ---------- mode de l'agent, état de VIK, bande LED ----------
  core.bus.on('profile.agent.changed', (e) => record({ t: 'agentMode', mode: e.payload.agentMode }));
  core.bus.on('led.mode', (e) => record({ t: 'ledMode', mode: e.payload.mode }));
  core.bus.on('led.sound', () => sendSettings()); // variante du son du radar : l'écran spectateur la reprend
  if (view?.showExternal) {
    const showExternal = view.showExternal.bind(view);
    view.showExternal = (ext) => {
      showExternal(ext);
      // Sans le texte (transcription de ce qui est dit) : le spectateur voit les voyants et l'état, pas les paroles.
      record({ t: 'external', ext: ext ? { title: ext.title, color: ext.color, activity: ext.activity, chips: (ext.chips ?? []).map((c) => ({ label: c.label })) } : null });
    };
  }
  let light = 0;
  if (view?.setLightLevel) {
    const setLightLevel = view.setLightLevel.bind(view);
    view.setLightLevel = (v) => { light = v; setLightLevel(v); };
  }

  // ---------- calage de la vidéo 360° (réglé dans le casque, mémorisé sur l'appareil) ----------
  function sendSettings() {
    if (envView?.projection) send({ t: 'settings', projection: envView.projection, radar: radarChoice?.key ?? null });
  }
  setInterval(sendSettings, 3000);

  // ---------- pose (tête, manettes, vidéo) ----------
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const pack = (matrix) => { matrix.decompose(p, q, s); return [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(round); };
  const ctrl = (id) => {
    const el = document.getElementById(id);
    if (!el?.object3D?.visible || !el.components?.['tracked-controls']?.controller) return null;
    if (!pointers) {
      // Sans pointeur : point de contact au bout de la main virtuelle (src/ui/hands.js).
      const o = el.getAttribute('ci-hand-poke')?.tipOffset ?? { x: 0, y: -0.02, z: -0.075 };
      const t = el.object3D.localToWorld(new THREE.Vector3(o.x, o.y, o.z));
      return { pose: pack(m.copy(el.object3D.matrixWorld)), hit: null, tip: [t.x, t.y, t.z].map(round) };
    }
    const hit = el.components?.raycaster?.intersections?.[0]?.point;
    return { pose: pack(m.copy(el.object3D.matrixWorld)), hit: hit ? [hit.x, hit.y, hit.z].map(round) : null };
  };
  // Mains suivies : 25 articulations (espace de l'entité → monde), au millimètre.
  const jp = new THREE.Vector3();
  const joints = (id) => {
    const el = document.getElementById(id);
    const h = el?.components?.['hand-tracking-controls'];
    if (!h?.hasPoses || !h.jointPoses) return null;
    const out = [];
    for (let j = 0; j < 25; j++) {
      jp.set(h.jointPoses[j * 16 + 12], h.jointPoses[j * 16 + 13], h.jointPoses[j * 16 + 14]).applyMatrix4(el.object3D.matrixWorld);
      out.push(round(jp.x), round(jp.y), round(jp.z));
    }
    return out;
  };

  function poseFrame() {
    const xr = Boolean(scene.renderer?.xr?.isPresenting);
    const cam = xr ? scene.renderer.xr.getCamera() : scene.camera;
    if (!cam) return;
    const video = envView?.video;
    send({
      t: 'pose', xr, at: performance.now(),
      head: pack(m.copy(cam.matrixWorld)),
      left: xr ? ctrl('CONTROLLER_LEFT') : null,
      right: xr ? ctrl('CONTROLLER_RIGHT') : null,
      hands: xr ? { left: joints('HAND_LEFT'), right: joints('HAND_RIGHT') } : null,
      video: video ? { t: round(video.currentTime || 0), playing: !video.paused, showing: envView.showing } : null,
      light: round(light),
    });
  }
  function syncPose() {
    const want = viewers > 0;
    if (want && !poseTimer) poseTimer = setInterval(poseFrame, 1000 / rateHz);
    if (!want && poseTimer) { clearInterval(poseTimer); poseTimer = null; }
  }
  // Entrée / sortie du casque : prévenir tout de suite (le spectateur suit la page qui est en VR).
  scene.addEventListener('enter-vr', () => setTimeout(poseFrame, 300));
  scene.addEventListener('exit-vr', () => setTimeout(poseFrame, 100));

  connect();
  return { session, get viewers() { return viewers; } };
}
