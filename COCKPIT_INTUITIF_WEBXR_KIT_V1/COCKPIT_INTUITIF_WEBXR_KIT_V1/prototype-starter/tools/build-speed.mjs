// Vitesse affichée pendant la vidéo 360° (demande de l'équipe, 14/12/2026) → src/content/speed.data.js
//   npm run speed                 (vidéo par défaut : assets/environment/env-4k.mp4)
//   npm run speed -- --src autre.mp4
//
// Il n'y a pas de GPS dans la vidéo : la vitesse est MESURÉE sur l'image. On regarde la chaussée environ 2 m devant
// la caméra, on suit le glissement du bitume d'une image à la suivante (des centaines de points suivis par image, valeur
// médiane : un piéton ou une voiture qui passe dans le champ ne fausse pas la mesure), puis on convertit ce glissement
// en mètres avec la hauteur de la caméra 360 (src/content/environment.js > projection.cameraHeightM). On obtient la
// vitesse RÉELLE de la prise de vue, cohérente avec le défilement vu dans le casque. Lissage comme une vraie voiture
// (accélération et freinage bornés). Coupes de montage neutralisées.
// Réglages : MAPPING ci-dessous ; scale > 1 pour afficher plus vite que la prise de vue (non recommandé : le compteur ne
// correspondrait plus au défilement).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : def; };
const src = path.resolve(ROOT, arg('src', 'assets/environment/env-4k.mp4'));
const { ENVIRONMENT } = await import(pathToFileURL(path.join(ROOT, 'src/content/environment.js')).href);

export const MAPPING = {
  stepS: 0.25,              // pas de la courbe
  view: { pitchDeg: -30, hFovDeg: 40, vFovDeg: 24, w: 480, h: 288 }, // chaussée ≈ 2 m devant la caméra
  cameraHeightM: ENVIRONMENT.projection?.cameraHeightM ?? 1.35,
  maxMatch: 12,             // qualité minimale d'un point suivi (vidstab : plus petit = meilleur)
  scale: 1,                 // 1 = vitesse réelle de la prise de vue
  accelKmhS: 9,             // accélération max ≈ 2,5 m/s²
  brakeKmhS: 21.6,          // freinage max ≈ 6 m/s²
  smoothS: 0.5,             // lissage
  stopKmh: 1,               // en dessous : arrêt (0 affiché)
  cutGuardS: 0.3,           // autour d'une coupe de montage : mesure ignorée
};

function ffmpeg(args, cwd) {
  const r = spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 1 << 28, cwd });
  if (r.status !== 0) throw new Error(r.stderr?.slice(-500) || 'ffmpeg a échoué');
  return r.stdout;
}
const fps = (() => {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', src], { encoding: 'utf8' });
  const [a, b] = r.stdout.trim().split('/').map(Number);
  return b ? a / b : a || 25;
})();

// 1. Glissement de la chaussée (vidstabdetect : vecteurs de mouvement locaux, fichier texte).
const M = MAPPING;
const tmp = mkdtempSync(path.join(os.tmpdir(), 'speed-'));
const v = M.view;
ffmpeg(['-v', 'error', '-i', src, '-vf',
  `v360=e:flat:h_fov=${v.hFovDeg}:v_fov=${v.vFovDeg}:pitch=${v.pitchDeg}:w=${v.w}:h=${v.h},vidstabdetect=shakiness=10:accuracy=15:stepsize=4:mincontrast=0.04:fileformat=1:result=road.trf`,
  '-f', 'null', '-'], tmp);
const trf = readFileSync(path.join(tmp, 'road.trf'), 'utf8');
rmSync(tmp, { recursive: true, force: true });
const perFrame = [];
for (const line of trf.split('\n')) {
  const m = line.match(/^Frame (\d+) \(List \d+ \[(.*)\]\)/);
  if (!m) continue;
  const dys = [...m[2].matchAll(/LM (-?\d+) (-?\d+) \d+ \d+ \d+ [\d.]+ ([\d.]+)/g)].filter((x) => Number(x[3]) < M.maxMatch).map((x) => Number(x[2]));
  perFrame.push({ t: (Number(m[1]) - 1) / fps, dys });
}
// 2. Coupes de montage.
const cuts = [...ffmpeg(['-v', 'error', '-i', src, '-vf', 'scale=256:128,scdet=threshold=8,metadata=print:file=-', '-f', 'null', '-'])
  .matchAll(/lavfi\.scd\.time=([\d.]+)/g)].map((m) => Number(m[1]));
// 3. Pixels par image → m/s. Vue plate : f = (h/2)/tan(vFov/2) px/rad ; au centre de la vue (dépression θ = −pitch),
//    un pas de sol dd change l'angle de dd·sin²θ/H → px/m = f·sin²θ/H.
const f = (v.h / 2) / Math.tan((v.vFovDeg / 2) * Math.PI / 180);
const theta = Math.abs(v.pitchDeg) * Math.PI / 180;
const pxPerM = (f * Math.sin(theta) ** 2) / M.cameraHeightM;
const duration = perFrame.at(-1)?.t ?? 0;
const n = Math.ceil(duration / M.stepS) + 1;
const bins = Array.from({ length: n }, () => []);
for (const { t, dys } of perFrame) {
  if (cuts.some((c) => Math.abs(t - c) < M.cutGuardS)) continue;
  bins[Math.min(n - 1, Math.floor(t / M.stepS))].push(...dys);
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
let target = bins.map((b) => { const d = median(b); return d == null ? null : Math.abs(d) * fps / pxPerM * 3.6 * M.scale; });
for (let i = 0; i < n; i += 1) if (target[i] == null) target[i] = target[i - 1] ?? 0;
target = target.map((_, i) => median(target.slice(Math.max(0, i - 2), i + 3))); // à-coups de caméra
// 4. Lissage « voiture » : la vidéo roule dès sa première image (départ à la vitesse mesurée).
const kmh = [];
let cur = target[0];
const k = 1 - Math.exp(-M.stepS / M.smoothS);
for (const want of target) {
  let next = cur + (want - cur) * k;
  next = Math.min(cur + M.accelKmhS * M.stepS, Math.max(cur - M.brakeKmhS * M.stepS, next));
  cur = next;
  kmh.push(cur < M.stopKmh ? 0 : Math.round(cur * 10) / 10);
}

const out = `// GÉNÉRÉ par tools/build-speed.mjs (npm run speed) — ne pas modifier à la main : relancer l'outil.
// Vitesse MESURÉE au fil de la vidéo 360° (km/h, un point toutes les ${M.stepS} s) : glissement de la chaussée devant
// la caméra, converti avec sa hauteur (${M.cameraHeightM} m ; ${pxPerM.toFixed(1)} px/m dans la vue de mesure). Précision ≈ ±25 %.
// Coupes de montage neutralisées : ${cuts.map((c) => `${c.toFixed(2)} s`).join(', ') || 'aucune'}.
export const SPEED = {
  stepS: ${M.stepS},
  durationS: ${duration.toFixed(2)},
  kmh: [${kmh.join(', ')}],
};
`;
writeFileSync(path.join(ROOT, 'src/content/speed.data.js'), out);
const moving = kmh.filter((x) => x > 0);
console.log(`Vitesse : ${kmh.length} points, max ${Math.max(...kmh)} km/h, moyenne en roulant ${(moving.reduce((a, b) => a + b, 0) / (moving.length || 1)).toFixed(1)} km/h, arrêts ${kmh.filter((x) => x === 0).length * M.stepS} s, coupes ${cuts.join(', ')}`);
