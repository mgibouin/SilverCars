// Sons du prototype fabriqués à partir des fichiers de l'équipe (racine du dépôt SilverCars) → assets/sounds/
//   npm run sounds
//
// « bruit clignotant »        : un clic de relais (boucle de 20 s, un clic toutes les 0,667 s) → clignotant-tic.mp3
// « bruit radar usagers.mp3 » : un ping de sonar (note presque pure à 260 Hz, boucle de 20 s)  → radar-ping.mp3
//
// Retour de l'équipe (15/12/2026) : le ping était désagréable (« on a envie de l'enlever ») et devait être plus grave.
// Le ping est retravaillé à partir du fichier d'origine (réglages RADAR ci-dessous) :
//   - plus grave (semitones), à durée égale ;
//   - la même note une octave au-dessus, très en retrait : les petits haut-parleurs du casque rendent mal les graves
//     (sous ≈ 200 Hz) ; avec cette octave, on entend toujours la note grave, sans qu'elle disparaisse ;
//   - attaque adoucie (pas de « clic ») et traîne raccourcie (les pings rapprochés ne se mélangent plus) ;
//   - crête à −3 dB.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const TEAM = path.resolve(ROOT, '..', '..', '..'); // racine du dépôt (fichiers déposés par l'équipe)
const OUT = path.join(ROOT, 'assets', 'sounds');

export const RADAR = {
  source: 'bruit radar usagers.mp3', startS: 0.645, // 2e ping (le 1er est entamé au début du fichier)
  semitones: -5,        // 260 Hz → ≈ 195 Hz (sol 2)
  octaveDb: -14,        // même note, une octave au-dessus, en retrait
  fadeInS: 0.012,       // attaque adoucie
  lengthS: 0.45,        // durée totale
  tailFromS: 0.14,      // début de l'extinction
  peakDb: -3,
};
export const CLICK = { source: 'bruit clignotant', startS: 0.645, lengthS: 0.3, gainDb: 14 };

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr || 'ffmpeg a échoué');
  return r;
}
function peakDb(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  return Number(/max_volume: (-?[\d.]+) dB/.exec(r.stderr)?.[1] ?? 0);
}

mkdirSync(OUT, { recursive: true });
for (const s of [RADAR, CLICK]) {
  if (!existsSync(path.join(TEAM, s.source))) { console.error(`Fichier de l'équipe introuvable : ${s.source} (attendu à la racine du dépôt)`); process.exit(1); }
}

// Clic du clignotant : extrait tel quel, plus fort (le fichier d'origine est discret).
const tic = path.join(OUT, 'clignotant-tic.mp3');
ffmpeg(['-ss', String(CLICK.startS), '-t', String(CLICK.lengthS), '-i', path.join(TEAM, CLICK.source), '-map', '0:a', '-map_metadata', '-1',
  '-af', `volume=${CLICK.gainDb}dB,afade=t=out:st=${CLICK.lengthS - 0.08}:d=0.08`, '-c:a', 'libmp3lame', '-b:a', '128k', tic]);

// Ping du radar retravaillé.
const R = RADAR;
const k = 2 ** (R.semitones / 12);       // hauteur de la note principale
const k8 = k * 2;                        // octave
const sr = 44100;
const tmp = path.join(OUT, 'radar-ping.tmp.wav');
const graph = [
  `[0:a]aresample=${sr},asplit=2[a][b]`,
  `[a]asetrate=${sr * k},aresample=${sr},atempo=${(1 / k).toFixed(4)}[low]`,
  `[b]asetrate=${sr * k8},aresample=${sr},atempo=${Math.min(2, 1 / k8).toFixed(4)},volume=${R.octaveDb}dB[oct]`,
  `[low][oct]amix=inputs=2:normalize=0:duration=first,lowpass=f=2500,atrim=0:${R.lengthS},`
  + `afade=t=in:d=${R.fadeInS},afade=t=out:st=${R.tailFromS}:d=${(R.lengthS - R.tailFromS).toFixed(3)}:curve=exp[out]`,
].join(';');
ffmpeg(['-ss', String(R.startS), '-t', '0.7', '-i', path.join(TEAM, R.source), '-filter_complex', graph, '-map', '[out]', '-ac', '2', tmp]);
const gain = R.peakDb - peakDb(tmp);
const ping = path.join(OUT, 'radar-ping.mp3');
ffmpeg(['-i', tmp, '-af', `volume=${gain.toFixed(2)}dB`, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', ping]);
spawnSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', tmp] : ['-f', tmp]);
console.log(`Sons : ${path.relative(ROOT, tic)} (crête ${peakDb(tic)} dB), ${path.relative(ROOT, ping)} (crête ${peakDb(ping)} dB, note ≈ ${Math.round(260 * k)} Hz)`);
