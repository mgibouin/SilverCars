# Catalogue des 47 interactions WebXR

Ce catalogue transcrit `data/interactions.json` en tableau. **P0** = nécessaire au MVP ; **P1** = utile à la première étude ; **P2** = expérimental. Les interactions de la précédente spécification ont conservé leurs identifiants.

**Légende :** `source_earlier_spec` = premier cahier ; `addition_proposee_pour_prototypage` = complément afin de rendre la scène testable.

## A — Habitacle et gestes physiques

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| A01 | P0 | driver.enter | DRIVER_RIG | Un mouvement de tête tourne la vue; aucun déplacement automatique |
| A02 | P0 | control.hover | PHYSICAL_CONTROLS | Contour de focus, libellé discret; rien ne s’active au survol |
| A03 | P0 | control.press | FOG_LIGHT_BUTTON | Bouton enfoncé, témoin allumé ou éteint, confirmation courte |
| A04 | P0 | control.locate | FOG_LIGHT_BUTTON | Halo doux sur bouton cible; s’éteint à l’action ou après délai |
| A05 | P0 | camera.recenter | CAMERA_DRIVER | Position de vue modifiée sans effet sur la simulation |
| A06 | P0 | control.focus.accessible | PHYSICAL_CONTROLS | Commande atteignable sans viser un mesh minuscule |

## B — Agent et conversation

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| B01 | P0 | agent.activate | AGENT_BUTTON | Voyant d’écoute; autorisation micro seulement au besoin |
| B02 | P0 | agent.intent | ASSISTANT_INDICATOR | Intention catégorisée: locate/explain/repeat/stop/route |
| B03 | P0 | agent.respond | ASSISTANT_INDICATOR | Réponse courte; texte facultatif, TTS si disponible |
| B04 | P0 | agent.interrupt | AGENT_BUTTON | Arrêt de la réponse, nouvelle explication ou répétition |
| B05 | P1 | agent.explain | ASSISTANT_INDICATOR | Explication liée à la manœuvre et à l’événement détecté |
| B06 | P0 | agent.clarify | ASSISTANT_INDICATOR | Clarification / liste de commandes sans action automatique |

## C — Bande LED et priorités

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| C01 | P0 | led.locate | LED_LEFT / LED_CENTER / LED_RIGHT | Seul le segment spatial concerné s’illumine |
| C02 | P0 | led.level | WINDSHIELD | Couleur, motif et luminosité adaptés; code expérimental |
| C03 | P0 | led.escalate | WINDSHIELD | Fondu progressif sans clignotement agressif |
| C04 | P0 | led.clear | WINDSHIELD | Extinction progressive et retour à l’état neutre |
| C05 | P1 | alert.prioritize | ALERT_CONTROLLER | Affichage du risque principal et file des secondaires |
| C06 | P0 | led.accessiblePattern | LED_LEFT / LED_CENTER / LED_RIGHT | Différence de largeur/rythme, pas couleur uniquement |

## D — Route et perception simulée

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| D01 | P0 | urban.approach | INTERSECTION | Décor animé, véhicule virtuel avance lentement puis s’arrête |
| D02 | P0 | urban.cyclist | CYCLIST | Cycliste animé depuis la droite et position mise à jour |
| D03 | P0 | urban.occlusion | PARKED_VEHICLE | Obstacle masque partiellement le cycliste, sans supprimer son animation |
| D04 | P0 | driver.intention | STEERING_WHEEL | Réévaluation simulée du conflit, jamais braquage automatique par IA |
| D05 | P0 | perception.update | PERCEPTION_SIMULATOR | Agent ne connaît pas la position du vélo avant cet événement |
| D06 | P0 | risk.evaluate | RISK_ENGINE | Conflit lié à la trajectoire, pas simple présence vélo |
| D07 | P0 | driver.wait | STEERING_WHEEL | Véhicule virtuel temporise, cycliste passe puis LED s’éteint |
| D08 | P0 | driver.proceed | STEERING_WHEEL | Alerte réévaluée ; scène figée avant collision |

## E — Multimodalité et HUD

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| E01 | P1 | hud.navigation | HUD_NAVIGATION | Flèche + distance, ancrées au pare-brise, cachables |
| E02 | P1 | audio.directional | AUDIO_EMITTER_LEFT / AUDIO_EMITTER_RIGHT | Signal bref spatialisé, limite de répétition |
| E03 | P2 | haptic.pulse | CONTROLLER_LEFT / CONTROLLER_RIGHT | Vibration contrôleur optionnelle; simulation visuelle sinon |
| E04 | P1 | caption.toggle | CAPTION_PANEL | Copie textuelle du message vocal disponible |
| E05 | P1 | hud.toggle | HUD_NAVIGATION | La route reste dégagée ; aucun risque masqué |

## F — Préférences et adaptation

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| F01 | P1 | profile.assistance | PROFILE_PANEL | Quantité d’explications et moments de sollicitations ajustés |
| F02 | P1 | profile.channels | PROFILE_PANEL | Canaux activés/désactivés sans masquer l’alerte visuelle essentielle |
| F03 | P1 | profile.compare | PROFILE_PANEL | Scénario rejouable, différences de présentation uniquement |
| F04 | P1 | profile.readability | USER_PROFILE | Affichage agrandi ou contrasté, sans inférence médicale |
| F05 | P2 | profile.remember | USER_PROFILE | Option réutilisable et supprimable, stockage local |

## G — Initiative et contrôle

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| G01 | P1 | agent.suggestion | AGENT_BUTTON | Accepter, ignorer ou contester; aucune manœuvre sans usager |
| G02 | P1 | route.preference | HUD_NAVIGATION | Proposition affichée avec conséquences; changement seulement après confirmation |
| G03 | P1 | suggestion.resolve | AGENT_CONTROLLER | Changement de route virtuelle seulement après validation |
| G04 | P0 | agent.boundary | AGENT_CONTROLLER | Refus explicite de braquer/freiner ; choix laissé au conducteur |

## H — Recherche et outils expérimentateur

| ID | Priorité | Input / Événement | Objet 3D | Réaction observable |
|---|---|---|---|---|
| H01 | P2 | driver.gaze | DRIVER_RIG | Prototype de regard estimé; ne pas prétendre diagnostiquer l’attention |
| H02 | P0 | scenario.reset | SCENARIO_CONTROLLER | Véhicule, cycliste, LED et interface reviennent aux états initiaux |
| H03 | P0 | test.capture | TEST_LOGGER | Horodatage relatif, scène, profil, entrée, sortie, temps de réponse |
| H04 | P0 | experiment.pause | EXPERIMENTER_PANEL | Positions et alertes figées ; reprise contrôlée |
| H05 | P1 | experiment.replay | EXPERIMENTER_PANEL | Scène déterministe, mêmes risques et timings de base |
| H06 | P1 | experiment.export | TEST_LOGGER | JSON/CSV anonymisé, export explicite |
| H07 | P2 | experiment.forceDetection | EXPERIMENTER_PANEL | Override identifié comme simulation et tracé dans logs |

