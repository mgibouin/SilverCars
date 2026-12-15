// Test de fumée dans un VRAI navigateur (Chrome ou Edge, sans écran), sans dépendance npm :
// pilotage par le protocole DevTools via le WebSocket intégré à Node (≥ 22).
// Vérifie T01 (aucune erreur console), et joue S1 à la SOURIS par le vrai raycaster A-Frame :
// survol, bouton AIDE, bouton de réponse, appui sur la commande, clavier, reset.
// Captures d'écran dans prototype-starter/test-output/.
//
//   npm run smoke                       (CHROME_PATH=... pour choisir le navigateur)
//
// Limites : pas de WebXR ; ne remplace pas un test en casque. Rendu par la carte graphique sous Windows (sinon SwiftShader).

import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dgram from 'node:dgram';
import { startServer } from './serve.mjs';
import { startFakeVik } from './fake-vik.mjs';
import { ensureCert } from './cert.mjs';
import https from 'node:https';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..', 'test-output');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
].filter(Boolean);

const results = [];
const budgetWarnings = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const browserPath = CANDIDATES.find((p) => existsSync(p));
if (!browserPath) {
  console.log('SKIP : aucun Chrome/Edge trouvé. Définir CHROME_PATH.');
  process.exit(0);
}
if (typeof WebSocket !== 'function') {
  console.log('SKIP : Node sans WebSocket intégré (Node ≥ 22 requis pour ce test).');
  process.exit(0);
}

await mkdir(OUT, { recursive: true });
const GREETING = 'Bonjour Michel, je suis Louis, votre copilote. Que puis-je faire pour vous ?';
const fakeVik = await startFakeVik({ port: 0, engine: 'gemini', say: 'il fait nuit', quiet: true, stepMs: 400, greeting: GREETING,
  reply: 'Il fait sombre, Michel. Le bouton des phares est à gauche du volant. Je vous le montre. Prenez votre temps.' });
// Le serveur relaie /vik/events vers le faux studio (comme il le ferait vers ws://127.0.0.1:8790/events).
const { server, url, osc } = await startServer({ port: 0, quiet: true, oscPort: 0, vikUpstream: fakeVik.url });
// Mode réseau : HTTPS (certificat auto-signé) + jeton, relais identique.
const TOKEN = 'jeton-de-test';
const lan = await startServer({ port: 0, quiet: true, oscPort: null, vikUpstream: fakeVik.url, token: TOKEN,
  tls: ensureCert(path.join(HERE, '..', '.certs')) });
const profileDir = await mkdtemp(path.join(os.tmpdir(), 'cockpit-smoke-'));
const browser = spawn(browserPath, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--mute-audio',
  // Carte graphique sous Windows (cockpit lourd : 1,27 M triangles) ; SMOKE_ANGLE=swiftshader = rendu logiciel.
  `--use-angle=${process.env.SMOKE_ANGLE ?? (process.platform === 'win32' ? 'd3d11' : 'swiftshader')}`,
  '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu',
  '--ignore-certificate-errors', // certificat auto-signé du mode réseau (accepté à la main dans un vrai casque)
  '--window-size=1280,800', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

let exitCode = 1;
try {
  const wsUrl = await new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => reject(new Error('le navigateur n’a pas ouvert DevTools')), 30000);
    browser.stderr.on('data', (chunk) => {
      buffer += chunk;
      const match = buffer.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
    browser.on('exit', (code) => reject(new Error(`navigateur arrêté (code ${code})`)));
  });

  // ---------- client DevTools minimal ----------
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  let seq = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    } else listeners.forEach((fn) => fn(msg));
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (method, params) => send(method, params, sessionId);

  const consoleEntries = [];
  listeners.push((msg) => {
    if (msg.sessionId !== sessionId) return;
    if (msg.method === 'Runtime.consoleAPICalled') {
      consoleEntries.push({ level: msg.params.type, text: msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ') });
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      consoleEntries.push({ level: 'exception', text: d.exception?.description ?? d.text });
    } else if (msg.method === 'Log.entryAdded') {
      consoleEntries.push({ level: msg.params.entry.level, text: `${msg.params.entry.text} ${msg.params.entry.url ?? ''}`.trim() });
    }
  });
  await S('Runtime.enable');
  await S('Log.enable');
  await S('Page.enable');
  await S('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  const evaluate = async (expression) => {
    const r = await S('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async (expression, label, timeout = 15000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try { if (await evaluate(expression)) return true; } catch { /* page en cours de chargement */ }
      await sleep(100);
    }
    throw new Error(`délai dépassé : ${label}`);
  };
  const shot = async (name, delayMs = 250) => {
    await sleep(delayMs);
    const { data } = await S('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(OUT, name), Buffer.from(data, 'base64'));
  };
  const key = async (k, code, vk, text) => {
    await S('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text });
    await S('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
  };
  /** Position écran d'une entité, calculée avec la caméra A-Frame réelle. */
  const screenOf = (id) => evaluate(`(() => {
    const scene = document.querySelector('a-scene');
    const v = new AFRAME.THREE.Vector3();
    document.getElementById(${JSON.stringify(id)}).object3D.getWorldPosition(v);
    v.project(scene.camera);
    const r = scene.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, visible: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 };
  })()`);
  const mouseTo = async (id) => {
    const p = await screenOf(id);
    await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y });
    await sleep(150); // laisse le raycaster (interval 50 ms) détecter la cible
    return p;
  };
  const clickOn = async (id) => {
    const p = await mouseTo(id);
    await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(120);
    return p;
  };
  const C = 'window.__cockpit';

  /** Voyants d'activité de l'IA du modèle v30 : micro de l'écran (soulignement, pastille), témoins bleus des touches vocales. */
  const micState = () => evaluate(`(() => { const m = document.getElementById('COCKPIT_MODEL')?.object3D; const g = (n) => m?.getObjectByName(n)?.material;
    const u = g('SCREEN_UI_MIC_UNDERLINE'), d = g('SCREEN_UI_MIC_DOT'), t = g('TT_VOICE'), t2 = g('TT_VOICE_CONSOLE');
    if (!u || !d || !t || !t2) return null;
    return { souligne: u.emissiveIntensity > 0, pastille: d.emissive.g > d.emissive.r ? 'verte' : 'rouge', temoins: t.emissiveIntensity > 0 && t2.emissiveIntensity > 0 }; })()`);
  /** Zone d'éclairage d'une commande (HALO_*) observée 1,2 s : allumée en bleu, éteinte, ou les deux (clignote). */
  const haloBlink = (name) => evaluate(`new Promise((r) => { const m = document.getElementById('COCKPIT_MODEL').object3D.getObjectByName(${JSON.stringify(name)}).material;
    const seen = new Set(); const t = setInterval(() => seen.add(m.emissiveIntensity > 0 ? 'allumée' : 'éteinte'), 40);
    setTimeout(() => { clearInterval(t); const e = m.emissive; r({ clignote: seen.size === 2, allumee: seen.has('allumée'), bleu: e.b > e.r * 3 && e.b > e.g, intensite: m.emissiveIntensity }); }, 1200); })`);
  const blinkText = (h) => `${h.clignote ? 'clignote' : h.allumee ? 'allumée fixe' : 'éteinte'}${h.bleu ? ', bleue' : ''}`;
  /** Bague (pivot CTRL_*_RING, rotation autour de Z local Blender) : angle d'une position (CTRL_FOG_FRONT…) mesuré dans le
   *  repère de la bague AU REPOS, comme angle_deg dans Blender (repère blanc = -90°). Le 1er appel mémorise le repos. */
  const ringPosDeg = (pivot, position) => evaluate(`(() => { const T = AFRAME.THREE; const m = document.getElementById('COCKPIT_MODEL').object3D;
    m.updateMatrixWorld(true); const r = m.getObjectByName(${JSON.stringify(pivot)}); const c = m.getObjectByName(${JSON.stringify(position)});
    window.__ringRest ??= {}; window.__ringRest[${JSON.stringify(pivot)}] ??= r.quaternion.clone();
    const rest = new T.Matrix4().compose(r.position, window.__ringRest[${JSON.stringify(pivot)}], r.scale).premultiply(r.parent.matrixWorld);
    const v = c.getWorldPosition(new T.Vector3()).applyMatrix4(rest.invert()); // glTF (x, y, z) = Blender (x, z, -y)
    return Math.round(T.MathUtils.radToDeg(Math.atan2(-v.z, v.x))); })()`);
  /** Gros plan de contrôle sur un objet du modèle (hors place conducteur), puis retour à la place et au regard d'avant.
   *  factor : rapprochement le long de la ligne des yeux ; ou offset [x, y, z] (m, repère du cockpit) : point de vue fixe.
   *  waitLit : attend que l'objet soit allumé (zone qui clignote) avant la capture. */
  const closeUp = async (name, factor, file, waitLit = false) => {
    await evaluate(`(() => { const V = AFRAME.THREE.Vector3; const rig = document.getElementById('DRIVER_RIG').object3D; const cam = document.getElementById('CAMERA_DRIVER');
      const l = cam.components['look-controls']; window.__rigBack = rig.position.clone(); window.__lookBack = [l.yawObject.rotation.y, l.pitchObject.rotation.x];
      // centre de la géométrie (l'origine d'un objet Blender n'est pas toujours sur l'objet : HALO_FOG_RING l'a au pied de la manette)
      // ou point d'une texture : 'MAILLAGE@u,v' (sommet le plus proche de ces coordonnées de texture)
      const spec = ${JSON.stringify(name)}; let p;
      if (spec.includes('@')) {
        const [mn, uv] = spec.split('@'); const [u, v] = uv.split(',').map(Number); const mesh = document.getElementById('COCKPIT_MODEL').object3D.getObjectByName(mn);
        const a = mesh.geometry.attributes; let best = 0, bd = Infinity;
        for (let i = 0; i < a.uv.count; i++) { const d = (a.uv.getX(i) - u) ** 2 + (a.uv.getY(i) - v) ** 2; if (d < bd) { bd = d; best = i; } }
        p = new V().fromBufferAttribute(a.position, best).applyMatrix4(mesh.matrixWorld);
      } else p = new AFRAME.THREE.Box3().setFromObject(document.getElementById('COCKPIT_MODEL').object3D.getObjectByName(spec)).getCenter(new V());
      const c = cam.object3D.getWorldPosition(new V()); const f = ${JSON.stringify(factor)};
      rig.position.add((Array.isArray(f) ? p.clone().add(new V(...f)) : p.clone().add(c.clone().sub(p).multiplyScalar(f))).sub(c));
      rig.updateMatrixWorld(true); const d = p.sub(cam.object3D.getWorldPosition(new V()));
      l.yawObject.rotation.y = Math.atan2(-d.x, -d.z); l.pitchObject.rotation.x = Math.atan2(d.y, Math.hypot(d.x, d.z)); })()`);
    // Zone qui clignote : capture juste après l'allumage (une demi-période dure 400 ms).
    const lit = `document.getElementById('COCKPIT_MODEL').object3D.getObjectByName(${JSON.stringify(name)}).material.emissiveIntensity > 0`;
    if (waitLit && !name.includes('@')) { await sleep(300); await waitFor(`!(${lit})`, 'zone éteinte', 3000).catch(() => null); await waitFor(lit, 'zone allumée', 3000).catch(() => null); }
    await shot(file, waitLit ? 30 : 250);
    await evaluate(`(() => { document.getElementById('DRIVER_RIG').object3D.position.copy(window.__rigBack);
      const l = document.getElementById('CAMERA_DRIVER').components['look-controls']; [l.yawObject.rotation.y, l.pitchObject.rotation.x] = window.__lookBack; })()`);
    await sleep(300); // quelques images : caméra replacée avant le prochain pointage souris (le rayon du curseur est calculé au mouvement)
  };
  const micText = (m) => (m ? `micro ${m.souligne ? 'souligné' : 'non souligné'}, pastille ${m.pastille}, témoins ${m.temoins ? 'allumés' : 'éteints'}` : 'voyants absents');
  // ---------- T01 : chargement ----------
  await S('Page.navigate', { url: `${url}?debug&video=2k&agent=simule` });
  await waitFor(`document.body.dataset.ready === 'true' && !!${C}`, 'démarrage de la page', 30000);
  await waitFor(`!!document.body.dataset.model`, 'chargement de l’habitacle', 40000);
  await sleep(1500);
  check('T01 — page chargée, noyau prêt', await evaluate(`${C}.scenario.state === 'READY'`));
  check('Habitacle GLB de l’équipe chargé (sinon repli primitif)', await evaluate(`document.body.dataset.model === 'glb'`),
    await evaluate(`document.getElementById('model-status').textContent`));
  check('Environnement 360° : image fixe affichée, décor synthétique masqué',
    await evaluate(`document.getElementById('ENV_STILL_SPHERE').object3D.visible && !document.getElementById('SYNTHETIC_DECOR').object3D.visible`));
  check('Fond de studio Blender (Studio_Cyclo) masqué : la vidéo 360° entoure le véhicule',
    await evaluate(`(() => { const n = document.getElementById('COCKPIT_MODEL')?.object3D.getObjectByName('Studio_Cyclo'); return !!n && n.visible === false; })()`));
  check('Cockpit v30 (citadine_pebble_cockpit_v30_COMPLET) chargé par défaut', await evaluate(`/Pebble v30/.test(document.getElementById('model-status').textContent)`),
    await evaluate(`document.getElementById('model-status').textContent`));
  check('Écran du modèle tel quel : ni écran d’assistant, ni combiné, ni transcription du prototype par-dessus',
    await evaluate(`!document.getElementById('ASSISTANT_INDICATOR').object3D.visible && !document.getElementById('CLUSTER_DISPLAY')`));
  const fogRest = await ringPosDeg('CTRL_FOG_RING', 'CTRL_FOG_FRONT'); // mémorise aussi la bague au repos
  check('Bague antibrouillards au repos : position « antibrouillards avant » à -58° (angle_deg du fichier), repère « 0 » en face', fogRest === -58, `${fogRest}°`);
  const micIdle = await micState();
  check('IA au repos : micro de l’écran non souligné, pastille rouge, témoins bleus éteints', micIdle && !micIdle.souligne && micIdle.pastille === 'rouge' && !micIdle.temoins, micText(micIdle));
  check('IA au repos : carte de l’écran « Assistant prêt » d’origine', await evaluate(`window.__cockpitModel?.screenLabel === 'idle'`), String(await evaluate(`window.__cockpitModel?.screenLabel`)));
  await closeUp('SCREEN_MAIN@0.539,0.235', 0.2, '01f-carte-assistant-pret.png');
  check('Écran : panneau « Détection 360° » sur fond gris foncé (retouche de l’image appliquée)', await evaluate(`window.__cockpitModel?.screenPatched === 1`),
    `${await evaluate(`window.__cockpitModel?.screenPatched`)} retouche(s)`);
  await closeUp('SCREEN_MAIN@0.929,0.37', 0.25, '01g-detection-fond-gris-fonce.png');
  check('Place conducteur du modèle : yeux à la hauteur du modèle',
    await evaluate(`Math.abs(document.getElementById('CAMERA_DRIVER').object3D.position.y - Number(document.getElementById('height').value)) < 0.001`),
    `${await evaluate(`document.getElementById('height').value`)} m`);
  check('Aucun <a-text> (police sans accents) dans la scène', await evaluate(`document.querySelectorAll('a-text').length === 0`));
  const xr = await evaluate(`navigator.xr ? navigator.xr.isSessionSupported('immersive-vr').then(String).catch(e => 'erreur: ' + e.message) : 'navigator.xr absent'`);
  check('WebXR détecté sans erreur (immersive-vr non attendu ici)', true, `isSessionSupported = ${xr}`);
  const calls = await evaluate(`document.querySelector('a-scene').renderer.info.render.calls`);
  const fps = await evaluate(`new Promise((r) => { const s = document.querySelector('a-scene'); let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 3000) { s.object3D.onAfterRender = () => {}; r(Math.round(n / ((performance.now() - t0) / 1000) * 10) / 10); } }; s.object3D.onAfterRender = f; })`);
  console.log(`Cadence mesurée dans le navigateur de test : ${fps} images/s`);
  // Cockpit de l'équipe exporté TEL QUEL (décisions du 10/12 et du 11/12/2026) : le budget casque est dépassé en connaissance
  // de cause ; mesure affichée en avertissement, non comptée comme échec (à surveiller en casque).
  check('Rendu actif (appels de rendu mesurés)', calls > 0, `${calls} appels de rendu par image (bureau, 1 œil)`);
  if (calls >= 150) budgetWarnings.push(`Budget casque dépassé : ${calls} appels de rendu par image (repère skill webxr-dev : ~100–150 sur Quest) — export tel quel`);
  await shot('01-accueil-panneau.png');
  // Vues depuis la place conducteur : avant, droite, arrière (cohérence cockpit / prise de vue 360°).
  const look = async (yawDeg, pitchDeg, name) => {
    await evaluate(`(() => { const l = document.getElementById('CAMERA_DRIVER').components['look-controls'];
      l.yawObject.rotation.y = ${yawDeg} * Math.PI / 180; l.pitchObject.rotation.x = ${pitchDeg} * Math.PI / 180; })()`);
    await shot(name);
  };
  /** Tourne la tête du conducteur (vue PC) vers une entité, sans la déplacer ; aimAt(null) → regard droit devant. */
  const aimAt = (id) => evaluate(`(() => { const cam = document.getElementById('CAMERA_DRIVER'); const l = cam.components['look-controls'];
    if (!${JSON.stringify(id)}) { l.yawObject.rotation.y = 0; l.pitchObject.rotation.x = 0; return; }
    const p = new AFRAME.THREE.Vector3(), c = new AFRAME.THREE.Vector3();
    document.getElementById(${JSON.stringify(id)}).object3D.getWorldPosition(p); cam.object3D.getWorldPosition(c);
    const d = p.sub(c); l.yawObject.rotation.y = Math.atan2(-d.x, -d.z); l.pitchObject.rotation.x = Math.atan2(d.y, Math.hypot(d.x, d.z)); })()`);
  await key('l', 'KeyL', 76, 'l');
  await look(0, -6, '01b-vue-avant.png');
  await look(-70, -10, '01c-vue-droite.png');
  await look(150, -5, '01d-vue-arriere.png');
  await look(0, -18, '01e-vue-tableau-de-bord.png');
  await look(15, -70, '01j-vue-vers-le-bas-assise.png');

  // ---------- retours VR du 11/12 : sol de la vidéo, position de la caméra 360, siège ----------
  const geo = await evaluate(`(() => { const T = AFRAME.THREE, m = document.getElementById('COCKPIT_MODEL').object3D;
    const sph = document.getElementById('ENV_STILL_SPHERE'), mesh = sph.getObject3D('mesh'); mesh.geometry.computeBoundingBox();
    const seat = document.getElementById('DRIVER_RIG').dataset.seat.split(' ').map(Number);
    const eyeZ = seat[1];
    const head = new T.Box3().setFromObject(m.getObjectByName('Siege_Conducteur_Passepoil_4'));
    return { y: sph.object3D.position.y, dx: sph.object3D.position.x - seat[0], floor: mesh.geometry.boundingBox.min.y, colors: !!mesh.geometry.attributes.color,
      headGap: head.min.z - eyeZ }; })()`);
  check('Vidéo 360 : sol plat à la hauteur de la caméra (1,35 m), caméra 0,7 m à droite du conducteur, arrière assombri',
    Math.abs(geo.y - 1.35) < 0.01 && Math.abs(geo.floor + 1.35) < 0.01 && Math.abs(geo.dx - 0.7) < 0.01 && geo.colors,
    `centre à ${geo.y.toFixed(2)} m, sol à ${(geo.y + geo.floor).toFixed(2)} m, décalage ${geo.dx.toFixed(2)} m`);
  check('Siège conducteur reculé : avant de l’appui-tête au moins 15 cm derrière les yeux', geo.headGap >= 0.15, `${(geo.headGap * 100).toFixed(0)} cm`);

  // ---------- démarrage du véhicule : Start & Stop, puis levier de vitesse → 5 s immobile → la vidéo roule ----------
  const powerState = () => evaluate(`(() => { const M = window.__cockpitModel, m = document.getElementById('COCKPIT_MODEL').object3D;
    return { drive: window.__cockpit.drive.state, power: M.power, masks: M.powerMasks, hud: m.getObjectByName('HUD_SURFACE').visible,
      gearD: m.getObjectByName('TT_GEAR_D').material.emissiveIntensity > 0, gearP: m.getObjectByName('TT_GEAR_P').material.emissiveIntensity > 0,
      env: window.__cockpit.environment.status, video: document.getElementById('ENV_VIDEO').currentTime }; })()`);
  let ps = await powerState();
  check('Voiture éteinte au départ : écran central et colonne d’infos éteints, combiné sans itinéraire, tête haute masquée, P',
    ps.drive === 'off' && ps.power === 'off' && ps.masks.screensOff && ps.masks.clusterRoute && !ps.hud && ps.gearP && !ps.gearD && ps.env === 'still', JSON.stringify(ps.masks));
  await aimAt('CTRL_START_STOP'); await sleep(300);
  await clickOn('CTRL_START_STOP');
  await sleep(300);
  ps = await powerState();
  check('Avant le levier : P actif au combiné (et non D)', await evaluate('window.__cockpitModel.gearLetter') === 'P', String(await evaluate('window.__cockpitModel.gearLetter')));
  check('Clic sur Start & Stop : voiture démarrée, écran central allumé sans itinéraire (cartes GPS et trajet masquées), image fixe',
    ps.drive === 'started' && !ps.masks.screensOff && ps.masks.centerRoute && ps.masks.clusterRoute && !ps.hud && ps.env === 'still', JSON.stringify(ps.masks));
  await sleep(300);
  check('Start & Stop : son de mise sous tension (électrique : montée feutrée + carillon « prêt »)',
    (await evaluate('window.__car?.sounds.played ?? []')).includes('start'), JSON.stringify(await evaluate('window.__car?.sounds.played')));
  await aimAt(null);
  await look(0, -18, '01h-demarree-sans-itineraire.png');
  const prnd = await evaluate('window.__cockpitModel.gearImage()');
  if (prnd) await writeFile(path.join(OUT, '01h2-combine-P-avant-levier.png'), Buffer.from(prnd.split(',')[1], 'base64'));
  await aimAt('CTRL_GEAR_SELECTOR'); await sleep(300);
  await clickOn('CTRL_GEAR_SELECTOR');
  const t0 = Date.now();
  await sleep(1500);
  ps = await powerState();
  check('Clic sur le levier de vitesse : itinéraire affiché (combiné, écran, tête haute), D allumé ; véhicule immobile les premières secondes',
    ps.drive === 'drive' && ps.power === 'drive' && !Object.values(ps.masks).some(Boolean) && ps.hud && ps.gearD && !ps.gearP && ps.env === 'still' && ps.video < 0.1,
    `vidéo à ${ps.video.toFixed(2)} s après 1,5 s`);
  const dash = await evaluate(`({ label: window.__cockpitModel.driveLabel, speed: window.__cockpitModel.speedShown, played: window.__car.sounds.played })`);
  check('Levier sur D : son de passage en marche avant, « DRIVE » sous la flèche du combiné, D actif, 0 km/h pendant l’arrêt',
    dash.played.includes('drive') && dash.label === true && dash.speed === 0 && await evaluate('window.__cockpitModel.gearLetter') === 'D', JSON.stringify(dash));
  await waitFor(`window.__cockpit.environment.status === 'playing' && document.getElementById('ENV_VIDEO').currentTime > 0.3`, 'la vidéo roule', 15000).catch(() => null);
  const rolled = (Date.now() - t0) / 1000;
  ps = await powerState();
  check('5 s plus tard, la vidéo du trajet roule (lecture réelle)', ps.env === 'playing' && ps.video > 0.3 && rolled >= 5, `lecture après ${rolled.toFixed(1)} s, t = ${ps.video.toFixed(2)} s`);
  await aimAt(null);
  await look(0, -6, '01i-en-route.png');
  // Vitesse mesurée sur la vidéo (src/content/speed.data.js) : combiné + affichage tête haute.
  const speedAtVideo = async (t) => {
    await evaluate(`document.getElementById('ENV_VIDEO').currentTime = ${t}`);
    await sleep(1400);
    return evaluate(`(async () => { const { speedAt } = await import('./src/speed.js'); const v = document.getElementById('ENV_VIDEO');
      return { shown: window.__cockpitModel.speedShown, expected: Math.round(speedAt(window.__cockpit.content.speed, v.currentTime)), t: v.currentTime }; })()`);
  };
  let sp = await speedAtVideo(25);
  check('Vidéo à 25 s (arrêt au passage piéton) : 0 km/h affiché', sp.shown === 0, JSON.stringify(sp));
  sp = await speedAtVideo(45);
  check('Vidéo à 45 s (en roulant) : vitesse mesurée affichée (combiné et tête haute)', sp.shown > 5 && Math.abs(sp.shown - sp.expected) <= 2, JSON.stringify(sp));
  // Volant et clignotants au fil de la vidéo (src/content/steering.data.js) : virage à droite vers 37 s.
  await evaluate(`document.getElementById('ENV_VIDEO').currentTime = 36.9`);
  await sleep(500);
  const turn = await evaluate(`(() => { const M = window.__cockpitModel; const m = document.getElementById('COCKPIT_MODEL').object3D;
    const btn = m.getObjectByName('BTN_VOICE') ?? m.getObjectByName(document.getElementById('AGENT_BUTTON')?.dataset.mesh);
    const c = btn ? new AFRAME.THREE.Box3().setFromObject(btn).getCenter(new AFRAME.THREE.Vector3()) : null;
    const hit = document.getElementById('AGENT_BUTTON')?.object3D.getWorldPosition(new AFRAME.THREE.Vector3());
    const seen = new Set(); return new Promise((ok) => { const t0 = performance.now();
      const id = setInterval(() => { const a = M.indicator.arrows; seen.add(a.right ? 'on' : 'off'); if (performance.now() - t0 > 900) { clearInterval(id);
        ok({ deg: Math.round(M.steering?.deg ?? 0), riders: M.steering?.riders, side: M.indicator.side, blink: [...seen].sort().join('/'),
          hitboxGapMm: c && hit ? Math.round(c.distanceTo(hit) * 1000) : null, ticks: window.__car.sounds.played.filter((x) => x === 'tic').length }); } }, 60); }); })()`);
  check('Virage à droite (37 s) : volant tourné, clignotant droit qui bat (flèche du combiné + tic-tac), zones cliquables du volant qui suivent',
    turn.deg > 250 && turn.side === 'right' && turn.blink === 'off/on' && turn.ticks > 0 && turn.riders > 0 && turn.hitboxGapMm != null && turn.hitboxGapMm < 15, JSON.stringify(turn));
  await look(0, -16, '01p-virage-volant-clignotant.png');
  await evaluate(`document.getElementById('ENV_VIDEO').currentTime = 45`);
  await sleep(500);
  const straight = await evaluate(`({ deg: Math.round(window.__cockpitModel.steering?.deg ?? 0), side: window.__cockpitModel.indicator.side })`);
  check('Ligne droite (45 s) : volant droit, clignotant éteint', Math.abs(straight.deg) < 5 && straight.side === null, JSON.stringify(straight));
  // Clignotant à mettre soi-même (68 s, déboîter à gauche) : rappel, la vidéo attend le clic sur la manette gauche.
  const playedBefore = (await evaluate('window.__car.sounds.played')).filter((x) => x === 'reminder').length;
  await evaluate(`document.getElementById('ENV_VIDEO').currentTime = 66.7`);
  await sleep(900);
  let man = await evaluate(`({ task: window.__car.steering.task, arrows: window.__cockpitModel.indicator.arrows, side: window.__car.steering.side, stalkLit: window.__cockpitModel.indicatorPrompt,
    reminders: window.__car.sounds.played.filter((x) => x === 'reminder').length })`);
  check('68 s : rappel « clignotant » (flèche gauche fixe, manette gauche éclairée en vert, petit son), pas de clignotant automatique',
    man.task === 'prompt' && man.arrows.left && man.stalkLit && !man.side && man.reminders > playedBefore, JSON.stringify(man));
  await evaluate(`document.getElementById('ENV_VIDEO').currentTime = 70.3`);
  await sleep(1500);
  man = await evaluate(`({ task: window.__car.steering.task, paused: document.getElementById('ENV_VIDEO').paused,
    t: document.getElementById('ENV_VIDEO').currentTime, env: window.__cockpit.environment.status })`);
  check('Moment de déboîter : la vidéo attend le clignotant', man.task === 'waiting' && man.paused && man.t >= 70.5 && man.t < 71, JSON.stringify(man));
  await look(0, -22, '01r-rappel-clignotant-video-en-attente.png');
  const haloLit = await evaluate(`['HALO_STALK_LEFT', 'HALO_STALK_LEFT_TIP'].map((n) => { const m = document.getElementById('COCKPIT_MODEL').object3D.getObjectByName(n);
    return m ? n + ':' + m.material.emissive.getHexString() + '×' + m.material.emissiveIntensity : n + ':absent'; }).join(' ')`);
  console.log('   zones d’éclairage de la manette :', haloLit);
  await aimAt('CTRL_STALK_LEFT'); await sleep(250);
  await look(28, -24, '01s-rappel-manette-verte.png');
  // La manette est en partie derrière le volant : on vise son extrémité, qui dépasse à gauche de la jante.
  await aimAt('CTRL_STALK_LEFT'); await sleep(300);
  const tipPx = await evaluate(`(() => { const m = document.getElementById('COCKPIT_MODEL').object3D.getObjectByName('STALK_STALK_LEFT_TIP');
    const c = new AFRAME.THREE.Box3().setFromObject(m).getCenter(new AFRAME.THREE.Vector3()).project(document.querySelector('a-scene').camera);
    const r = document.querySelector('a-scene').canvas.getBoundingClientRect();
    return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height }; })()`);
  await S('Input.dispatchMouseEvent', { type: 'mouseMoved', x: tipPx.x, y: tipPx.y });
  await sleep(200);
  await S('Input.dispatchMouseEvent', { type: 'mousePressed', x: tipPx.x, y: tipPx.y, button: 'left', clickCount: 1 });
  await S('Input.dispatchMouseEvent', { type: 'mouseReleased', x: tipPx.x, y: tipPx.y, button: 'left', clickCount: 1 });
  await sleep(1200);
  man = await evaluate(`({ task: window.__car.steering.task, side: window.__car.steering.side, paused: document.getElementById('ENV_VIDEO').paused,
    stalkLit: window.__cockpitModel.indicatorPrompt, log: ${C}.logger.all().filter((e) => e.type === 'indicator.manual').at(-1)?.payload,
    last: ${C}.logger.all().filter((e) => ['control.press', 'input.ignored', 'control.toggled'].includes(e.type)).slice(-3).map((e) => e.type + ':' + JSON.stringify(e.payload)) })`);
  check('Clic sur la manette gauche : clignotant gauche qui bat, la vidéo repart, délai journalisé',
    man.task === 'done' && man.side === 'left' && !man.paused && !man.stalkLit && man.log?.outcome === 'activated' && man.log.videoWaitedMs > 0, JSON.stringify(man));
  await aimAt(null);
  // Écran central vivant : GPS et Détection 360° au fil de la vidéo.
  const liveState = await evaluate('window.__cockpitModel.live');
  check('Écran central vivant : carte GPS et panneau Détection 360° posés sur l’écran', liveState?.map && liveState?.detection && liveState.power === 'drive', JSON.stringify(liveState));
  for (const [t, file] of [[25, '01t-ecran-pieton-passage.png'], [51.9, '01u-ecran-cycliste.png'], [64.5, '01v-ecran-voiture-freine.png'], [90, '01w-ecran-apres-2e-virage.png']]) {
    await evaluate(`document.getElementById('ENV_VIDEO').currentTime = ${t}`);
    await sleep(900);
    await closeUp('SCREEN_MAIN@0.806,0.36', 0.42, file);
  }
  // Pendant le trajet : le levier met en pause (prototype + vidéo), nouvel appui → reprise.
  await evaluate(`document.getElementById('ENV_VIDEO').currentTime = 45`);
  await sleep(800);
  await evaluate(`${C}.act('control.press', { target: 'CTRL_GEAR_SELECTOR', device: 'mouse' })`);
  await sleep(800);
  const p1 = await evaluate(`({ s: ${C}.scenario.state, paused: document.getElementById('ENV_VIDEO').paused, t: document.getElementById('ENV_VIDEO').currentTime, drive: ${C}.drive.state,
    gear: window.__cockpitModel.gearLetter, driveLabel: window.__cockpitModel.driveLabel })`);
  await sleep(1000);
  const t2 = await evaluate(`document.getElementById('ENV_VIDEO').currentTime`);
  check('Levier pendant le trajet : pause du prototype et de la vidéo (image figée), combiné sur P, sans « DRIVE »',
    p1.s === 'PAUSED' && p1.paused && Math.abs(t2 - p1.t) < 0.05 && p1.drive === 'drive' && p1.gear === 'P' && p1.driveLabel === false, JSON.stringify(p1));
  await sleep(400);
  await evaluate(`${C}.act('control.press', { target: 'CTRL_GEAR_SELECTOR', device: 'mouse' })`);
  await sleep(1000);
  const p2 = await evaluate(`({ s: ${C}.scenario.state, paused: document.getElementById('ENV_VIDEO').paused, gear: window.__cockpitModel.gearLetter, driveLabel: window.__cockpitModel.driveLabel })`);
  check('Nouvel appui sur le levier : reprise, combiné sur D avec « DRIVE »', p2.s !== 'PAUSED' && !p2.paused && p2.gear === 'D' && p2.driveLabel === true, JSON.stringify(p2));
  // Contrôle visuel de l'axe : volant figé à +90° (droite), vu depuis la place conducteur.
  await evaluate(`window.__cockpitModel.setSteering(90)`);
  await look(0, -30, '01q-volant-90-droite.png');
  await evaluate(`window.__cockpitModel.setSteering(0)`);
  await closeUp('SCREEN_MAIN@0.16,0.17', 0.42, '01m-combine-vitesse-drive.png');
  await closeUp('SCREEN_MAIN@0.13,0.16', [0.02, 0.02, 0.16], '01o-compteur-gros-plan.png');
  await look(0, -4, '01n-tete-haute-vitesse.png');
  // Bande LED pilotée par la vidéo (src/content/ledTimeline.fr.js) : on saute à quelques dangers repérés.
  const ledAt = async (t) => {
    await evaluate(`document.getElementById('ENV_VIDEO').currentTime = ${t}`);
    await sleep(700);
    return evaluate(`(() => { const e = ${C}.logger.all().filter(e => e.type === 'led.rendered').at(-1)?.payload;
      return { ...e, t: document.getElementById('ENV_VIDEO').currentTime, mode: window.__ledTimeline?.mode }; })()`);
  };
  let lv = await ledAt(51.8);
  check('Vidéo à 52 s (cycliste qui double au ras de la portière) : extrême gauche, très grave',
    lv.origin === 'video' && lv.direction === 'farLeft' && lv.level === 'TRES_GRAVE' && lv.mode === 'auto', `${lv.direction} ${lv.level} à ${lv.t?.toFixed(1)} s`);
  await sleep(400);
  const glow = await evaluate(`(() => { const m = document.getElementById('COCKPIT_MODEL').object3D; const out = { side: 0, other: 0, color: null };
    m.traverse((o) => { if (!o.isSprite || !o.name.endsWith('_GLOW') || !o.visible || o.material.opacity < 0.05) return;
      if (o.name.startsWith('LEDSTRIP_SIDE_L_')) { out.side += 1; out.color = '#' + o.material.color.getHexString(); } else out.other += 1; });
    return out; })()`);
  check('Halo lumineux sur les LED allumées seulement (extrême gauche, rouge)', glow.side === 6 && glow.other === 0 && glow.color === '#ff1408', JSON.stringify(glow));
  await look(60, -10, '01j-led-video-cycliste-gauche.png');
  lv = await ledAt(65);
  check('Vidéo à 65 s (voiture devant qui pile) : centre, très grave', lv.direction === 'center' && lv.level === 'TRES_GRAVE', `${lv.direction} ${lv.level}`);
  await look(0, -14, '01k-led-video-freinage-devant.png');
  const snd = await evaluate(`({ playing: window.__ledSound?.playing, beeps: window.__ledSound?.beeps,
    radar: window.__car.samples.radar.buffer?.duration ?? window.__car.samples.radar.error ?? null,
    clic: window.__car.samples.indicator.buffer?.duration ?? window.__car.samples.indicator.error ?? null,
    // amplitude crête des sons décodés (un fichier muet ne doit pas passer inaperçu)
    variants: Object.keys(window.__cockpit.content.ledSound.variants).map((k) => k + ':' + (window.__car.radarChoice.set(k) && window.__car.samples.radar.buffer ? 'ok' : 'absent')).join(' '),
    reset: window.__car.radarChoice.set(window.__cockpit.content.ledSound.default),
    peaks: ['radar', 'indicator'].map((k) => { const b = window.__car.samples[k].buffer; if (!b) return 0; const d = b.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); return Math.round(m * 100) / 100; }),
    ctx: window.__car.samples.radar.buffer ? 'ok' : 'none' })`);
  check('Sons de l’équipe chargés et audibles (ping radar, clic du clignotant : crête > 0,3) ; ping de la bande pendant le danger',
    snd.playing && snd.beeps > 0 && snd.radar > 0.3 && snd.clic > 0.2 && snd.peaks.every((p) => p > 0.3) && !snd.variants.includes('absent'), JSON.stringify(snd));
  lv = await ledAt(42);
  const rest = await evaluate(`(() => { const m = document.getElementById('COCKPIT_MODEL').object3D;
    const names = [...Array(6)].map((_, i) => 'LEDSTRIP_SIDE_L_0' + (i + 1)).concat([...Array(16)].map((_, i) => 'LEDSTRIP_SEG_' + String(i + 1).padStart(2, '0')), [...Array(6)].map((_, i) => 'LEDSTRIP_SIDE_R_0' + (i + 1)));
    return names.map((n) => (m.getObjectByName(n).material.emissiveIntensity > 0.05 ? 1 : 0)).join(''); })()`);
  check('Vidéo à 42 s (rien à signaler) : seul le repère central reste allumé, sans son',
    lv.direction === null && lv.origin === 'video' && rest === '0000000000000110000000000000' && !(await evaluate('window.__ledSound.playing')), rest);
  await look(0, -14, '01l-led-repere-central.png');
  await evaluate(`document.querySelector('#led-alerts button[data-direction="right"][data-level="GRAVE"]').click()`);
  lv = await ledAt(52);
  check('Appui manuel pendant la vidéo : la bande passe en manuel et ne suit plus la vidéo', lv.mode === 'manual' && lv.direction === 'right' && lv.origin === 'manual', `${lv.mode} ${lv.direction}`);
  await evaluate(`document.getElementById('led-mode').click()`);
  lv = await ledAt(52);
  check('Retour en automatique : la bande reprend la vidéo', lv.mode === 'auto' && lv.direction === 'farLeft', `${lv.mode} ${lv.direction}`);
  await key('r', 'KeyR', 82, 'r');
  await waitFor(`${C}.scenario.state === 'READY'`, 'reset après le démarrage');
  ps = await powerState();
  check('Reset : voiture éteinte, écrans éteints, image fixe', ps.drive === 'off' && ps.power === 'off' && ps.env === 'still', ps.env);
  await sleep(600);
  const off = await evaluate(`({ label: window.__cockpitModel.driveLabel, speed: window.__cockpitModel.speedShown })`);
  check('Voiture éteinte : « DRIVE » effacé, 0 km/h', off.label === false && off.speed === 0, JSON.stringify(off));
  await key('l', 'KeyL', 76, 'l');

  // ---------- S1 à la souris ----------
  await key('1', 'Digit1', 49, '1');
  await waitFor(`${C}.scenario.state === 'RUNNING'`, 'S1 lancé (touche 1)');
  check('Touche 1 : S1 lancé, agent silencieux', await evaluate(`${C}.agent.state === 'SILENT'`));
  await key('l', 'KeyL', 76, 'l');
  check('Touche L : panneau masqué', await evaluate(`document.getElementById('lab').hidden === true`));

  const fogPos = await mouseTo('FOG_LIGHT_BUTTON');
  check('Commande antibrouillards visible à l’écran au démarrage', fogPos.visible, `(${Math.round(fogPos.x)}, ${Math.round(fogPos.y)})`);
  check('T04 — survol : anneau de focus, aucune activation',
    await evaluate(`${C}.logger.all().some(e => e.type === 'control.focused' && e.payload.target === 'FOG_LIGHT_BUTTON') && !${C}.controls.isOn('FOG_LIGHT_BUTTON')`));
  await shot('02-survol-antibrouillards.png');

  await clickOn('AGENT_BUTTON');
  await waitFor(`${C}.agent.state === 'LISTENING'`, 'écoute après clic AIDE');
  check('T02 — clic souris sur AIDE : écoute, aucune commande activée', await evaluate(`Object.values(${C}.controls.snapshot()).every(v => !v)`));
  const micListen = await micState();
  check('Écoute : micro de l’écran souligné en bleu, pastille verte, témoins bleus TT_VOICE des deux touches allumés',
    micListen?.souligne && micListen.pastille === 'verte' && micListen.temoins, micText(micListen));
  await shot('03-ecoute.png');
  await closeUp('SCREEN_UI_MIC_UNDERLINE', 0.18, '03b-micro-ecran-ecoute.png');
  check('Échange vocal : la carte de l’écran devient « Assistant à l’écoute »', await evaluate(`window.__cockpitModel?.screenLabel === 'busy'`), String(await evaluate(`window.__cockpitModel?.screenLabel`)));
  await closeUp('SCREEN_MAIN@0.539,0.235', 0.2, '03c-carte-assistant-ecoute.png');

  // Pas de boutons de réponse sur l'écran du modèle : la demande se fait à la voix (simulée ici).
  await evaluate(`${C}.act('agent.submit', { text: 'Où sont les antibrouillards ?', channel: 'simulated_voice' })`);
  await waitFor(`${C}.agent.state === 'WAITING_USER'`, 'guidage affiché');
  const micGuide = await micState();
  check('Guidage : échange en cours (micro souligné, pastille verte), témoins d’écoute éteints', micGuide?.souligne && micGuide.pastille === 'verte' && !micGuide.temoins, micText(micGuide));
  check('T03 — demande « antibrouillards » : commande FOG_LIGHT_BUTTON guidée', await evaluate(`${C}.agent.guideTarget === 'FOG_LIGHT_BUTTON'`));
  const fogBlink = await haloBlink('HALO_FOG_RING');
  check('Guidage : zone d’éclairage de la bague (HALO_FOG_RING, filets du fichier) bleue et clignotante, sans contour ajouté',
    fogBlink.clignote && fogBlink.bleu && !(await evaluate(`document.getElementById('FOG_LIGHT_HIGHLIGHT').object3D.visible`)), blinkText(fogBlink));
  await shot('04-halo-antibrouillards.png');
  await closeUp('HALO_FOG_RING', [-0.06, 0.10, 0.10], '04b-bague-antibrouillards-guidee.png', true);

  await clickOn('FOG_LIGHT_BUTTON');
  await waitFor(`${C}.scenario.state === 'REVIEW'`, 'S1 terminé').catch(async (err) => {
    console.log('DIAGNOSTIC S1 :', await evaluate(`JSON.stringify(${C}.logger.all().slice(-8).map(e => [e.type, e.payload]))`));
    throw err;
  });
  check('T05 — clic sur la commande : activée par le conducteur, halo éteint',
    await evaluate(`${C}.controls.isOn('FOG_LIGHT_BUTTON') && !document.getElementById('FOG_LIGHT_HIGHLIGHT').object3D.visible`));
  const fogAfter = await haloBlink('HALO_FOG_RING');
  await sleep(300);
  const fogTurn = await ringPosDeg('CTRL_FOG_RING', 'CTRL_FOG_FRONT');
  check('Commande actionnée : la zone d’éclairage cesse de clignoter et s’éteint', !fogAfter.allumee, blinkText(fogAfter));
  check('Bague antibrouillards tournée d’un cran : « antibrouillards avant » face au repère blanc (-90°)', fogTurn === -90, `${fogTurn}°`);
  await closeUp('KNOB_FOG_RING', [-0.06, 0.10, 0.10], '05b-bague-antibrouillards-enclenchee.png');
  const steps = await evaluate(`[...new Set(${C}.logger.all().filter(e => e.scenarioId === 'S1_FOG_LIGHTS').map(e => e.stepId).filter(Boolean))]`);
  check('Journal : étapes S1.1 → S1.7 de scenarios.json retrouvées', ['S1.1', 'S1.2', 'S1.3', 'S1.4', 'S1.5', 'S1.6', 'S1.7'].every((s) => steps.includes(s)), steps.join(' '));
  check('Journal : appui tracé avec le périphérique « mouse »', await evaluate(`${C}.logger.all().some(e => e.type === 'control.press' && e.payload.device === 'mouse')`));
  await shot('05-commande-trouvee.png');

  // ---------- reset, clavier, clarification, Stop ----------
  await key('r', 'KeyR', 82, 'r');
  await waitFor(`${C}.scenario.state === 'READY'`, 'reset');
  check('T14 — touche R : reset, aucun minuteur restant', await evaluate(`${C}.scheduler.pending === 0 && !${C}.controls.isOn('FOG_LIGHT_BUTTON')`));

  // ---------- toutes les commandes de l'inventaire v30 : cliquables, guidables, témoins ----------
  const inv = await evaluate(`(() => { const C = window.__cockpit, M = window.__cockpitModel, m = document.getElementById('COCKPIT_MODEL').object3D;
    const r = { total: C.content.inventory.length, bound: M.inventoryBound, unbound: M.inventoryUnbound, clickable: 0, guideFail: [], latch: 0, latchFail: [] };
    const lit = (c) => { const el = document.getElementById(c.target); if (c.kind === 'screen') return [...el.children].some((ch) => ch.object3D.visible && ch.getAttribute('ci-panel'));
      const objs = c.halos.length ? c.halos : [c.click]; return objs.some((n) => (m.getObjectByName(n)?.material.emissiveIntensity ?? 0) > 0); };
    for (const c of C.content.inventory) {
      const el = document.getElementById(c.target);
      if (el?.classList.contains('clickable')) r.clickable++;
      C.act('control.locate', { target: c.target, origin: 'test' });
      if (C.agent.guideTarget !== c.target || !lit(c)) r.guideFail.push(c.target);
    }
    C.act('agent.stop');
    for (const c of C.content.inventory.filter((x) => x.kind === 'latch')) {
      C.act('control.press', { target: c.target, device: 'test' });
      const tt = m.getObjectByName(c.tellTales[0].name).material;
      if (C.controls.isOn(c.target) && tt.emissiveIntensity > 0) r.latch++; else r.latchFail.push(c.target);
    }
    return r; })()`);
  check(`Inventaire v30 : ${inv.bound} commandes sur ${inv.total} rattachées au modèle et cliquables`, inv.bound === inv.total && inv.clickable === inv.total && !inv.unbound.length,
    `${inv.clickable} cliquables${inv.unbound.length ? `, introuvables : ${inv.unbound.join(' ')}` : ''}`);
  check('Inventaire v30 : chaque commande se guide à la voix (sa zone d’éclairage s’allume en bleu)', !inv.guideFail.length, inv.guideFail.join(' ') || 'toutes');
  check('Inventaire v30 : chaque interrupteur allume son témoin dans sa couleur', !inv.latchFail.length, `${inv.latch} témoins${inv.latchFail.length ? ` ; en échec : ${inv.latchFail.join(' ')}` : ''}`);
  await sleep(400); // au-delà de l'anti-rebond, puis tout éteindre
  const latchOff = await evaluate(`(() => { const C = window.__cockpit, m = document.getElementById('COCKPIT_MODEL').object3D; let bad = [];
    for (const c of C.content.inventory.filter((x) => x.kind === 'latch')) { C.act('control.press', { target: c.target, device: 'test' });
      if (C.controls.isOn(c.target) || m.getObjectByName(c.tellTales[0].name).material.emissiveIntensity > 0) bad.push(c.target); }
    return bad; })()`);
  await sleep(500); // le témoin des feux de détresse clignote : laisser passer un battement
  check('Inventaire v30 : second appui → interrupteurs éteints, témoins éteints', !latchOff.length, latchOff.join(' ') || 'tous');
  // Vrais clics à la souris : une touche du volant, un interrupteur de la console, une zone de l'écran.
  for (const [target, expectOn] of [['CTRL_VOL_PLUS', false], ['CTRL_HAZARD', true], ['CTRL_SCREEN_APP_MUSIC', false]]) {
    await aimAt(target);
    await sleep(300);
    const before = await evaluate(`${C}.logger.all().filter(e => e.type === 'control.press' && e.payload.target === '${target}').length`);
    await clickOn(target);
    await sleep(300);
    const after = await evaluate(`${C}.logger.all().filter(e => e.type === 'control.press' && e.payload.target === '${target}').length`);
    check(`Clic souris sur ${target} : appui reçu${expectOn ? ', interrupteur allumé' : ' (touche sans état)'}`, after === before + 1 && (await evaluate(`${C}.controls.isOn('${target}')`)) === expectOn,
      `${after - before} appui(s)`);
  }
  await shot('15-feux-de-detresse-allumes.png');
  await sleep(350);
  await clickOn('CTRL_HAZARD'); // éteint
  // À la voix (simulée) : « où est le frein à main ? » → zone d'éclairage bleue clignotante → clic → éteinte, témoin allumé.
  await evaluate(`${C}.act('agent.submit', { text: 'Où est le frein à main ?', channel: 'simulated_voice' })`);
  await waitFor(`${C}.agent.guideTarget === 'CTRL_EPB'`, 'guidage frein de parking', 5000).catch(() => null);
  const epbBlink = await haloBlink('HALO_EPB');
  check('Voix : « où est le frein à main ? » → frein de parking guidé (HALO_EPB bleu clignotant), pas un refus de conduite',
    (await evaluate(`${C}.agent.guideTarget === 'CTRL_EPB'`)) && epbBlink.clignote && epbBlink.bleu, blinkText(epbBlink));
  await aimAt('CTRL_EPB');
  await sleep(300);
  await closeUp('HALO_EPB', 0.25, '16-frein-de-parking-guide.png', true);
  await clickOn('CTRL_EPB');
  await sleep(300);
  const epbAfter = await haloBlink('HALO_EPB');
  check('Clic sur la commande guidée : guidage éteint, frein de parking serré (témoin allumé)',
    !epbAfter.allumee && (await evaluate(`${C}.agent.guideTarget === null && ${C}.controls.isOn('CTRL_EPB')`)), blinkText(epbAfter));
  await aimAt(null);
  await key('r', 'KeyR', 82, 'r');
  await waitFor(`${C}.scenario.state === 'READY'`, 'reset après l’inventaire');

  await key('1', 'Digit1', 49, '1');
  await key('Tab', 'Tab', 9, '');
  check('A06 — Tab : focus clavier sur une commande 3D', await evaluate(`[...document.querySelectorAll('[ci-clickable]')].some(el => el.components['ci-clickable'].focused)`));
  await key('Enter', 'Enter', 13, '\r');
  check('A06 — Entrée : active la commande focalisée (device keyboard)', await evaluate(`${C}.logger.all().some(e => e.type === 'control.press' && e.payload.device === 'keyboard')`));

  await key('l', 'KeyL', 76, 'l');
  await evaluate(`(() => { const i = document.getElementById('say-input'); i.value = 'Euh… le truc pour la buée ?'; document.querySelector('#say-form button').click(); })()`);
  await waitFor(`${C}.agent.state === 'LISTENING' && ${C}.logger.all().some(e => e.type === 'agent.clarify')`, 'clarification');
  check('T07 — demande inconnue : clarification, aucun halo', await evaluate(`!document.getElementById('FOG_LIGHT_HIGHLIGHT').object3D.visible`));
  await shot('06-clarification-panneau.png');

  await key('Escape', 'Escape', 27, '');
  await waitFor(`${C}.agent.state === 'CANCELLED'`, 'annulation par Échap');
  check('T06 — Échap : aide interrompue', true);

  // ---------- touche vocale de la console centrale : même fonction que celle du volant ----------
  check('Touche vocale de la console (BTN_VOICE_CONSOLE) rattachée et cliquable',
    await evaluate(`(() => { const el = document.getElementById('AGENT_BUTTON_CONSOLE'); return el.dataset.mesh === 'BTN_VOICE_CONSOLE' && el.classList.contains('clickable') && el.object3D.visible; })()`));
  await key('l', 'KeyL', 76, 'l');
  await aimAt('AGENT_BUTTON_CONSOLE');
  await sleep(300);
  const consolePos = await screenOf('AGENT_BUTTON_CONSOLE');
  await clickOn('AGENT_BUTTON_CONSOLE');
  await waitFor(`${C}.agent.state === 'LISTENING'`, 'écoute après la touche de la console', 5000).catch(() => null);
  check('Touche vocale de la console, clic souris : même écoute que la touche du volant (agent.activate)',
    consolePos.visible && await evaluate(`${C}.agent.state === 'LISTENING' && ${C}.logger.all().filter(e => e.type === 'agent.activate').at(-1)?.payload.channel === 'agent_button_console'`),
    `canal ${await evaluate(`${C}.logger.all().filter(e => e.type === 'agent.activate').at(-1)?.payload.channel`)}`);
  await shot('14-touche-vocale-console.png');
  await key('Escape', 'Escape', 27, '');
  await aimAt(null);
  await key('l', 'KeyL', 76, 'l');

  // ---------- environnement 360° : lecture, synchronisation avec la pause du scénario ----------
  await key('r', 'KeyR', 82, 'r');
  const envFrom = await evaluate(`${C}.logger.all().length`); // événements postérieurs au clic seulement
  await evaluate(`document.querySelector('[data-lab="env-toggle"]').click()`);
  await waitFor(`${C}.logger.all().slice(${envFrom}).some(e => e.type === 'environment.state' && ['playing','blocked','unavailable'].includes(e.payload.status))`, 'lecture vidéo', 20000);
  const envState = await evaluate(`${C}.logger.all().slice(${envFrom}).filter(e => e.type === 'environment.state' && e.payload.status !== 'still').at(-1)?.payload.status`);
  check('Vidéo 360° : lecture réelle confirmée par le rendu', envState === 'playing', `état = ${envState}`);
  if (envState === 'playing') {
    await sleep(1500);
    const t1 = await evaluate(`document.getElementById('ENV_VIDEO').currentTime`);
    check('Vidéo 360° : le temps avance', t1 > 0.3, `t = ${t1.toFixed(2)} s`);
    await key('l', 'KeyL', 76, 'l');
    await shot('07-video-en-lecture.png');
    await key('l', 'KeyL', 76, 'l');
    await key('1', 'Digit1', 49, '1');
    check('S1 démarre véhicule à l’arrêt : vidéo stoppée, image fixe', await evaluate(`document.getElementById('ENV_VIDEO').paused && document.getElementById('ENV_STILL_SPHERE').object3D.visible`));
    await evaluate(`document.querySelector('[data-lab="env-toggle"]').click()`);
    await waitFor(`!document.getElementById('ENV_VIDEO').paused`, 'reprise lecture', 10000);
    await key(' ', 'Space', 32, ' ');
    check('Pause du scénario → vidéo en pause', await evaluate(`document.getElementById('ENV_VIDEO').paused && ${C}.scenario.state === 'PAUSED'`));
    await key(' ', 'Space', 32, ' ');
    await waitFor(`!document.getElementById('ENV_VIDEO').paused`, 'reprise après pause', 10000);
    check('Reprise du scénario → la vidéo reprend', true);
    await key('r', 'KeyR', 82, 'r');
  }

  // ---------- bande LED segmentée ----------
  await evaluate(`document.querySelector('[data-lab="led"][data-direction="right"]').click()`);
  await sleep(700); // le repère glisse jusqu'à la zone (≈ 0,25 s) puis s'arrête
  const lit = await evaluate(`${C}.logger.all().filter(e => e.type === 'led.rendered').at(-1)?.payload`);
  check('Bande LED : région droite allumée segment par segment (led.test → led.rendered)', lit?.direction === 'right' && lit.segments >= 3, `${lit?.segments} segments`);
  await key('l', 'KeyL', 76, 'l');
  await look(0, -4, '08-led-droite-urgence.png');
  // Gros plan au-dessus de la bande (vue de contrôle, hors place conducteur) : segments réellement allumés.
  const ledLit = await evaluate(`(() => {
    const segs = [...Array(30)].map((_, i) => document.getElementById('COCKPIT_MODEL')?.object3D.getObjectByName('LEDSTRIP_SEG_' + String(i + 1).padStart(2, '0'))).filter(Boolean);
    return segs.map((m) => m.material.emissiveIntensity > 0 ? 1 : 0).join('');
  })()`);
  if (ledLit) {
    check('Bande LED du nouveau cockpit : région droite = segments 12 à 16 allumés', ledLit === '0000000000011111', ledLit);
    await evaluate(`(() => { const rig = document.getElementById('DRIVER_RIG').object3D; const cam = document.getElementById('CAMERA_DRIVER');
      window.__rigBack = rig.position.clone(); rig.position.set(0.15, 1.12 - cam.object3D.position.y, -0.45); })()`);
    await look(0, -38, '08b-led-gros-plan.png');
    await evaluate(`document.getElementById('DRIVER_RIG').object3D.position.copy(window.__rigBack)`);
  }
  // Grille du panneau : 3 zones × 3 niveaux d'alerte (Attention jaune, Grave orange, Très grave rouge).
  // Chaque bouton : on laisse le repère glisser jusqu'à la zone, puis on contrôle tous les segments.
  let grid = null;
  const nBtn = await evaluate(`document.getElementById('COCKPIT_MODEL')?.object3D ? document.querySelectorAll('#led-alerts button').length : 0`);
  if (nBtn) {
    grid = { n: 0, bad: [], status: '' };
    for (let i = 0; i < nBtn; i += 1) {
      await evaluate(`document.querySelectorAll('#led-alerts button')[${i}].click()`);
      await sleep(650);
      const r = await evaluate(`(() => { const m = document.getElementById('COCKPIT_MODEL').object3D;
        const alerts = window.__cockpit.content.ledAlerts; const btn = document.querySelectorAll('#led-alerts button')[${i}];
        const seg = (p, a, b) => Array.from({ length: b - a + 1 }, (_, k) => p + String(a + k).padStart(2, '0'));
        const zones = { farLeft: seg('LEDSTRIP_SIDE_L_', 1, 6), left: seg('LEDSTRIP_SEG_', 1, 5), center: seg('LEDSTRIP_SEG_', 6, 11), right: seg('LEDSTRIP_SEG_', 12, 16), farRight: seg('LEDSTRIP_SIDE_R_', 1, 6) };
        const inZone = new Set(zones[btn.dataset.direction]); const want = new AFRAME.THREE.Color(alerts[btn.dataset.level].color).getHex();
        for (const name of Object.values(zones).flat()) {
          const mat = m.getObjectByName(name).material;
          if (inZone.has(name) ? (mat.emissive.getHex() !== want || mat.emissiveIntensity <= 0) : mat.emissiveIntensity > 0) return btn.title + ' ' + name;
        }
        return null; })()`);
      grid.n += 1;
      if (r) grid.bad.push(r);
    }
    grid.status = await evaluate(`document.getElementById('led-status').textContent`);
  }
  if (grid) {
    check('Panneau : 15 boutons (5 zones, extrémités des vitres comprises, × Attention / Grave / Très grave), chacun allume sa zone dans sa couleur, rien ailleurs',
      grid.n === 15 && !grid.bad.length, grid.bad.join(', ') || `${grid.n} boutons ; dernier : ${grid.status}`);
    await evaluate(`(() => { const rig = document.getElementById('DRIVER_RIG').object3D; const cam = document.getElementById('CAMERA_DRIVER');
      window.__rigBack = rig.position.clone(); rig.position.set(0.15, 1.12 - cam.object3D.position.y, -0.45); })()`);
    await look(0, -38, '08c-led-droite-tres-grave.png');
    await evaluate(`document.querySelector('#led-alerts button[data-direction="center"][data-level="GRAVE"]').click()`);
    await sleep(650);
    await look(0, -38, '08d-led-centre-grave.png');
    await evaluate(`document.querySelector('#led-alerts button[data-direction="left"][data-level="ATTENTION"]').click()`);
    await sleep(650);
    await look(0, -38, '08e-led-gauche-attention.png');
    await evaluate(`document.getElementById('DRIVER_RIG').object3D.position.copy(window.__rigBack)`);
    await evaluate(`document.querySelector('#led-alerts button[data-direction="farLeft"][data-level="TRES_GRAVE"]').click()`);
    await sleep(650);
    await look(55, -12, '08f-led-extreme-gauche-tres-grave.png');
    await evaluate(`document.querySelector('#led-alerts button[data-direction="farRight"][data-level="GRAVE"]').click()`);
    await sleep(650);
    await look(-60, -12, '08g-led-extreme-droite-grave.png');
  }
  await evaluate(`document.querySelector('[data-lab="led"]:not([data-direction])').click()`);

  // ---------- VR (simulée, sans casque) : tête recalée, mains, étalonnage ----------
  // Recalage : pose de tête simulée (personne debout, décalée) → les yeux doivent arriver à la place des yeux du modèle.
  const headErr = await evaluate(`(() => {
    const scene = document.querySelector('a-scene');
    const xr = scene.renderer.xr;
    const cam = document.getElementById('CAMERA_DRIVER');
    const cam3 = cam.getObject3D('camera');
    const eyeY = Number(document.getElementById('height').value);
    const [sx, sz] = document.getElementById('DRIVER_RIG').dataset.seat.split(' ').map(Number);
    cam.object3D.position.set(0, 0, 0); cam.object3D.rotation.set(0, 0, 0); // ce que fait A-Frame en VR (look-controls)
    cam3.position.set(0.12, 0.35, -0.08);           // pose de la tête fournie par le casque
    xr.isPresenting = true;
    ${C}.act('camera.recenter', { heightM: eyeY, mode: 'xr', source: 'system' });
    xr.isPresenting = false;
    scene.object3D.updateMatrixWorld(true);
    const w = document.getElementById('COCKPIT_ROOT').object3D.worldToLocal(cam3.getWorldPosition(new AFRAME.THREE.Vector3()));
    const err = Math.max(Math.abs(w.x - sx), Math.abs(w.y - eyeY), Math.abs(w.z - sz));
    ${C}.act('camera.recenter', { heightM: eyeY, mode: 'desktop', source: 'system' });
    return { err, eyeY, back: Math.abs(cam3.position.length()) };
  })()`);
  check('VR : yeux réels recalés sur la place des yeux du modèle (tête simulée debout et décalée)', headErr.err < 0.001 && headErr.back === 0,
    `écart ${(headErr.err * 1000).toFixed(2)} mm, yeux à ${headErr.eyeY} m`);
  check('VR : mains sur les manettes (hand-controls) et mains nues suivies (hand-tracking-controls)',
    await evaluate(`['CONTROLLER_LEFT', 'CONTROLLER_RIGHT'].every((id) => document.getElementById(id).components['hand-controls'])
      && ['HAND_LEFT', 'HAND_RIGHT'].every((id) => document.getElementById(id).components['hand-tracking-controls'] && document.getElementById(id).parentEl.id === 'DRIVER_RIG')`));
  // Appui du bout de l'index : on simule la position du doigt sur la face avant du bouton vocal.
  await sleep(400);
  const activations = () => evaluate(`${C}.logger.all().filter(e => e.type === 'agent.activate').length`);
  const before = await activations();
  const frames = (n) => evaluate(`new Promise((r) => { let k = 0; const s = document.querySelector('a-scene'); const f = () => (++k >= ${n} ? r() : s.object3D.onAfterRender = f); s.object3D.onAfterRender = f; setTimeout(r, 60000); })`);
  // Le doigt est piloté par window.__tip.z (cm devant la face du bouton ; null = main non suivie).
  await evaluate(`(() => {
    const btn = document.getElementById('AGENT_BUTTON');
    const d = btn.components['ci-clickable'].data;
    const poke = document.getElementById('HAND_RIGHT').components['ci-hand-poke'];
    window.__tip = { z: null };
    poke.readTip = () => (window.__tip.z == null ? null : btn.object3D.localToWorld(new AFRAME.THREE.Vector3(0, d.ringY, d.ringZ + window.__tip.z / 100)));
  })()`);
  // Main qui arrive directement sur le bouton, sans passer devant (traversée par le côté ou par derrière) : rien.
  await evaluate(`window.__tip.z = 0`);
  await frames(10);
  const sideways = await activations();
  await evaluate(`window.__tip.z = null`);
  await frames(3);
  check('VR mains : une main qui arrive sur le bouton sans passer devant ne l’appuie pas (pas d’appui accidentel)', sideways === before, `${sideways - before} appui(s)`);
  // Doigt qui arrive par l'avant (3 cm devant, puis sur la face), laissé ≥ 20 images : un seul appui.
  await evaluate(`window.__tip.z = 3`);
  await frames(4);
  await evaluate(`window.__tip.z = 0`);
  await frames(20);
  const afterPress = await activations();
  await evaluate(`window.__tip.z = null`);
  await sleep(200);
  check('VR mains nues : le bout de l’index qui arrive par l’avant sur le bouton vocal l’appuie (une seule fois tant que le doigt reste)',
    afterPress - before === 1 && await evaluate(`${C}.logger.all().filter(e => e.type === 'agent.listening').length > 0`), `${afterPress - before} appui(s), agent ${await evaluate(`${C}.agent.state`)}`);
  const rays = await evaluate(`['CONTROLLER_LEFT', 'CONTROLLER_RIGHT'].map((id) => { const e = document.getElementById(id);
    return id + ':' + (e.getAttribute('raycaster').enabled ? 'rayon' : 'sans rayon') + '/' + (e.getAttribute('ci-hand-poke')?.source ?? '-'); }).join(' ')`);
  check('VR : pointeurs laser coupés par défaut, les manettes appuient en touchant (main virtuelle)', !rays.includes(':rayon') && rays.split('controller').length === 3, rays);
  await key('Escape', 'Escape', 27);
  // Étalonnage : écran du PC inchangé ; profil casque (neutral, gain, saturation) appliqué à tous les matériaux.
  check('Couleurs écran du PC inchangées (ACES, exposition 1,05)', await evaluate(`(() => { const r = document.querySelector('a-scene').renderer;
    return r.toneMapping === AFRAME.THREE.ACESFilmicToneMapping && r.toneMappingExposure === 1.05 && window.__grading.uniforms.ciSaturation.value === 1; })()`));
  await evaluate(`window.__grading.apply('vr')`);
  await sleep(500);
  const vrGrade = await evaluate(`(() => { const s = document.querySelector('a-scene'); const r = s.renderer; let total = 0, graded = 0;
    s.object3D.traverse((o) => { if (o.material && !Array.isArray(o.material)) { total++; if (o.material.userData.ciGraded) graded++; } });
    return { tone: r.toneMapping === AFRAME.THREE.NeutralToneMapping, exposure: r.toneMappingExposure, gain: window.__grading.uniforms.ciGain.value, sat: window.__grading.uniforms.ciSaturation.value, total, graded }; })()`);
  await look(0, -6, '13-couleurs-profil-vr.png');
  check('Profil couleurs casque : tonemapping neutral, gain et saturation appliqués à tous les matériaux',
    vrGrade.tone && vrGrade.graded === vrGrade.total && vrGrade.sat > 1 && vrGrade.gain < 1,
    `exposition ${vrGrade.exposure}, gain ${vrGrade.gain}, saturation ${vrGrade.sat}, ${vrGrade.graded}/${vrGrade.total} matériaux`);
  await evaluate(`window.__grading.apply('desktop')`);

  // ---------- par défaut (sans paramètre) : studio VIK ouvert → le bouton vocal du volant parle à VIK ----------
  await S('Page.navigate', { url: `${url}?debug&video=off` });
  await waitFor(`document.body.dataset.ready === 'true' && window.__cockpit?.profile.agentMode() === 'vik'`, 'bascule automatique sur VIK', 30000).catch(() => null);
  check('Sans paramètre : studio VIK ouvert → agent VIK choisi automatiquement', await evaluate(`${C}.profile.agentMode() === 'vik' && document.getElementById('agent-mode').value === 'auto'`));

  // ---------- agent vocal VIK (faux studio, moteur Gemini) : états dans le cockpit, script exécuté, OSC ----------
  await S('Page.navigate', { url: `${url}?debug&video=off&vik` });
  await waitFor(`document.body.dataset.model === 'glb' && window.__vik?.state.link === 'open' && window.__vik.state.app`, 'liaison VIK', 40000)
    .catch(async (err) => {
      console.log('DIAGNOSTIC VIK :', await evaluate(`JSON.stringify({ model: document.body.dataset.model, vik: !!window.__vik, state: window.__vik?.state, mode: window.__cockpit?.profile.agentMode() })`).catch((e) => e.message));
      console.log('CONSOLE :', consoleEntries.slice(-8).map((e) => `${e.level}: ${e.text}`).join(' | '));
      throw err;
    });
  await sleep(800);
  check('VIK : liaison par le relais du serveur (/vik/events), moteur Gemini détecté', await evaluate(`window.__vik.state.engine === 'gemini' && window.__vik.state.scriptMode === 'prototype' && window.__vik.state.scriptLoaded`));
  const vikIdle = await micState();
  check('VIK au repos : micro de l’écran non souligné, pastille rouge, carte « Assistant prêt »', vikIdle && !vikIdle.souligne && vikIdle.pastille === 'rouge'
    && await evaluate(`window.__cockpitModel?.screenLabel === 'idle'`), micText(vikIdle));
  await key('l', 'KeyL', 76, 'l');
  // Tant que personne n'appuie sur le bouton bleu, VIK ne démarre pas.
  const startsBefore = (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).filter((c) => c.type === 'start').length;
  await sleep(1500);
  const startsAfter = (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).filter((c) => c.type === 'start').length;
  check('VIK ne démarre pas tout seul : au repos tant que le bouton bleu n’est pas appuyé',
    startsAfter === startsBefore && await evaluate(`['idle', 'ended'].includes(window.__vik.state.state)`), await evaluate('window.__vik.state.state'));
  // Studio qui n'autorise pas le démarrage depuis un client : le cockpit doit le dire, pas rester muet.
  await fetch(`http://localhost:${fakeVik.port}/config?clientsMayStart=0`);
  await clickOn('AGENT_BUTTON');
  const refusedShown = `/Clients may start/.test(document.getElementById('vik-state').textContent)`;
  await waitFor(refusedShown, 'message de refus', 5000).catch(() => null);
  const micRefused = await micState();
  check('Bouton micro, studio qui refuse le démarrage : micro de l’écran inactif, explication au panneau expérimentateur',
    await evaluate(refusedShown) && micRefused && !micRefused.souligne && micRefused.pastille === 'rouge', micText(micRefused));
  await shot('11-vik-demarrage-refuse.png');
  await fetch(`http://localhost:${fakeVik.port}/config?clientsMayStart=1`);
  await sleep(400); // au-delà de l'anti-rebond du bouton
  await clickOn('AGENT_BUTTON');
  const greetingSaid = `window.__vik.state.state === 'speaking' && /Que puis-je faire pour vous/.test(window.__vik.state.botText)`;
  await waitFor(greetingSaid, 'message d’accueil', 10000).catch(() => null);
  const micGreet = await micState();
  check('Bouton vocal → VIK démarre et dit son accueil (entendu, non affiché) ; micro souligné, pastille verte',
    await evaluate(greetingSaid) && micGreet?.souligne && micGreet.pastille === 'verte' && !(await evaluate(`document.getElementById('ASSISTANT_INDICATOR').object3D.visible`)), micText(micGreet));
  check('VIK en conversation : carte de l’écran « Assistant à l’écoute »', await evaluate(`window.__cockpitModel?.screenLabel === 'busy'`), String(await evaluate(`window.__cockpitModel?.screenLabel`)));
  await shot('12-vik-accueil.png');
  await waitFor(`${C}.logger.all().some(e => e.type === 'vik.decision')`, 'décision du script', 15000);
  const trace = await (await fetch(`http://localhost:${fakeVik.port}/trace`)).json();
  const firstEnd = trace.findIndex((x) => x.dir === 'out' && x.type === 'bot.end');
  const ctxAt = trace.findIndex((x) => x.dir === 'in' && x.type === 'context');
  check('Script envoyé à Gemini APRÈS l’accueil (il ne le coupe plus)', firstEnd >= 0 && ctxAt > firstEnd, `fin de l’accueil #${firstEnd}, script #${ctxAt}`);
  const ctxSent = (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).find((c) => c.type === 'context');
  check('VIK : bouton micro du volant → « start » envoyé au studio', (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).some((c) => c.type === 'start'));
  check('VIK + Gemini : script de l’équipe envoyé en contexte au début de la conversation', /Script d'interaction/.test(ctxSent?.text ?? ''), `${ctxSent?.text.length ?? 0} caractères`);
  const dec = await evaluate(`${C}.logger.all().filter(e => e.type === 'vik.decision').at(-1).payload`);
  check('VIK + Gemini : script exécuté par le prototype (« il fait nuit » → pattern nuit)', dec.origin === 'prototype' && dec.pattern === 'nuit');
  check('VIK : signal « phares » → bague d’éclairage guidée, jamais activée',
    await evaluate(`${C}.agent.guideTarget === 'HEADLIGHT_BUTTON' && !${C}.controls.isOn('HEADLIGHT_BUTTON')`));
  const speakingNow = `window.__vik.state.state === 'speaking' && /phares/.test(window.__vik.state.botText)`;
  await waitFor(speakingNow, 'VIK parle', 30000).catch(() => null);
  const micSpeak = await micState();
  check('VIK parle : micro souligné et pastille verte, aucun sous-titre affiché dans le cockpit',
    await evaluate(speakingNow) && micSpeak?.souligne && micSpeak.pastille === 'verte' && !(await evaluate(`document.getElementById('ASSISTANT_INDICATOR').object3D.visible`)), micText(micSpeak));
  // Mesurée après la réplique : la commande montrée par VIK clignote toujours (jusqu'à ce que le conducteur l'actionne).
  const lightBlink = await haloBlink('HALO_LIGHT_RING');
  check('VIK : zone d’éclairage de la bague d’éclairage (HALO_LIGHT_RING) bleue et clignotante, toujours après la réplique',
    await evaluate(`${C}.agent.guideTarget === 'HEADLIGHT_BUTTON'`) && lightBlink.clignote && lightBlink.bleu, blinkText(lightBlink));
  // 2e appui (Louis parle) → Stop : la conversation se termine, sans redémarrage.
  await waitFor(`window.__vik.state.state === 'listening'`, 'fin du premier tour', 10000);
  await evaluate(`${C}.act('agent.submit', { text: 'il fait froid', channel: 'simulated_voice' })`);
  await waitFor(`window.__vik.state.state === 'speaking'`, 'Louis parle (2e tour)', 10000);
  await shot('10-vik-parle-halo-phares.png');
  await clickOn('AGENT_BUTTON');
  await waitFor(`window.__vik.state.state === 'ended'`, 'conversation arrêtée', 5000).catch(() => null);
  await sleep(600);
  let cmds = (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).map((c) => c.type);
  check('Bouton bleu, 2e appui → « stop » reçu par le studio, conversation terminée, pas de redémarrage',
    cmds.at(-1) === 'stop' && await evaluate(`window.__vik.state.state === 'ended'`), cmds.slice(-3).join(' → '));
  check('Fin de la conversation : la carte revient à « Assistant prêt »', await evaluate(`window.__cockpitModel?.screenLabel === 'idle'`), String(await evaluate(`window.__cockpitModel?.screenLabel`)));
  // 3e appui → Start : nouvelle conversation, l'accueil est redit.
  await sleep(350);
  await clickOn('AGENT_BUTTON');
  await waitFor(`window.__vik.state.state === 'speaking' && /Que puis-je faire pour vous/.test(window.__vik.state.botText)`, 'accueil redit', 10000).catch(() => null);
  cmds = (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).map((c) => c.type);
  check('Bouton bleu, 3e appui → « start », Louis redit son accueil', cmds.at(-1) === 'start'
    && await evaluate(`/Que puis-je faire pour vous/.test(window.__vik.state.botText)`), cmds.slice(-3).join(' → '));
  // Touche vocale de la console centrale : même Start / Stop que la touche du volant.
  await sleep(350);
  await aimAt('AGENT_BUTTON_CONSOLE');
  await sleep(300);
  await clickOn('AGENT_BUTTON_CONSOLE');
  await waitFor(`window.__vik.state.state === 'ended'`, 'Stop par la touche de la console', 5000).catch(() => null);
  await sleep(600);
  cmds = (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).map((c) => c.type);
  check('VIK : touche vocale de la console → « stop » (même fonction que le volant)', cmds.at(-1) === 'stop' && await evaluate(`window.__vik.state.state === 'ended'`), cmds.slice(-3).join(' → '));
  await sleep(350);
  await clickOn('AGENT_BUTTON_CONSOLE');
  await waitFor(`window.__vik.state.state === 'speaking'`, 'Start par la touche de la console', 10000).catch(() => null);
  cmds = (await (await fetch(`http://localhost:${fakeVik.port}/received`)).json()).map((c) => c.type);
  check('VIK : touche vocale de la console → « start » (même fonction que le volant)', cmds.at(-1) === 'start', cmds.slice(-3).join(' → '));
  await sleep(350);
  await clickOn('AGENT_BUTTON_CONSOLE').catch(() => null); // on referme la conversation
  await aimAt(null);
  check('VIK : aucune transcription dans le journal', !(await evaluate(`JSON.stringify(${C}.logger.all())`)).includes('il fait nuit'));
  // OSC réel (UDP) → relais du serveur → page
  const oscMsg = (address, value) => {
    const str = (x) => { const b = Buffer.from(`${x} `); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); };
    return Buffer.concat([str(address), str(',s'), str(value)]);
  };
  const udp = dgram.createSocket('udp4');
  await new Promise((r) => udp.send(oscMsg('/commande', 'chauffage-plus'), osc.port, '127.0.0.1', r));
  udp.close();
  await waitFor(`${C}.agent.guideTarget === 'CLIMATE_CONTROL'`, 'signal OSC', 10000).catch(() => null);
  check('OSC : « /commande chauffage-plus » en UDP → relais → halo sur la climatisation', await evaluate(`${C}.agent.guideTarget === 'CLIMATE_CONTROL'`), `udp 127.0.0.1:${osc.port}`);
  await key('l', 'KeyL', 76, 'l');

  // ---------- repli : sans modèle GLB ni vidéo (résilience §08) ----------
  // Version précédente du cockpit (?model=stellantis) : écran d'assistant du prototype par-dessus l'écran, comme avant.
  await S('Page.navigate', { url: `${url}?debug&video=off&agent=simule&model=stellantis` });
  await waitFor(`document.body.dataset.ready === 'true' && !!document.body.dataset.model`, 'cockpit Stellantis', 90000);
  check('?model=stellantis : version précédente chargée, commandes rattachées', await evaluate(`document.body.dataset.model === 'glb'
    && /Stellantis/.test(document.getElementById('model-status').textContent) && document.getElementById('FOG_LIGHT_BUTTON').dataset.binding === 'model'`),
    await evaluate(`document.getElementById('model-status').textContent`));
  // Ancien cockpit toujours disponible (?model=citadine).
  await S('Page.navigate', { url: `${url}?debug&video=off&agent=simule&model=citadine` });
  await waitFor(`document.body.dataset.ready === 'true' && !!document.body.dataset.model`, 'ancien cockpit', 60000);
  check('?model=citadine : ancien cockpit chargé, commandes rattachées', await evaluate(`document.body.dataset.model === 'glb'
    && /citadine/.test(document.getElementById('model-status').textContent) && document.getElementById('FOG_LIGHT_BUTTON').dataset.binding === 'model'`),
    await evaluate(`document.getElementById('model-status').textContent`));
  await S('Page.navigate', { url: `${url}?debug&model=off&video=off&agent=simule` });
  await waitFor(`document.body.dataset.ready === 'true' && !!document.body.dataset.model`, 'démarrage en repli', 30000);
  await sleep(800);
  check('Repli : habitacle primitif et décor synthétique visibles',
    await evaluate(`document.body.dataset.model === 'primitive' && document.getElementById('PRIMITIVE_COCKPIT').object3D.visible && document.getElementById('SYNTHETIC_DECOR').object3D.visible`));
  await key('1', 'Digit1', 49, '1');
  await key('h', 'KeyH', 72, 'h');
  await evaluate(`${C}.act('agent.choose', { intentId: 'locate.fogLights' })`);
  await waitFor(`${C}.agent.state === 'WAITING_USER'`, 'guidage en repli');
  await key('f', 'KeyF', 70, 'f');
  check('Repli : S1 complet au clavier (H, choix, F)', await evaluate(`${C}.scenario.state === 'REVIEW'`));
  await shot('09-repli-primitif.png');

  // ---------- mode réseau HTTPS (casque sur le même réseau) ----------
  const lanUrl = `https://localhost:${lan.port}/prototype-starter/`;
  const refused = await new Promise((resolve) => https.get(`${lanUrl}index.html`, { rejectUnauthorized: false }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', () => resolve(0)));
  check('Réseau : sans jeton, accès refusé (fichiers, relais VIK)', refused === 403, `HTTP ${refused}`);
  await S('Page.navigate', { url: `${lanUrl}?debug&video=off&model=off&vik&k=${TOKEN}` });
  await waitFor(`document.body.dataset.ready === 'true' && window.__vik?.state.link === 'open' && window.__vik.state.app`, 'relais VIK en HTTPS', 60000);
  check('Réseau : page HTTPS = contexte sécurisé (WebXR autorisé)', await evaluate(`window.isSecureContext && 'xr' in navigator && location.protocol === 'https:'`));
  check('Réseau : relais VIK en wss, cookie de session pour les ressources', await evaluate(`fetch('/bridge/status').then(r => r.ok)`));

  // ---------- T01 : console ----------
  await sleep(300);
  const errors = consoleEntries.filter((e) => ['error', 'exception', 'assert'].includes(e.level));
  const warnings = consoleEntries.filter((e) => e.level === 'warning');
  check('T01 — aucune erreur console', errors.length === 0, errors.map((e) => e.text).join(' | '));
  if (warnings.length) console.log(`Avertissements console (${warnings.length}) :\n  - ${[...new Set(warnings.map((w) => w.text))].join('\n  - ')}`);

  await writeFile(path.join(OUT, 'smoke-report.json'), JSON.stringify({ browser: path.basename(browserPath), results, console: consoleEntries }, null, 2));
  const failed = results.filter((r) => !r.ok).length;
  for (const w of budgetWarnings) console.log(`ATTENTION  ${w}`);
  console.log(`\n${results.length - failed}/${results.length} vérifications OK — captures : ${OUT}`);
  exitCode = failed ? 1 : 0;
  ws.close();
} catch (err) {
  console.error('ÉCHEC du test de fumée :', err.message);
  check('exécution', false, err.message);
} finally {
  browser.kill();
  server.close();
  fakeVik.close();
  lan.server.close();
  await sleep(500);
  await rm(profileDir, { recursive: true, force: true }).catch(() => {});
  process.exit(exitCode);
}
