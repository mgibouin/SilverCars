# Assets 3D, visuels et provenance

## Assets à produire (ou à chercher avec droits de réutilisation vérifiés)

| Asset | Format privilégié | Priorité | Auteur / licence / URL |
|---|---|---|---|
| Coque cockpit et tableau de bord | `cockpit_shell.glb` | P0 | À renseigner |
| Volant et boutons séparés | `controls.glb` | P0 | À renseigner |
| Bande LED en trois segments | Géométrie A-Frame / meshes séparés | P0 | Création équipe |
| Rue, intersection, bâtiments | `urban_intersection.glb` | P0 | À renseigner |
| Véhicule stationné / obstacle | Mesh 3D | P0 | À renseigner |
| Cycliste et vélo | `cyclist.glb` + animation | P0 | À renseigner |
| Flèches HUD / symboles de commande | SVG / texture texte | P1 | À renseigner |
| Son d'information | Fichier original ou sous licence autorisée | P1 | À renseigner |
| Cockpit historique de référence | Moodboard interne, pas asset intégré sans droit | P2 | À renseigner |

## Assets intégrés au prototype (itération 2, 8 décembre 2026)

| Asset | Fichier(s) | Origine / auteur | Modifications | Points d'attention |
|---|---|---|---|---|
| Vidéo 360° de trajet urbain | source `VID_20261208_…mp4` → `prototype-starter/assets/environment/env-*.mp4`, `env-still.jpg`, `env-map.jpg` | Prise de vue de l'équipe, 8 déc. 2026 (caméra 360° tenue à la main) | Transcodage H.264 4K / 2K, son retiré, image fixe à t = 2 s (`tools/prepare-video.mjs`) | **Passants et plaques lisibles** : flouter avant toute diffusion publique ; consentement des membres de l'équipe visibles |
| Habitacle citadine électrique | `citadine_ev_cockpit.blend` → `prototype-starter/assets/models/cockpit.glb` | Modélisation de l'équipe (réalisée avec Claude) | Script `tools/blender/build_cockpit.py` : matériaux, LED 15 segments, commandes déplacées, pièces invisibles retirées | Modélisation originale ; aucun logo ni tableau de bord de constructeur |
| Textures de grain (cuir, tissu, toucher doux) | `prototype-starter/assets/models/textures/n_*.png` | Générées par script (bruit procédural) | — | Création originale |
| Pictogrammes de commandes | `prototype-starter/src/ui/pictograms.js` | Dessinés en code d'après les conventions ISO 2575 / 7000 | — | Symboles conventionnels redessinés, pas d'image tierce |

Pour **chaque** asset livré, noter nom, auteur, origine, date de consultation, licence, modifications et emplacement dans le projet. Si l'asset vient d'un constructeur automobile, vérifier l'autorisation de réutiliser ses logos et tableaux de bord.

## Recommandations de fabrication

- Modéliser l'intérieur pour une **vue assise**, soigner surtout commandes, pare-brise et retour LED ; les banquettes et parties hors champ restent simples.
- Objets interactifs séparés, noms identiques à `data/interactions.json`, collisions agrandies et meshes facilement sélectionnables.
- Textures compressées raisonnablement ; pas de reflets si forts qu'ils compromettent la lecture des alertes.
- Le volant « familier » et les codes d'inspiration historique ne doivent pas devenir des copies de produits spécifiques sans autorisation.
- Toujours conserver un remplacement **low-poly** pendant les tests pour vérifier la logique sans dépendre de la qualité graphique.

## Références documentaires

- Source : dernière planche Figma, note associée (liens dans `README.md`).
- Source : évaluation du jury (`sources/Retours_jury_phase2.pdf`, p.1).
- Croquis et vidéos à intégrer ultérieurement : ajouter leur provenance avant publication.
