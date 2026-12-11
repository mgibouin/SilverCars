// Génère src/content/inventory.data.js depuis l'inventaire de l'équipe (inventaire_commandes_cockpit_v30_complet.json).
// Le fichier de l'équipe est lu, jamais modifié. À relancer quand l'inventaire change :
//   npm run inventory
//   npm run inventory -- --src "chemin/inventaire.json"
//
// Pour chaque commande : nom, emplacement, objets 3D (corps, anneaux LED HALO_, témoins TT_ et leur couleur), zone de
// l'écran (zone_uv). Les mots-clés de la voix sont écrits à la main dans src/content/inventory.fr.js.
//
// Commandes NON générées ici (déjà branchées, ou sans objet cliquable) :
//   CTRL_VOICE, CTRL_VOICE_CONSOLE → AGENT_BUTTON, AGENT_BUTTON_CONSOLE (touches de l'assistant)
//   CTRL_AC → CLIMATE_CONTROL ; CTRL_FOG_RING → FOG_LIGHT_BUTTON ; CTRL_LIGHT_RING → HEADLIGHT_BUTTON (contrat 3D)
//   positions de bague (type « position ») → crans des deux bagues ci-dessus (alias vocaux dans inventory.fr.js)
//   CTRL_SCREEN_MIC → voyant seulement (décision de l'équipe) ; zones d'écran sans zone_uv (menu Véhicule non affiché)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STARTER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const NAME = 'inventaire_commandes_cockpit_v30_complet.json';
const src = opt('src', [path.resolve(STARTER, '..', NAME), path.resolve(STARTER, '..', '..', '..', NAME)].find(existsSync));
if (!src || !existsSync(src)) { console.error(`${NAME} introuvable : --src "chemin"`); process.exit(1); }

const inv = JSON.parse(readFileSync(src, 'utf8'));
const ALREADY = { CTRL_VOICE: 'AGENT_BUTTON', CTRL_VOICE_CONSOLE: 'AGENT_BUTTON_CONSOLE', CTRL_AC: 'CLIMATE_CONTROL', CTRL_FOG_RING: 'FOG_LIGHT_BUTTON', CTRL_LIGHT_RING: 'HEADLIGHT_BUTTON' };
// Objets remplacés dans le modèle (propriété « remplace_par » du fichier Blender, masqués au rendu donc absents du GLB).
const REPLACED = { BTN_HORN: 'STEERING_HUB_COVER' };
// Pièces des manettes : la zone de clic ne prend que le corps de la manette (pas l'index ni l'embout).
const CLICK_PART = { CTRL_STALK_LEFT: 'STALK_STALK_LEFT', CTRL_STALK_RIGHT: 'STALK_STALK_RIGHT' };

const out = [];
const skipped = [];
for (const c of inv.commandes) {
  if (ALREADY[c.pivot]) { skipped.push(`${c.pivot} → ${ALREADY[c.pivot]} (déjà branchée)`); continue; }
  if (c.type_blender === 'position') { skipped.push(`${c.pivot} → cran d'une bague (alias vocal)`); continue; }
  if (c.pivot === 'CTRL_SCREEN_MIC') { skipped.push(`${c.pivot} → voyant seulement (décision de l'équipe)`); continue; }
  if (c.type_blender === 'virtuel_ecran' && !c.zone_uv) { skipped.push(`${c.pivot} → pas de zone sur l'écran affiché`); continue; }
  const o = c.objets ?? {};
  const tts = (c.eclairage?.temoins_etat?.elements ?? []).map((t) => ({ name: t.objet, rgb: t.couleur_rvb }));
  const parts = (o.corps ?? []).map((n) => REPLACED[n] ?? n);
  const screen = c.type_blender === 'virtuel_ecran';
  out.push({
    target: c.pivot,
    label: c.nom,
    place: c.emplacement,
    zone: c.zone,
    type: c.type_blender,
    // latch = interrupteur (un seul témoin) ; momentary = touche, molette ou levier sans état propre ; screen = zone tactile
    kind: screen ? 'screen' : tts.length === 1 ? 'latch' : 'momentary',
    click: screen ? null : (CLICK_PART[c.pivot] ?? parts[0] ?? null),
    parts,
    halos: o.anneaux_led ?? [],
    tellTales: tts.length === 1 ? tts : [], // plusieurs témoins (P R N D…) : laissés tels que dans le fichier
    press: c.type_blender === 'button',
    blinkWhenOn: /clignot/i.test(c.eclairage?.temoins_etat?.comment_ca_s_allume ?? ''),
    zoneUv: c.zone_uv ?? null,
  });
}

const header = `// GÉNÉRÉ par tools/build-inventory.mjs depuis ${NAME} (version du fichier : ${inv.version_fichier ?? '?'}).
// Ne pas modifier à la main : relancer « npm run inventory ». Les mots-clés de la voix sont dans inventory.fr.js.
`;
writeFileSync(path.join(STARTER, 'src', 'content', 'inventory.data.js'), `${header}\nexport const INVENTORY = ${JSON.stringify(out, null, 1)};\n`);
console.log(`${out.length} commandes générées → src/content/inventory.data.js`);
console.log(`Non générées (${skipped.length}) :\n  ${skipped.join('\n  ')}`);
