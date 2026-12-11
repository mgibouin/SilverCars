# Prototype A-Frame — Cockpit intuitif

**Simulation UX.** Aucun capteur, aucune IA réelle, aucun pilotage de véhicule. L'agent **montre** une commande ; c'est la personne qui appuie.
Habitacle 3D de l'équipe (Citadine Pebble v30) + extérieur vidéo 360°. Rapports : [`LOT1.md`](LOT1.md) (S1), [`ITERATION2.md`](ITERATION2.md) (360°, habitacle), [`INTEGRATION_VIK.md`](INTEGRATION_VIK.md) (agent vocal), [`INTEGRATION_COCKPIT_V30.md`](INTEGRATION_COCKPIT_V30.md) (cockpit v30), [`INTEGRATION_COCKPIT_STELLANTIS.md`](INTEGRATION_COCKPIT_STELLANTIS.md) (version précédente).

## Lancer (Windows, macOS, Linux — Node ≥ 22, aucune installation npm)

Depuis ce dossier `prototype-starter/` :

```bash
npm run serve
```

Puis ouvrir **http://localhost:8000/prototype-starter/** (Chrome ou Edge récents, connexion Internet pour charger A-Frame depuis son CDN).
Le serveur sert le dossier du kit entier : la page lit le contrat `../data/*.json`. (L'ancien `python3 -m http.server` lancé dans ce dossier ne permettait pas de lire `../data/`, et `python3` n'existe pas sous Windows.)

Autre port : PowerShell `$env:PORT=8001; npm run serve` · bash `PORT=8001 npm run serve`.

## Préparer les médias (une fois par poste)

```bash
npm run video -- --src "../../../video interactions finale(1).mp4" --still 0.0   # ffmpeg requis → assets/environment/ (vidéos non versionnées)
npm run model:pebble       # cockpit-pebble-v30.glb depuis « citadine_pebble_cockpit_v30_COMPLET.blend » (défaut, export tel quel, Blender ≥ 4.2)
npm run model:stellantis   # cockpit-stellantis.glb, version précédente (?model=stellantis)
npm run model   # ancien cockpit : cockpit.glb depuis citadine_ev_cockpit.blend (?model=citadine)
```

Le GLB, l'image fixe et la carte de reflets sont fournis ; seules les vidéos `.mp4` sont à générer. Sans elles, l'image fixe 360° reste affichée.

Paramètres d'URL : `?video=2k` (léger) · `?video=off` · `?model=off` (habitacle simplifié) · `?debug` · `?probe` (sphère miroir) · `?vik` (agent vocal VIK).

## Agent vocal VIK

Studio VIK ouvert sur ce poste : le cockpit bascule **automatiquement** sur VIK (bouton vocal bleu du volant), sinon l'agent simulé répond. Les états de VIK s'affichent dans le cockpit, et son script d'interaction s'applique **même avec Gemini**. Communication par WebSocket (hub VIK relayé par le serveur) et OSC (UDP 10000, relayé aussi). Sans studio : `npm run fake-vik`. Détails : [`INTEGRATION_VIK.md`](INTEGRATION_VIK.md).

## Tester

```bash
npm test        # contrôle statique + 121 tests (S1, intentions, contrat JSON, environnement 360°, agent VIK, mains)
npm run smoke   # vrai Chrome/Edge sans écran : modèle, 360°, S1 à la souris, vidéo, LED, VIK (faux studio) + OSC, repli ; captures dans test-output/
```

`npm run smoke` nécessite Node ≥ 22 et Chrome ou Edge installé (sinon : `CHROME_PATH=...`). Rendu WebGL logiciel : il ne remplace ni un test visuel humain, ni un test en casque.

## Jouer S1

| Qui | Action | Souris / contrôleur XR | Clavier |
|---|---|---|---|
| Expérimentateur | Lancer S1 | bouton « S1 · Antibrouillards » | `1` |
| Conducteur | Demander de l'aide | bouton **micro** du volant (bouton AIDE en habitacle simplifié) | `H` |
| Conducteur | Dire ce qu'il cherche | boutons de l'écran central, ou phrase saisie par l'expérimentateur (« voix simulée ») | — |
| Conducteur | Répéter / Pourquoi ? / Stop | boutons de l'écran central | `Échap` = Stop |
| Conducteur | Appuyer sur la commande | clic sur le bouton éclairé | `F` (antibrouillards), ou `Tab` + `Entrée` |
| Expérimentateur | Pause / reprise · Reset | panneau | `Espace` · `R` |
| Expérimentateur | Masquer le panneau | « Masquer » | `L` |
| Expérimentateur | Lire / mettre en pause le trajet 360° | « Lire / pause le trajet » | — |
| Expérimentateur | Tester la bande LED | boutons « Bande LED » | — |

Glisser la souris fait tourner la tête (un glisser ne déclenche jamais de clic). Survoler une commande l'entoure d'un cadre blanc **sans l'activer**.
Mode debug (journal accessible dans la console via `__cockpit`) : `http://localhost:8000/prototype-starter/?debug`.

## Casque (corrections de place, mains et couleurs non encore vérifiées en casque)

Casque sur le même réseau que le PC :

```bash
npm run serve:lan
```

Ouvrir dans Quest Browser l'adresse affichée (`https://<ip-du-pc>:8443/prototype-starter/?k=…`). Accepter une fois le certificat auto-signé, puis appuyer sur le bouton VR. Le jeton `k` protège l'accès sur le réseau. En USB (réseau qui isole les appareils) : `adb reverse tcp:8000 tcp:8000` puis `http://localhost:8000/prototype-starter/`. Débogage : `chrome://inspect/#devices` sur le PC. Micro et voix de VIK : voir [`INTEGRATION_VIK.md`](INTEGRATION_VIK.md#le-son--micro-et-voix).

L'adresse ne change pas d'un lancement à l'autre (jeton gardé dans `.certs/token.txt` ; le supprimer pour en tirer un nouveau).

**En casque :**

- **Place conducteur** : à l'entrée en VR, les yeux de la personne sont amenés à la place des yeux du modèle (1,15 m), qu'elle soit assise ou debout. Entrer en VR en regardant vers l'avant. Pour recentrer : appuyer sur un joystick, ou appui long sur le bouton Meta.
- **Mains** : manettes en main, des mains animées remplacent les manettes ; viser avec le rayon, appuyer avec la gâchette. Mains nues (suivi des mains activé sur le casque) : appuyer sur les commandes du bout de l'index.
- **Couleurs** : un réglage propre au casque, moins exposé et plus saturé que sur le PC (`src/ui/grading.js`). À ajuster sans toucher au code, en ajoutant à l'adresse par exemple `&vrGain=0.8&vrSaturation=1.3`. Paramètres : `vrExposure` (défaut 0,95), `vrGain` (0,85, agit aussi sur la vidéo 360° et les écrans), `vrSaturation` (1,2), `vrTone` (`neutral`, `aces` ou `agx`). Sur le PC, `&grade=vr` montre le réglage du casque.

## Où modifier quoi

| Je veux changer… | Fichier |
|---|---|
| Une phrase de l'agent, un libellé | `src/content/texts.fr.js`, `src/content/controls.fr.js` |
| Les mots reconnus, les phrases rapides | `src/content/intents.fr.js` |
| Un délai (halo, écoute…) | `src/content/timings.js` |
| Vidéo 360° : segment par scénario, orientation, qualité | `src/content/environment.js` |
| Habitacle : correspondance commandes du prototype ↔ objets du modèle, écrans, LED | `src/ui/cockpitModel.js` (`MODEL_PROFILES`) |
| Habitacle : export du fichier Blender | `tools/blender/build_cockpit_stellantis.py` puis `npm run model:pebble` (ou `model:stellantis`) |
| Pictogrammes | `src/ui/pictograms.js` |
| Correspondance avec l'agent VICS | `src/content/vics.fr.js` |
| La place d'un objet 3D | `index.html` (noms = contrat §09) |
| Les couleurs / styles du panneau | `style.css` |
