# PROMPT À COLLER DANS CLAUDE

Tu es développeur senior WebXR/Three.js/A-Frame et designer d'interactions 3D. Tu travailles sur notre projet de Master Digital Design Lab, « Futures of Mobility », avec Stellantis Open Lab. Tu as accès **aux fichiers de ce ZIP**, notamment `README.md`, `DOSSIER_MAITRE.md`, `data/interactions.json`, `data/scenarios.json`, `data/config.json`, `MATRICE_TESTS.md` et `prototype-starter/`.

## Ta mission

Transformer le concept final **« Cockpit intuitif »** en prototype **A-Frame 1.8.0 / JavaScript / WebXR**, utilisable d'abord dans un navigateur desktop puis en VR avec casque compatible. Le projet est un démonstrateur UX post-2030, **pas** un système automobile de sécurité, pas une IA qui conduit et pas une reconnaissance réelle de l'environnement.

L'agent a le droit de **percevoir des événements simulés, expliquer, signaler, proposer, guider** ; le conducteur conserve **toutes les décisions et actions**. Le cockpit fusionne les concepts « Cockpit naturel » et « Vision augmentée ». Tu ne dois pas inventer d'autres capacités comme acquises.

## Règles à respecter

1. Lis les fichiers fournis avant de proposer l'architecture. **Utilise les JSON comme contrat fonctionnel**, maintiens leurs IDs et signale toute incohérence plutôt que la masquer.
2. N'invente ni détection réelle, ni freinage automatique, ni analyse de santé, ni reconnaissance des intentions par magie. Le moteur de scénarios a une **vérité simulée**, l'agent a une **perception limitée**.
3. L'interface doit fonctionner au clic **et** au raycaster XR, avec équivalent clavier/souris lorsque le matériel manque. La voix et l'haptique sont des améliorations optionnelles.
4. Développe avec séparation nette : bus d'événements, scénarios déterministes, agent, LED, entrées, rendus 3D, logs, profils.
5. Préserve l'architecture de noms des objets et la direction visuelle du dossier ; tous les textes doivent être faciles à réviser.
6. Le code couleur de LED et les timings sont **provisoires** : pas de clignotement agressif, ajouter une forme/largeur identifiable, prévenir tout masquage de la route.
7. Évite les surcouches de texte permanentes en VR, les déplacements susceptibles de provoquer le mal des transports et les panneaux de test intrusifs pendant l'expérience du conducteur.
8. Pour toute fonctionnalité non livrée, laisse un TODO explicite sans fabriquer un faux succès. Ne prétends pas avoir effectué des tests en casque si aucun casque n'a été utilisé.

## Développement par lots — commence par le lot 1 uniquement

**Lot 1 (S1 complet) :** intégrer une scène cockpit avec une caméra assise et hauteur configurable, un vrai bouton antibrouillard cliquable, le bouton agent, des déclencheurs voix simulée/texte, un halo de localisation, l'activation **manuelle** du bouton, « pourquoi/répéter/stop », états et journal, reset et tests automatisés de base. Le scénario doit fonctionner en desktop **sans aucun asset externe à part A-Frame**.

**Lot 2 (S2 complet, après validation S1) :** carrefour avec obstacle, cycliste animé, vérité simulée versus perception accessible, conflit de trajectoire, LED droite info/vigilance/urgence, décider d'attendre ou continuer, branche pause avant collision, extinction, replay et journal.

**Lot 3 :** compatibilité casque/controller, audio spatial optionnel, sous-titres, HUD, réglages et A/B profils ; garde le risque simulé constant.

**Lot 4 :** scénarios supplémentaires S3–S6, intégration de modèles GLB, optimisation, accessibilité et exports UX.

## À chaque lot, fournis

- Architecture des fichiers modifiés et décisions prises.
- **Code intégral des fichiers changés**, pas uniquement des extraits vagues.
- Commandes exactes de lancement et de validation, puis liste des fonctions réellement opérationnelles.
- Vérification des scénarios normaux et exceptions (demande inconnue, reset, annulation, double clic, périphérique indisponible).
- Éléments à tester manuellement sur écran et sur casque, en distinguant vérifié / non vérifié.
- Un résumé **« Implémenté / Non implémenté / Risques / Prochain lot »**.

**Commence maintenant :** examine le starter existant, détecte les erreurs ou les manques éventuels ; propose des corrections minimales ; réalise le **lot 1** avec un résultat réellement lançable. Ne passe pas au lot 2 tant que le lot 1 n'est pas cohérent et vérifiable.
