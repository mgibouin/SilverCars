/* global AFRAME */
// Habitacle réaliste : charge le modèle GLB de l'équipe et y RATTACHE les interactions existantes sans les réécrire :
//   - les zones de clic HTML (FOG_LIGHT_BUTTON, AGENT_BUTTON…) sont replacées exactement sur les commandes du modèle ;
//   - témoins allumés/éteints, guidage lumineux, enfoncement ;
//   - écran central = écran de l'assistant (texte + boutons de réponse tactiles) ; combiné = compteurs ;
//   - bande LED pilotable par région (gauche / centre / droite) ou segment par segment.
// Deux modèles (profils ci-dessous) :
//   - pebble (défaut)     : « citadine_pebble_cockpit_v30_COMPLET.blend » → assets/models/cockpit-pebble-v30.glb
//                           (npm run model:pebble, export tel quel) ;
//   - stellantis (?model=stellantis) : version précédente « cockpit Stellantis_COMPLET.blend » → cockpit-stellantis.glb ;
//   - citadine (?model=citadine) : ancien cockpit → assets/models/cockpit.glb (tools/blender/build_cockpit.py).
// En cas d'échec, l'habitacle primitif du lot 1 reste en place (aucune fonction perdue).

import './pictograms.js';
import { darkenDetection } from './screenPatches.js';

const THREE = AFRAME.THREE;

export const MODEL_PROFILES = {
  // Nouveau cockpit. Correspondances tirées des fiches du fichier Blender (propriétés « cockpit_id » / « fonction »),
  // sans réinterpréter les emplacements :
  //   AGENT_BUTTON     → BTN_VOICE       « Commande vocale — agent VICS (appui = écoute) », branche droite du volant
  //   AGENT_BUTTON_CONSOLE → BTN_VOICE_CONSOLE  console centrale entre les sièges (CTRL_VOICE_CONSOLE) : « Assistant IA /
  //                      commande vocale (même fonction et icône que la touche du volant) » → même action agent.button
  //   FOG_LIGHT_BUTTON → KNOB_FOG_RING   bague antibrouillards au bout de la manette gauche (CTRL_FOG_RING), témoin TT_FOG_FRONT
  //   HEADLIGHT_BUTTON → KNOB_LIGHT_RING bague d'éclairage AUTO / veilleuses / croisement de la même manette, témoin TT_LIGHTS_LOWBEAM
  //   CLIMATE_CONTROL  → BTN_AC          « Climatisation marche/arrêt », témoin TT_AC
  stellantis: {
    url: 'assets/models/cockpit-stellantis.glb',
    label: 'Stellantis',
    eye: 'ANCHOR_DRIVER_HEAD', // « Position de la tête / des yeux du conducteur (origine XR suggérée) »
    // face: 'eye' → zone de clic, anneau de focus et halo tournés vers les yeux du conducteur (commandes rondes,
    // bagues de manette) ; press = enfoncement le long de l'axe -Z local Blender (-Y glTF), en m.
    bindings: {
      HEADLIGHT_BUTTON: { mesh: 'KNOB_LIGHT_RING', tellTale: 'TT_LIGHTS_LOWBEAM', halo: 'HALO_STALK_LEFT', margin: [0.004, 0.004] },
      FOG_LIGHT_BUTTON: { mesh: 'KNOB_FOG_RING', tellTale: 'TT_FOG_FRONT', halo: 'HALO_STALK_LEFT', margin: [0.004, 0.004] },
      CLIMATE_CONTROL: { mesh: 'BTN_AC', tellTale: 'TT_AC', halo: 'HALO_AC', margin: [0.006, 0.006], press: 0.002 },
      AGENT_BUTTON: { mesh: 'BTN_VOICE', halo: 'HALO_VOICE', margin: [0.012, 0.012], press: 0.0015 },
      AGENT_BUTTON_CONSOLE: { mesh: 'BTN_VOICE_CONSOLE', halo: 'HALO_VOICE_CONSOLE', margin: [0.012, 0.012], press: 0.0015 },
    },
    face: 'eye',
    decorIcons: {},
    // Fond de studio Blender (cuve grise 23,5 × 34 m, matériau Studio_Sol) : il masquait la vidéo 360° autour du véhicule.
    hidden: ['Studio_Cyclo'],
    // Écran unique continu SCREEN_MAIN (zones UV notées dans le fichier Blender, v compté depuis le bas) :
    //   partie centrale descendante (u 0,62–1,00, v 0–0,70) → écran de l'assistant ;
    //   combiné derrière le volant (u 0,03–0,45, v 0,71–1,00) → compteurs du prototype.
    screens: { mesh: 'SCREEN_MAIN', center: { u: [0.62, 1.0], v: [0.0, 0.70] }, cluster: { u: [0.03, 0.45], v: [0.71, 1.0] } },
    status: ['RING_LIGHT_VOICE', 'RING_LIGHT_VOICE_CONSOLE'], // anneaux lumineux des deux touches vocales = voyant d'état de l'agent
    led: { names: Array.from({ length: 16 }, (_, i) => `LEDSTRIP_SEG_${String(i + 1).padStart(2, '0')}`),
      regions: { left: [1, 5], center: [6, 11], right: [12, 16] } }, // décision équipe : 16 segments, montants éteints
  },
  // Cockpit par défaut : « citadine_pebble_cockpit_v30_COMPLET.blend » (v30). Même modélisation que le cockpit Stellantis
  // (mêmes noms, même repère). Référence : inventaire_commandes_cockpit_v30_complet.txt (fonctionnement, lumières, couleurs).
  //   AGENT_BUTTON         → BTN_VOICE (CTRL_VOICE, branche droite du volant)   halo HALO_VOICE, témoin bleu TT_VOICE
  //   AGENT_BUTTON_CONSOLE → BTN_VOICE_CONSOLE (CTRL_VOICE_CONSOLE, console)    halo HALO_VOICE_CONSOLE, témoin bleu TT_VOICE_CONSOLE
  //   FOG_LIGHT_BUTTON     → KNOB_FOG_RING (CTRL_FOG_RING, manette gauche)      halo HALO_FOG_RING (v28), témoin vert TT_FOG_FRONT
  //   HEADLIGHT_BUTTON     → KNOB_LIGHT_RING (CTRL_LIGHT_RING, manette gauche)  halo HALO_LIGHT_RING (v28), témoin vert TT_LIGHTS_LOWBEAM
  //   CLIMATE_CONTROL      → BTN_AC (CTRL_AC, barre de la console)              halo HALO_AC, témoin vert TT_AC
  // Écran : interface de l'équipe (texture v29) affichée telle quelle, sans surcouche du prototype (décision équipe 11/12/2026).
  // L'activité de l'IA se lit sur le micro de la barre d'état (CTRL_SCREEN_MIC) ; aucune transcription n'est affichée.
  pebble: {
    url: 'assets/models/cockpit-pebble-v30.glb',
    label: 'Citadine Pebble v30',
    eye: 'ANCHOR_DRIVER_HEAD',
    // Bagues de la manette gauche (inventaire : « bague rotative crantée », pivot CTRL_*_RING = « rotation autour de Z local
    // (axe de la manette) ; la position active est celle placée face au repère blanc (angle -90°) ») : activer la commande
    // fait tourner la bague d'un cran pour amener la position voulue face au repère.
    //   antibrouillards : repère « 0 » au repos → CTRL_FOG_FRONT (angle_deg -58) face au repère : -32°
    //   phares          : AUTO (-90°, position par défaut)  → CTRL_LIGHTS_LOWBEAM (angle_deg -18) face au repère : -72°
    bindings: {
      HEADLIGHT_BUTTON: { mesh: 'KNOB_LIGHT_RING', tellTale: 'TT_LIGHTS_LOWBEAM', halo: 'HALO_LIGHT_RING', margin: [0.004, 0.004],
        turn: { pivot: 'CTRL_LIGHT_RING', onDeg: -72 } },
      FOG_LIGHT_BUTTON: { mesh: 'KNOB_FOG_RING', tellTale: 'TT_FOG_FRONT', halo: 'HALO_FOG_RING', margin: [0.004, 0.004],
        turn: { pivot: 'CTRL_FOG_RING', onDeg: -32 } },
      CLIMATE_CONTROL: { mesh: 'BTN_AC', tellTale: 'TT_AC', halo: 'HALO_AC', margin: [0.006, 0.006], press: 0.002 },
      AGENT_BUTTON: { mesh: 'BTN_VOICE', halo: 'HALO_VOICE', margin: [0.012, 0.012], press: 0.0015 },
      AGENT_BUTTON_CONSOLE: { mesh: 'BTN_VOICE_CONSOLE', halo: 'HALO_VOICE_CONSOLE', margin: [0.012, 0.012], press: 0.0015 },
    },
    // Guidage (demande de l'équipe, 11/12/2026) : seule la zone d'éclairage prévue dans Blender s'allume — l'anneau LED
    // HALO_<ID> sous la touche, ou les deux filets de part et d'autre d'une bague — en bleu, et clignote jusqu'à ce que la
    // commande soit actionnée. Bleu pur, force 3 : au-delà (inventaire : « 6 à 10 bien visible »), le rendu (tone mapping)
    // fait virer la lumière au blanc (vérifié sur capture à la force 8).
    guide: { color: [0.01, 0.12, 1.0], intensity: 3, periodMs: 800 },
    // Témoins verts allumés : couleur du fichier (default_emission_color), force de TT_GEAR_D (seul témoin allumé du fichier).
    tellTaleOn: { color: [0.25, 1.0, 0.45], intensity: 2.5 },
    face: 'eye',
    decorIcons: {},
    hidden: ['Studio_Cyclo'], // fond de studio Blender (voir profil stellantis)
    // Sièges avant reculés de 120 mm (retour équipe du 11/12/2026 : en VR, la tête entrait dans l'appui-tête).
    // Cause : en v26, les sièges ont été avancés de 120 mm (assise, dossier, boucles de ceinture) sans déplacer
    // ANCHOR_DRIVER_HEAD : l'avant de l'appui-tête était à 5 cm devant les yeux… derrière. On revient à la position
    // d'avant v26 : appui-tête ≈ 18 cm derrière les yeux ; yeux, volant et pédales inchangés.
    seatBack: { m: 0.12, nodes: ['Siege_Conducteur_Assise', 'SEATBELT_BUCKLE_FL', 'Siege_Passager_Assise', 'SEATBELT_BUCKLE_FR'] },
    overlays: false, // ni écran d'assistant ni combiné du prototype par-dessus l'écran du modèle
    // Toutes les commandes de l'inventaire v30 (src/content/inventory.data.js) : cliquables, guidables à la voix.
    inventory: true,
    // Alimentation des écrans selon le démarrage du véhicule (src/drive.js, demande de l'équipe du 11/12/2026) :
    //   off     : seul le combiné est allumé, sans la carte d'itinéraire ; écran central et colonne d'infos éteints
    //   started : écran central allumé, sans les cartes GPS et « Vue du trajet »
    //   drive   : tout l'écran, itinéraire compris, et l'affichage tête haute
    // Zones en pixels de screen_continu_v29.png (8000 × 3248), mesurées sur l'image ; couleur = fond mesuré autour
    // (#0C0F12 combiné, #05070B écran central) ; lit: false = écran éteint (aucune émission).
    power: {
      mesh: 'SCREEN_MAIN', textureSize: [8000, 3248],
      masks: {
        clusterRoute: { rect: [1576, 168, 2138, 772], color: [12, 15, 18], lit: true },   // « 350 m · Rue des Tilleuls »
        centerRoute: { rect: [4950, 268, 6790, 2180], color: [5, 7, 11], lit: true },     // cartes GPS et Vue du trajet
        screensOff: { rect: [3556, 0, 8000, 3248], color: [0, 0, 0], lit: false },        // colonne d'infos + écran central
      },
      states: { off: ['clusterRoute', 'screensOff'], started: ['clusterRoute', 'centerRoute'], drive: [] },
      hideUntilDrive: ['HUD_SURFACE'],                                   // itinéraire de l'affichage tête haute
      hideWhenOff: ['SCREEN_UI_MIC_UNDERLINE', 'SCREEN_UI_MIC_DOT'],     // micro de la barre d'état (écran éteint)
      gear: { park: 'TT_GEAR_P', drive: 'TT_GEAR_D', color: [0.9, 0.95, 1], intensity: 2.5 }, // P R N D (inventaire)
    },
    screens: null,
    status: [], // anneaux bleus RING_LIGHT_VOICE(_CONSOLE) : « allumés en permanence » (inventaire), jamais modifiés
    // Inventaire : micro souligné en bleu + pastille verte pendant l'échange ; sans soulignement, pastille rouge sinon.
    // Témoins bleus TT_VOICE / TT_VOICE_CONSOLE allumés pendant l'écoute. Couleurs et forces lues dans le fichier.
    activity: {
      listening: { meshes: ['TT_VOICE', 'TT_VOICE_CONSOLE'], color: [0.2, 0.55, 1.0], intensity: 2.5 },
      micUnderline: { mesh: 'SCREEN_UI_MIC_UNDERLINE', color: [0.12, 0.48, 1.0], intensity: 1.2 },
      micDot: { mesh: 'SCREEN_UI_MIC_DOT', active: [0.15, 0.95, 0.35], inactive: [1.0, 0.15, 0.12], intensity: 1.2 },
      // Demande de l'équipe (11/12/2026) : la carte « Assistant prêt » de la colonne d'infos (à droite du volant) devient
      // « Assistant à l'écoute » pendant l'échange vocal. Le texte est dans la texture de l'écran (screen_continu_v29.png,
      // 8000 × 3248) : on réécrit seulement la bande du titre dans la texture, sans rien poser par-dessus l'écran.
      // Mesures sur l'image : carte x 3804–4816 / y 616–863, fond #1E242A ; titre x 4038–4580 / y 673–750, vert #7AD6C1 ;
      // sous-titre « Appuyez sur le micro » à partir de y 776 (inchangé).
      screenLabel: {
        mesh: 'SCREEN_MAIN', textureWidth: 8000, rect: [3824, 655, 972, 113], bg: '#1E242A', color: '#7AD6C1', weight: 600,
        family: "Inter, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
        reference: { text: 'Assistant prêt', box: [4038, 673, 542, 78] },
        active: 'Assistant à l’écoute',
      },
    },
    // Retouches permanentes de l'image de l'écran, appliquées au chargement (src/ui/screenPatches.js).
    // Panneau « Détection 360° » (demande de l'équipe, 11/12/2026) : fond blanc → gris foncé. Mesures sur l'image :
    // panneau x 6805–8000 / y 281–2159, sol (219, 221, 224), en-tête jusqu'à y 592, bandes du passage piéton y 1070–1125.
    screenPatches: [{
      mesh: 'SCREEN_MAIN', textureWidth: 8000, rect: [6790, 270, 1210, 1900], patch: darkenDetection,
      opts: { ground: [219, 221, 224], dark: [44, 48, 54], step: 2.5, headerBottom: 592, zebra: [1070, 1125] },
    }],
    led: { names: Array.from({ length: 16 }, (_, i) => `LEDSTRIP_SEG_${String(i + 1).padStart(2, '0')}`),
      regions: { left: [1, 5], center: [6, 11], right: [12, 16] }, // éteinte dans le fichier (v25) ; pilotée par le prototype
      // Prolongements le long des vitres avant (v14) : zones « extrême gauche » et « extrême droite » (demande du 11/12).
      sides: {
        farLeft: Array.from({ length: 6 }, (_, i) => `LEDSTRIP_SIDE_L_${String(i + 1).padStart(2, '0')}`),
        farRight: Array.from({ length: 6 }, (_, i) => `LEDSTRIP_SIDE_R_${String(i + 1).padStart(2, '0')}`),
      } },
  },
  citadine: {
    url: 'assets/models/cockpit.glb',
    label: 'citadine',
    eye: 'DRIVER_EYE',
    bindings: {
      HEADLIGHT_BUTTON: { mesh: 'HEADLIGHT_BUTTON', icon: 'headlight', onColor: '#5FD08A', margin: [0.03, 0.007] },
      FOG_LIGHT_BUTTON: { mesh: 'FOG_LIGHT_BUTTON', icon: 'fogFront', onColor: '#5FD08A', margin: [0.03, 0.007] },
      CLIMATE_CONTROL: { mesh: 'CLIMATE_KEY_1', icon: 'ac', onColor: '#5FD08A', margin: [0.007, 0.02] },
      AGENT_BUTTON: { mesh: 'AGENT_BUTTON', icon: 'microphone', onColor: '#9DB8FF', margin: [0.02, 0.02], tellTale: false, round: true },
    },
    face: 'mesh',
    // Pictogrammes décoratifs (commandes réelles mais hors scénario S1).
    decorIcons: {
      REAR_DEMIST_BUTTON: { icon: 'rearDemist', tellTale: true },
      HAZARD_BUTTON: { icon: 'hazard', tellTale: false },
      CLIMATE_KEY_2: { icon: 'recirculation', tellTale: true },
      CLIMATE_KEY_4: { icon: 'frontDefrost', tellTale: true },
      CLIMATE_KEY_5: { icon: 'auto', tellTale: false },
    },
    hidden: ['FOG_LIGHT_HIGHLIGHT', 'HUD_NAVIGATION'], // remplacés par le halo du prototype ; HUD : lot 3
    screens: { center: 'SCREEN_CENTER', cluster: 'SCREEN_CLUSTER', insetLeft: 0.13 },
    status: 'ASSISTANT_INDICATOR',
    led: { prefix: 'LED_SEG_' },
  },
};

const TELLTALE_ON = '#35D07A';
const GUIDE = '#2F5BFF';

export async function loadCockpitModel({ core, scene, profile = MODEL_PROFILES.pebble, timeoutMs = 180000 }) {
  const { bus } = core;
  const url = profile.url;
  const $ = (id) => document.getElementById(id);
  const rootEl = $('COCKPIT_ROOT');
  const holder = document.createElement('a-entity');
  holder.id = 'COCKPIT_MODEL';

  let model;
  try {
    model = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('délai de chargement dépassé')), timeoutMs);
      holder.addEventListener('model-loaded', (e) => { clearTimeout(timer); resolve(e.detail.model); }, { once: true });
      holder.addEventListener('model-error', (e) => { clearTimeout(timer); reject(new Error(e.detail?.src ?? 'model-error')); }, { once: true });
      holder.setAttribute('gltf-model', url);
      rootEl.appendChild(holder);
    });
  } catch (err) {
    holder.remove();
    bus.emit('cockpit.model.unavailable', { reason: err.message }, 'system');
    return null;
  }

  rootEl.object3D.updateMatrixWorld(true);
  const rootInv = rootEl.object3D.matrixWorld.clone().invert();
  const node = (name) => model.getObjectByName(name);
  const rel = (o) => new THREE.Matrix4().multiplyMatrices(rootInv, o.matrixWorld);

  /** Boîte orientée d'un maillage dans le repère COCKPIT_ROOT. */
  function frameOf(mesh) {
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    const m = rel(mesh);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    m.decompose(pos, quat, scale);
    const center = box.getCenter(new THREE.Vector3()).applyMatrix4(m);
    const size = box.getSize(new THREE.Vector3()).multiply(scale);
    return { pos: center, quat, size };
  }

  /** Repère d'un écran plan (2 triangles, incliné) : centre, axes, dimensions. */
  function planeFrame(mesh) {
    const m = rel(mesh);
    const p = mesh.geometry.attributes.position;
    const pts = [];
    for (let i = 0; i < p.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
    return frameFromPoints(pts, null);
  }

  /** Zone d'un écran continu, délimitée par ses coordonnées de texture (u, v Blender ; v compté depuis le bas). */
  function uvZoneFrame(mesh, zone) {
    const m = rel(mesh);
    const p = mesh.geometry.attributes.position;
    const uv = mesh.geometry.attributes.uv;
    const n = mesh.geometry.attributes.normal;
    const pts = [];
    const normal = new THREE.Vector3();
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i);
      const v = 1 - uv.getY(i); // glTF compte v depuis le haut
      if (u < zone.u[0] || u > zone.u[1] || v < zone.v[0] || v > zone.v[1]) continue;
      pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
      if (n) normal.add(new THREE.Vector3().fromBufferAttribute(n, i).applyMatrix3(nm));
    }
    return pts.length >= 3 ? frameFromPoints(pts, normal.lengthSq() > 0 ? normal.normalize() : null) : null;
  }

  /** Plan moyen d'un nuage de points, face vers les yeux du conducteur, texte horizontal (axe X du véhicule). */
  function frameFromPoints(pts, hint) {
    const center = pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const normal = hint ?? new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0])).normalize();
    if (normal.dot(new THREE.Vector3().subVectors(eye, center)) < 0) normal.negate();
    const right = new THREE.Vector3(1, 0, 0).projectOnPlane(normal).normalize();
    const up = new THREE.Vector3().crossVectors(normal, right).normalize();
    const extent = (axis) => {
      const d = pts.map((q) => q.clone().sub(center).dot(axis));
      return Math.max(...d) - Math.min(...d);
    };
    // Écart au plan moyen (écran légèrement galbé) : l'affichage du prototype est posé juste devant.
    const relief = Math.max(...pts.map((q) => q.clone().sub(center).dot(normal)));
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
    return { center, normal, quat, width: extent(right), height: extent(up), lift: Math.max(0.003, relief + 0.003) };
  }

  /** Repère tourné vers les yeux du conducteur, englobant la commande (bagues de manette, boutons ronds). */
  function eyeFrame(mesh) {
    mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox;
    const m = rel(mesh);
    const corners = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) corners.push(new THREE.Vector3(x, y, z).applyMatrix4(m));
    const pos = b.getCenter(new THREE.Vector3()).applyMatrix4(m);
    const zAxis = new THREE.Vector3().subVectors(eye, pos).normalize();
    const xAxis = new THREE.Vector3(0, 1, 0).cross(zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis);
    const ext = (axis) => { const d = corners.map((c) => c.clone().sub(pos).dot(axis)); return Math.max(...d) - Math.min(...d); };
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
    return { pos, quat, size: new THREE.Vector3(ext(xAxis), ext(yAxis), ext(zAxis)) };
  }

  // ---------- rendu physique ----------
  model.traverse((o) => {
    if (!o.isMesh) return;
    const transparent = o.material?.transparent;
    o.castShadow = !transparent;
    o.receiveShadow = !transparent;
    if (transparent) {
      o.material.depthWrite = false;   // vitrage, pictogrammes : ne masquent pas la prise de vue 360°
      o.renderOrder = 2;
    }
  });
  for (const name of profile.hidden) { const n = node(name); if (n) n.visible = false; }
  // Sièges reculés (vers l'arrière du véhicule = +Z du cockpit), positions relatives aux parents conservées.
  if (profile.seatBack) {
    rootEl.object3D.updateMatrixWorld(true);
    const back = new THREE.Vector3(0, 0, profile.seatBack.m).transformDirection(rootEl.object3D.matrixWorld).multiplyScalar(profile.seatBack.m);
    for (const name of profile.seatBack.nodes) {
      const n = node(name);
      if (!n?.parent) continue;
      const world = n.getWorldPosition(new THREE.Vector3()).add(back);
      n.position.copy(n.parent.worldToLocal(world));
      n.updateMatrixWorld(true);
    }
  }

  // L'habitacle primitif du lot 1 s'efface.
  for (const id of ['PRIMITIVE_COCKPIT', 'WINDSHIELD']) { const el = $(id); if (el) el.object3D.visible = false; }

  // ---------- place du conducteur (œil exporté par Blender) ----------
  const eyeNode = node(profile.eye);
  const eye = eyeNode ? new THREE.Vector3().setFromMatrixPosition(rel(eyeNode)) : new THREE.Vector3(-0.37, 1.15, 0.4);
  $('DRIVER_RIG').setAttribute('position', `${eye.x} 0 ${eye.z}`);
  $('DRIVER_RIG').dataset.seat = `${eye.x} ${eye.z}`; // place des yeux, pour le recalage en VR

  /** Matériau propre à un maillage (pour l'allumer sans allumer ses voisins). */
  const own = (mesh) => { if (mesh?.isMesh) mesh.material = mesh.material.clone(); return mesh?.isMesh ? mesh : null; };
  const glow = (mesh, hex, intensity) => {
    if (!mesh) return;
    mesh.material.emissive.set(hex);
    mesh.material.emissiveIntensity = intensity;
  };

  // ---------- commandes interactives ----------
  const physical = $('PHYSICAL_CONTROLS');
  physical.setAttribute('position', '0 0 0');
  const bindings = {};
  for (const [target, spec] of Object.entries(profile.bindings)) {
    const mesh = node(spec.mesh);
    const el = $(target);
    if (!mesh?.isMesh || !el) continue;
    const f = profile.face === 'eye' ? eyeFrame(mesh) : frameOf(mesh);
    el.object3D.position.copy(f.pos);
    el.object3D.quaternion.copy(f.quat);
    const [mx, my] = spec.margin;
    el.setAttribute('geometry', { primitive: 'box', width: f.size.x + mx, height: f.size.y + my, depth: f.size.z + 0.02 });
    el.setAttribute('ci-clickable', profile.face === 'eye'
      // contour devant la commande, tourné vers les yeux : il l'entoure sans la masquer
      ? { ringWidth: f.size.x + 0.012, ringHeight: f.size.y + 0.012, ringZ: f.size.z / 2 + 0.002, ringY: 0, ringStyle: 'outline' }
      : { ringWidth: f.size.x + 0.01, ringHeight: f.size.y + 0.01, ringZ: f.size.z / 2 - 0.003, ringY: 0 });
    if (el.dataset.modelOnly !== undefined) { el.setAttribute('ci-clickable', 'enabled', true); el.object3D.visible = true; }
    el.dataset.halo = `${f.size.x + 0.024} ${f.size.y + 0.024} 0 0 ${f.size.z / 2 + 0.004}`;
    el.dataset.binding = 'model';
    el.dataset.mesh = spec.mesh;
    for (const child of el.querySelectorAll('.cap, .tell, .label')) child.object3D.visible = false;
    own(mesh); // couleur propre à cette commande (guidage)
    const b = { mesh, rest: mesh.position.clone(), press: spec.press, tellTale: own(node(spec.tellTale)), halo: own(node(spec.halo)) };
    const pivot = spec.turn && node(spec.turn.pivot);
    if (pivot) b.turn = { node: pivot, rest: pivot.quaternion.clone(), onDeg: spec.turn.onDeg, timer: null };
    if (spec.icon) {
      const picto = document.createElement('a-entity');
      picto.setAttribute('ci-picto', {
        icon: spec.icon, width: f.size.x * (spec.round ? 0.7 : 0.88), height: f.size.y * (spec.round ? 0.7 : 0.86),
        onColor: spec.onColor, tellTale: spec.tellTale !== false,
      });
      picto.setAttribute('position', `0 0 ${f.size.z / 2 + 0.0008}`);
      el.appendChild(picto);
      b.picto = picto;
    }
    bindings[target] = b;
  }

  // ---------- commandes de l'inventaire v30 (src/content/inventory.data.js) ----------
  // Chaque commande devient cliquable ; guidage = ses anneaux LED HALO_* en bleu clignotant (zones d'écran : cadre bleu) ;
  // interrupteur à témoin : le témoin s'allume dans sa couleur (inventaire) ; touche : enfoncement ; molette, levier,
  // manette : bref éclat de l'anneau (pas d'état).
  const unbound = [];
  if (profile.inventory) {
    const pointsOf = (mesh) => {
      const m = rel(mesh);
      const p = mesh.geometry.attributes.position;
      const pts = [];
      for (let i = 0; i < p.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
      return pts;
    };
    // Manette gauche : la zone de clic ne recouvre pas les deux bagues (antibrouillards, éclairage) qu'elle porte.
    const ringBoxes = ['KNOB_FOG_RING', 'KNOB_LIGHT_RING'].map(node).filter((m) => m?.isMesh)
      .map((m) => new THREE.Box3().setFromPoints(pointsOf(m)).expandByScalar(0.004));
    const screenMesh = node('SCREEN_MAIN');
    for (const c of core.content.inventory ?? []) {
      if (bindings[c.target]) continue;
      let el = $(c.target);
      if (!el) {
        el = document.createElement('a-entity');
        el.id = c.target;
        el.dataset.action = 'control.press';
        el.dataset.target = c.target;
        el.dataset.inventory = c.kind;
        el.setAttribute('material', 'visible: false');
        physical.appendChild(el);
      }
      const halos = c.halos.map((n) => own(node(n))).filter(Boolean);
      if (c.kind === 'screen') {
        const z = screenMesh?.isMesh && uvZoneFrame(screenMesh, { u: [c.zoneUv[0], c.zoneUv[2]], v: [c.zoneUv[1], c.zoneUv[3]] });
        if (!z) { el.remove(); unbound.push(c.target); continue; }
        el.object3D.position.copy(z.center).addScaledVector(z.normal, z.lift);
        el.object3D.quaternion.copy(z.quat);
        el.setAttribute('geometry', { primitive: 'box', width: z.width, height: z.height, depth: 0.006 });
        el.setAttribute('ci-clickable', { action: 'control.press', target: c.target, ringWidth: z.width + 0.006, ringHeight: z.height + 0.006, ringZ: 0.002, ringY: 0, ringStyle: 'outline' });
        // Pas d'anneau LED sur une zone d'écran : cadre bleu, affiché seulement pour guider (clignote) ou à l'appui.
        const frame = document.createElement('a-entity');
        frame.setAttribute('ci-panel', { width: z.width + 0.004, height: z.height + 0.004, bg: 'transparent', border: '#2F6BFF', borderPx: 7, radiusPx: 14 });
        frame.setAttribute('position', '0 0 0.0015');
        frame.object3D.visible = false;
        el.appendChild(frame);
        el.dataset.binding = 'model';
        el.dataset.mesh = 'SCREEN_MAIN';
        bindings[c.target] = { screen: true, frame, halos: [], kind: c.kind };
        continue;
      }
      const mesh = node(c.click);
      if (!mesh?.isMesh) { el.remove(); unbound.push(c.target); continue; }
      let pts = pointsOf(mesh);
      if (c.type === 'stalk') pts = pts.filter((q) => !ringBoxes.some((b) => b.containsPoint(q)));
      const f = eyeFrameFromPoints(pts);
      el.object3D.position.copy(f.pos);
      el.object3D.quaternion.copy(f.quat);
      el.setAttribute('geometry', { primitive: 'box', width: f.size.x + 0.004, height: f.size.y + 0.004, depth: f.size.z + 0.01 });
      el.setAttribute('ci-clickable', { action: 'control.press', target: c.target, ringWidth: f.size.x + 0.008, ringHeight: f.size.y + 0.008, ringZ: f.size.z / 2 + 0.002, ringY: 0, ringStyle: 'outline' });
      el.dataset.halo = `${f.size.x + 0.024} ${f.size.y + 0.024} 0 0 ${f.size.z / 2 + 0.004}`;
      el.dataset.binding = 'model';
      el.dataset.mesh = c.click;
      const tt = c.tellTales[0];
      bindings[c.target] = {
        mesh: halos.length ? mesh : own(mesh), // sans anneau (klaxon) : la pièce elle-même s'éclaire pour guider
        rest: mesh.position.clone(),
        press: c.press ? 0.0015 : 0,
        halos,
        tellTale: tt ? own(node(tt.name)) : null,
        tellTaleColor: tt?.rgb ?? null,
        blinkWhenOn: c.blinkWhenOn,
        kind: c.kind,
      };
    }
  }

  // ---------- alimentation des écrans (démarrage du véhicule) ----------
  const power = profile.power ? screenPower(profile.power) : null;

  /** Zones de l'écran éteintes ou masquées dans le shader (émission remplacée par la couleur du fond, ou noire). */
  function screenPower(spec) {
    const mesh = node(spec.mesh);
    if (!mesh?.isMesh) return null;
    const mat = mesh.material;
    const names = Object.keys(spec.masks);
    const n = names.length;
    const [W, H] = spec.textureSize;
    const uniforms = {
      ciMaskRect: { value: names.map((k) => { const [x0, y0, x1, y1] = spec.masks[k].rect; return new THREE.Vector4(x0 / W, y0 / H, x1 / W, y1 / H); }) },
      ciMaskColor: { value: names.map((k) => { const [r, g, b] = spec.masks[k].color; return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); }) },
      ciMaskLit: { value: names.map((k) => (spec.masks[k].lit ? 1 : 0)) },
      ciMaskOn: { value: names.map(() => 0) },
    };
    const previous = mat.onBeforeCompile;
    mat.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform vec4 ciMaskRect[${n}];
uniform vec3 ciMaskColor[${n}];
uniform float ciMaskLit[${n}];
uniform float ciMaskOn[${n}];
void main() {`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef USE_EMISSIVEMAP
  for (int i = 0; i < ${n}; i++) {
    vec4 r = ciMaskRect[i];
    if (ciMaskOn[i] > 0.5 && vEmissiveMapUv.x >= r.x && vEmissiveMapUv.x <= r.z && vEmissiveMapUv.y >= r.y && vEmissiveMapUv.y <= r.w)
      totalEmissiveRadiance = emissive * ciMaskColor[i] * ciMaskLit[i];
  }
#endif`);
    };
    const previousKey = mat.customProgramCacheKey;
    mat.customProgramCacheKey = function () { return `${previousKey.call(this)}|ci-power`; };
    mat.needsUpdate = true;
    const hideUntilDrive = spec.hideUntilDrive.map(node).filter(Boolean);
    const hideWhenOff = spec.hideWhenOff.map(node).filter(Boolean);
    const park = own(node(spec.gear.park));
    const driveTT = own(node(spec.gear.drive));
    let current = null;
    return {
      set(state) {
        if (!spec.states[state] || state === current) return;
        current = state;
        uniforms.ciMaskOn.value = names.map((k) => (spec.states[state].includes(k) ? 1 : 0));
        for (const o of hideUntilDrive) o.visible = state === 'drive';
        for (const o of hideWhenOff) o.visible = state !== 'off';
        emit(park, spec.gear.color, state === 'drive' ? 0 : spec.gear.intensity);
        emit(driveTT, spec.gear.color, state === 'drive' ? spec.gear.intensity : 0);
      },
      get state() { return current; },
      get masks() { return Object.fromEntries(names.map((k, i) => [k, uniforms.ciMaskOn.value[i] === 1])); },
    };
  }

  /** Repère tourné vers les yeux du conducteur, englobant un nuage de points (repère COCKPIT_ROOT). */
  function eyeFrameFromPoints(pts) {
    const box = new THREE.Box3().setFromPoints(pts);
    const pos = box.getCenter(new THREE.Vector3());
    const zAxis = new THREE.Vector3().subVectors(eye, pos).normalize();
    const xAxis = new THREE.Vector3(0, 1, 0).cross(zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis);
    const ext = (axis) => { let lo = Infinity, hi = -Infinity; for (const q of pts) { const d = q.clone().sub(pos).dot(axis); lo = Math.min(lo, d); hi = Math.max(hi, d); } return hi - lo; };
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
    return { pos, quat, size: new THREE.Vector3(ext(xAxis), ext(yAxis), ext(zAxis)) };
  }

  for (const [name, spec] of Object.entries(profile.decorIcons)) {
    const mesh = node(name);
    if (!mesh?.isMesh) continue;
    const f = frameOf(mesh);
    const el = document.createElement('a-entity');
    el.object3D.position.copy(f.pos);
    el.object3D.quaternion.copy(f.quat);
    const picto = document.createElement('a-entity');
    const onHazard = name === 'HAZARD_BUTTON';
    picto.setAttribute('ci-picto', { icon: spec.icon, width: f.size.x * 0.86, height: f.size.y * 0.84, tellTale: spec.tellTale, color: onHazard ? '#FFFFFF' : '#E9EEF7' });
    picto.setAttribute('position', `0 0 ${f.size.z / 2 + 0.0008}`);
    el.appendChild(picto);
    rootEl.appendChild(el);
  }

  // ---------- écran central (assistant) et combiné ----------
  const screens = {};
  let clusterFrame = null;
  if (profile.screens?.mesh) {
    const unified = node(profile.screens.mesh);
    if (unified?.isMesh) {
      screens.center = uvZoneFrame(unified, profile.screens.center);
      clusterFrame = uvZoneFrame(unified, profile.screens.cluster);
    }
  } else if (profile.screens) {
    const center = node(profile.screens.center);
    // Partie gauche de l'écran central cachée par la jante depuis l'œil du conducteur (mesurée sur capture, m).
    if (center?.isMesh) screens.center = { ...planeFrame(center), insetLeft: profile.screens.insetLeft ?? 0, lift: 0.003 };
    const cluster = node(profile.screens.cluster);
    if (cluster?.isMesh) clusterFrame = { ...planeFrame(cluster), lift: 0.002 };
  }
  if (clusterFrame) {
    const el = document.createElement('a-entity');
    el.id = 'CLUSTER_DISPLAY';
    el.object3D.position.copy(clusterFrame.center).addScaledVector(clusterFrame.normal, clusterFrame.lift);
    el.object3D.quaternion.copy(clusterFrame.quat);
    el.setAttribute('ci-cluster', { width: clusterFrame.width, height: clusterFrame.height });
    rootEl.appendChild(el);
  }

  // Voyant d'état de l'agent.
  const statusMeshes = [profile.status].flat().map((name) => own(node(name))).filter(Boolean);

  // Activité de l'IA montrée par le modèle lui-même (micro de l'écran, témoins des touches vocales).
  const act = profile.activity;
  const listenMeshes = (act?.listening.meshes ?? []).map((name) => own(node(name))).filter(Boolean);
  const micUnderline = own(node(act?.micUnderline.mesh));
  const micDot = own(node(act?.micDot.mesh));
  const emit = (mesh, rgb, intensity) => {
    if (!mesh) return;
    mesh.material.emissive.setRGB(...rgb); // valeurs linéaires, comme dans Blender
    mesh.material.emissiveIntensity = intensity;
  };
  const label = act?.screenLabel ? screenLabel(act.screenLabel) : null;
  let activity = null;
  function setAssistantActivity({ active = false, listening = false } = {}) {
    if (!act || (activity && activity.active === active && activity.listening === listening)) return;
    const changed = activity?.active !== active;
    activity = { active, listening };
    for (const m of listenMeshes) emit(m, act.listening.color, listening ? act.listening.intensity : 0);
    emit(micUnderline, act.micUnderline.color, active ? act.micUnderline.intensity : 0);
    emit(micDot, active ? act.micDot.active : act.micDot.inactive, act.micDot.intensity);
    if (changed) label?.set(active);
  }

  /** Textures (couleur, émission) de l'écran du modèle qu'on peut retoucher par copie partielle (texSubImage2D). */
  function screenTextures(spec) {
    const mesh = node(spec.mesh);
    if (!mesh?.isMesh) return null;
    const textures = [...new Set([mesh.material].flat().flatMap((m) => [m.map, m.emissiveMap]))]
      .filter((t) => t?.image?.width === spec.textureWidth);
    const renderer = scene.renderer;
    if (!textures.length || !renderer || renderer.capabilities.maxTextureSize < spec.textureWidth) return null;
    return { textures, renderer };
  }

  /** Retouche permanente d'une zone de l'image de l'écran (calcul sur les pixels d'origine, copie dans la texture). */
  function applyScreenPatch(spec) {
    const found = screenTextures(spec);
    if (!found) return false;
    const [x, y, w, h] = spec.rect;
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(found.textures[0].image, x, y, w, h, 0, 0, w, h);
    const img = g.getImageData(0, 0, w, h);
    const o = spec.opts;
    // options en coordonnées de l'image → repère de la zone
    spec.patch(img.data, w, h, { ...o, headerBottom: (o.headerBottom ?? y) - y, zebra: o.zebra && [o.zebra[0] - y, o.zebra[1] - y] });
    g.putImageData(img, 0, 0);
    const source = new THREE.Texture(canvas); // jamais envoyée seule au GPU : la copie lit la toile
    for (const t of found.textures) found.renderer.copyTextureToTexture(source, t, null, new THREE.Vector2(x, y));
    return true;
  }
  const screenPatched = (profile.screenPatches ?? []).map(applyScreenPatch).filter(Boolean).length;

  /** Réécrit une bande de la texture de l'écran (texte du titre d'une carte) : état d'origine ↔ texte « actif ».
   *  Copie partielle dans la texture existante (texSubImage2D) : ni texture en plus, ni objet par-dessus l'écran. */
  function screenLabel(spec) {
    const found = screenTextures(spec);
    if (!found) return null;
    const { textures, renderer } = found;
    const [x, y, w, h] = spec.rect;
    const canvas = () => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const idle = canvas(); // pixels d'origine de la bande (pour revenir à « Assistant prêt »)
    idle.getContext('2d').drawImage(textures[0].image, x, y, w, h, 0, 0, w, h);
    const busy = canvas();
    const g = busy.getContext('2d');
    g.fillStyle = spec.bg;
    g.fillRect(0, 0, w, h);
    // Taille de police calée sur le titre d'origine (même largeur), ligne de base calée sur son cadre.
    const font = (px) => `${spec.weight} ${px}px ${spec.family}`;
    const [rx, ry, rw] = spec.reference.box;
    g.font = font(100);
    let size = (100 * rw) / g.measureText(spec.reference.text).width;
    g.font = font(size);
    const baseline = ry - y + g.measureText(spec.reference.text).actualBoundingBoxAscent;
    const room = w - 24;
    const width = g.measureText(spec.active).width;
    if (width > room) { size *= room / width; g.font = font(size); }
    g.fillStyle = spec.color;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(spec.active, rx + rw / 2 - x, baseline);
    // Textures sources jamais envoyées seules au GPU : la copie lit directement la toile.
    const sources = { idle: new THREE.Texture(idle), busy: new THREE.Texture(busy) };
    const at = new THREE.Vector2(x, y);
    let shown = 'idle';
    return {
      set(on) {
        const want = on ? 'busy' : 'idle';
        if (want === shown) return;
        shown = want;
        for (const t of textures) renderer.copyTextureToTexture(sources[want], t, null, at);
      },
      get shown() { return shown; },
    };
  }
  setAssistantActivity(); // le fichier montre l'état actif : au repos, l'IA n'est pas en échange

  // ---------- bande LED : segments en 3 régions ----------
  const segs = [];
  const names = profile.led.names ?? Array.from({ length: 30 }, (_, i) => `${profile.led.prefix}${String(i + 1).padStart(2, '0')}`);
  for (const name of names) {
    const m = node(name);
    if (!m?.isMesh) { if (profile.led.names) continue; break; }
    own(m);
    m.castShadow = false;
    segs.push(m);
  }
  let ledRegions;
  if (profile.led.regions) {
    const pick = ([a, b]) => segs.slice(a - 1, b);
    ledRegions = { left: pick(profile.led.regions.left), center: pick(profile.led.regions.center), right: pick(profile.led.regions.right) };
  } else {
    const third = Math.ceil(segs.length / 3);
    ledRegions = { left: segs.slice(0, third), center: segs.slice(third, 2 * third), right: segs.slice(2 * third) };
  }
  // Zones latérales (prolongements le long des vitres), en plus des trois zones du pare-brise.
  for (const [zone, list] of Object.entries(profile.led.sides ?? {})) {
    ledRegions[zone] = list.map(node).filter((m) => m?.isMesh).map((m) => { own(m); m.castShadow = false; return m; });
  }

  // Ombres : calculées UNE fois (cockpit statique).
  requestAnimationFrame(() => { scene.renderer.shadowMap.needsUpdate = true; });

  let tris = 0;
  model.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  bus.emit('cockpit.model.loaded', { eyeHeightM: Math.round(eye.y * 1000) / 1000, triangles: Math.round(tris), ledSegments: segs.length, model: profile.label }, 'system');

  /** Bague : rotation d'un cran autour de l'axe de la manette (Z local Blender = Y local glTF), animée. */
  function turnTo(b, on) {
    const t = b.turn;
    if (!t) return;
    const target = t.rest.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(on ? t.onDeg : 0)));
    if (t.node.quaternion.angleTo(target) < 1e-4) return;
    const from = t.node.quaternion.clone();
    const t0 = performance.now();
    clearInterval(t.timer); // setInterval : continue en VR, où requestAnimationFrame de la fenêtre est suspendu
    t.timer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 220);
      t.node.quaternion.copy(from).slerp(target, 1 - (1 - k) ** 2);
      if (k >= 1) { clearInterval(t.timer); t.timer = null; }
    }, 16);
  }

  /** Guidage clignotant de la zone d'éclairage (profil avec `guide`). */
  function blink(b, on) {
    const g = profile.guide;
    if (on && b.blink) return; // déjà en cours : on ne recale pas le rythme à chaque rafraîchissement
    clearInterval(b.blink);
    b.blink = null;
    // Zone d'éclairage : anneau(x) LED de la commande ; sinon la pièce elle-même (klaxon) ; zone d'écran : cadre bleu.
    const lights = b.halos?.length ? b.halos : b.halo ? [b.halo] : b.mesh && !b.screen ? [b.mesh] : [];
    const show = (lit) => {
      for (const m of lights) emit(m, g.color, lit ? g.intensity : 0);
      if (b.frame) b.frame.object3D.visible = lit;
    };
    show(on);
    if (on) { let lit = true; b.blink = setInterval(() => { lit = !lit; show(lit); }, g.periodMs / 2); }
  }

  /** Interrupteur allumé : témoin dans sa couleur (inventaire) ; feux de détresse, SOS : témoin clignotant. */
  function tellTaleOn(b, on) {
    const t = profile.tellTaleOn;
    const rgb = b.tellTaleColor ?? t.color;
    clearInterval(b.ttBlink);
    b.ttBlink = null;
    emit(b.tellTale, rgb, on ? t.intensity : 0);
    if (on && b.blinkWhenOn) { let lit = true; b.ttBlink = setInterval(() => { lit = !lit; emit(b.tellTale, rgb, lit ? t.intensity : 0); }, 400); }
  }

  return {
    eye,
    screens,
    ledRegions,
    profile: profile.label,
    /** false : l'écran du modèle s'affiche tel quel (aucun écran d'assistant ni combiné du prototype par-dessus). */
    overlays: profile.overlays !== false,
    setAssistantActivity,
    /** Carte de l'écran réécrite pendant l'échange : 'idle' (texte d'origine), 'busy' (« Assistant à l'écoute »), null. */
    get screenLabel() { return label?.shown ?? null; },
    /** Nombre de retouches permanentes appliquées à l'image de l'écran (panneau Détection…). */
    screenPatched,
    /** Écrans selon le démarrage du véhicule : 'off' | 'started' | 'drive' (src/drive.js). */
    setPower: (state) => power?.set(state),
    get power() { return power?.state ?? null; },
    get powerMasks() { return power?.masks ?? null; },
    /** Commandes de l'inventaire rattachées au modèle, et celles introuvables dans le modèle (journal). */
    inventoryBound: Object.values(bindings).filter((b) => b.kind).length,
    inventoryUnbound: unbound,
    /** Guidage : éclairage bleu de la commande et de son halo lumineux (en plus du halo du prototype). */
    setGuided(target, on) {
      const b = bindings[target];
      if (!b) return;
      if (profile.guide) { blink(b, on); return; }
      glow(b.mesh, on ? GUIDE : '#000000', on ? 0.9 : 0);
      glow(b.halo, on ? GUIDE : '#000000', on ? 4 : 0);
    },
    setOn(target, on) {
      const b = bindings[target];
      b?.picto?.setAttribute('ci-picto', 'on', on);
      if (b?.turn) turnTo(b, on);
      if (b?.tellTaleColor) { if (on !== b.lastOn) tellTaleOn(b, on); b.lastOn = on; return; } // interrupteur de l'inventaire
      if (profile.tellTaleOn) emit(b?.tellTale, profile.tellTaleOn.color, on ? profile.tellTaleOn.intensity : 0);
      else glow(b?.tellTale, on ? TELLTALE_ON : '#000000', on ? 3 : 0);
    },
    press(target) {
      const b = bindings[target];
      if (!b) return;
      if (b.screen || (b.kind && !b.press)) {
        // Zone d'écran, molette, levier, manette (inventaire) : bref éclat de la zone d'éclairage, sauf si elle guide.
        if (b.blink) return;
        const g = profile.guide;
        const lights = b.halos?.length ? b.halos : [];
        for (const m of lights) emit(m, g.color, g.intensity);
        if (b.frame) b.frame.object3D.visible = true;
        setTimeout(() => { if (b.blink) return; for (const m of lights) emit(m, g.color, 0); if (b.frame) b.frame.object3D.visible = false; }, 220);
        return;
      }
      if (b.press) {
        // Enfoncement le long de l'axe d'appui de la commande (-Z local dans Blender = -Y local en glTF).
        const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(b.mesh.quaternion);
        b.mesh.position.copy(b.rest).addScaledVector(axis, -b.press);
      } else if (!b.picto) {
        return; // bague de manette : le témoin suffit, la bague ne s'enfonce pas
      } else {
        b.mesh.position.z = b.rest.z - 0.003; // ancien modèle
      }
      setTimeout(() => { b.mesh.position.copy(b.rest); }, 160);
    },
    setStatusColor(hex) {
      for (const m of statusMeshes) {
        m.material.emissive.set(hex);
        m.material.emissiveIntensity = 1.6;
      }
    },
    setStatusLevel(level) {
      for (const m of statusMeshes) m.material.emissiveIntensity = 1.2 + Math.min(1, level) * 2.4;
    },
    isBound: (target) => Boolean(bindings[target]),
  };
}

/** Combiné d'instruments : codes des compteurs ronds traditionnels, traités à plat (contemporain). Statique. */
AFRAME.registerComponent('ci-cluster', {
  schema: {
    width: { default: 0.33 }, height: { default: 0.14 }, speed: { default: 0 }, battery: { default: 78 },
    gear: { default: 'P' }, caption: { default: 'À l’arrêt · simulation' },
  },
  init() {
    this.canvas = document.createElement('canvas');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false }));
    this.mesh.raycast = () => {};
    this.el.setObject3D('mesh', this.mesh);
  },
  update() {
    const d = this.data;
    const W = 1200;
    const H = Math.round(W * d.height / d.width);
    this.canvas.width = W;
    this.canvas.height = H;
    const c = this.canvas.getContext('2d');
    c.fillStyle = '#05080F';
    c.fillRect(0, 0, W, H);
    const gauge = (cx, value, max, label, unit, color) => {
      const r = H * 0.38;
      const cy = H * 0.5;
      const a0 = Math.PI * 0.75;
      const a1 = Math.PI * 2.25;
      c.lineCap = 'round';
      c.strokeStyle = '#1C2333'; c.lineWidth = H * 0.05;
      c.beginPath(); c.arc(cx, cy, r, a0, a1); c.stroke();
      c.strokeStyle = color;
      c.beginPath(); c.arc(cx, cy, r, a0, a0 + (a1 - a0) * Math.max(0.002, value / max)); c.stroke();
      c.strokeStyle = '#6E7891'; c.lineWidth = H * 0.008;
      for (let i = 0; i <= 10; i++) {
        const a = a0 + (a1 - a0) * (i / 10);
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
        c.lineTo(cx + Math.cos(a) * r * 0.88, cy + Math.sin(a) * r * 0.88);
        c.stroke();
      }
      c.fillStyle = '#EEF2FA'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `600 ${H * 0.2}px system-ui, Arial, sans-serif`;
      c.fillText(String(value), cx, cy - H * 0.02);
      c.fillStyle = '#9AA6C2';
      c.font = `500 ${H * 0.075}px system-ui, Arial, sans-serif`;
      c.fillText(unit, cx, cy + H * 0.14);
      c.fillText(label, cx, cy + H * 0.3);
    };
    gauge(W * 0.2, d.speed, 130, 'VITESSE', 'km/h', '#DE7304');
    gauge(W * 0.8, d.battery, 100, 'BATTERIE', '%', '#35B9A6');
    c.fillStyle = '#EEF2FA'; c.textAlign = 'center';
    c.font = `700 ${H * 0.3}px system-ui, Arial, sans-serif`;
    c.fillText(d.gear, W * 0.5, H * 0.42);
    c.fillStyle = '#9AA6C2';
    c.font = `500 ${H * 0.08}px system-ui, Arial, sans-serif`;
    c.fillText(d.caption, W * 0.5, H * 0.72);
    this.mesh.scale.set(d.width, d.height, 1);
    this.texture.needsUpdate = true;
  },
});
