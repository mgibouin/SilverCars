# Intégration du cockpit Stellantis

Le prototype charge désormais le nouveau cockpit par défaut. L'ancien reste disponible avec `?model=citadine`, et l'habitacle simplifié avec `?model=off`.

## Sources et export

| Élément | Fichier |
|---|---|
| Modèle de l'équipe (jamais modifié par le prototype) | `cockpit Stellantis_COMPLET.blend`, à la racine du dépôt |
| Export | `tools/blender/build_cockpit_stellantis.py`, lancé par `npm run model:stellantis` |
| Modèle chargé par le navigateur | `assets/models/cockpit-stellantis.glb` (144 Mo) |

L'export est fait **tel quel**, à la demande de l'équipe : aucune pièce retirée, aucun maillage simplifié, textures d'origine. Il ne fait que trois choses :

- **Rotation d'ensemble de 90° autour de la verticale.** Dans Blender, l'avant du véhicule est en +X. Le prototype l'attend en −Z (contrat §09). Les positions relatives, orientations et dimensions sont inchangées.
- **Export des seuls objets rendus.** Les volumes de découpe booléenne (`cut_*`, `CUPHOLDER_CUTTER`) et les pièces marquées `remplace_par` (ancien volant, klaxon) sont masqués au rendu dans le fichier. Ils ne sont donc pas exportés.
- **Modificateurs appliqués** (booléens, biseaux, subdivision) : la géométrie exportée est celle que l'on voit dans Blender.

## Correspondances

Elles sont tirées des fiches du fichier Blender (propriétés `cockpit_id` et `fonction`), dans [src/ui/cockpitModel.js](src/ui/cockpitModel.js) (`MODEL_PROFILES.stellantis`). Le comportement des interactions est inchangé : seules les zones de détection suivent le modèle.

| Prototype | Objet du modèle | Témoin / guidage |
|---|---|---|
| Bouton vocal `AGENT_BUTTON` | `BTN_VOICE`, branche droite du volant | halo `HALO_VOICE` ; voyant d'état de l'agent = `RING_LIGHT_VOICE` |
| Bouton vocal de la console `AGENT_BUTTON_CONSOLE` | `BTN_VOICE_CONSOLE`, console centrale entre les sièges (`CTRL_VOICE_CONSOLE` : « même fonction et icône que la touche du volant ») | même action `agent.button` que le volant (agent simulé : écoute ; VIK : Start / Stop) ; journal : canal `agent_button_console` ; halo `HALO_VOICE_CONSOLE` ; `RING_LIGHT_VOICE_CONSOLE` = même voyant d'état. Inactif avec l'ancien cockpit, qui n'a pas cette touche |
| Antibrouillards `FOG_LIGHT_BUTTON` | `KNOB_FOG_RING`, bague au bout de la manette gauche (`CTRL_FOG_RING`) | témoin `TT_FOG_FRONT` ; halo `HALO_STALK_LEFT` |
| Phares `HEADLIGHT_BUTTON` | `KNOB_LIGHT_RING`, bague d'éclairage de la même manette | témoin `TT_LIGHTS_LOWBEAM` ; halo `HALO_STALK_LEFT` |
| Climatisation `CLIMATE_CONTROL` | `BTN_AC`, console centrale | témoin `TT_AC` ; halo `HALO_AC` |
| Place des yeux | `ANCHOR_DRIVER_HEAD`, « origine XR suggérée » (yeux à 1,17 m) | — |
| Écran de l'assistant | `SCREEN_MAIN`, partie centrale descendante (UV u 0,62–1,00, v 0–0,70) | — |
| Combiné du prototype | `SCREEN_MAIN`, zone combiné (UV u 0,03–0,45, v 0,71–1,00) | — |
| Bande LED : gauche / centre / droite | `LEDSTRIP_SEG_01`–`05` / `06`–`11` / `12`–`16` | les segments des montants (`LEDSTRIP_SIDE_*`) restent éteints (décision de l'équipe) |

Les zones de clic, l'anneau de survol (un contour) et le halo sont tournés vers les yeux du conducteur, ce qui suit les bagues de manette et les boutons ronds. Les textes de guidage ([src/content/controls.fr.js](src/content/controls.fr.js)) décrivent les nouveaux emplacements.

## Vérifications

`npm test` passe (84 tests). `npm run smoke` réussit 57 vérifications sur 57, dans Chrome avec la carte graphique. Elles couvrent notamment :

- le cockpit chargé ;
- les yeux à 1,17 m ;
- S1 joué à la souris : clic sur le bouton vocal, halo sur la bague antibrouillards, activation par le conducteur ;
- le bouton vocal qui démarre VIK ;
- l'appui du doigt (mains nues) ;
- les segments 12 à 16 allumés pour une alerte à droite ;
- l'ancien cockpit, qui se charge toujours.

Rien n'a encore été vérifié en casque.

## Points ouverts

1. **Vidéo 360° — intégrée.** `environement Stellantis.mp4` n'était pas une vidéo 360° (3840 × 2160, 16:9). Elle a été remplacée par un nouvel export Insta360 en 2:1, `video interactions finale(1).mp4` (racine `SilverCars`, 5760 × 2880, HEVC 101 Mb/s, 25 i/s, 105,28 s, 1,3 Go). Ce fichier est trop lourd pour un navigateur ; il est réencodé par le pipeline existant :
   - `npm run video -- --src "../../../video interactions finale(1).mp4" --still 0.0` ;
   - résultat : `env-4k.mp4` 3840 × 1920 H.264 17,6 Mb/s (232 Mo), `env-2k.mp4` 2048 × 1024 6 Mb/s (79 Mo), image fixe 3840 × 1920 prise à 0:00 (véhicule à l'arrêt), carte de reflets ;
   - [src/content/environment.js](src/content/environment.js) : `stillAtS` 0, `durationS` et fin du segment S2 à 105,28 s ; `yawOffsetDeg` reste à 0 (la route est dans l'axe) ;
   - ancienne vidéo sauvegardée dans `assets/environment_ancienne_video/` (non versionnée).
   La personne qui filmait est visible à l'arrière, à travers la lunette ; on ne la voit qu'en se retournant.
   **Fond de studio.** Le fichier Blender contient `Studio_Cyclo`, une cuve grise de 23,5 × 34 m (matériau `Studio_Sol`) qui entoure la voiture. Il est exporté avec le reste, car c'est un objet rendu. Dans le prototype, il formait un halo gris qui masquait la vidéo autour du véhicule. Il est masqué au chargement (`hidden` du profil `stellantis`, [src/ui/cockpitModel.js](src/ui/cockpitModel.js)) ; le fichier Blender n'est pas modifié. Le test dans le navigateur vérifie qu'il reste masqué.
2. **Document de modélisation.** Il n'était pas fourni. L'intégration s'appuie sur les fiches du fichier Blender. À relire avec le document quand il sera disponible.
3. **Performance en casque.** Le modèle compte 1,27 million de triangles, 653 maillages, 946 appels de rendu par image et 116 Mo de textures. Le repère pour un Quest est d'environ 100 à 150 appels de rendu. Le test l'affiche en avertissement. Les vitres (`Verre_Teinte`) utilisent la transmission physique, qui ajoute un rendu supplémentaire à chaque image. Le chargement du fichier de 144 Mo sur le réseau sera long. À mesurer en casque ; si c'est insuffisant, il faudra un export optimisé.
4. **Bande LED peu visible.** Les segments (6,8 mm, posés à plat, base blanche) ne font qu'un à deux pixels depuis la place conducteur. Les alertes LED sont donc à peine perceptibles. C'est la modélisation actuelle : je ne l'ai pas modifiée.
5. **Bague antibrouillards en partie cachée** par la jante du volant depuis `ANCHOR_DRIVER_HEAD`. En VR, la personne peut se pencher. C'est l'emplacement modélisé, conservé tel quel.
6. **Deux points de vue « yeux du conducteur » dans le fichier.** `ANCHOR_DRIVER_HEAD` (−0,30 ; 0,38 ; 1,17) est aligné sur le siège et le volant. `CAM_DRIVER_EYE` (−0,26 ; 0,05 ; 1,03) est presque sur l'axe de la voiture. Le prototype utilise `ANCHOR_DRIVER_HEAD`.
7. **Avertissement de l'exporteur Blender.** Certains matériaux combinent plusieurs images sur une même entrée, ce que le format glTF ne sait pas représenter : il garde la première image. Quelques textures peuvent donc différer légèrement de Blender.
8. **Taille des fichiers pour GitHub.** Le GLB (144 Mo) et le `.blend` (253 Mo) dépassent la limite de 100 Mo par fichier : il faut Git LFS, ou ne pas les versionner et régénérer le GLB avec `npm run model:stellantis`.
9. **Contrat du kit.** `data/scenarios.json` contient encore « Repérer bouton à gauche volant » (S1). Je n'ai pas modifié ce fichier, qui fait partie du contrat.
10. **Affichage tête haute.** `HUD_SURFACE` est affiché comme modélisé (flèche « 250 m »). L'ancien prototype masquait son HUD jusqu'au lot 3.
