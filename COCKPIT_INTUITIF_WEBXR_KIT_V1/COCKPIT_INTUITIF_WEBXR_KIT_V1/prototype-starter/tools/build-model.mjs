// Reconstruit le modèle GLB du prototype depuis la modélisation de l'équipe (Blender ≥ 4.2 requis).
//   npm run model:pebble       citadine_pebble_cockpit_v30_COMPLET.blend → assets/models/cockpit-pebble-v30.glb (défaut, tel quel)
//   npm run model:stellantis   cockpit Stellantis_COMPLET.blend → assets/models/cockpit-stellantis.glb (version précédente)
//   npm run model              ancien cockpit : citadine_ev_cockpit.blend → assets/models/cockpit.glb
//   npm run model -- --blend "chemin.blend" --blender "C:/…/blender.exe"
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STARTER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };

const stellantis = args.includes('--stellantis');
const pebble = args.includes('--pebble');
const SOURCE = pebble ? 'citadine_pebble_cockpit_v30_COMPLET.blend' : stellantis ? 'cockpit Stellantis_COMPLET.blend' : 'citadine_ev_cockpit.blend';
const SCRIPT = pebble || stellantis ? 'build_cockpit_stellantis.py' : 'build_cockpit.py';
const OUTPUT = pebble ? ['cockpit-pebble-v30.glb'] : [];
const blend = opt('blend', [
  path.resolve(STARTER, '..', SOURCE),
  path.resolve(STARTER, '..', '..', '..', SOURCE),
].find(existsSync));
const blender = opt('blender', process.env.BLENDER ?? [
  'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe',
  'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe',
  'C:/Program Files/Blender Foundation/Blender 4.2/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  '/usr/bin/blender',
].find(existsSync) ?? 'blender');

if (!blend || !existsSync(blend)) { console.error(`Fichier ${SOURCE} introuvable : --blend "chemin"`); process.exit(1); }
console.log(`Blender : ${blender}\nSource  : ${blend} (lu, jamais modifié)`);
const r = spawnSync(blender, ['-b', blend, '--python', path.join(STARTER, 'tools', 'blender', SCRIPT), '--', STARTER, ...OUTPUT], { stdio: 'inherit' });
process.exit(r.status ?? 1);
