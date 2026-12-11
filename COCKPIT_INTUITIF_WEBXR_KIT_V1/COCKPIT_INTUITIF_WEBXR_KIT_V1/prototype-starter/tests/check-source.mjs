// Contrôle statique : fichiers présents, noms obligatoires du contrat 3D (§09) dans la scène,
// options WebXR attendues (skill webxr-dev), pas d'API A-Frame obsolète.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const fail = (message) => { console.error(`FAIL: ${message}`); process.exit(1); };

for (const name of ['index.html', 'style.css', 'src/main.js', 'src/core.js', 'src/agent.js', 'src/scenario.js', 'src/controls.js',
  'src/eventBus.js', 'src/scheduler.js', 'src/logger.js', 'src/contract.js', 'src/intents.js', 'src/profile.js', 'src/led.js',
  'src/ui/components.js', 'src/ui/cockpitView.js', 'src/ui/inputs.js', 'src/ui/labPanel.js', 'src/ui/voice.js',
  'src/content/index.js', 'tools/serve.mjs', '../data/config.json', '../data/interactions.json', '../data/scenarios.json',
  'src/environment.js', 'src/ui/environmentView.js', 'src/ui/cockpitModel.js', 'src/ui/pictograms.js', 'src/content/environment.js',
  'src/adapters/vics.js', 'src/content/vics.fr.js', 'src/vik/vikScript.js', 'src/vik/vikHub.js', 'src/vik/vikController.js',
  'src/vik/vikView.js', 'tools/fake-vik.mjs', 'tools/prepare-video.mjs', 'tools/blender/build_cockpit.py',
  'assets/models/cockpit.glb', 'assets/environment/env-still.jpg', 'assets/environment/env-map.jpg']) {
  if (!existsSync(join(root, name))) fail(`fichier manquant : ${name}`);
}

const html = readFileSync(join(root, 'index.html'), 'utf8');
const REQUIRED_IDS = ['COCKPIT_ROOT', 'DRIVER_RIG', 'CAMERA_DRIVER', 'CONTROLLER_LEFT', 'CONTROLLER_RIGHT', 'STEERING_WHEEL',
  'DASHBOARD', 'PHYSICAL_CONTROLS', 'FOG_LIGHT_BUTTON', 'HEADLIGHT_BUTTON', 'CLIMATE_CONTROL', 'AGENT_BUTTON',
  'FOG_LIGHT_HIGHLIGHT', 'WINDSHIELD', 'LED_LEFT', 'LED_CENTER', 'LED_RIGHT', 'HUD_NAVIGATION', 'ASSISTANT_INDICATOR',
  'URBAN_ROOT', 'ROAD', 'INTERSECTION', 'BUILDING_OCCLUDER', 'PARKED_VEHICLE', 'CYCLIST'];
for (const id of REQUIRED_IDS) if (!html.includes(`id="${id}"`)) fail(`nom obligatoire absent de la scène : ${id}`);

if (/<a-text\b/.test(html)) fail('<a-text> interdit : la police par défaut n’a pas les accents (utiliser ci-panel)');
if (/vr-mode-ui=/.test(html)) fail('vr-mode-ui n’existe plus en A-Frame 1.8 : utiliser xr-mode-ui');
if (!/renderer="[^"]*antialias:\s*true/.test(html)) fail('renderer antialias: true requis (sinon crénelage en casque)');
if (!/XRMode:\s*vr/.test(html)) fail('session immersive-vr attendue (pas de passthrough au lot 1)');
if (!/laser-controls="hand: left[;"]/.test(html) || !/laser-controls="hand: right[;"]/.test(html)) fail('raycast contrôleurs XR manquant');
if (!/hand-controls="hand: left/.test(html) || !/hand-controls="hand: right/.test(html)) fail('mains animées sur les manettes manquantes');
if (!/webxr="referenceSpaceType: local;/.test(html)) fail('espace de référence « local » attendu (tête recalée sur la place conducteur)');
if (!html.includes('aframe.io/releases/1.8.0/')) fail('A-Frame 1.8.0 attendu');
for (const id of ['PRIMITIVE_COCKPIT', 'SYNTHETIC_DECOR', 'LIGHT_SUN', 'LIGHT_SKY']) if (!html.includes(`id="${id}"`)) fail(`repli / éclairage manquant : ${id}`);
if (/shadow="[^"]*pcfsoft/.test(html)) fail('pcfsoft n’existe plus dans three r184 : utiliser pcf');
if (!existsSync(join(root, 'assets/environment/env-4k.mp4')) && !existsSync(join(root, 'assets/environment/env-2k.mp4'))) console.warn('AVERTISSEMENT : vidéo 360° absente — lancer « npm run video » (l’image fixe reste utilisée)');

console.log(`PASS: contrat de fichiers, ${REQUIRED_IDS.length} noms 3D obligatoires, options WebXR`);
