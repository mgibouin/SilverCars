# COCKPIT INTUITIF — KIT WEBXR V1

**Futures of Mobility · Stellantis Open Lab × École de design Nantes Atlantique**  
**Groupe : Marika · Ingrid · Savannah · Elias**  
**Date : 8 décembre 2026**  
**Statut : cahier de développement + starter de simulation (pas prototype final terminé)**

## Pour commencer avec Claude

1. Décompresser l'archive complète dans un projet de développement.
2. Donner à Claude ce dossier **en entier** et coller `PROMPT_CLAUDE.md` dans la conversation.
3. Lui demander d'examiner en priorité `DOSSIER_MAITRE.md`, `data/interactions.json`, `data/scenarios.json`, `data/config.json` et `prototype-starter/`.
4. Demander **la livraison du vertical slice S1** (antibrouillards) avant S2 (carrefour), puis une validation avec `npm test`.
5. Tester en navigateur desktop avant d'essayer un casque ; partager erreurs console, captures et observations à Claude pour les correctifs suivants.

## Index des fichiers

| Fichier | Usage |
|---|---|
| `DOSSIER_MAITRE.md` | Brief, positionnement, retours jury, UX, scénarios, technique, sécurité, validation |
| `DOSSIER_COCKPIT_INTUITIF_WEBXR.pdf` | Version lisible et présentable du dossier maître |
| `PROMPT_CLAUDE.md` | Brief d'implémentation à copier-coller dans Claude |
| `data/interactions.json` | Catalogue machine-readable de **47** interactions, IDs préservés |
| `data/scenarios.json` | **7** scénarios détaillés, étapes et branches |
| `data/config.json` | Conventions 3D, modes, niveaux LED et choix techniques de référence |
| `MATRICE_TESTS.md` | Tests d'acceptation et d'évaluation UX |
| `ASSETS_ET_DROITS.md` | Inventaire 3D et cadre de provenance |
| `prototype-starter/` | Départ 3D A-Frame : deux scénarios simplifiés, raycast, LED, logs |
| `sources/` | Évaluation de phase 2 et ancien cahier, conservés pour référence |

## Ce qui a changé par rapport au premier cahier

- **Correction des personas** : Marc 55 ans, Françoise 62 ans, Michel 72 ans. Les âges affichés dans les anciennes planches de phase 2 n'étaient pas à jour.
- **Retrait du présupposé « IA omnisciente »** : séparation entre vérité du simulateur et perception simulée réellement disponible.
- **Cohérence de la promesse** : l’agent suggère et guide, il ne prend jamais la conduite ni n'active lui-même une commande physique.
- **Scénarios pleinement narrés** : alternatives, exceptions, critères de réussite, variantes de test et événements.
- **Code couleur** : trois niveaux gardés, teintes et intensités déclarées **provisoires**.
- **Personnalisation** : préférences explicites et réversibles, sans déductions médicales liées à l'âge.
- **Prototype de départ** : scène A-Frame exécutable avec objet 3D fictif, clic, LED, cycliste et journal ; plusieurs fonctions restent à développer.

## Ne pas confondre

- **Dossier de conception ≠ homologation automobile.**
- **Interaction prévue ≠ fonctionnalité déjà codée.**
- **A-Frame local en 3D ≠ compatibilité garantie avec tous les casques WebXR.**

## Référence visuelle

[Planche finale Figma — Cockpit intuitif](https://www.figma.com/design/f8mBPPjeSeuOfjp7tFCdY6/AI-DESIGN-LAB--Marika?node-id=34-2) ; [note de cadrage](https://www.figma.com/design/f8mBPPjeSeuOfjp7tFCdY6/AI-DESIGN-LAB--Marika?node-id=41-39).
