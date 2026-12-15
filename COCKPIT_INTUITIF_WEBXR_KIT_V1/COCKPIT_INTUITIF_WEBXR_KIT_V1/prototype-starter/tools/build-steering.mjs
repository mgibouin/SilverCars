// Volant et clignotants au fil de la vidéo 360° (demande de l'équipe, 14/12/2026) → src/content/steering.data.js
//   npm run steering                 (après npm run speed : la vitesse sert au calcul de l'angle)
//   npm run steering -- --src autre.mp4
//
// 1. Rotation de la voiture (lacet) MESURÉE sur l'image : glissement horizontal du décor à l'horizon (vue avant large,
//    valeur médiane de centaines de points suivis par image ; en ligne droite le décor s'écarte symétriquement, en virage
//    il défile d'un bloc). Bruit de caméra filtré (zone morte, lissage).
// 2. Angle du volant = démultiplication × angle des roues, roues d'après le modèle « bicyclette » :
//    angle roues = atan(empattement × vitesse de lacet / vitesse). Vitesse : src/content/speed.data.js.
// 3. Clignotants : un virage ou un écart (lacet soutenu) allume le clignotant du côté du virage leadS secondes avant,
//    jusqu'au retour du volant (rappel automatique). Les coupes de montage n'interrompent pas une manœuvre en cours.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; };
const src = path.resolve(ROOT, arg('src', 'assets/environment/env-2k.mp4'));
const { SPEED } = await import(pathToFileURL(path.join(ROOT, 'src/content/speed.data.js')).href);

export const MAPPING = {
  stepS: 0.25,
  view: { pitchDeg: 12, hFovDeg: 100, vFovDeg: 40, w: 1200, h: 480 }, // horizon devant (façades, arbres)
  maxMatch: 12,
  deadbandDegS: 6,       // soustrait au lacet : ligne droite (secousses de la caméra)
  smoothS: 0.5,
  wheelbaseM: 2.6,       // citadine
  steeringRatio: 14,     // démultiplication de la direction
  maxWheelDeg: 450,      // butée affichée (≈ 1,25 tour)
  maxWheelDegS: 450,     // vitesse de rotation max du volant (mains)
  minSpeedMs: 1.5,       // en dessous, la vitesse est bornée (évite un angle infini à l'arrêt)
  maneuver: { minYawDegS: 12, minS: 0.75, leadS: 3, endYawDegS: 6, mergeGapS: 1 },
};

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, cwd });
  if (r.status !== 0) throw new Error(r.stderr?.slice(-500) || `${cmd} a échoué`);
  return r.stdout;
}
const M = MAPPING;
const v = M.view;
const fps = (() => { const [a, b] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', src]).trim().split('/').map(Number); return b ? a / b : a || 25; })();
const tmp = mkdtempSync(path.join(os.tmpdir(), 'steer-'));
run('ffmpeg', ['-v', 'error', '-i', src, '-vf',
  `v360=e:flat:h_fov=${v.hFovDeg}:v_fov=${v.vFovDeg}:pitch=${v.pitchDeg}:w=${v.w}:h=${v.h},vidstabdetect=shakiness=8:accuracy=15:stepsize=6:mincontrast=0.1:fileformat=1:result=yaw.trf`,
  '-f', 'null', '-'], tmp);
const trf = readFileSync(path.join(tmp, 'yaw.trf'), 'utf8');
rmSync(tmp, { recursive: true, force: true });
const cuts = [...run('ffmpeg', ['-v', 'error', '-i', src, '-vf', 'scale=256:128,scdet=threshold=8,metadata=print:file=-', '-f', 'null', '-'])
  .matchAll(/lavfi\.scd\.time=([\d.]+)/g)].map((m) => Number(m[1]));

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const pxPerRad = (v.w / 2) / Math.tan((v.hFovDeg / 2) * Math.PI / 180);
const frames = [];
for (const line of trf.split('\n')) {
  const m = line.match(/^Frame (\d+) \(List \d+ \[(.*)\]\)/);
  if (!m) continue;
  const t = (Number(m[1]) - 1) / fps;
  const dxs = [...m[2].matchAll(/LM (-?\d+) -?\d+ \d+ \d+ \d+ [\d.]+ ([\d.]+)/g)].filter((x) => Number(x[2]) < M.maxMatch).map((x) => Number(x[1]));
  // décor qui défile vers la droite de l'image = la voiture tourne à droite (vérifié : virage à droite à 36–39 s)
  if (dxs.length && !cuts.some((c) => Math.abs(t - c) < 0.2)) frames.push({ t, rate: (median(dxs) / pxPerRad) * fps * 180 / Math.PI });
}
const duration = Math.max(frames.at(-1)?.t ?? 0, SPEED.durationS);
const n = Math.ceil(duration / M.stepS) + 1;
// vitesse de lacet par pas (moyenne des médianes par image : plus fin que le pixel), lissée, zone morte
let yaw = Array.from({ length: n }, (_, i) => {
  const inBin = frames.filter((f) => f.t >= i * M.stepS && f.t < (i + 1) * M.stepS).map((f) => f.rate);
  return inBin.length ? inBin.reduce((a, b) => a + b, 0) / inBin.length : null;
});
for (let i = 0; i < n; i += 1) if (yaw[i] == null) yaw[i] = yaw[i - 1] ?? 0;
const k = 1 - Math.exp(-M.stepS / M.smoothS);
let acc = 0;
// zone morte « douce » (continue) : pas de saut quand le virage commence
const yawSmooth = yaw.map((r) => { acc += (r - acc) * k; return acc; });
yaw = yawSmooth.map((r) => Math.sign(r) * Math.max(0, Math.abs(r) - M.deadbandDegS));

const speedAt = (t) => { const x = t / SPEED.stepS; const i = Math.min(SPEED.kmh.length - 1, Math.floor(x)); return SPEED.kmh[i] ?? 0; };
const target = yaw.map((r, i) => {
  if (!r) return 0;
  const vms = Math.max(M.minSpeedMs, speedAt(i * M.stepS) / 3.6);
  const road = Math.atan((M.wheelbaseM * (r * Math.PI / 180)) / vms) * 180 / Math.PI;
  return Math.max(-M.maxWheelDeg, Math.min(M.maxWheelDeg, road * M.steeringRatio));
});
// mains sur le volant : vitesse de rotation bornée
let w = 0;
const wheelDeg = target.map((d) => { w += Math.max(-M.maxWheelDegS * M.stepS, Math.min(M.maxWheelDegS * M.stepS, d - w)); return Math.round(w); });

// manœuvres → clignotants
const mv = M.maneuver;
const raw = [];
let cur = null;
yawSmooth.forEach((r, i) => { // manœuvres : lacet lissé, sans la zone morte
  const t = i * M.stepS;
  const side = r >= mv.minYawDegS ? 'right' : r <= -mv.minYawDegS ? 'left' : null;
  if (side && (!cur || cur.side !== side)) { if (cur) raw.push(cur); cur = { side, startS: t, endS: t }; } else if (cur && Math.abs(r) > mv.endYawDegS && Math.sign(r) === (cur.side === 'right' ? 1 : -1)) cur.endS = t + M.stepS;
  else if (cur) { raw.push(cur); cur = null; }
});
if (cur) raw.push(cur);
const turns = raw.filter((m) => m.endS - m.startS >= mv.minS);
const indicators = [];
for (const m of turns) {
  const prev = indicators.at(-1);
  const from = Math.max(0, m.startS - mv.leadS, prev ? prev.toS : 0);
  if (prev && prev.side === m.side && m.startS - prev.toS < mv.mergeGapS) prev.toS = m.endS;
  else indicators.push({ side: m.side, fromS: Math.round(from * 100) / 100, toS: Math.round(m.endS * 100) / 100 });
}

const out = `// GÉNÉRÉ par tools/build-steering.mjs (npm run steering) — ne pas modifier à la main : relancer l'outil.
// Angle du volant (degrés, + = vers la droite, un point toutes les ${M.stepS} s) et clignotants, d'après la rotation de la
// voiture mesurée sur la vidéo et sa vitesse (speed.data.js). Réglages : ${JSON.stringify({ ratio: M.steeringRatio, empattementM: M.wheelbaseM, maneuver: mv })}
// Coupes de montage : ${cuts.map((c) => `${c.toFixed(2)} s`).join(', ') || 'aucune'}.
export const STEERING = {
  stepS: ${M.stepS},
  wheelDeg: [${wheelDeg.join(', ')}],
  indicators: ${JSON.stringify(indicators)},
};
`;
writeFileSync(path.join(ROOT, 'src/content/steering.data.js'), out);
console.log(`Volant : max ${Math.max(...wheelDeg)}° / min ${Math.min(...wheelDeg)}° ; clignotants : ${indicators.map((i) => `${i.side} ${i.fromS}–${i.toS} s`).join(' · ')}`);
