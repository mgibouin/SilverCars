---
title: "COCKPIT INTUITIF"
subtitle: "Dossier maître — conception & développement du prototype WebXR"
author: "Futures of Mobility · Stellantis Open Lab × L’École de design Nantes Atlantique · Groupe 1"
date: "8 décembre 2026 · Version 1.0 de travail"
lang: fr-FR
---

> **DOCUMENT DE RÉFÉRENCE POUR CLAUDE ET L’ÉQUIPE**  
> **Statut :** prototype de recherche UX post-2030, **pas** dispositif de sécurité homologué, ni IA de conduite opérationnelle. Le titre « Cockpit intuitif » est **provisoire** et éditable. Le code du sous-dossier `prototype-starter/` est un point de départ, pas une livraison finale complète.

# 01 — La vision du projet

## La promesse en une phrase

**Une IA qui perçoit, s’adapte et guide sans prendre la main.**

Un cockpit d’inspiration familière traduit les situations de circulation et les demandes du conducteur en **repères simples, localisés et multimodaux**. Il réduit les efforts nécessaires pour trouver une fonction ou interpréter une situation complexe, sans remplacer le jugement ni l’action humaine.

### Contexte et contraintes

- **Partenaire :** Stellantis Open Lab ; **formation :** Master Digital Design Lab, École de design Nantes Atlantique ; **groupe :** Marika, Ingrid, Savannah, Elias.
- **Cadre prospectif :** mobilité post-2030, **seniors autonomes**, trajets urbains quotidiens, dans un environnement parfois complexe.
- **Axe de recherche retenu :** acceptabilité de l’IA, confiance/méfiance, compréhension, choix des modalités, partage de l’initiative et maintien de l’autonomie.
- **Personas de référence — âges fixés :** Marc **55 ans**, Françoise **62 ans**, Michel **72 ans**. Un âge n’est **jamais** un diagnostic ni une règle de réglage automatique.
- **Concept issu de deux pistes :** « Cockpit naturel » (repères familiers, accès direct aux commandes, voix facultative) + « Vision augmentée » (anticipation contextualisée, LED directionnelle, signaux multimodaux).
- **Direction artistique :** reprendre l’esprit de la planche Figma (fond clair, typographie sobre, bleu profond) et examiner des références de cockpit d’époque, **sans décréter une esthétique rétro comme solution validée**.

### Sources et degré de certitude

| Marquage | Interprétation | Exemple |
|---|---|---|
| **[CADRAGE]** | Présent sur la dernière planche Figma / note de cadrage | LED près du pare-brise, commande localisée par la lumière, conducteur décisionnaire |
| **[JURY]** | Recommandation du jury à mettre à l'épreuve | Ne pas tout verbaliser ; montrer la mise en œuvre du visuel et de l’haptique |
| **[HYPOTHÈSE UX]** | Décision expérimentale que l’équipe doit tester | Trois teintes verte/ambre/rouge ; mode « discret » |
| **[TECHNIQUE PROPOSÉE]** | Architecture de travail, non imposée par Stellantis | A-Frame, Blender, GLB, moteur d’événements |

**Important :** on ne promet ni captation réelle à 360°, ni détection de pathologies, ni contrôle autonome de la voiture. Ces capacités sont **mises en scène** par des événements et des données simulées.

# 02 — Ce que le jury attend et comment on y répond

Le document d’évaluation de phase 2 (7 décembre, fichier source du dossier) indique **75/100, soit 15/20**. Les recommandations utiles au prototype :

1. **Fusionner les concepts :** l’accès aux commandes est intégré à une assistance contextuelle plus générale — **réponse :** même agent, même logique de dialogue, deux familles de situations.
2. **Ne pas présumer du rapport des seniors à la voix :** **réponse :** demander une commande par bouton/texte/voix simulée ; toujours garder un accès physique et le droit d’interrompre.
3. **Montrer réellement les retours du véhicule :** **réponse :** position des LED, niveau, animation, extinction, messages, son/haptique explicités dans des états testables.
4. **Privilégier un accompagnement ponctuel :** **réponse :** l’agent reste silencieux si l’information n’aide pas la manœuvre ; une alerte répond à un **conflit de trajectoire**, pas simplement à la présence d’un vélo.
5. **Penser à la personne dans la durée :** **réponse :** préférences de présentation explicites et réversibles ; adaptation simulée, jamais diagnostic ou inférence médicale.
6. **Interroger les références de simulation automobile :** elles peuvent inspirer la hiérarchie des signaux, **pas** être copiées telles quelles auprès de seniors.
7. **Documenter les illustrations :** un relevé de provenance, une liste d’assets originaux/tiers, et une citation sur le poster final.

## Critères de réussite de la démonstration

**Après trois minutes de démo**, un observateur doit pouvoir expliquer :

- Où l’IA intervient, où elle n’intervient **pas**, et qui prend les décisions.
- Comment une demande trouve une commande physique sans obliger à naviguer dans des menus.
- Pourquoi une LED s’allume à **droite** (ou ailleurs) et pourquoi son **niveau** change.
- Comment le conducteur obtient plus ou moins d’explications et comment il peut refuser une suggestion.
- Ce qui est *simulé* et ce qui relève d’une fonctionnalité réellement codée dans le prototype.

# 03 — Périmètre du MVP et livrables

## Niveaux de priorité

| Niveau | Définition | Contenu |
|---|---|---|
| **P0 — MVP démontrable** | Obligatoire avant d’ajouter des détails esthétiques | Cockpit 3D assis, clavier/souris + raycast XR, antibrouillards interactifs, agent simulé avec bouton, bande LED localisée à trois niveaux, carrefour + cycliste, attente/maintien/annulation, reset, journal des événements |
| **P1 — Réalisme d’usage** | Compléter après stabilisation du P0 | Explication « Pourquoi ? », voix synthétique facultative, son spatialisé, HUD GPS, préférences « discret/standard/explicatif », proposition d’itinéraire familier/calme, alternatives d’entrée |
| **P2 — Explorations** | À prototyper pour apprendre, pas pour alourdir le MVP | Reconnaissance vocale via navigateur, vibration sur contrôleur compatible, métaphore historique alternative, adaptation de profil entre « trajets », regard/tête expérimentaux consentis, double risque/charge cognitive |

## Livrables tangibles

- **Démonstrateur WebXR navigateur** avec mode 3D ordinateur, puis casque si matériel disponible.
- **Deux scénarios principaux** finis : recherche d’un bouton (S1) et cycliste à une intersection (S2).
- **Scénarios d’exploration** : itinéraire familier (S3), variation d’assistance (S4), gestion des imprévus (S5), transparence des limites (S6).
- **Panneau d’expérimentation** indépendant des interactions conducteurs : déclencher, interrompre, rejouer, changer une variable, exporter les traces.
- **Fichier de données** des scénarios, des interactions et des objets ; journal exportable **sans données personnelles**.
- **Protocole UX** et grille d’observation, tests en mode fixe et progression immersive prudente.

# 04 — Parcours narratif conseillé pour la démonstration

**Durée cible 5–7 minutes** pour une visite commentée, avec possibilité de lancer séparément chaque scène.

| Temps indicatif | Moment | Ce que l’on montre |
|---|---|---|
| 0:00–0:40 | Installation | Cockpit familier, bouton de l’agent, choisir l’intensité d’assistance |
| 0:40–1:50 | S1 : commande oubliée | Michel ne sait pas où se trouve l’antibrouillard ; l’agent guide le geste sans le faire |
| 1:50–3:30 | S2 : conflit de trajectoire | Approche du carrefour, vélo à droite, LED droite, attente puis libération |
| 3:30–4:20 | Explicabilité | « Pourquoi m’as-tu alerté ? » ; l’agent relie son information à la manœuvre |
| 4:20–5:20 | Préférences | Même scène avec un mode plus ou moins verbal, sans modifier la gravité réelle du risque |
| 5:20–6:20 | S3 : choix de trajet | Proposition de détour calme, acceptée ou refusée par le conducteur |
| 6:20–7:00 | Bilan | Journal comparatif et questions utilisateurs ; aucune prétention à une IA réelle |

**Règle UX :** le conducteur n’a pas à apprendre un nouveau « langage IA » pour utiliser l’aide. La présentation de l’agent se limite à une action testable (« Appuyez ici si vous cherchez une commande »), pas à un tutoriel technique.

# 05 — Scénarios d’usage complets

> Les scénarios S1 et S2 viennent des deux concepts et de la planche finale ; les variantes S3–S6 sont des **propositions de prototypage et de recherche**, compatibles avec le concept, et non des choix déjà validés par le partenaire.

## S0 — Prise en main : « Je garde la main » (Marc, 55 ans ; scénario court)

**Contexte :** Marc découvre la voiture à l’arrêt. **Besoin :** comprendre le rôle de l’IA avant de l’utiliser. **État initial :** `READY`, scène statique, aucune alerte.

1. Il observe le volant, les vrais boutons et l’indicateur de l’agent ; un libellé discret indique que l’assistance est **facultative**.
2. Il choisit le mode *standard* ou laisse le défaut ; les modes de présentation ne doivent pas changer les événements routiers sous-jacents.
3. Il clique une fois sur « Tester la localisation » ; un exemple de halo s’allume **sur une commande**, puis s’éteint.
4. Il clique « Continuer ». Le panneau d’aide se replie ; aucun guide permanent n’occulte la route.

**Branche :** Marc refuse la voix → parcours identique via les boutons. **Fin :** `READY`. **Mesures :** comprend-il « l’agent me guide, je décide » ? Trouve-t-il l’entrée de l’assistance ?

## S1 — Michel, 72 ans : retrouver les antibrouillards

**Déclencheur :** Michel est assis dans un véhicule qu’il connaît peu. Il cherche la commande des antibrouillards. Ce cas se joue idéalement **véhicule à l’arrêt**, car chercher une commande en roulant serait un mauvais usage à encourager.

| Étape | Action et contexte | Réaction de l’IA | Interface 3D / événement | Critère |
|---|---|---|---|---|
| 1 | Michel cherche sur le tableau de bord sans trouver | Agent silencieux : pas d’initiative intrusive | `scenario.start(S1)` | Le bouton reste découvrable |
| 2 | Il appuie sur le bouton d’aide (ou sur la commande simulée de voix) | « Que souhaitez-vous retrouver ? » | `agent.activate` → `LISTENING` | Clic, clavier ou contrôleur XR |
| 3 | « Où sont les antibrouillards ? » | L’intention `locate.fogLights` est identifiée dans un catalogue de commandes | `agent.intent.resolved` | Aucune action sur le véhicule |
| 4 | Il attend une indication | « Le bouton est à gauche du volant. Je vous le montre. » | `agent.respond` + `control.highlight(FogLights)` | Réponse brève et repère spatial précis |
| 5A | Michel clique lui-même sur le bouton éclairé | Activation visuelle simulée, puis halo éteint | `control.press` → `control.toggled` → `control.highlight.clear` | Succès ; autonomie du geste |
| 5B | Michel demande « Répète » ou « Pourquoi ? » | Reformule sans inventer | `agent.repeat` / `agent.explain` | Pas de surcharge |
| 5C | Michel dit « Stop » ou ferme le panneau | Annulation du guide ; état neutre | `agent.cancel` | Réversibilité |
| 6 | Fin du scénario | « Vous avez trouvé la commande. » (si voix autorisée) | `scenario.complete` | Journaliser temps et erreurs |

**Cas limites :** commande inexistante → l’agent indique « Cette fonction n’est pas disponible dans cette configuration », sans allumer un bouton arbitraire ; demande mal comprise → demande de clarification et accès au catalogue ; appui accidentel → bouton reversible. **Comparaison UX :** voix + halo versus halo sans voix ; taux de localisation et temps, non seulement satisfaction déclarée.

## S2 — Françoise, 62 ans : carrefour avec cycliste arrivant à droite

**Contexte :** trajet urbain connu ; elle prévoit de tourner à droite à un carrefour dont la visibilité est réduite par un véhicule stationné. **Besoin :** anticiper un conflit de trajectoire **lié à la manœuvre**, sans annonce de tous les éléments de circulation.

**Point de crédibilité essentiel :** les capteurs ne « voient » pas à travers un obstacle. Dans la simulation, le **moteur du scénario** connaît la trajectoire totale du cycliste, mais **l’agent** ne reçoit la détection que lorsque le cycliste devient perceptible par un capteur simulé. Distinguer `groundTruth` de `perception` dans le code.

| Étape | Action et contexte | État du risque | Réaction visible / sonore | Événement |
|---|---|---|---|---|
| 1 | Françoise approche lentement ; prévoit tourner à droite | `NONE` | Cockpit calme, LED éteinte ; GPS « tourner à droite » optionnel | `scenario.start(S2)` |
| 2 | Une voiture stationnée masque partiellement le trottoir / piste | `UNCERTAIN` | **Pas** d’affirmation de détection ; au besoin seulement, message de vigilance contextuel si un autre signal le justifie | `visibility.occluded` |
| 3 | Le cycliste émerge dans le champ des capteurs simulés | `INFO` si pas de conflit encore ; `VIGILANCE` si trajectoires se croisent | LED **droite**, signal discret avec forme identifiable | `perception.cyclist.detected` |
| 4 | Françoise confirme vouloir tourner alors que la trajectoire se croise | `VIGILANCE` ou `URGENT` selon configuration d’essai, **jamais seulement en raison du vélo** | Niveau LED augmente ; brève indication complémentaire si utile | `driver.intention.turnRight`, `risk.updated` |
| 5A | Françoise choisit « attendre » | `RESOLVING` | LED de vigilance, cycliste passe puis disparition progressive | `driver.action.wait` |
| 5B | Elle maintient sa décision de tourner trop tôt | `URGENT` expérimental | Alerte plus saillante, sans freinage automatique ; l’animation met en pause **avant** un accident | `driver.action.proceed`, `risk.updated` |
| 5C | Elle demande « Pourquoi ? » | inchangé | « Un cycliste arrive de la droite sur votre trajectoire. » | `agent.explain` |
| 6 | Cycliste hors de la zone de conflit | `NONE` | Extinction du segment, reprise de scène par confirmation | `risk.cleared`, `scenario.complete` |

**Hypothèses à tester :** (a) le point lumineux indique-t-il immédiatement **où regarder** ? (b) quelle durée est compréhensible ? (c) LED seule ou LED + signal sonore/haptique ? (d) le fait de conserver la main réduit-il le sentiment de méfiance ?

**Échec acceptable :** si la détection simulée ne se produit pas, ne pas afficher l’alerte « cycliste identifié ». Le panneau expérimentateur permet de forcer cette condition pour tester un comportement de panne, sans masquer le fait qu’il s’agit d’une simulation.

## S3 — Françoise : choisir un trajet plus calme (extension P1)

**Contexte :** sur un trajet de quartier habituel, une alternative plus rapide traverse une intersection complexe. **Besoin :** préserver ses préférences plutôt que chercher systématiquement l’optimum de vitesse.

1. Avant le départ (ou à un arrêt), le GPS présente « Trajet habituel : 18 min / Alternative : 15 min, carrefour plus dense » : **valeurs fictives**, affichées comme telles dans les données.
2. L’agent propose une option en une phrase, sans modifier la destination ni l’itinéraire spontanément.
3. Choix « Garder mon trajet », « Voir l’alternative », « Pourquoi ? ».
4. L’IA valide le choix et l’applique **uniquement à la route virtuelle**.
5. Sur le trajet suivant, une préférence explicitement sauvegardée peut être reproposée, pas imposée.

**Test :** le système respecte-t-il la décision sans présenter le trajet calme comme un déficit de compétence ? **Interdiction de formulation :** « Vous êtes trop âgé pour ce carrefour. »

## S4 — Même situation, deux modes d’assistance (test comparatif P1)

Rejouer **exactement** la scène S2 deux fois, en ne changeant que la **présentation** :

- **Mode discret :** LED directionnelle non agressive ; voix seulement sur sollicitation ; signaux essentiels non supprimés.
- **Mode explicatif :** même LED et même calendrier d’événements ; courte explication contextuelle supplémentaire, affichable ou audible selon choix.
- **Mode standard** (troisième condition facultative) : position intermédiaire.

**Règles expérimentales :** mêmes trajectoires, même visibilité, même temps disponible, même gravité, même possibilité d’agir ; ordre des modes contrebalancé entre participants si possible. Mesurer compréhension, temps de détection, sentiment de maîtrise, charge mentale et confiance adaptée.

## S5 — Cas inattendu : commande inconnue / alertes concurrentes (P1–P2)

**Variante A :** demande vocale non reconnue → proposer 2 interprétations ou « Je n’ai pas compris, vous pouvez sélectionner la commande sur l’écran ». Aucune action automatique.

**Variante B :** deux événements simulés presque simultanés (vélo à droite + obstacle à gauche). Le gestionnaire d’alertes doit afficher **un événement principal par degré de priorité**, et éventuellement un secondaire différé, plutôt qu’une mosaïque de messages. Une alerte urgente peut interrompre une réponse non urgente ; l’état d’écoute est restauré après résolution si pertinent.

**Variante C :** perte de support vocal ou matériel haptique → les actions restent possibles au clavier/souris ou contrôleur, sans feindre que l’interface utilise une fonction indisponible.

## S6 — L’aide évolue au fil des trajets (recherche P2, pas mesure médicale)

**Contexte :** Michel exprime, sur plusieurs visites fictives, vouloir des instructions plus explicites ou une taille d’affichage plus importante. **Objectif :** tester une relation durable et non une détection automatique du vieillissement.

1. Avant le scénario, Michel choisit « explications plus détaillées » ou « taille du texte augmentée ».
2. Le test stocke uniquement cette **préférence explicite**, localement et de façon réversible.
3. Une visite simulée plus tard, l’agent **propose** de réutiliser cette préférence et affiche la possibilité de la modifier.
4. L’utilisateur peut refuser, effacer son profil ou revenir au mode standard.

**Ne pas coder :** diagnostic de trouble visuel, inférence cognitive, score d’aptitude, collecte biométrique automatique ou apprentissage opaque. La notion « détecter une évolution » du concept demeure une **hypothèse prospective**.

# 06 — Grammaire visuelle et multimodale

## Bande LED au pare-brise : un composant spatial, pas une décoration

La bande est ancrée **dans le cockpit** à proximité de la base du pare-brise (pas collée à l’écran du casque) et divisée en **trois régions logiques** : gauche / centre / droite. Le segment correspond à la direction de l’événement **par rapport au véhicule**. Le niveau traduit le degré d’information/risque ; l’équipe devra tester les couleurs exactes.

| Niveau de test | Palette temporaire (non validée) | Forme / rythme supplémentaires | Quand ? |
|---|---|---|---|
| `INFO` | turquoise `#35B9A6` | halo fin stable | Élément pertinent mais pas de conflit établi |
| `VIGILANCE` | ambre `#EEAF44` | halo plus large, transition lente | Conflit de trajectoire possible |
| `URGENT` | rouge-orangé `#DF6359` | segment plus marqué + message bref | Conflit imminent dans **le scénario simulé** |

**La couleur seule ne suffit pas** : distinguer aussi largeur, motif, durée et éventuellement étiquette. Ne pas utiliser de stroboscope. Les durées, seuils et intensités sont des **paramètres de test**, pas des valeurs de sécurité certifiées.

**Précédence :** urgence > vigilance > information. Un seul risque principal à la fois. Si deux risques coexistent, conserver une file d’attente d’événements secondaires, sauf si l’essai teste explicitement la concurrence. La configuration du conducteur n'a pas le droit de masquer une alerte essentielle dans le modèle de recherche.

## Voix et langage

- **Entrée :** bouton d’activation + phrases reconnues **par dictionnaire d’intentions** ; clavier/souris et touches de scénarios comme secours. Reconnaissance naturelle réelle **facultative** si navigateur compatible.
- **Sortie :** phrases courtes ; possibilité de lire sous forme de sous-titres ou sur écran à l’arrêt ; réponse vocale désactivable.
- **Style :** calme, factuel, non infantilisant, sans promesse de sûreté absolue.
- **Exemples :** « Le bouton des antibrouillards se trouve à gauche du volant. Je vous l’indique. » / « Un cycliste arrive de la droite sur votre trajectoire. » / « Je n’ai pas compris. Voulez-vous voir les commandes disponibles ? »
- **Annulation :** « Arrête », bouton d’arrêt ou touche Échap ; priorité à la situation urbaine si un événement urgent se produit.

## HUD / son / haptique

- **HUD** : une seule prochaine manœuvre, direction + distance fictive ; positionnée en bas du pare-brise, sans masquer un cycliste ; basculable pour étudier utilité versus surcharge.
- **Son spatialisé** : orientation correspondant à la zone du conflit ; ne pas répéter en boucle. Un son ne doit jamais constituer l’unique retour.
- **Haptique** : à **tester**. La vibration d’une manette VR n’est pas équivalente à celle d’un volant réel. Si indisponible, afficher « simulation haptique » dans la console expérimentateur, **pas** mentir au participant.
- **Repères rétro / métaphore** : uniquement une variation stylistique. Préserver la compréhension des libellés, taille et localisation. Tester avec et sans référence historique.

# 07 — États de l’agent, initiative et contrôle

**États de l’agent** : `SILENT → LISTENING → INTERPRETING → RESPONDING → WAITING_USER → SILENT`, avec `CANCELLED` et `ERROR` accessibles. Un événement urgent interrompt `RESPONDING` et se termine par un retour calme.

**États du scénario** : `IDLE → ONBOARDING → READY → RUNNING → AWAITING_DRIVER → RESOLVED → REVIEW`, et `PAUSED`/`ERROR` si nécessaire.

**Règles non négociables du prototype :**

1. Le conducteur réalise les gestes. **Aucune** manœuvre de freinage, braquage, contournement, changement de route ou activation physique n’est prise par l’IA du prototype sans action volontaire de l'utilisateur.
2. L’agent ne prétend pas voir un danger masqué sans preuve de détection dans le scénario.
3. Une alerte concerne un risque pertinent pour la **manœuvre**, pas un inventaire exhaustif d’objets détectés.
4. Les sollicitations sont hiérarchisées, courtes, **interrompables**, et s’effacent lorsque l’événement est résolu.
5. Le profil utilisateur est basé sur des préférences **choisies**, jamais sur des inférences automatiques de santé ou d’âge.
6. Toutes les fonctions doivent pouvoir se déclencher **sans casque VR** pour les phases de développement, puis via contrôleurs ou pointeur dans un navigateur compatible WebXR.
7. L’environnement d’essai ne représente **aucune** capacité de conduite réellement disponible ou homologuée par Stellantis.

# 08 — Architecture de développement WebXR

## Stack de référence [TECHNIQUE PROPOSÉE]

- **A-Frame 1.8.0** (scène WebXR / interactions 3D), avec accès à Three.js lorsque nécessaire.
- **JavaScript ES modules**, code source séparé des contenus : `src/agent.js`, `src/led.js`, `src/scenarios.js`, `src/eventBus.js`, `src/logger.js`.
- **Blender → glTF 2.0 / `.glb`**, avec noms de meshes stables, format efficace pour l’import Web.
- **HTTP local** pour la 3D ordinateur, **HTTPS et appareil/navigateur compatibles** pour les sessions immersives ; tester les capacités et ne pas supposer que le casque existe.
- **Données JSON** versionnées : scènes, événements, profils, graphes de scénario. Le fichier `data/` du kit est la vérité fonctionnelle.

## Principe central : séparer la simulation de l'interface

```text
[Expérimentateur / commandes / clic 3D / micro facultatif]
                          │
                          ▼
                  INPUT ADAPTERS
                          │
                          ▼
               INTENT / EVENT BUS
                          │
             ┌────────────┼──────────────┐
             ▼            ▼              ▼
        SCENARIO       PERCEPTION      PREFERENCES
        (vérité)       (observé)       (explicites)
             └────────────┼──────────────┘
                          ▼
              AGENT / PRIORITY ENGINE
                          │
               ┌──────────┼─────────┐
               ▼          ▼         ▼
             LED        VOICE     HUD / SON
                          │
                          ▼
                   JOURNAL UX
```

**Erreur à éviter :** coder `si cycliste visible -> LED rouge`. Il faut d'abord regarder si le cycliste a été **perçu** par le capteur simulé, si la trajectoire du conducteur croise la sienne, puis la priorité de l’événement. Les seuils de danger sont des paramètres arbitraires de démonstration à expliciter.

### Contrat d’événement commun

```json
{
  "id": "evt-0042",
  "type": "risk.updated",
  "atMs": 12750,
  "scenarioId": "S2_INTERSECTION_CYCLIST",
  "source": "simulated-perception",
  "payload": {
    "riskId": "RISK_CYCLIST_RIGHT",
    "direction": "right",
    "severity": "vigilance",
    "confidence": "simulated",
    "reason": "trajectories_intersect"
  }
}
```

`atMs` est mesuré **depuis le début du scénario**, sans date absolue ni données personnelles. `source` distingue `user`, `researcher`, `simulation`, `simulated-perception` et `system`. La chaîne de réaction `risk.updated` → `led.set` → `led.rendered` doit pouvoir être vérifiée dans les traces.

### Ordre de calcul par frame / étape

1. Le joueur ou le panneau d’expérimentation déclenche l’étape.
2. Le simulateur met à jour la position du vélo, de l’obstacle et l’intention du conducteur (données simulées).
3. Le module de perception expose **uniquement** les objets considérés comme détectés à cette étape.
4. Le module de risque évalue la pertinence pour la manœuvre choisie et émet `risk.updated`.
5. Le gestionnaire de priorité décide quoi signaler et sélectionne les canaux permis par le profil.
6. Le système LED/voix/HUD/son/haptique exécute les réactions ; le journal garde événements et timings.
7. L’action utilisateur ou la fin de trajectoire déclenche `risk.cleared` et remet l'interface au calme.

### Résilience

- `SpeechRecognition` indisponible → bascule vers bouton « Simuler la demande ».
- Pas de `navigator.xr` ou session immersive non disponible → scène 3D sur ordinateur.
- Haptique indisponible → action enregistrée comme `unsupported`; **jamais** comme exécutée.
- Assets GLB absents → utiliser des primitives simples pendant le développement.
- Erreur de scénario → `PAUSED` + reset accessible + événement de diagnostic, **sans animation continue de circulation**.
- Réponse inconnue → demande de clarification, pas d'action présumée.

# 09 — Contrat 3D : inventaire et export Blender

## Conventions de scène

- Unité : **1 unité = 1 mètre**. Orientation A-Frame : `+Y` vers le haut, **avant de la voiture vers `-Z`**, `+X` à droite du conducteur. Toujours documenter tout changement d’origine.
- `DRIVER_RIG` à hauteur ajustable ; caméra à environ 1,55 m dans le prototype **(valeur de départ paramétrable, pas prescription ergonomique)**.
- Deux référentiels : **cockpit-local** (volant, boutons, LED, HUD, caméra) et **monde** (route, cycliste, véhicules, bâtiments).
- Aucune « main qui conduit seule » animée sans commande ; le volant peut afficher visuellement une intention saisie, mais l’IA ne braque pas.
- Tout objet interactif possède une **zone de clic invisible** plus généreuse que sa géométrie visible, stable sur écran et au contrôleur.

## Noms obligatoires

```text
COCKPIT_ROOT
  DRIVER_RIG
    CAMERA_DRIVER
    CONTROLLER_LEFT
    CONTROLLER_RIGHT
  STEERING_WHEEL
  DASHBOARD
  PHYSICAL_CONTROLS
    FOG_LIGHT_BUTTON
    HEADLIGHT_BUTTON
    CLIMATE_CONTROL
    AGENT_BUTTON
  FOG_LIGHT_HIGHLIGHT
  WINDSHIELD
    LED_LEFT
    LED_CENTER
    LED_RIGHT
    HUD_NAVIGATION
  ASSISTANT_INDICATOR
URBAN_ROOT
  ROAD
  INTERSECTION
  BUILDING_OCCLUDER
  PARKED_VEHICLE
  CYCLIST
  PEDESTRIAN_OPTIONAL
SYSTEMS
  SCENARIO_CONTROLLER
  ALERT_CONTROLLER
  AGENT_CONTROLLER
  USER_PROFILE
  EXPERIMENTER_PANEL
  TEST_LOGGER
```

**Export conseillé :** `cockpit_shell.glb`, `controls.glb`, `urban_intersection.glb`, `cyclist.glb`. Séparer les parties interactives et les décorations facilite la mise au point. Les noms doivent être vérifiés **après export**, car Blender peut modifier les suffixes et les hiérarchies.

## Visualisations de test obligatoires

- **Vue 1 :** cockpit complet, écran de l’agent et boutons accessibles.
- **Vue 2 :** zoom d'une commande réelle éclairée, sans ambiguïté sur l’endroit à cliquer.
- **Vue 3 :** LED droite à chaque niveau, avec cycliste visible **au bon endroit**.
- **Vue 4 :** LED éteinte quand l'événement est terminé.
- **Vue 5 :** HUD activé/désactivé pour comparer la charge visuelle.
- **Vue 6 :** même scène avec profils explicatif/discret ; montrer les différences uniquement sur les signaux.

**Sources des éléments visuels :** consignées dans `ASSETS_ET_DROITS.md`. Pour les objets créés par l’équipe, inscrire « modélisation originale ». Les références Figma et illustrations d'inspiration ne deviennent pas automatiquement des assets réutilisables.

# 10 — Catalogue fonctionnel et acceptance

Le catalogue **machine-readable** complet est dans `data/interactions.json`. Il reprend sans les effacer les **27 interactions** du premier cahier (A01…H03), puis ajoute des interactions nécessaires au protocole complet. L’identifiant est la clé primaire à utiliser dans les tickets et les tests ; aucune fonction ne doit être introduite sans ID.

| Groupe | Interactions couvertes | Fonction principale |
|---|---|---|
| `A` | posture, exploration, appui, halo, paramètres d’affichage | Manipuler le cockpit |
| `B` | activer, comprendre, répondre, interrompre, expliquer, clarifier | Dialoguer avec l'agent |
| `C` | segment LED, niveau, transition, extinction, priorisation | Visualiser un événement localisé |
| `D` | carrefour, vélo, obstacle, intention, perception / vérité du scénario | Simuler un conflit urbain |
| `E` | HUD, audio directionnel, haptique, sous-titres | Tester les canaux |
| `F` | modes, canaux, comparaison, taille/contraste, mémorisation explicite | S’adapter sans diagnostic |
| `G` | suggestion, route, validation/annulation | Préserver le contrôle |
| `H` | direction de tête facultative, reset, logs, pause, rejouer | Expérimenter et mesurer |

**Règle d’acceptation transverse :** chaque interaction possède au moins **un déclencheur sur ordinateur**, **une sortie visible**, **un état annulable ou une fin**, **un cas d’erreur** et **une preuve de test**.

## Liste des contrôles de test indispensables

- Bouton antibrouillard : pas d’activation au simple survol ; fonctionnement par clic/raycast ; halo disparu après l’appui.
- LED : direction cohérente, trois niveaux distincts sans dépendre uniquement de la couleur, extinction garantie, aucune transition agressive.
- Concurrence : priorité des alertes appliquée ; ne pas superposer deux messages qui ne peuvent pas être compris simultanément.
- Voix : commande inconnue, refus de micro et annulation gérés.
- Conduite : aucune action IA sur la trajectoire ; les intentions utilisateur sont simulées et horodatées.
- Accessibilité : assise, orientation réglable, sans commande exigeant de se lever ou marcher physiquement.
- Replay : mêmes paramètres → mêmes trajectoires et mêmes événements, sauf les choix explicites de la personne.
- Journal : aucun enregistrement audio/vidéo du participant sans consentement spécifique.

# 11 — Protocole d’évaluation UX

## Questions de recherche

1. Le repère lumineux aide-t-il à **localiser** une commande oubliée ?
2. L’alerte LED localisée est-elle comprise sans augmenter la **charge mentale** ?
3. Les participants comprennent-ils la **raison** d'une intervention et ses limites ?
4. Choisir le canal d’aide accroît-il le **sentiment de contrôle**, sans induire une confiance aveugle ?
5. L’esthétique familière aide-t-elle vraiment, ou ajoute-t-elle du décor inutile ?

## Déroulé proposé (15–25 min / personne)

- **Accueil et consentement :** expliquer simulation, droit d’arrêter à tout moment, aucun diagnostic de capacité.
- **Habituation à l’environnement :** scène statique ; ajustement caméra ; mode écran si gêne en casque.
- **Tâche 1 :** trouver la commande antibrouillard, sans puis avec aide selon plan contrebalancé.
- **Tâche 2 :** comprendre le signal à droite à l’approche du carrefour, puis dire ce qui a motivé l’alerte.
- **Tâche 3 :** choisir entre deux styles d'explication avec **même risque simulé**.
- **Débrief :** compréhension réelle, confiance justifiée, charge cognitive perçue, sentiment d'indépendance, tolérance sensorielle.

## Mesures et observations

| Mesure | Recueil conseillé | Attention méthodologique |
|---|---|---|
| Temps pour trouver la commande | `control.highlight` → `control.press` | Ne pas comparer des conditions où la position de départ diffère |
| Bonne interprétation de la LED | Question sans suggestion : « Qu’avez-vous compris ? » | Ne pas compter un simple « j’ai vu du rouge » comme compréhension du risque |
| Temps de décision | `risk.updated` → `driver.action` | En prototype guidé, ne pas prétendre mesurer un freinage réel |
| Interventions de l’agent | Log d’événements | Distinguer proposition et action exécutée |
| Confiance et contrôle perçus | Échelles courtes avant/après + verbatim | Une confiance plus forte n’est pas automatiquement un meilleur résultat |
| Gêne et surcharge | Autoévaluation, pauses et observations | Arrêter en cas de malaise, pas de tests routiers réels |

**Éthique :** éviter la segmentation essentialiste des seniors ; ne pas filmer, enregistrer la voix ni déduire une condition médicale par défaut. Si l’équipe décide de conserver des réponses nominatives, créer un protocole de consentement et de stockage distinct.

# 12 — Découpage de développement et définition de « terminé »

## Itération 0 — Le squelette qui fonctionne

- Scène A-Frame et caméra assise ; clic d’un bouton ; panneau expérimentateur ; reset ; log événementiel.
- **Définition de terminé :** on peut lancer localement `prototype-starter/` sur ordinateur et activer une action sans erreur console.

## Itération 1 — Commande retrouvée (S1)

- Bouton antibrouillard, halo, agent simulé, clic, retour d’état, interruption, demande inconnue.
- **Définition de terminé :** scénario terminé sans voix réelle, avec trace et état initial reproductible.

## Itération 2 — LED et carrefour (S2)

- Route simplifiée, cycliste animé, obstruction, perception simulée différée, conflit, trois niveaux LED, action attendre/continuer/explication.
- **Définition de terminé :** démontrer perception ≠ vérité du simulateur ; aucune « détection magique » derrière l’obstacle ; fin sans collision graphique.

## Itération 3 — Comparaisons (S3/S4)

- HUD, options d’itinéraire, canaux de présentation, deux modes, scénarios constants, export CSV/JSON.
- **Définition de terminé :** deux profils rejouent un même événement routier ; seuls les canaux changent.

## Itération 4 — XR et validation UX

- Contrôleurs, ajustements du confort visuel, fallback clavier, écran de calibration, audit affichage et tests utilisateur.
- **Définition de terminé :** sans casque le prototype reste utilisable ; avec casque compatible et HTTPS il est parcourable ; les limites sont explicites.

## Définition du MVP livrable

**C'est livré quand** un évaluateur sans intervention de l'équipe peut lancer les scènes S1/S2, jouer un succès et une interruption, comprendre trois niveaux LED, réinitialiser sans erreur, exporter un journal, et reconnaître que l'IA et les capteurs sont simulés.

## Hors périmètre, sauf décision future explicite

Conduite réellement autonome ; connexion au CAN bus ; véhicule réel ; détection émotionnelle/biométrique ; reconnaissance médicale ou évolution cognitive inférée ; GPS ou capteurs réels obligatoires ; assistant LLM nécessaire à la boucle critique ; sécurité routière homologuée ; adaptation opaque ; sauvegarde nominative ; musique ou ambiance non autorisée ; mise en œuvre de sécurité critique dans le navigateur.

# 13 — Brief d’implémentation pour Claude

Le prompt complet à copier-coller figure dans `PROMPT_CLAUDE.md`. La demande doit être **itérative** : faire tourner un **vertical slice** de S1, puis S2, plutôt que produire d’un coup 20 fichiers impossibles à tester. Claude doit prendre `data/*.json` comme référence et signaler toute divergence.

### Premier ordre de travail conseillé à Claude

> Ouvre `README.md`, `DOSSIER_MAITRE.md`, `data/interactions.json` et `data/scenarios.json`. Utilise le sous-dossier `prototype-starter/` comme base. Commence par vérifier et terminer entièrement S1 (« retrouver les antibrouillards ») en mode ordinateur et raycaster XR. Ne développe S2 qu'après avoir testé les états, l'annulation, le reset et les logs de S1. N'invente ni capteur réel, ni intervention sur la conduite. À chaque itération, fournis les commandes pour lancer le projet et les tests d’acceptation.

# 14 — Documentation & vérifications techniques

- **Figma (source de vérité design)** : [Planche finale Cockpit intuitif](https://www.figma.com/design/f8mBPPjeSeuOfjp7tFCdY6/AI-DESIGN-LAB--Marika?node-id=34-2) et [note de cadrage](https://www.figma.com/design/f8mBPPjeSeuOfjp7tFCdY6/AI-DESIGN-LAB--Marika?node-id=41-39).
- **Jury** : `sources/Retours_jury_phase2.pdf`, p. 1, commentaires management, communication et positionnement.
- **Ancien cahier** : `sources/Cahier_precedent_reference.md` et `sources/Interactions_precedentes_reference.json`, historiques conservés pour traçabilité.
- **A-Frame 1.8.0** : https://aframe.io/docs/1.8.0/introduction/installation.html ; https://aframe.io/docs/1.8.0/introduction/interactions-and-controllers.html ; https://aframe.io/docs/1.8.0/components/gltf-model.html
- **WebXR** : https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API ; https://developer.mozilla.org/en-US/docs/Web/API/WebXR_Device_API/Lifecycle
- **Reconnaissance vocale** : https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition (support variable selon navigateur)
- **Haptique sur contrôleur** : https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator (capacité variable, distincte du volant réel)

*Note de méthode : les éléments d’ergonomie, seuils et paramètres décrits dans ce dossier servent à construire des **hypothèses testables**. Ils ne constituent pas une validation scientifique ou industrielle du cockpit.*
