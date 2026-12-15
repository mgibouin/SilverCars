// Vérification de la vue spectateur dans un vrai navigateur (Chrome/Edge sans fenêtre) : une page joue le CASQUE,
// une autre l'ÉCRAN du vidéoprojecteur ; on agit dans la première et on compare la seconde.
//   npm run spectator-check      → captures dans test-output/ (13a-casque.png, 13b-spectateur.png, …)
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..', 'test-output');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browserPath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));
if (!browserPath) { console.log('SKIP : aucun Chrome/Edge trouvé (CHROME_PATH).'); process.exit(0); }

const results = [];
const check = (name, ok, detail = '') => { results.push(Boolean(ok)); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

await mkdir(OUT, { recursive: true });
const { server, url } = await startServer({ port: 0, quiet: true, oscPort: null, vikUpstream: 'ws://127.0.0.1:9/none' });
const profileDir = await mkdtemp(path.join(os.tmpdir(), 'cockpit-spect-'));
const browser = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`, '--no-first-run',
  '--mute-audio', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'swiftshader'}`, '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
  // Deux onglets = deux appareils : pas de mise en veille de l'onglet en arrière-plan (vidéo, minuteurs).
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-media-suspend',
  '--disable-features=BackgroundVideoPauseOptimization,BackgroundVideoTrackOptimization,MediaSessionService', '--window-size=1280,720', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });

let code = 1;
try {
  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    browser.stderr.on('data', (c) => { buf += c; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolve(m[1]); });
    setTimeout(() => reject(new Error('DevTools absent')), 30000);
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result); }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  async function page(address) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const S = (m, p) => send(m, p, sessionId);
    await S('Page.enable');
    await S('Runtime.enable');
    await S('Emulation.setFocusEmulationEnabled', { enabled: true });
    await S('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await S('Page.navigate', { url: address });
    const evaluate = async (expr) => {
      const r = await S('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const waitFor = async (expr, what, ms = 90000) => {
      const t0 = Date.now();
      for (;;) {
        if (await evaluate(`Boolean(${expr})`).catch(() => false)) return;
        if (Date.now() - t0 > ms) throw new Error(`délai dépassé : ${what}`);
        await sleep(200);
      }
    };
    const shot = async (name) => {
      const { data } = await S('Page.captureScreenshot', { format: 'png' });
      await writeFile(path.join(OUT, name), Buffer.from(data, 'base64'));
    };
    return { evaluate, waitFor, shot };
  }

  const casque = await page(`${url}?debug&video=2k&agent=simule`);
  await casque.waitFor(`document.body.dataset.ready === 'true' && window.__cockpitModel`, 'casque prêt + modèle');
  const ecran = await page(`${url}?spectateur&debug&video=2k`);
  await ecran.waitFor(`document.body.dataset.ready === 'true' && window.__cockpitModel && window.__spectator?.state.connected`, 'spectateur prêt + modèle');
  await sleep(1000);

  const C = 'window.__cockpit';
  const st = await ecran.evaluate('window.__spectator.state');
  check('Le spectateur suit la page diffusée', st.source != null && st.session != null, JSON.stringify({ source: st.source }));
  check('Panneau expérimentateur absent de la vue spectateur', await ecran.evaluate(`getComputedStyle(document.getElementById('lab')).display === 'none'`));

  // Tête : on tourne la tête dans le « casque » (souris : look-controls), la caméra du spectateur suit.
  await casque.evaluate(`(() => { const l = document.getElementById('CAMERA_DRIVER').components['look-controls'];
    l.yawObject.rotation.y = 0.6; l.pitchObject.rotation.x = -0.25; })()`);
  await sleep(800);
  const camQ = `(() => { const q = new AFRAME.THREE.Quaternion(); document.querySelector('a-scene').camera.getWorldQuaternion(q);
    const p = new AFRAME.THREE.Vector3(); document.querySelector('a-scene').camera.getWorldPosition(p); return [q.x, q.y, q.z, q.w, p.x, p.y, p.z]; })()`;
  const [qa, qb] = [await casque.evaluate(camQ), await ecran.evaluate(camQ)];
  const dot = Math.abs(qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3]);
  const angle = 2 * Math.acos(Math.min(1, dot)) * 180 / Math.PI;
  const dist = Math.hypot(qa[4] - qb[4], qa[5] - qb[5], qa[6] - qb[6]);
  check('La caméra du spectateur suit la tête (orientation et position)', angle < 1.5 && dist < 0.01, `écart ${angle.toFixed(2)}°, ${(dist * 1000).toFixed(1)} mm`);

  // Démarrage : Start & Stop puis levier, par le MÊME chemin qu'une manette du casque (événement ci-action de la scène,
  // traité par src/ui/inputs.js) ; la vidéo roule des deux côtés, au même instant.
  await casque.evaluate(`document.querySelector('a-scene').emit('ci-action', { action: 'control.press', target: 'CTRL_START_STOP', device: 'controller' })`);
  await sleep(700);
  check('Start & Stop : voiture démarrée aussi chez le spectateur', await ecran.evaluate(`${C}.drive.state`) === 'started');
  await casque.evaluate(`document.querySelector('a-scene').emit('ci-action', { action: 'control.press', target: 'CTRL_GEAR_SELECTOR', device: 'controller' })`);
  await casque.waitFor(`!document.getElementById('ENV_VIDEO').paused && document.getElementById('ENV_VIDEO').currentTime > 1`, 'vidéo du casque', 20000);
  await ecran.waitFor(`!document.getElementById('ENV_VIDEO').paused`, 'vidéo du spectateur', 20000);
  await casque.evaluate(`document.getElementById('ENV_VIDEO').currentTime = 30`);
  await sleep(2500);
  const vt = `document.getElementById('ENV_VIDEO').currentTime`;
  const [ta, tb] = [await casque.evaluate(vt), await ecran.evaluate(vt)];
  check('Vidéo 360° synchronisée (après un saut dans le casque)', Math.abs(ta - tb) < 0.35, `casque ${ta.toFixed(2)} s · spectateur ${tb.toFixed(2)} s`);

  // Commandes et guidage de l'assistant.
  await casque.evaluate(`document.querySelector('a-scene').emit('ci-action', { action: 'control.press', target: 'FOG_LIGHT_BUTTON', device: 'controller' })`);
  await casque.evaluate(`${C}.act('control.locate', { target: 'CTRL_HAZARD', origin: 'vik' })`).catch(() => null);
  await sleep(600);
  const states = `JSON.stringify({ drive: ${C}.drive.state, guide: ${C}.agent.guideTarget ?? null,
    on: Object.keys(${C}.content?.controls ?? window.__cockpit_controls ?? {}).filter((k) => ${C}.controls.isOn(k)) })`;
  const [sa, sb] = [await casque.evaluate(states), await ecran.evaluate(states)];
  check('Mêmes commandes allumées, même commande guidée, même état du véhicule', sa === sb, sb);

  // Bande LED : danger de la vidéo (cycliste à 52 s).
  await casque.evaluate(`document.getElementById('ENV_VIDEO').currentTime = 51.3`);
  await sleep(1300); // ≈ 52,6 s : le cycliste est au ras de la portière (extrême gauche, très grave jusqu'à 53,5 s)
  const led = `JSON.stringify(${C}.logger.all().filter((e) => e.type === 'led.rendered').map((e) => [e.payload.direction, e.payload.level]).at(-1))`;
  const [la, lb] = [await casque.evaluate(led), await ecran.evaluate(led)];
  check('Bande LED identique (cycliste qui double à gauche)', la === lb && lb.includes('farLeft'), `casque ${la} · spectateur ${lb}`);
  await casque.shot('13a-casque.png');
  await ecran.shot('13b-spectateur.png');

  // Spectateur ouvert en retard : il rattrape l'état exact.
  const retard = await page(`${url}?spectateur&debug&video=2k`);
  await retard.waitFor(`document.body.dataset.ready === 'true' && window.__cockpitModel && window.__spectator?.state.connected`, 'spectateur en retard');
  await sleep(2500);
  const sc = await retard.evaluate(states);
  check('Spectateur ouvert en cours de route : même état que le casque', sc === sa || sc === (await casque.evaluate(states)), sc);
  await retard.shot('13c-spectateur-en-retard.png');

  // Page du casque rechargée : nouvelle séance, le spectateur repart de zéro (sans recharger).
  await casque.evaluate('location.reload()');
  await casque.waitFor(`document.body.dataset.ready === 'true'`, 'casque rechargé');
  await sleep(1500);
  check('Casque rechargé : le spectateur revient à l’état initial', await ecran.evaluate(`${C}.drive.state`) === 'off');

  const failed = results.filter((ok) => !ok).length;
  console.log(`\n${results.length - failed}/${results.length} vérifications OK — captures : ${OUT}`);
  code = failed ? 1 : 0;
} catch (err) {
  console.error('ÉCHEC :', err.message);
} finally {
  browser.kill();
  server.close();
  await sleep(500);
  await rm(profileDir, { recursive: true, force: true }).catch(() => {});
  process.exit(code);
}
