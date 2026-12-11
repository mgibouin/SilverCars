// Prépare la vidéo 360° pour le web (ffmpeg requis dans le PATH).
//
// Source : HEVC 10 bits 52 Mb/s (caméra 360) — illisible dans beaucoup de navigateurs et trop lourde pour un casque.
// Sorties dans assets/environment/ (non versionnées, régénérables) :
//   env-4k.mp4      3840×1920 H.264 8 bits, ~18 Mb/s, image clé toutes les 2 s (recherche rapide)  → qualité VR
//   env-2k.mp4      2048×1024 H.264 8 bits, ~6 Mb/s                                            → version légère
//   env-still.jpg   3840×1920, image équirectangulaire fixe (véhicule à l'arrêt, S1) + secours si la vidéo échoue
//   env-map.jpg     1024×512 : reflets et éclairage du cockpit (cohérents avec l'extérieur)
//
//   npm run video                       (cherche ../VID_*.mp4)
//   npm run video -- --src "chemin.mp4" --still 2.0
//
// Son : la piste audio de la source est quasi vide (≈ 2 kb/s) ; elle est retirée.

import { spawnSync } from 'node:child_process';
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STARTER = path.resolve(HERE, '..');
const KIT = path.resolve(STARTER, '..');
const OUT = path.join(STARTER, 'assets', 'environment');

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const only = opt('only', 'all'); // all | 4k | 2k | images

let src = opt('src', null);
if (!src) {
  const found = readdirSync(KIT).filter((n) => /^VID_.*\.mp4$/i.test(n));
  if (!found.length) { console.error('Aucune vidéo VID_*.mp4 dans le dossier du kit. Utiliser --src.'); process.exit(1); }
  src = path.join(KIT, found[0]);
}
const stillAt = Number(opt('still', '2.0'));
mkdirSync(OUT, { recursive: true });

function ffmpeg(label, argv) {
  console.log(`\n▶ ${label}`);
  const t0 = Date.now();
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-stats', '-y', ...argv], { stdio: 'inherit' });
  if (r.error?.code === 'ENOENT') { console.error('ffmpeg introuvable dans le PATH.'); process.exit(1); }
  if (r.status !== 0) { console.error(`échec : ${label}`); process.exit(r.status ?? 1); }
  const out = argv.at(-1);
  console.log(`  ✓ ${path.basename(out)} — ${(statSync(out).size / 1e6).toFixed(1)} Mo en ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

const h264 = (w, h, crf, maxrate, level) => [
  '-i', src, '-an',
  '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-maxrate', maxrate, '-bufsize', `${parseInt(maxrate, 10) * 2}M`,
  '-profile:v', 'high', '-level', level, '-g', '50', '-keyint_min', '50', '-sc_threshold', '0',
  '-movflags', '+faststart',
];

if (only === 'all' || only === 'images') {
  ffmpeg('Image fixe (S1, véhicule à l’arrêt)', ['-ss', String(stillAt), '-i', src, '-frames:v', '1', '-vf', 'scale=3840:1920:flags=lanczos,format=yuvj420p', '-q:v', '3', path.join(OUT, 'env-still.jpg')]);
  ffmpeg('Carte d’environnement (reflets)', ['-ss', String(stillAt), '-i', src, '-frames:v', '1', '-vf', 'scale=1024:512:flags=lanczos,format=yuvj420p', '-q:v', '3', path.join(OUT, 'env-map.jpg')]);
}
if (only === 'all' || only === '2k') ffmpeg('Vidéo légère 2048×1024', [...h264(2048, 1024, 22, '6M', '4.2'), path.join(OUT, 'env-2k.mp4')]);
if (only === 'all' || only === '4k') ffmpeg('Vidéo 3840×1920 (casque)', [...h264(3840, 1920, 21, '18M', '5.1'), path.join(OUT, 'env-4k.mp4')]);

console.log(`\nTerminé : ${OUT}`);
