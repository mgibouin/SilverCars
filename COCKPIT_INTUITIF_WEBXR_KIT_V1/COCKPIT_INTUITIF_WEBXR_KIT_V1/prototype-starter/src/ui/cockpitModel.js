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
import { createScreenLive } from './screenLive.js';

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
      // Flèches des clignotants du combiné (screen_continu_v29.png, vert éteint #2C4337) : allumées en vert vif dans le
      // shader de l'écran (forme exacte des flèches, aucune retouche de texture à chaque battement).
      indicators: { left: [477, 65, 506, 100], right: [517, 65, 547, 101], color: [0.1, 1.0, 0.32], gain: 2.2 },
    },
    // Vitesse et inscription DRIVE (demande de l'équipe, 14/12/2026), réécrites DANS les textures du modèle (aucun objet
    // par-dessus les écrans). Mesures sur screen_continu_v29.png (8000 × 3248) et screen_hud.png (1200 × 400) :
    //   compteur : arc de centre (915, 656), rayon 480, épaisseur 24, de 201,5° à 338,5° (0 → 150 km/h), gris #283038,
    //              rempli en turquoise #78D2BE ; chiffres blancs fins, hauteur 262, centrés x 917, pied y 636 ;
    //   DRIVE    : sous la carte de la flèche (x 1658–2088, y 238–730), à la hauteur de P R N D (y ≈ 853) ;
    //   tête haute : « 50 » blanc, x 931–1090, y 144–255 (l'unité km/h, en dessous, ne change pas).
    // Volant (groupe STEERING_WHEEL : jante, moyeu, commandes, logo) et manette des clignotants (demande du 14/12/2026).
    steering: { wheel: 'STEERING_WHEEL', rim: 'STEERING_WHEEL_BODY', stalk: 'CTRL_STALK_LEFT', stalkTip: 'STALK_STALK_LEFT_TIP', stalkTiltDeg: 7,
      stalkTarget: 'CTRL_STALK_LEFT', promptColor: '#1FE070', promptIntensity: 3 }, // rappel « clignotant » : manette en vert fixe
    // Écran central vivant (demande du 15/12/2026, src/ui/screenLive.js) : GPS et « Détection 360° » au fil de la vidéo.
    // Mesures sur screen_continu_v29.png (pixels, y vers le bas).
    live: {
      textureSize: [8000, 3248], scale: 0.4,
      family: "Inter, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      map: {
        rect: [4950, 268, 1840, 1912], mapBottom: 1445, // carte + Vue du trajet (zone masquée tant que la voiture est au parking)
        keep: [[5060, 320, 850, 210]],                  // encart de consigne : son icône turquoise n'est pas le tracé
        discs: [[5795, 1272, 62]],                       // flèche de position d'origine (effacée, redessinée en mouvement)
        route: {
          color: '#28D4E6', done: '#56657A', width: 40,  // restant (turquoise d'origine) / parcouru
          before: [[5849, 1440], [5823, 1272]],          // déjà parcouru au départ
          legs: [                                        // une ligne par étape de src/content/route.fr.js
            [[5823, 1272], [5740, 745], [5746, 703], [5766, 677], [5805, 662]], // Rue Principale → virage à droite
            [[5805, 662], [6632, 532]],                                         // Rue des Tilleuls → virage à droite
            [[6632, 532], [6700, 960]],                                         // rue le long du parc → arrivée
          ],
        },
        label: [6250, 470, 360, 100],                    // « Rue des Tilleuls » écrit sur la carte : remis par-dessus le tracé
        pin: { from: [6540, 1612, 80, 110] },            // épingle d'arrivée de la Vue du trajet, posée au bout du tracé
        arrowRadius: 44,
        card: { dist: [5276, 356, 223, 55], distClear: [5268, 340, 610, 82], street: [5276, 452, 352, 35], streetClear: [5268, 440, 610, 60],
          icon: [5125, 338, 110, 168], bg: [15, 19, 24], streetColor: [140, 153, 168] },
        trip: {
          line: [[5392, 2020], [5460, 2008], [5540, 1994], [5620, 1981], [5660, 1963], [5700, 1941], [5740, 1919], [5780, 1897], [5820, 1880],
            [5900, 1892], [5980, 1904], [6011, 1909], [6060, 1882], [6100, 1860], [6140, 1838], [6180, 1816], [6220, 1803], [6300, 1784],
            [6380, 1766], [6460, 1748], [6540, 1729], [6579, 1722]],
          width: 20, done: '#28D4E6', todoAt: [6300, 1784], dot: [20, 36], oldDot: [6011, 1909, 44],
          header: [6259, 1544, 440, 35], headerClear: [6080, 1532, 630, 60], bg: [17, 22, 28],
        },
      },
      detection: {
        rect: [6790, 270, 1210, 1900],
        ground: [219, 221, 224], zebra: [1070, 1125],
        darken: { ground: [219, 221, 224], dark: [44, 48, 54], step: 2.5, headerBottom: 322, zebra: [800, 855] }, // repère de la zone
        header: {
          lines: [[6861, 427, 221, 28, 'Véhicules 3'], [6863, 482, 164, 29, 'Piétons 1'], [6861, 538, 386, 29, 'Vélos · trottinettes 2']],
          labels: ['Véhicules', 'Piétons', 'Vélos · trottinettes'], bgAt: [6850], color: [185, 194, 208],
        },
        // Silhouettes grises 3D de l'image (cadre, point au sol) ; lines = marquage qui passe derrière (gardé au fond).
        sprites: {
          car: { rect: [7262, 1140, 222, 220], foot: [7372, 1338] }, // avec son ombre
          ped: { rect: [7204, 982, 52, 128], foot: [7230, 1104], cut: [[7240, 1072, 20, 40], [7200, 1088, 22, 20]] }, // bandes du passage piéton
          bike: { rect: [7698, 1258, 116, 196], foot: [7776, 1442], lines: [[[7462, 642], [7847, 1425]]] },
          ego: { rect: [7196, 1628, 340, 506], foot: [7369, 2085] },
          carFar: { rect: [7335, 820, 95, 85], foot: [7378, 898] },
          carLeft: { rect: [7152, 885, 112, 95], foot: [7206, 975], lines: [[[7288, 642], [6808, 1608]]] },
          scooter: { rect: [7035, 1040, 60, 160], foot: [7062, 1192], lines: [[[7288, 642], [6808, 1608]]] },
        },
        // Perspective de la route du panneau (bords qui fuient vers (7375, 466) ; voies de 3,5 m) : X à droite, Z devant (m).
        projection: { vpx: 7375, vpy: 466, k: 1947, kh: 20640, z0: 14.7, egoZ: -1.95, egoHalfWidth: 1.25, egoRear: 2.6, egoFront: 2.4, minD: 12.2 },
        clip: [[6806, 592], [7932, 592], [7932, 900], [7757, 2152], [6806, 2152]],
        spriteFor: { voiture: 'car', camion: 'car', bus: 'car', pieton: 'ped', cycliste: 'bike', trottinette: 'bike', 'deux-roues': 'bike', ego: 'ego' },
        sizeFor: { camion: 1.2 },
        synthBike: true, // cycliste composé (buste du piéton d'origine + roue) : voir screenLive.js
      },
      // Combiné (encart de la flèche) et affichage tête haute : distance et rue suivante.
      cluster: { mesh: 'SCREEN_MAIN', textureWidth: 8000, rect: [1640, 225, 470, 520], bg: [16, 22, 28],
        dist: [1715, 240, 279, 68], distClear: [1665, 228, 420, 96], street: [1660, 690, 395, 39], streetClear: [1645, 676, 460, 64],
        icon: [1825, 336, 272, 312], streetColor: [191, 201, 210] },
      hud: { mesh: 'HUD_SURFACE', textureWidth: 1200, rect: [280, 110, 600, 225],
        dist: [470, 139, 330, 81], distClear: [462, 126, 410, 106], street: [451, 280, 378, 38], streetClear: [440, 268, 435, 62],
        icon: [282, 116, 190, 218], color: [140, 235, 215], streetColor: [120, 205, 188] },
    },
    dash: {
      speed: {
        mesh: 'SCREEN_MAIN', textureWidth: 8000, rect: [430, 150, 980, 512],
        gauge: { cx: 915, cy: 656, r: 480, width: 24, from: 201.5, to: 338.5, max: 150, track: '#283038', fill: '#78D2BE' },
        digits: { box: [722, 366, 392, 278], height: 262, cx: 917, baseline: 636, color: '#FFFFFF', weight: 300 },
      },
      hudSpeed: {
        mesh: 'HUD_SURFACE', textureWidth: 1200, rect: [905, 128, 220, 140],
        digits: { box: [925, 138, 176, 124], height: 111, cx: 1010.5, baseline: 255, color: '#FFFFFF', weight: 300, transparent: true },
      },
      // P R N D (y 798–909) : au parking, P encadré et blanc, D gris comme R et N ; en marche avant, l'image d'origine
      // (D encadré). Les formes viennent de l'image : cadre turquoise du D déplacé, lettres recolorées.
      gear: { mesh: 'SCREEN_MAIN', textureWidth: 8000, rect: [550, 790, 730, 128], dBox: [1128, 794, 148, 120], dGlyph: [1156, 808, 96, 84],
        pGlyph: [604, 815, 52, 74], pCenter: 629.5, dCenter: 1201.5, bg: [17, 20, 23], dim: [77, 88, 96] },
      driveLabel: { mesh: 'SCREEN_MAIN', textureWidth: 8000, rect: [1586, 776, 544, 150], text: 'DRIVE', color: '#78D2BE', capHeight: 58, weight: 600, spacing: 0.22, cx: 1873, cy: 853 },
      family: "Inter, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      minIntervalMs: 400, // compteur : au plus 2,5 retouches par seconde (texture 8000 px : coût GPU en casque)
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

  // ---------- volant et manette des clignotants (profile.steering) ----------
  /** Rotation d'un objet du modèle autour d'un axe passant par un point (repère COCKPIT_ROOT) ; renvoie la rotation. */
  function rootRotator(obj, pivot, axis) {
    const restRel = rel(obj);
    const parentInv = rel(obj.parent).invert();
    const to = new THREE.Matrix4().makeTranslation(pivot.x, pivot.y, pivot.z);
    const back = new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    return (rad) => {
      const R = new THREE.Matrix4().makeRotationAxis(axis, rad);
      parentInv.clone().multiply(to.clone().multiply(R).multiply(back).multiply(restRel)).decompose(obj.position, obj.quaternion, obj.scale);
      return R;
    };
  }
  const meshPointsRoot = (mesh) => {
    const m = rel(mesh);
    const a = mesh.geometry.attributes.position;
    return Array.from({ length: a.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(m));
  };
  /** Axe de plus faible étendue d'un nuage de points (normale du plan de la jante), par itération de puissance. */
  function thinAxis(pts) {
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const p of pts) { const d = [p.x - c.x, p.y - c.y, p.z - c.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j]; }
    const mul = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
    const power = (M) => { let v = [0.6, 0.5, 0.62]; for (let k = 0; k < 60; k++) { v = mul(M, v); const n = Math.hypot(...v) || 1; v = v.map((x) => x / n); } return v; };
    const e1 = power(C);
    const l1 = mul(C, e1).reduce((a, x, i) => a + x * e1[i], 0);
    const C2 = C.map((r, i) => r.map((x, j) => x - l1 * e1[i] * e1[j]));
    const e2 = power(C2);
    return new THREE.Vector3(...e1).cross(new THREE.Vector3(...e2)).normalize();
  }
  const isUnder = (o, parent) => { for (let p = o; p; p = p.parent) if (p === parent) return true; return false; };
  let steerWheel = null;
  const st = profile.steering;
  const wheelNode = st && node(st.wheel);
  const rim = st && node(st.rim);
  const meshesIn = (o) => { const out = []; o?.traverse((c) => { if (c.isMesh) out.push(c); }); return out; };
  if (wheelNode && meshesIn(rim).length) {
    const pts = meshesIn(rim).flatMap(meshPointsRoot);
    const pivot = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    const axis = thinAxis(pts);
    const eyeNode = node(profile.eye);
    const eye = eyeNode ? new THREE.Vector3().setFromMatrixPosition(rel(eyeNode)) : pivot.clone().add(new THREE.Vector3(0, 0.2, 0.5));
    if (axis.dot(eye.clone().sub(pivot)) < 0) axis.negate(); // axe tourné vers le conducteur
    const rotate = rootRotator(wheelNode, pivot, axis);
    // Zones cliquables des commandes du volant : elles suivent la rotation (bouton vocal en plein virage).
    const riders = Object.entries(bindings).filter(([, b]) => b.mesh && isUnder(b.mesh, wheelNode))
      .map(([target]) => $(target)).filter(Boolean)
      .map((el) => ({ el, pos: el.object3D.position.clone(), quat: el.object3D.quaternion.clone() }));
    const q = new THREE.Quaternion();
    steerWheel = {
      riders: riders.length,
      set(deg) {
        // + = vers la droite : sens des aiguilles d'une montre vu du conducteur (axe vers lui → angle négatif)
        const R = rotate((-deg * Math.PI) / 180);
        q.setFromRotationMatrix(R);
        for (const r of riders) {
          r.el.object3D.position.copy(r.pos).sub(pivot).applyQuaternion(q).add(pivot);
          r.el.object3D.quaternion.copy(q).multiply(r.quat);
        }
      },
    };
  }
  let tiltStalk = null;
  const stalk = st && node(st.stalk);
  const stalkTip = st && node(st.stalkTip);
  if (stalk && meshesIn(stalkTip).length) {
    const pivot = new THREE.Vector3().setFromMatrixPosition(rel(stalk));
    const tip = new THREE.Box3().setFromPoints(meshesIn(stalkTip).flatMap(meshPointsRoot)).getCenter(new THREE.Vector3());
    const dir = tip.clone().sub(pivot);
    const axis = dir.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    // + = manette vers le haut (clignotant droit) : on vérifie le sens sur l'extrémité
    if (dir.clone().applyAxisAngle(axis, 0.1).y < dir.y) axis.negate();
    const rotate = rootRotator(stalk, pivot, axis);
    const rad = ((st.stalkTiltDeg ?? 7) * Math.PI) / 180;
    tiltStalk = (side) => rotate(side === 'right' ? rad : side === 'left' ? -rad : 0);
  }
  let wheelShown = 0;
  let indicatorSide = null;
  let promptShown = false;
  // Extrémité visible de la manette (matériau propre : elle s'éclaire pour le rappel « clignotant »).
  const promptTips = st?.stalkTip ? meshesIn(node(st.stalkTip)).map((m) => own(m)) : [];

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
    // Clignotants : rectangles des deux flèches, allumés à chaque battement (uniforms seulement).
    const ind = spec.indicators;
    const toUv = ([x0, y0, x1, y1]) => new THREE.Vector4(x0 / W, y0 / H, x1 / W, y1 / H);
    uniforms.ciBlinkRect = { value: ind ? [toUv(ind.left), toUv(ind.right)] : [new THREE.Vector4(), new THREE.Vector4()] };
    uniforms.ciBlinkOn = { value: [0, 0] };
    uniforms.ciBlinkColor = { value: new THREE.Color().setRGB(...(ind?.color ?? [0, 1, 0])).multiplyScalar(ind?.gain ?? 1) };
    const previous = mat.onBeforeCompile;
    mat.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform vec4 ciMaskRect[${n}];
uniform vec3 ciMaskColor[${n}];
uniform float ciMaskLit[${n}];
uniform float ciMaskOn[${n}];
uniform vec4 ciBlinkRect[2];
uniform float ciBlinkOn[2];
uniform vec3 ciBlinkColor;
void main() {`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#ifdef USE_EMISSIVEMAP
  for (int i = 0; i < ${n}; i++) {
    vec4 r = ciMaskRect[i];
    if (ciMaskOn[i] > 0.5 && vEmissiveMapUv.x >= r.x && vEmissiveMapUv.x <= r.z && vEmissiveMapUv.y >= r.y && vEmissiveMapUv.y <= r.w)
      totalEmissiveRadiance = emissive * ciMaskColor[i] * ciMaskLit[i];
  }
  for (int j = 0; j < 2; j++) {
    vec4 b = ciBlinkRect[j];
    if (ciBlinkOn[j] > 0.5 && vEmissiveMapUv.x >= b.x && vEmissiveMapUv.x <= b.z && vEmissiveMapUv.y >= b.y && vEmissiveMapUv.y <= b.w) {
      float arrow = smoothstep(0.006, 0.025, emissiveColor.g - emissiveColor.r); // pixels verts de la flèche
      totalEmissiveRadiance = mix(totalEmissiveRadiance, emissive * ciBlinkColor, arrow);
    }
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
      /** Voyants P / D du sélecteur (console) : 'P' | 'D'. */
      setGearTT(letter) {
        emit(park, spec.gear.color, letter === 'P' ? spec.gear.intensity : 0);
        emit(driveTT, spec.gear.color, letter === 'D' ? spec.gear.intensity : 0);
      },
      /** Flèche du clignotant au combiné : side 'left' | 'right', lit = phase allumée du battement. */
      setArrow(side, lit) { uniforms.ciBlinkOn.value[side === 'left' ? 0 : 1] = lit ? 1 : 0; },
      get arrows() { return { left: uniforms.ciBlinkOn.value[0] === 1, right: uniforms.ciBlinkOn.value[1] === 1 }; },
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

  // ---------- vitesse et inscription DRIVE, réécrites dans les textures (profile.dash) ----------
  /** Zone d'une texture d'écran redessinable : pixels d'origine gardés, dessin par-dessus, copie partielle (texSubImage2D). */
  function texturePainter(spec) {
    const found = screenTextures(spec);
    if (!found) return null;
    const [x, y, w, h] = spec.rect;
    const at = new THREE.Vector2(x, y);
    const layers = found.textures.map((t) => {
      const base = Object.assign(document.createElement('canvas'), { width: w, height: h });
      base.getContext('2d', { willReadFrequently: true }).drawImage(t.image, x, y, w, h, 0, 0, w, h);
      const work = Object.assign(document.createElement('canvas'), { width: w, height: h });
      return { t, base, work, source: new THREE.Texture(work) };
    });
    return {
      rect: spec.rect,
      layers,
      paint(draw) {
        for (const L of layers) {
          const g = L.work.getContext('2d');
          g.clearRect(0, 0, w, h);
          g.drawImage(L.base, 0, 0);
          g.save();
          g.translate(-x, -y); // dessin en coordonnées de l'image complète
          draw(g, L);
          g.restore();
          found.renderer.copyTextureToTexture(L.source, L.t, null, at);
        }
      },
    };
  }
  const dash = profile.dash;
  const font = (weight, px) => `${weight} ${px}px ${dash.family}`;
  /** Taille de police qui donne aux chiffres la hauteur voulue (mesurée sur « 0 »). */
  function digitFont(g, weight, height) {
    g.font = font(weight, 100);
    const m = g.measureText('0');
    return font(weight, (100 * height) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 72));
  }
  function drawDigits(g, L, d, text, [rx, ry]) {
    const [bx, by, bw, bh] = d.box;
    if (d.transparent) g.clearRect(bx, by, bw, bh);
    else {
      // Fond repris ligne par ligne juste à gauche des chiffres (léger dégradé de l'écran) : aucun rectangle visible.
      const col = L.base.getContext('2d', { willReadFrequently: true }).getImageData(bx - rx - 6, by - ry, 1, bh).data;
      for (let i = 0; i < bh; i += 1) { g.fillStyle = `rgb(${col[i * 4]},${col[i * 4 + 1]},${col[i * 4 + 2]})`; g.fillRect(bx, by + i, bw, 1); }
    }
    g.font = digitFont(g, d.weight, d.height);
    g.fillStyle = d.color;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(text, d.cx, d.baseline);
  }
  const speedPainter = dash ? texturePainter(dash.speed) : null;
  const hudPainter = dash ? texturePainter(dash.hudSpeed) : null;
  const drivePainter = dash ? texturePainter(dash.driveLabel) : null;
  function paintSpeed(kmh) {
    const v = String(Math.max(0, Math.round(kmh)));
    speedPainter?.paint((g, L) => {
      const a = dash.speed.gauge;
      const rad = (deg) => (deg * Math.PI) / 180;
      g.lineCap = 'round';
      g.lineWidth = a.width + 2; // couvre le remplissage d'origine (et son anticrénelage)
      g.strokeStyle = a.track;
      g.beginPath(); g.arc(a.cx, a.cy, a.r, rad(a.from), rad(a.to)); g.stroke();
      const k = Math.min(1, Number(v) / a.max);
      if (k > 0) {
        g.lineWidth = a.width;
        g.strokeStyle = a.fill;
        g.beginPath(); g.arc(a.cx, a.cy, a.r, rad(a.from), rad(a.from + (a.to - a.from) * k)); g.stroke();
      }
      drawDigits(g, L, dash.speed.digits, v, dash.speed.rect);
    });
    hudPainter?.paint((g) => {
      const d = dash.hudSpeed.digits;
      g.clearRect(...d.box);
      g.font = digitFont(g, d.weight, d.height);
      g.fillStyle = d.color;
      g.textAlign = 'center';
      g.fillText(v, d.cx, d.baseline);
    });
  }
  // Compteur : au plus une retouche toutes les minIntervalMs (la dernière valeur demandée est toujours affichée).
  let speedShown = null;
  let speedWanted = 0;
  let speedTimer = null;
  let speedLast = 0;
  function setSpeed(kmh) {
    speedWanted = Math.max(0, Math.round(kmh));
    if (speedWanted === speedShown || speedTimer) return;
    const wait = Math.max(0, (dash?.minIntervalMs ?? 0) - (performance.now() - speedLast));
    speedTimer = setTimeout(() => {
      speedTimer = null;
      speedLast = performance.now();
      if (speedWanted === speedShown) return;
      speedShown = speedWanted;
      paintSpeed(speedShown);
    }, wait);
  }
  if (speedPainter || hudPainter) { speedShown = 0; paintSpeed(0); } // à l'arrêt au chargement (la texture montre « 50 »)
  // P R N D : P actif au parking, D actif en marche avant (profile.dash.gear).
  const gearPainter = dash?.gear ? texturePainter(dash.gear) : null;
  let gearShown = 'D'; // l'image d'origine montre D
  function setGearLetter(letter) {
    if (!gearPainter || letter === gearShown) return;
    gearShown = letter;
    const G = dash.gear;
    const [rx, ry] = G.rect;
    gearPainter.paint((g, L) => {
      if (letter === 'D') return; // pixels d'origine
      const src = L.base.getContext('2d', { willReadFrequently: true });
      const bgL = (G.bg[0] + G.bg[1] + G.bg[2]) / 3;
      // couche colorée à partir d'un masque relevé dans l'image : alpha(r,g,b) → couleur unie
      const layer = ([x, y, w, h], alphaOf, color) => {
        const im = src.getImageData(x - rx, y - ry, w, h);
        for (let i = 0; i < im.data.length; i += 4) {
          const a = alphaOf(im.data[i], im.data[i + 1], im.data[i + 2]);
          im.data[i] = color ? color[0] : im.data[i]; im.data[i + 1] = color ? color[1] : im.data[i + 1]; im.data[i + 2] = color ? color[2] : im.data[i + 2];
          im.data[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
        }
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').putImageData(im, 0, 0);
        return c;
      };
      const frame = layer(G.dBox, (r, gg) => (gg - r - 20) / 60, null);                                  // cadre turquoise
      const dDim = layer(G.dGlyph, (r, gg, b) => (Math.min(r, gg, b) - 40) / 200, G.dim);                  // D (blanc → gris)
      const dimL = (G.dim[0] + G.dim[1] + G.dim[2]) / 3;
      const pWhite = layer(G.pGlyph, (r, gg, b) => ((r + gg + b) / 3 - bgL) / (dimL - bgL), [255, 255, 255]); // P (gris → blanc)
      g.fillStyle = `rgb(${G.bg.join(',')})`;
      g.fillRect(...G.dBox);
      g.drawImage(dDim, G.dGlyph[0], G.dGlyph[1]);
      g.fillRect(...G.pGlyph);
      g.drawImage(pWhite, G.pGlyph[0], G.pGlyph[1]);
      g.drawImage(frame, G.dBox[0] + Math.round(G.pCenter - G.dCenter), G.dBox[1]);
    });
  }
  setGearLetter('P'); // au chargement : voiture au parking
  let pausedGear = false;
  /** P ou D selon le démarrage et la pause (combiné, inscription DRIVE, voyants du sélecteur). */
  function applyGear() {
    const d = power?.state === 'drive' && !pausedGear;
    setGearLetter(d ? 'D' : 'P');
    setDriveLabel(d);
    if (power?.state) power.setGearTT(d ? 'D' : 'P');
  }

  let driveShown = false;
  function setDriveLabel(on) {
    if (!drivePainter || on === driveShown) return;
    driveShown = on;
    const d = dash.driveLabel;
    drivePainter.paint((g) => {
      if (!on) return; // pixels d'origine
      g.font = font(d.weight, 100);
      const m = g.measureText('D');
      g.font = font(d.weight, (100 * d.capHeight) / (m.actualBoundingBoxAscent || 72));
      if ('letterSpacing' in g) g.letterSpacing = `${(d.spacing * d.capHeight).toFixed(1)}px`;
      g.fillStyle = d.color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(d.text, d.cx, d.cy);
    });
  }

  // ---------- écran central vivant : GPS et Détection 360° (profile.live, src/ui/screenLive.js) ----------
  let live = null;
  let navPainters = null;
  if (profile.live) {
    const found = screenTextures({ mesh: 'SCREEN_MAIN', textureWidth: profile.live.textureSize[0] });
    const screenMeshNode = node('SCREEN_MAIN');
    if (found && screenMeshNode?.isMesh) {
      try {
        live = createScreenLive({ THREE, mesh: screenMeshNode, rel, eye, image: found.textures[0].image, darken: darkenDetection,
          spec: profile.live, texts: core.content.route?.labels ?? { arrive: 'Arrivée', now: 'Maintenant' } });
        for (const m of live.meshes) rootEl.object3D.add(m);
      } catch (err) { console.warn('[écran vivant]', err); live = null; }
    }
    // Combiné et tête haute : retouches de texture (rares : la distance change par paliers de 10 m).
    navPainters = { cluster: texturePainter(profile.live.cluster), hud: texturePainter(profile.live.hud) };
  }
  let navKey = '';
  function setNavText(nav) {
    const key = [nav.distLabel, nav.next, nav.turn].join('|');
    if (!navPainters || key === navKey) return;
    navKey = key;
    const fit = (g, weight, ref, w) => { g.font = font(weight, 100); g.font = font(weight, (100 * w) / g.measureText(ref).width); };
    const write = (g, spec, rgbc, align) => (box, clear, text, weight, ref) => {
      if (spec.bg) { g.fillStyle = `rgb(${spec.bg.join(',')})`; g.fillRect(...clear); } else g.clearRect(...clear);
      fit(g, weight, ref, box[2]);
      g.fillStyle = `rgb(${rgbc.join(',')})`;
      g.textAlign = align;
      g.textBaseline = 'alphabetic';
      g.fillText(text, align === 'center' ? box[0] + box[2] / 2 : box[0], box[1] + box[3], clear[2] - 6);
    };
    const straight = (g, [x, y, w, h], color) => {
      g.fillStyle = color;
      const cx = x + w / 2; const bw = w * 0.2;
      g.fillRect(cx - bw / 2, y + h * 0.34, bw, h * 0.62);
      g.beginPath(); g.moveTo(cx, y + h * 0.06); g.lineTo(cx + w * 0.4, y + h * 0.42); g.lineTo(cx - w * 0.4, y + h * 0.42); g.closePath(); g.fill();
    };
    const c = profile.live.cluster;
    navPainters.cluster?.paint((g) => {
      write(g, c, [255, 255, 255], 'center')(c.dist, c.distClear, nav.distLabel, 700, '350 m');
      write(g, c, c.streetColor, 'center')(c.street, c.streetClear, nav.next, 400, 'Rue des Tilleuls');
      if (nav.turn === 'arrive') { g.fillStyle = `rgb(${c.bg.join(',')})`; g.fillRect(...c.icon); straight(g, c.icon, '#FFFFFF'); }
    });
    const h = profile.live.hud;
    navPainters.hud?.paint((g) => {
      write(g, h, h.color, 'left')(h.dist, h.distClear, nav.distLabel, 700, '250 m');
      write(g, h, h.streetColor, 'left')(h.street, h.streetClear, nav.next, 400, 'Rue des Tilleuls');
      if (nav.turn === 'arrive') { g.clearRect(...h.icon); straight(g, h.icon, `rgb(${h.color.join(',')})`); }
    });
  }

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
  // Ordre le long de la bande (pour le glissement du repère lumineux) : l'extrême gauche va de l'arrière de la vitre
  // vers le pare-brise, l'extrême droite du pare-brise vers l'arrière (géométrie figée : on mesure les centres).
  const centerOf = (m) => new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
  for (const [zone, list] of Object.entries(profile.led.sides ?? {})) {
    const meshes = list.map(node).filter((m) => m?.isMesh).map((m) => { own(m); m.castShadow = false; return m; });
    const anchor = zone === 'farLeft' ? segs[0] : segs[segs.length - 1];
    if (anchor) {
      const a = centerOf(anchor);
      const d = new Map(meshes.map((m) => [m, centerOf(m).distanceTo(a)]));
      meshes.sort((m1, m2) => (zone === 'farLeft' ? d.get(m2) - d.get(m1) : d.get(m1) - d.get(m2)));
    }
    ledRegions[zone] = meshes;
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
    setPower: (state) => { power?.set(state); applyGear(); live?.setPower(state); },
    /** Pause du trajet (levier) : P au combiné et au sélecteur, sans « DRIVE » ; à la reprise, D. */
    setPaused(on) { pausedGear = Boolean(on); applyGear(); },
    get gearLetter() { return gearPainter ? gearShown : null; },
    /** Diagnostic : image de la zone P R N D telle qu'elle est copiée dans l'écran (data URL). */
    gearImage: () => gearPainter?.layers.at(-1).work.toDataURL('image/png') ?? null,
    /** Écran central vivant : GPS (nav : src/navigation.js) et Détection 360° (src/detection.js), surlignage LED. */
    setLive({ nav, detection, highlight }) {
      let drawn = false;
      if (nav) { setNavText(nav); drawn = live?.drawMap(nav) || drawn; }
      if (detection) drawn = live?.drawDetection(detection, highlight) || drawn;
      return drawn;
    },
    get live() { return live ? { ...live.ready, power: live.power } : null; },
    /** Vitesse affichée au combiné (chiffres + arc) et dans l'affichage tête haute (src/speed.js). */
    setSpeed,
    /** Volant : angle en degrés (+ = vers la droite). */
    setSteering(deg) { wheelShown = deg; steerWheel?.set(deg); },
    get steering() { return steerWheel ? { deg: wheelShown, riders: steerWheel.riders } : null; },
    /** Clignotant : manette inclinée ('left' | 'right' | null) ; flèche du combiné allumée à chaque battement. */
    setIndicator(side) { indicatorSide = side; tiltStalk?.(side); if (!side) { power?.setArrow('left', false); power?.setArrow('right', false); } },
    setIndicatorLamp(side, lit) { power?.setArrow(side, lit); },
    /** Rappel « clignotant à mettre » : flèche du combiné allumée fixe + zone d'éclairage de la manette en vert fixe
     *  (la flèche du combiné est en grande partie cachée par la jante depuis le siège : la manette montre où agir). */
    setIndicatorPrompt(side, on) {
      power?.setArrow(side, on);
      // Zones d'éclairage de la manette (cachées par le volant depuis le siège) + son extrémité, seule partie visible
      // à gauche de la jante, et celle que l'on clique.
      const halos = [...(bindings[st?.stalkTarget ?? 'CTRL_STALK_LEFT']?.halos ?? []), ...promptTips];
      const c = st?.promptColor ?? '#1FE070';
      for (const h of halos) glow(h, on ? c : '#000000', on ? (st?.promptIntensity ?? 3) : 0);
      promptShown = on;
    },
    get indicatorPrompt() { return promptShown; },
    get indicator() { return { side: indicatorSide, arrows: power?.arrows ?? null }; },
    get speedShown() { return speedShown; },
    get driveLabel() { return drivePainter ? driveShown : null; },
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
