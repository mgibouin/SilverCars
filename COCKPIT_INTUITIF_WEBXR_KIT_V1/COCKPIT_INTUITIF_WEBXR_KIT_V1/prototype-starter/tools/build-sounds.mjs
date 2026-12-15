// Sons du prototype fabriqués à partir des fichiers de l'équipe (racine du dépôt SilverCars) → assets/sounds/
//   npm run sounds
//
// « bruit clignotant »        : un clic de relais (boucle de 20 s, un clic toutes les 0,667 s) → clignotant-tic.mp3
// « bruit radar usagers.mp3 » : un ping de sonar (note presque pure à 260 Hz, boucle de 20 s)  → radar-ping.mp3
//
// Retours de l'équipe (15/12/2026) : le ping devait être plus grave, puis « on n'aime pas » la première version
// retravaillée. Trois variantes dans la même tonalité grave (≈ 195 Hz, 5 demi-tons sous le fichier d'origine), toutes
// tirées du ping de l'équipe, à écouter et choisir dans le panneau (VARIANTS ci-dessous) ; crête à −3 dB.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const TEAM = path.resolve(ROOT, '..', '..', '..'); // racine du dépôt (fichiers déposés par l'équipe)
const OUT = path.join(ROOT, 'assets', 'sounds');

export const RADAR = {
  source: 'bruit radar usagers.mp3', startS: 0.645, // 2e ping (le 1er est entamé au début du fichier)
  semitones: -5,        // 260 Hz → ≈ 195 Hz (sol 2) : tonalité commune aux trois variantes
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

// Ping du radar : trois variantes dans la même tonalité grave (≈ 195 Hz), toutes tirées du ping de l'équipe ; on les
// écoute et on choisit dans le panneau expérimentateur (src/content/led.fr.js > LED_SOUND).
const R = RADAR;
const sr = 44100;
const pitch = (k) => `asetrate=${sr * k},aresample=${sr},atempo=${Math.min(2, Math.max(0.5, 1 / k)).toFixed(4)}`;
const k = 2 ** (R.semitones / 12);
const src = ['-ss', String(R.startS), '-t', '0.7', '-i', path.join(TEAM, R.source)];
export const VARIANTS = {
  // Sonar : le ping seul, feutré (passe-bas), attaque douce, léger écho.
  sonar: `[0:a]aresample=${sr},${pitch(k)},lowpass=f=1400,afade=t=in:d=0.025,aecho=0.85:0.5:130:0.22,atrim=0:0.62,`
    + 'afade=t=out:st=0.18:d=0.44:curve=exp[out]',
  // Pulsation : deux impulsions brèves et rondes (« ba-dum »), la seconde plus douce.
  pulse: `[0:a]aresample=${sr},${pitch(k)},lowpass=f=1600,atrim=0:0.16,afade=t=in:d=0.012,afade=t=out:st=0.04:d=0.12:curve=exp,asplit=2[p1][p2];`
    + '[p2]volume=-5dB,adelay=150|150[p2d];[p1][p2d]amix=inputs=2:normalize=0:duration=longest,apad=pad_dur=0.05[out]',
  // Carillon grave : le ping + sa quinte (7 demi-tons au-dessus) en retrait, attaque douce, extinction lente.
  carillon: `[0:a]aresample=${sr},asplit=2[a][b];[a]${pitch(k)}[f];[b]${pitch(k * 2 ** (7 / 12))},volume=-10dB[q];`
    + '[f][q]amix=inputs=2:normalize=0:duration=first,lowpass=f=2800,afade=t=in:d=0.015,atrim=0:0.55,afade=t=out:st=0.16:d=0.39:curve=exp[out]',
};
const made = [];
for (const [name, graph] of Object.entries(VARIANTS)) {
  const tmp = path.join(OUT, `radar-${name}.tmp.wav`);
  ffmpeg([...src, '-filter_complex', graph, '-map', '[out]', '-ac', '2', tmp]);
  const out = path.join(OUT, `radar-${name}.mp3`);
  ffmpeg(['-i', tmp, '-af', `volume=${(R.peakDb - peakDb(tmp)).toFixed(2)}dB`, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', out]);
  rmSync(tmp, { force: true });
  made.push(`${path.basename(out)} (crête ${peakDb(out)} dB)`);
}
console.log(`Sons : ${path.basename(tic)} (crête ${peakDb(tic)} dB) ; radar ≈ ${Math.round(260 * k)} Hz : ${made.join(', ')}`);
