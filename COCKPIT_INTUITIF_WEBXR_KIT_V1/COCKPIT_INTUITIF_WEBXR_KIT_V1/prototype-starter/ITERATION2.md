# Itération 2 : environnement 360°, habitacle réaliste, préparation VICS

8 décembre 2026 · Base : lot 1 (S1 antibrouillards), dont les interactions sont conservées · Aucun casque utilisé.

## Résumé

**Implémenté et vérifié sur ordinateur** (Chrome sans écran : 31 vérifications ; 62 tests unitaires)
- **Extérieur 360°** autour de l'habitacle, sur une sphère centrée sur la tête du conducteur. La sphère suit la position de la tête, jamais sa rotation.
  - Image fixe pour S1 (véhicule à l'arrêt), vidéo pour le trajet.
  - La pause et la reprise du scénario suivent la vidéo ; le reset revient à l'image fixe.
  - Qualité 4K / 2K au choix.
  - Lecture refusée par le navigateur : l'interface le signale et attend un clic.
  - Vidéo absente : image fixe ; tout absent : décor synthétique du lot 1.
- **Habitacle 3D de l'équipe** retravaillé (`tools/blender/build_cockpit.py`), chargé à la place des volumes primitifs, qui restent en repli. Toutes les interactions S1 fonctionnent sur le modèle :
  - zones de clic recalées sur les vrais boutons ;
  - halo et focus ;
  - écran central tactile (message et boutons de réponse) ;
  - voyant de l'agent.
- **Cohérence de perspective** :
  - œil du conducteur lu dans le modèle (1,15 m) ;
  - extérieur centré sur cet œil ;
  - reflets et éclairage d'ambiance du cockpit tirés de la même prise de vue ;
  - combiné « P / à l'arrêt » sur image fixe, « D / trajet vidéo » pendant la lecture.
- **Bande LED pleine largeur** à la base du pare-brise : 15 segments indépendants regroupés en gauche / centre / droite. La largeur allumée varie selon le niveau. Le test visuel se fait depuis le panneau.
- **Pictogrammes conventionnels** : feux de croisement, antibrouillard avant, dégivrage arrière, désembuage, détresse, A/C, recyclage, AUTO, et **microphone** sur le bouton vocal du volant. Les témoins s'allument quand la commande est active.
- **Préparation VICS** : table de correspondance testée sur le vrai fichier de l'agent, et connexion en observation (`?vics`). Rien n'est exécuté. Voir `INTEGRATION_VIK.md`.

**Non implémenté**
- Exécution des messages VICS (prochaine itération).
- Événements de S2 calés sur le temps vidéo.
- HUD.
- Commandes supplémentaires localisables : dégivrage, essuie-glaces, détresse.
- Floutage des visages et plaques.

**Risques**
- Rien n'a été testé en casque : lisibilité de l'écran central, confort, performances de la vidéo 4K.
- La prise de vue est **à pied, tenue à la main**, à environ 1,6 m. Le conducteur est à 1,15 m. Le sol proche paraît donc vu d'un peu haut ; le capot et le tableau de bord masquent la zone la plus visible.
- Le balancement de la marche, pendant la lecture, peut gêner en casque. S1 reste sur image fixe.
- Des passants et des plaques d'immatriculation sont lisibles dans la vidéo : à flouter avant toute diffusion publique (poster, vidéo de démo). La personne qui filmait est visible derrière ; la vitre arrière teintée et les appuie-têtes la masquent en grande partie.

## 1. Environnement 360°

| Élément | Choix | Raison |
|---|---|---|
| Source | HEVC 10 bits, 3840 × 1920, 52 Mb/s, 55 s | Illisible dans beaucoup de navigateurs, trop lourde pour un casque |
| Sorties `npm run video` | `env-4k.mp4` H.264 18 Mb/s (124 Mo), `env-2k.mp4` 6 Mb/s (41 Mo), `env-still.jpg`, `env-map.jpg` | H.264 8 bits lisible partout ; image clé toutes les 2 s pour une recherche rapide |
| S1 | Image fixe (t = 2 s) | Le dossier joue S1 véhicule à l'arrêt ; aucun décodage vidéo continu ni mouvement |
| Orientation | Centre de l'image vers l'avant (rotation −90°, convention `a-sky` d'A-Frame) | Vérifié sur capture : route devant, personne qui filmait derrière |
| Synchronisation | `src/environment.js` : `environment.command` puis `environment.state` | Même principe que la chaîne `led.set → led.rendered` : décision puis confirmation du rendu |
| Réglages | `src/content/environment.js` | Segment par scénario, décalage d'orientation, qualité par défaut |

Les vidéos ne sont **pas versionnées** (`.gitignore`) : chaque poste les régénère avec `npm run video`, qui nécessite ffmpeg.

## 2. Habitacle

Le script `tools/blender/build_cockpit.py`, lancé par `npm run model`, **ouvre le fichier de l'équipe sans jamais l'écraser**. Il produit `assets/models/cockpit.glb` et une copie ouvrable `assets/models/source/citadine_ev_cockpit_webxr.blend`.

| Constat dans la source | Correction |
|---|---|
| Panneau phares / antibrouillards / dégivrage caché derrière la jante du volant | Pile verticale à gauche, sous l'aérateur, hors de l'ombre de la jante (vérifié sur rendu) |
| Écran central enfoncé de 6 cm derrière la face avant de son cadre plein : invisible | Écrans ramenés au ras du cadre |
| Bande LED en 3 blocs, avec des trous | 15 segments continus sur toute la largeur |
| Bouton vocal de 2,6 cm | 3,6 cm, avec une bague métal et un pictogramme micro |
| Montants intérieurs en laque noire extérieure | Garniture intérieure |
| Aucun éclairage, matériaux sans relief | Matériaux PBR et grains générés (cuir, tissu, toucher doux), laque piano avec vernis, métal satiné ; vitrage avant clair, arrière teinté |
| 80 000 triangles, plus de 200 objets | 55 000 triangles, 54 objets : décor fusionné par matériau, roues et soubassement retirés |

Côté web : lumière d'ambiance, soleil voilé dont **l'ombre est calculée une seule fois** (cockpit statique), reflets issus de la prise de vue, tone mapping ACES. L'interface et la vidéo sont exclues du tone mapping, ce qui préserve leurs couleurs exactes.

**Mesuré** (bureau, 1280 × 800) : 68 appels de rendu par image, donc environ 136 en stéréo. C'est la limite haute du budget du skill webxr-dev (100–150). Pistes si besoin en casque : `?video=2k`, multiview A-Frame (`renderer="multiviewStereo: true"`, non testé), fusion supplémentaire.

## 3. Écarts signalés

1. **Hauteur des yeux** : `data/config.json` indique 1,55 m, mais le modèle de citadine place les yeux à 1,15 m (toit à 1,43 m). Le prototype utilise la valeur du modèle quand il est chargé, et 1,55 m en repli. Le JSON n'est pas modifié.
2. **Agent VICS** : moteur Gemini, donc aucun signal ; pas d'antibrouillards ; formulations « J'allume… » ; âge de Michel à 67 ans au lieu de 72. Détails dans `INTEGRATION_VIK.md`.
3. **Emplacement des phares** : bague du levier gauche selon l'agent, bouton du panneau gauche dans le modèle.
4. **Nouveaux événements, documentés** (`tests/contract.test.mjs`) :
   - `environment.command / state / toggle / quality` ;
   - `led.test`, `led.rendered` ;
   - `cockpit.model.loaded / unavailable` ;
   - côté navigateur seulement : `vics.connected / message / unavailable`.

## 4. Vérifications

**Automatisées** (exécutées sur ce poste) :
- `npm test` : contrôle statique et 62/62 tests (S1, intentions, contrat, synchronisation de l'environnement, traduction VICS).
- `npm run smoke` : 31/31 dans un vrai Chrome, à la souris via le raycaster :
  - modèle chargé ;
  - image fixe affichée, décor synthétique masqué ;
  - parcours S1 complet sur les boutons du modèle ;
  - vidéo qui avance, arrêtée par S1, mise en pause et reprise avec le scénario ;
  - bande LED ;
  - **repli sans modèle ni vidéo** ;
  - aucune erreur console.
  Captures dans `test-output/`.

**À tester manuellement** :

| Point | État |
|---|---|
| Rendu sur un vrai GPU (couleurs, ombres, reflets) | Non vérifié : les captures viennent d'un rendu logiciel |
| Lisibilité de l'écran central à distance de lecture | À évaluer avec des participants ; le texte est petit, à l'échelle d'un vrai écran |
| Orientation des reflets (`?probe`) | Non vérifiée |
| Casque : immersion, contrôleurs, recalage de la hauteur assise, confort pendant la lecture vidéo, 4K contre 2K | Non vérifié |
| Connexion VICS réelle (`?vics`) | Non vérifiée : le studio n'était pas lancé |

## 5. Prochaine itération proposée

1. Test en casque (Quest) : confort, lisibilité, choix 4K / 2K.
2. Exécution VICS pour les règles prêtes, avec une seule voix à la fois.
3. Lot 2 (S2) : choisir le segment de trajet, caler le cycliste et la LED sur le temps vidéo, en séparant vérité et perception.
4. Floutage des passants et des plaques si la vidéo est diffusée.
