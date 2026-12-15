# Lot 1 — S1 « Retrouver les antibrouillards » : rapport

Date : 8 décembre 2026 · Base : `prototype-starter/` du kit V1 · A-Frame 1.8.0 · Aucun casque utilisé.

## 1. Résumé

**Implémenté (vérifié sur ordinateur)**
- Cockpit assis en primitives nommées selon le contrat §09. Caméra à 1,55 m (`config.json`), réglable de 1,20 à 1,80 m, avec recentrage (A05).
- Vrais boutons cliquables : antibrouillards, phares, climatisation. Chacun a une zone de clic élargie (A06), un cadre de focus au survol sans activation (A02) et un témoin allumé/éteint (A03).
- Bouton **AIDE** et états de l'agent `SILENT → LISTENING → INTERPRETING → RESPONDING → WAITING_USER → SILENT`, plus `CANCELLED` et `ERROR`. Un voyant et un écran intégré au tableau de bord affichent l'état et les sous-titres.
- Demande par **boutons de réponse 3D** (souris ou contrôleur), par **phrase saisie** (voix simulée) ou par **phrases rapides**. Reconnaissance par dictionnaire d'intentions, sans aucune compréhension simulée.
- Halo de localisation sur la bonne commande (A04). Il s'éteint à l'appui, sur « Stop » ou après 20 s.
- **Activation manuelle uniquement.** Toute activation par le système est refusée et tracée.
- « Répéter », « Pourquoi ? » et « Stop » (B04, B05). Stop reste possible même pendant l'interprétation.
- Demande inconnue → clarification et catalogue, sans halo (B06). Fonction absente → « pas disponible ». « Freine ! » → refus explicite (G04).
- Scénario `READY → RUNNING → RESOLVED → REVIEW`, avec pause et reprise (H04) et reset sans minuteur fantôme (H02).
- Erreur interne → `PAUSED`, événement de diagnostic, reset possible.
- Journal au format du contrat commun (`id, type, atMs, scenarioId, source, payload`), enrichi de l'étape `S1.x` et des IDs d'interaction lus dans les JSON. Export JSON sans texte libre ni date absolue.
- Mesures S1 calculées à partir des événements : durée, halo → appui, aides, répétitions, clarifications, mauvais boutons.
- Voix de synthèse **facultative** : désactivée par défaut, désactivée et signalée si le navigateur ne la permet pas.
- Tests : `npm test` (contrôle statique + 49 tests) et `npm run smoke` (20 vérifications dans un vrai navigateur).

**Non implémenté (volontairement, lots suivants)**
- S2 : le bouton est grisé et le lancement est refusé et tracé. La LED reste éteinte. Le décor urbain est statique et le cycliste masqué.
- HUD, son spatialisé, haptique, préférences mémorisées, S0 et S3–S6, export CSV, modèles GLB.
- Panneau expérimentateur en casque. Reconnaissance vocale réelle : P2, et le dossier ne la demande pas au lot 1.

**Risques**
- Rien n'a été testé en casque. La hauteur réelle de la tête assise (≈ 1,2 m) diffère de 1,55 m. Le recalage automatique à l'entrée en VR est codé mais **non vérifié**.
- La lisibilité des textes canvas en casque n'est pas mesurée. Ils sont dimensionnés pour l'écran (environ 1 400 px/m).
- Les délais sont **provisoires** (`src/content/timings.js`) : 20 s de halo, 15 s d'écoute, 0,4 s d'interprétation.
- Le dictionnaire d'intentions est volontairement simple. Une phrase inattendue mène toujours à une clarification, jamais à une mauvaise action. Des faux positifs restent possibles : « ferme » → Stop.
- A-Frame est chargé depuis son CDN : il faut Internet le jour de la démo. Il est possible de l'embarquer localement si besoin.

**Prochain lot (2, après validation de S1)**
- Carrefour : obstacle, cycliste animé.
- Séparation `groundTruth` / `perception` dans le code, intention « tourner à droite », risque NONE/INFO/VIGILANCE/URGENT selon `state_machines.json`.
- LED droite avec forme distincte par niveau. Chaîne `risk.updated → led.set → led.rendered` tracée.
- Attendre ou continuer, pause avant collision, replay déterministe.

## 2. Starter d'origine : erreurs et manques corrigés

| Constat | Conséquence | Correction |
|---|---|---|
| Police 3D par défaut d'A-Frame = 95 glyphes ASCII (vérifié dans `Roboto-msdf.json`) | « à », « é », « ’ » absents des messages du cockpit | Textes rendus en textures canvas (`ci-panel`), plus aucun `<a-text>` |
| Bouton AIDE = halo immédiat sur les antibrouillards | Agent « devin », sans écoute ni demande : contraire à S1.2–S1.3 et à la règle « pas d'intention par magie » | Écoute puis demande explicite, dictionnaire d'intentions, états de l'agent |
| Pas de « répéter », pas de demande inconnue, pas de fonction absente | T07 et cas limites de S1 non couverts | Ajoutés et testés |
| `vr-mode-ui` (absent d'A-Frame 1.8) et `renderer` en antialias `auto` | Attribut ignoré ; A-Frame coupe l'anticrénelage sur les casques mobiles | `xr-mode-ui="XRMode: vr"` ; `antialias: true` |
| LED à y = 1,77 m (au-dessus des yeux) | Contraire au §06 (« base du pare-brise ») | LED sur le haut du tableau de bord, au pied du pare-brise |
| Caméra centrée, volant décalé à gauche ; volant masquant AIDE et antibrouillards | Le conducteur ne fait pas face au volant | Conducteur à x = −0,37, commandes hors de l'ombre de la jante (vérifié sur capture) |
| `atMs` relatif au premier événement de la session, sans `id` ni `scenarioId` ; clics notés `source: simulation` | Journal non conforme au contrat §08 | Bus conforme, `atMs` depuis `scenario.start`, sources exactes |
| `cancel` ne coupe pas la voix ; double clic relance tout ; minuteurs non suivis | T06 et T15 en échec | Minuteurs centralisés (annulables, suspendables), anti-rebond de 300 ms |
| `npm run serve` = `python3` lancé dans `prototype-starter/` | Introuvable sous Windows (vérifié sur ce poste) ; `../data` hors du dossier servi | `tools/serve.mjs` (Node, sans dépendance), qui sert le kit entier |
| `tests/check-source.mjs` ne vérifiait que des chaînes de caractères | Ne prouvait pas le comportement | Tests de comportement + test navigateur réel |
| Pas de favicon | Erreur 404 dans la console (T01) | `<link rel="icon" href="data:,">` |

## 3. Architecture

```text
index.html                 scène (noms du contrat §09) + panneau expérimentateur
src/main.js                assemblage navigateur
src/core.js                noyau SANS DOM (utilisé tel quel par les tests Node)
 ├─ eventBus.js            contrat d'événement commun (§08)
 ├─ scheduler.js           tous les minuteurs : annulation globale (reset), pause/reprise
 ├─ contract.js            lecture de data/*.json : étapes S1.x, IDs d'interaction, événements connus
 ├─ intents.js             dictionnaire d'intentions (normalisation, débuts de mots)
 ├─ agent.js               états de l'agent, réponses, halo, répéter / pourquoi / stop
 ├─ controls.js            commandes physiques : seul user/researcher peut appuyer
 ├─ scenario.js            états du scénario, mesures S1, pause, reset, erreur
 ├─ profile.js             mode d'assistance, voix (préférences explicites)
 └─ logger.js              journal enrichi, export JSON
src/ui/components.js       A-Frame : ci-panel (texte canvas), ci-clickable (zone, focus, clic)
src/ui/cockpitView.js      bus → rendu 3D (écran, voyant, boutons de réponse, halo, témoins, caméra)
src/ui/inputs.js           souris (glisser ≠ clic), contrôleurs XR, clavier, focus 3D au clavier
src/ui/labPanel.js         panneau expérimentateur, journal en direct, résumé, export
src/ui/voice.js            synthèse vocale facultative
src/led.js                 bande LED (éteinte au lot 1)
src/content/*.js           TOUS les textes, commandes, intentions, délais (modifiables)
tools/serve.mjs            serveur local · tools/smoke.mjs : test navigateur (DevTools, sans npm)
tests/*.mjs                check-source, s1, intents, contract
```

Flux : entrée (souris, contrôleur, clavier, panneau) → `core.act()` → modules → **bus** → journal + rendu 3D + voix. La 3D ne décide rien ; le noyau ne touche pas au DOM.

## 4. Décisions

1. **Noyau testable sans navigateur.** Les tests rejouent S1 avec une horloge simulée : déterministes et rapides.
2. **Les noms du contrat sont les `id` de la scène** (`FOG_LIGHT_BUTTON`…). Le passage aux GLB (lot 4) se fera nom pour nom.
3. **Composants posés par JavaScript** : A-Frame n'applique pas un composant enregistré après le chargement de la scène.
4. **Le texte libre n'est jamais journalisé** (seulement sa longueur et le mot-clé reconnu). Un nom prononcé ne finit pas dans un export.
5. **Une demande sans AIDE ouvre l'écoute implicitement.** C'est tracé (`agent.activate` avec `implicit: true`), pour que l'expérimentateur puisse saisir une phrase à tout moment.
6. **Commandes leurres** : phares au-dessus des antibrouillards, climatisation. Elles rendent la localisation non triviale (Vue 2 « sans ambiguïté ») et donnent le compteur « mauvais boutons ».
7. **Message d'annulation affiché mais jamais prononcé** : la personne vient de demander le silence.
8. **Le halo « respire » lentement** : échelle 1 → 1,08 en 1,5 s, sans clignotement. Il est fixe si le système demande de réduire les animations.
9. **Panneau expérimentateur repliable** (touche L), pour ne pas gêner la personne testée.

## 5. Écarts entre les JSON du kit et le code (signalés, non masqués)

1. **S1.3** : `scenarios.json` nomme l'événement `agent.intent.locate_fog_lights`. `interactions.json` (B02) et le dossier §05 utilisent `agent.intent.resolved` avec l'intention `locate.fogLights`. **Choix** : on émet `agent.intent.resolved` ; `src/contract.js` fait la correspondance, et le journal porte bien `stepId: S1.3`.
2. **`scenarios.json` > S1 > `stage`** mélange les états du scénario (`RUNNING`, `RESOLVED`, `REVIEW`) et ceux de l'agent (`LISTENING`, `INTERPRETING`, `RESPONDING`, `WAITING_USER`). Le code garde **deux machines distinctes**, comme `state_machines.json`.
3. **`state_machines.json` > `scenario_graph.S1_FOG_LIGHTS`** : les transitions mènent à `WAITING_USER` (état de l'agent) et `agent.cancel → READY`, sans transition `scenario.start`. Dans le code, Stop annule le **guidage** (agent `CANCELLED → SILENT`) et le scénario reste `RUNNING` : la personne peut redemander.
4. **A04** : le halo s'éteint « après délai », mais aucune valeur n'existe dans `config.json`. Ajouté dans `src/content/timings.js` (20 s, provisoire), comme l'anti-rebond et les délais de l'agent.
5. **§09** : un seul `FOG_LIGHT_HIGHLIGHT` est prévu. L'agent sait aussi montrer les phares et la climatisation : ce même objet sert de halo générique.
6. **`interactions.json` > objects** contient des noms absents de la liste obligatoire du §09 : `PERCEPTION_SIMULATOR`, `RISK_ENGINE`, `AUDIO_EMITTER_LEFT/RIGHT`, `PROFILE_PANEL`, `CAPTION_PANEL`, `ATTENTION_PROXY`. Les deux listes sont à harmoniser.
7. **B03** a pour sortie `agent.speaking`, ce qui suppose la voix. Or la voix est facultative et désactivée par défaut. **Choix** : `agent.speaking` n'est émis que si la synthèse démarre **réellement**.
8. **Événements ajoutés hors JSON** (diagnostic) : `agent.state.changed`, `scenario.state.changed`, `input.ignored`, `experiment.resume`, `scenario.resumed`, `system.error`, et côté navigateur seulement `voice.error`. `tests/contract.test.mjs` échoue si un autre événement apparaît sans être documenté ici.
9. **`MANIFEST.md`** : les empreintes SHA-256 des fichiers de `prototype-starter/` ne correspondent plus (fichiers modifiés). Les données `data/*.json` n'ont **pas** été modifiées.
10. **Cockpit v30** (ajouts de l'équipe, hors JSON du lot 1, voir `INTEGRATION_COCKPIT_V30.md`) : événement `drive.state` (démarrage du véhicule par Start & Stop puis le levier de vitesse) ; événements `led.timeline` (bande LED pilotée par les dangers repérés dans la vidéo) et `led.mode` (bascule automatique / manuel du panneau) ; `led.sound` (variante du son du radar) ; `speed.display` (vitesse affichée, mesurée sur la vidéo) ; `indicator.state` (clignotants au fil de la vidéo) ; `indicator.prompt` et `indicator.manual` (clignotant à mettre soi-même) ; commandes de l'inventaire v30 (`CTRL_*`) dans le catalogue, absentes de `interactions.json > objects.cockpit`.

## 6. Vérifications

### Automatisées (exécutées sur ce poste : Windows 11, Node 26, Chrome sans écran)

`npm test` → **PASS** : contrôle statique (25 noms 3D, options WebXR) + **49/49** tests.
- S1 nominal (T02, T03, T05) et sans aide.
- Survol (T04), Stop (T06, y compris pendant l'interprétation), demande inconnue et fonction absente (T07).
- G04, « allume » sans activation, activation par le système refusée.
- Répéter, pourquoi, extinction du halo après délai, fermeture de l'écoute.
- Reset et rejeu à l'identique (T14), double clic et double demande (T15), pause et reprise (H04).
- Parcours sans micro (T18), erreur → pause, S2 refusé, export sans texte libre (T25 partiel).
- Contrat JSON et audit des termes (T24 partiel).

`npm run smoke` → **20/20** dans un vrai Chrome sans écran, **à la souris via le raycaster A-Frame** :
- chargement sans erreur console (T01), 44 appels de rendu par image, survol, AIDE, bouton « Antibrouillards », halo, appui ;
- étapes S1.1 → S1.7 dans le journal, reset (R), focus Tab + Entrée ;
- clarification depuis le panneau, Échap.

Le rendu logiciel (SwiftShader) produit des **avertissements** WebGL « GPU stall due to ReadPixels » et « Blit feedback loop », apparus après les captures d'écran. Ce ne sont pas des erreurs JavaScript. Ils restent à recontrôler sur un vrai GPU.

### À tester manuellement — écran

| Point | État |
|---|---|
| Vue assise, cockpit lisible, aucune erreur console (F12) | Vérifié par capture (headless) ; **à revoir par un humain** sur un écran réel |
| Le halo désigne sans ambiguïté le bon bouton (Vue 2) | Vérifié sur capture ; à confirmer avec des participants |
| Lisibilité des libellés et de l'écran à distance de lecture normale | **Non vérifié** |
| Voix de synthèse française (case « Lecture vocale ») | **Non vérifié** (pas de voix dans le navigateur sans écran) |
| Export JSON téléchargé et lisible | Contenu vérifié par les tests ; téléchargement **non vérifié** |
| Confort : aucun mouvement de caméra imposé | Vérifié (aucune animation de caméra dans le code) |

### À tester manuellement — casque (aucun casque utilisé)

| Point | État |
|---|---|
| Entrée en VR (immersive-vr) depuis Quest Browser via `adb reverse` | **Non vérifié** |
| Rayon des contrôleurs : survol, clic sur AIDE, boutons de réponse, commandes (T16) | **Non vérifié** (code `laser-controls` en place) |
| Recalage automatique de la hauteur des yeux en position assise | **Non vérifié** |
| Lisibilité des textes canvas, taille des cibles, confort | **Non vérifié** |
| Performances à 72 Hz (mesuré sur bureau : 44 appels de rendu par image, donc environ 88 en stéréo, sous le budget de 100–150 du skill) | **Non vérifié en casque** |

## 7. Application du skill webxr-dev (danielcanton/webxr-dev-skill)

Le skill vise Three.js et React Three Fiber ; A-Frame repose sur Three.js. Règles appliquées :
- `immersive-vr` seulement (pas de passthrough) ;
- `antialias: true` (A-Frame passe à `false` en mode « auto » sur les casques mobiles) ;
- matériaux non éclairés (`shader: flat` / `MeshBasicMaterial`), sans lumières ;
- panneaux de texte en `CanvasTexture`, redessinés seulement quand le texte change ;
- zones de clic invisibles : le raycaster ne teste pas la visibilité, donc les cibles masquées perdent la classe `.clickable` ;
- `Cache-Control: no-store` pour éviter les versions périmées dans le casque ;
- méthode `adb reverse` + `chrome://inspect` documentée.

Sans objet au lot 1 : téléportation et déplacement (le conducteur est assis et immobile, par confort), post-traitement.
