# Cockpit intuitif — Spécification des interactions 3D (WebXR)

**Base de travail :** dernière planche Figma « Planche concept final — Cockpit intuitif » et sa note de cadrage.
**Statut :** hypothèses UX à simuler, pas fonctions automobiles validées.

## Architecture

Le conducteur est installé dans une caméra XR assise. Le cockpit (commandes, volant, pare-brise) reste fixe par rapport à la voiture ; les objets urbains ont des coordonnées mondes ; les paramètres expérimentaux apparaissent dans un panneau accessible hors de la conduite. Ne jamais fixer en permanence des alertes devant les yeux : les signaux doivent rester localisés dans l'espace du pare-brise.

**États de la scène :** `IDLE → ONBOARDING → READY → LOCATE_COMMAND / URBAN_APPROACH → RISK_VIGILANCE / RISK_URGENT → RESOLVED → REVIEW`. Toute scène doit pouvoir recevoir `scenario.reset`.

**États de l'agent :** `SILENT`, `LISTENING`, `INTERPRETING`, `RESPONDING`, `WAITING_USER`, `CANCELLED`. Une alerte urgente prioritaire coupe une explication longue. Une intervention ne prend jamais la conduite.

## Catalogue des interactions

| ID | Input (événement) | Objet 3D | Déclencheur | Sortie attendue |
|---|---|---|---|---|
| A01 | `driver.enter` | `DRIVER_RIG` | Initialiser la caméra à la place conducteur, hauteur réglable, caméra orientable | Un mouvement de tête tourne la vue; aucun déplacement automatique (`scene.ready`) |
| A02 | `control.hover` | `PHYSICAL_CONTROLS` | Raycaster souris/manette sur commande sélectionnable | Contour de focus, libellé discret; rien ne s’active au survol (`control.focused`) |
| A03 | `control.press` | `FOG_LIGHT_BUTTON` | Clic ou validation manette sur commande physique | Bouton enfoncé, témoin allumé ou éteint, confirmation courte (`control.toggled`) |
| A04 | `control.locate` | `FOG_LIGHT_BUTTON` | Demande de localisation reconnue | Halo doux sur bouton cible; s’éteint à l’action ou après délai (`control.highlight`) |
| B01 | `agent.activate` | `AGENT_BUTTON` | Clic sur bouton assistant ou commande de test | Voyant d’écoute; autorisation micro seulement au besoin (`agent.listening`) |
| B02 | `agent.intent` | `ASSISTANT_INDICATOR` | Intention vocale ou bouton de simulation | Intention catégorisée: locate/explain/repeat/stop/route (`agent.intent.resolved`) |
| B03 | `agent.respond` | `ASSISTANT_INDICATOR` | Intention reconnue ou événement de route | Réponse courte; texte facultatif, TTS si disponible (`agent.speaking`) |
| B04 | `agent.interrupt` | `AGENT_BUTTON` | Utilisateur dit stop, répète ou pourquoi, ou clique | Arrêt de la réponse, nouvelle explication ou répétition (`agent.interrupted`) |
| C01 | `led.locate` | `LED_LEFT LED_CENTER LED_RIGHT` | Événement lié à une direction | Seul le segment spatial concerné s’illumine (`led.segment.active`) |
| C02 | `led.level` | `WINDSHIELD` | Événement de niveau information/vigilance/urgence | Couleur, motif et luminosité adaptés; code expérimental (`led.level.changed`) |
| C03 | `led.escalate` | `WINDSHIELD` | Niveau de risque augmente ou diminue | Fondu progressif sans clignotement agressif (`led.transition`) |
| C04 | `led.clear` | `WINDSHIELD` | Le risque disparaît ou le scénario finit | Extinction progressive et retour à l’état neutre (`led.cleared`) |
| D01 | `urban.approach` | `INTERSECTION` | Lancement scène carrefour | Décor animé, véhicule virtuel avance lentement puis s’arrête (`environment.moving`) |
| D02 | `urban.cyclist` | `CYCLIST` | Le cycliste devient visible ou rejoint la trajectoire | Cycliste animé depuis la droite et position mise à jour (`risk.cyclist`) |
| D03 | `urban.occlusion` | `PARKED_VEHICLE` | Activation de l’obstacle | Obstacle masque partiellement le cycliste, sans supprimer son animation (`visibility.reduced`) |
| D04 | `driver.intention` | `STEERING_WHEEL` | Sélection tourner/attendre/ralentir (pas contrôle réel) | Réévaluation simulée du conflit, jamais braquage automatique par IA (`driver.action.selected`) |
| E01 | `hud.navigation` | `HUD_NAVIGATION` | Prochain virage ou route alternative | Flèche + distance, ancrées au pare-brise, cachables (`hud.updated`) |
| E02 | `audio.directional` | `AUDIO_EMITTER_LEFT AUDIO_EMITTER_RIGHT` | Niveau d’alerte et préférence son actifs | Signal bref spatialisé, limite de répétition (`audio.played`) |
| E03 | `haptic.pulse` | `CONTROLLER_LEFT CONTROLLER_RIGHT` | Signal pertinent et manette compatible | Vibration contrôleur optionnelle; simulation visuelle sinon (`haptic.sent`) |
| F01 | `profile.assistance` | `PROFILE_PANEL` | Choix discret/standard/explicatif | Quantité d’explications et moments de sollicitations ajustés (`profile.mode.changed`) |
| F02 | `profile.channels` | `PROFILE_PANEL` | Bascule voix/son/HUD/haptique | Canaux activés/désactivés sans masquer l’alerte visuelle essentielle (`profile.channels.changed`) |
| F03 | `profile.compare` | `PROFILE_PANEL` | Passage du profil A au profil B | Scénario rejouable, différences de présentation uniquement (`profile.changed`) |
| G01 | `agent.suggestion` | `AGENT_BUTTON` | L’agent propose un détour ou une aide | Accepter, ignorer ou contester; aucune manœuvre sans usager (`suggestion.resolved`) |
| G02 | `route.preference` | `HUD_NAVIGATION` | Choix d’un itinéraire calme ou familier | Proposition affichée avec conséquences; changement seulement après confirmation (`route.option.selected`) |
| H01 | `driver.gaze` | `DRIVER_RIG` | Position de tête 3D si utilisateur y consent | Prototype de regard estimé; ne pas prétendre diagnostiquer l’attention (`attention.proxy.changed`) |
| H02 | `scenario.reset` | `SCENARIO_CONTROLLER` | Bouton rejouer ou réinitialiser | Véhicule, cycliste, LED et interface reviennent aux états initiaux (`scenario.reset`) |
| H03 | `test.capture` | `TEST_LOGGER` | Chaque événement significatif | Horodatage relatif, scène, profil, entrée, sortie, temps de réponse (`test.event`) |

## Parcours à programmer

### S1 — Michel retrouve les antibrouillards
1. L'utilisateur entre dans le cockpit, active l'agent (bouton ou commande simulée).
2. Il demande « Où sont les antibrouillards ? » ; l'intention `locate_fog_lights` est reconnue.
3. L'agent répond brièvement et active `control.highlight` sur le bouton précis.
4. L'utilisateur sélectionne le bouton ; celui-ci s'enfonce et son témoin s'allume.
5. Le halo s'éteint ; l'agent ne fait pas l'action à sa place.

### S2 — Françoise au carrefour
1. La scène avance vers une intersection urbaine, partiellement masquée à droite.
2. Un cycliste arrive de la droite ; le conflit simulé dépend de la manœuvre sélectionnée.
3. LED droite au niveau vigilance ; un message court peut expliquer l'alerte sur demande.
4. Si la manœuvre est maintenue malgré l'approche du cycliste, l'état urgent peut être déclenché.
5. Si l'utilisateur attend, le cycliste passe puis la LED s'éteint.
6. L'agent ne braque ni ne freine le véhicule à la place de l'utilisateur.

### S3 — Préférences d'assistance
Même scène S2 rejouée avec `discreet`, puis `explanatory`. Ne changer ni trajectoires ni vitesse du cycliste : seules les modalités d'information changent, pour isoler l'effet UX.

## Variables et arbitrages UX

- **LED** : segment (`left`, `center`, `right`), niveau (`info`, `vigilance`, `urgent`), durée, intensité, motif, transition. Les couleurs du JSON sont uniquement des exemples. Ajouter une autre différence que la couleur (motif, intensité) et éviter les flashs agressifs.
- **Voix** : intention reconnue et TTS, avec fallback clic/clavier ; prise de micro facultative et explicite.
- **HUD** : indicateur de la prochaine manœuvre et distance, ancré au pare-brise, basculable pour tester la surcharge.
- **Haptique** : impulsion uniquement si contrôleur compatible ; sinon remplacer par un témoin de simulation. Une manette VR n'équivaut pas à un véritable volant haptique.
- **Profil** : préférences explicites stockées localement pour la séance ; pas d'inférence automatique des pathologies ou des capacités.
- **Surveillance** : la direction de la tête peut servir de variable expérimentale consentie ; ne pas appeler cela une détection de fatigue ni une mesure fiable de l'attention.

## Critères d'acceptation avant les tests

1. Chaque objet interactif fonctionne au clic et au raycaster XR.
2. Chaque interaction a une possibilité de quitter, annuler ou rejouer.
3. Les commandes physiques ne s'activent jamais simplement parce que le pointeur les survole.
4. Une demande inconnue obtient une réponse neutre sans déclencher de mauvaise commande.
5. Une LED correspond exactement à la zone du conflit simulé et s'efface ensuite.
6. Deux alertes concurrentes sont hiérarchisées, pas superposées.
7. La voiture n'entreprend pas de manœuvre automatique dans ce prototype.
8. Les options sans support matériel (micro, contrôleur haptique, casque) ont un fallback.
9. Le journal de test conserve les temps de réaction et choix utilisateur, sans capter inutilement des données personnelles.
10. Les signaux restent lisibles en VR, sans occulter la route.

## Ordre de codage

1. Scène statique et caméra assise + raycaster.
2. Bouton physique + guidage lumineux, boucle de dialogue simulée.
3. Bande LED directionnelle avec niveaux et extinction.
4. Animation du carrefour, cycliste et obstacle ; scénario de conflit.
5. HUD, son directionnel, haptique et réglages.
6. Test logger, presets de profils, replays et tests utilisateurs.

**Documentation officielle :** https://aframe.io/docs/1.8.0/introduction/interactions-and-controllers.html · https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API
