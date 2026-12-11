# Agent vocal VIK ↔ cockpit WebXR

L'agent de l'équipe (`louis-copilote-michel.vik.json`) est utilisé tel quel : il n'est **ni modifié, ni recréé**.
Le cockpit affiche les états de VIK et réagit à son script d'interaction, **y compris avec le moteur Gemini**.

## Lancer

1. Ouvrir le **studio VIK** sur le PC, avec l'agent Louis (moteur local ou Gemini).
2. Dans `prototype-starter/`, lancer `npm run serve` (ce PC) ou `npm run serve:lan` (casque sur le même réseau, voir plus bas).
3. Ouvrir l'adresse affichée. **Rien à régler** : dès que le studio VIK est ouvert, le cockpit bascule tout seul sur VIK (panneau « Agent : automatique »). Si le studio est fermé, l'agent simulé reprend la main et le cockpit reste utilisable. Pour forcer un agent : `?agent=simule`, `?vik`, ou le menu « Agent » du panneau.
4. Appuyer sur le **bouton micro du volant** (souris, contrôleur, ou touche `H`) pour démarrer la conversation, puis de nouveau pour l'arrêter. VIK ne démarre jamais tant que ce bouton n'a pas été appuyé. Pour que ce bouton fonctionne, il faut cocher dans le studio : *Settings → Clients → Clients may start a conversation*. Sinon, démarrer depuis le studio.

Sans le studio, pour travailler l'interface : lancer `npm run fake-vik` (faux studio, moteur Gemini), puis ouvrir `?vik`. Pour simuler le moteur local : `npm run fake-vik -- --engine local`.

## Communication : WebSocket et OSC

| Canal | Sens | Ce qui passe | Pourquoi |
|---|---|---|---|
| **WebSocket** : le « hub » de VIK `ws://localhost:8790/events`, **relayé par le serveur** (`/vik/events`) | VIK → cockpit | **Tous les états et événements**, avec les deux moteurs : `listening`, `hearing`, `thinking`, `speaking`…, transcription, réponse, choix, humeur, décisions, signaux, niveaux de voix | C'est le seul canal où VIK publie ses états |
| | cockpit → VIK | `start`, `interrupt`, `stop`, `choose`, `text`, `context`, `signal` | Micro du volant, Stop, choix tactiles, script envoyé à Gemini, gestes du conducteur |
| **OSC** UDP `127.0.0.1:10000` (le `oscTo` de l'agent), relayé par `npm run serve` | VIK → cockpit | Les messages d'une action « Envoyer OSC » d'un pattern : `/commande phares` équivaut au signal `commande:phares` | VIK envoie de l'OSC uniquement pour cette action. Un navigateur ne lit pas l'UDP, d'où le relais (Server-Sent Events, `/bridge/osc`) |

Les deux canaux arrivent dans le même contrôleur (`src/vik/vikController.js`) et produisent les mêmes effets. L'OSC ne transporte **pas** les états de VIK : seul le WebSocket les transporte.

## Le script d'interaction, même avec Gemini

Le code de VIK l'indique clairement : avec Gemini, **VIK n'applique pas les patterns** (`docs/DESIGN.md` §7, « Not in this version: the patterns with Gemini Live »). Gemini improvise à partir du persona et de la connaissance. VIK transmet cependant la **transcription** de chaque phrase (`user.text`).

Le prototype prend donc le relais :

| Moteur de VIK | Qui exécute le script | Ce que fait le prototype |
|---|---|---|
| `local` (ou simulé) | **VIK** | Applique les événements `decision`, `signal` et `stage` envoyés par VIK. Il ne décide rien lui-même, pour éviter les doublons |
| `gemini` | **Le prototype** | 1. **Juste après le message d'accueil** : envoie le script à Gemini (`context`), avec les répliques de l'équipe mot pour mot. Le script n'est pas envoyé avant, car Gemini Live interrompt sa réponse en cours dès qu'il reçoit un message : il couperait l'accueil (vérifié dans le code de VIK). Gemini peut alors les suivre ; c'est une consigne, sans garantie. 2. **À chaque phrase** : choisit le pattern avec la **même règle que VIK** (`src/vik/vikScript.js`, repris du code de VIK, licence MIT) et applique ses effets : signal, étape, choix, humeur. |

**Fidélité vérifiée** : sur 18 phrases, le prototype choisit le même pattern, avec le même score et la même entrée que le moteur de décision réel de VIK (comparateur « Words »). Avec le moteur local, VIK peut utiliser EmbeddingGemma, plus tolérant aux reformulations ; ses scores diffèrent un peu.

**Limite** : avec Gemini, la **voix** reste celle de Gemini. Il peut reformuler la réplique prévue, et le panneau affiche « Prévu » pour comparer. Les **effets dans le cockpit** (halo, étape, choix) suivent, eux, toujours le script.

## Les états de VIK dans l'expérience VR

Ils restent visibles en casque, et aucun panneau ne flotte devant les yeux :

- **Écran central** : « Louis · à l'écoute / vous entend / réfléchit… / parle », ce que la personne a dit (« Vous : … ») et la réponse en sous-titre. Si le studio est fermé ou la liaison coupée, l'écran le dit.
- **Voyant de l'agent** (barre du tableau de bord) : sa couleur suit l'état et son intensité suit la voix (`levels`, environ 30 fois par seconde).
- **Choix de l'agent** (`ui.choices`) : boutons tactiles sur l'écran central, cliquables à la souris ou au contrôleur. Ils sont renvoyés à VIK (`choose`).
- **Bouton vocal du volant** (bleu, pictogramme micro) : il fait **Start / Stop**, comme les boutons du studio. Quand VIK montre une commande, sa zone d'éclairage (cockpit v30) clignote en bleu jusqu'à ce que le conducteur l'actionne, sans délai (voir INTEGRATION_COCKPIT_V30.md). La touche vocale de la console centrale, entre les sièges, fait exactement la même chose (cockpit Stellantis) ; les deux touches pilotent la même conversation.
  - **1er appui** (aucune conversation) : `start`. La conversation démarre et Louis dit son **message d'accueil** (le `greeting` du persona). Avec le moteur local, il le dit tel qu'écrit ; avec Gemini, il le reformule à sa manière, c'est le fonctionnement de VIK ;
  - **2e appui** (conversation en cours, que Louis écoute, réfléchisse ou parle) : `stop`. La conversation se termine et le micro du studio se ferme ;
  - l'appui suivant relance une nouvelle conversation, avec un nouvel accueil ;
  - **VIK ne démarre jamais seul** : à l'ouverture du cockpit, le prototype se connecte au studio sans lancer de conversation. Tant qu'aucune conversation n'est lancée, les gestes du conducteur ne sont pas non plus envoyés à VIK ;
  - si le studio refuse le démarrage (option « Clients may start a conversation » décochée), l'écran central l'explique.

  **Stop** (`Échap`) coupe seulement la parole de Louis, sans terminer la conversation.
- **Gestes du conducteur** : pendant une conversation, chaque appui sur une commande est signalé à VIK (`signal cockpit FOG_LIGHT_BUTTON:on`). Il sert de contexte à Gemini, ou de déclencheur aux patterns « signal » du moteur local.

Le panneau expérimentateur affiche la liaison, le moteur, qui exécute le script, l'état et l'étape, la dernière décision (pattern, score, origine), la réplique prévue et le relais OSC.

## Correspondance signaux → cockpit (`src/content/vics.fr.js`)

Un signal **montre** une commande (halo), il ne l'active jamais (dossier §07).

| Signal / ligne de connaissance | Effet | État |
|---|---|---|
| `phares`, ligne `Phares` | halo sur `HEADLIGHT_BUTTON` | actif |
| `chauffage-plus` / `-moins`, ligne `Chauffage` | halo sur `CLIMATE_CONTROL` | actif |
| `desembuage`, `essuie-glaces`, `feux-de-detresse`, ligne `Clignotant` | `CLIMATE_KEY_4`, `STALK_WIPERS`, `HAZARD_BUTTON`, `STALK_LIGHTS` | journalisé : commandes présentes dans le modèle 3D, à rendre localisables |
| `grande-ecriture`, `gps-*` | lisibilité (F04), navigation (G02) | journalisé, lots suivants |

## Points à trancher par l'équipe (agent non modifié)

1. **Pas d'antibrouillards dans l'agent** : la phrase « Où sont les antibrouillards ? » ne déclenche aucun pattern, ni chez VIK ni dans le prototype (vérifié). S1 n'est couvert que si l'équipe ajoute une ligne ou un pattern.
2. **« J'allume les phares », « C'est fait, j'ai monté le chauffage »** : l'agent annonce qu'il agit, alors que le cockpit montre la commande sans l'activer (règle du dossier).
3. **Phares** : l'agent les situe sur une « bague du levier gauche », alors que le cockpit les place sur un bouton à gauche du volant.
4. **Accueil** : « qu puis-je faire pour vous ? » dans le `greeting` du persona. Il manque probablement le « e » de « que ».
5. **Persona** : Michel y a 67 ans, alors que le dossier fixe 72 ans, et le persona mentionne sa vue (le dossier exclut toute référence de santé).

## Vie privée

- Le journal du prototype ne contient **aucune transcription, aucun nom, aucun texte saisi** : seulement des longueurs, des IDs de pattern et des scores (testé).
- Avec Gemini, l'audio part chez Google ; c'est le fonctionnement de VIK.
- Le hub de VIK diffuse les transcriptions à tous ses clients locaux.

## Casque sur le même réseau (mode réseau HTTPS)

```bash
npm run serve:lan
```

1. Le serveur affiche l'adresse à ouvrir dans Quest Browser : `https://<ip-du-pc>:8443/prototype-starter/?k=<jeton>`.
2. **Première fois** : le casque signale un certificat non reconnu (il est auto-signé et généré sur ce PC). Choisir « Paramètres avancés », puis « Continuer ».
3. Windows peut demander d'autoriser Node.js sur le réseau privé : accepter.

Ce mode lève les trois blocages du Wi-Fi, sans rien régler dans VIK :

| Blocage | Solution |
|---|---|
| WebXR exige HTTPS hors `localhost` | Certificat auto-signé (`tools/cert.mjs`, openssl de Git pour Windows), pour `localhost` et les adresses IP du PC |
| Une page HTTPS ne peut pas ouvrir le `ws://` de VIK | La page ouvre `wss://<pc>/vik/events` ; **le serveur relaie** vers `ws://127.0.0.1:8790/events` |
| VIK refuse les connexions venues du réseau | Le relais est un programme local sans en-tête `Origin` : VIK l'accepte d'office (vérifié dans son code) |

**Accès protégé** : sur le réseau, tout passe par le jeton (`?k=…`, puis un cookie). Sans lui, le serveur renvoie 403 (vérifié). Sinon, n'importe qui sur le réseau pourrait écouter les transcriptions de VIK.

Le relais sert aussi en local (`npm run serve`) : la page passe toujours par `/vik/events`.

`adb reverse` n'est plus nécessaire. Il reste possible en USB, si le Wi-Fi bloque les connexions entre appareils (réseau d'école, isolation des clients).

## Le son : micro et voix

Le micro et la voix sont **ceux du studio VIK**. Les pages clientes, dont le cockpit, n'en reçoivent pas (CONTRACT.md : « clients only show and command »). VIK ne propose pas de choix de périphérique : il prend **le micro et la sortie par défaut de Windows**. `adb reverse` ne change rien, il ne transporte que du réseau.

| Configuration | Micro / voix | Remarque |
|---|---|---|
| Quest Browser (Wi-Fi, `serve:lan`) | Micro et enceintes **du PC** | Le plus simple ; la personne parle vers le PC |
| Micro-casque Bluetooth ou USB sur le PC | Ce micro-casque | Indépendant du casque VR |
| **Quest Link / Air Link** : la page ouverte dans Chrome ou Edge **sur le PC**, affichée dans le casque | Micro et écouteurs **du Quest**, s'ils sont choisis comme périphériques par défaut de Windows | Tout tourne sur le PC (`npm run serve`, `localhost`), donc ni réseau ni certificat. Non vérifié ici |

## Fichiers

- `src/vik/vikHub.js` : liaison WebSocket (reconnexion), relais OSC, état de VIK reconstitué.
- `src/vik/vikScript.js` : script d'interaction, même règle que VIK.
- `src/vik/vikController.js` : choix de qui exécute le script, effets vers le cockpit, commandes vers VIK.
- `src/vik/vikView.js` : états dans le cockpit VR et panneau.
- `tools/serve.mjs` : relais WebSocket vers VIK (`/vik/events`), relais OSC, lecture seule de l'agent (`/vik/agent.vik.json`, variable `VIK_AGENT`), mode réseau HTTPS avec jeton (`--lan`).
- `tools/cert.mjs`, `tools/ws-lite.mjs` : certificat auto-signé, WebSocket côté serveur.
- `tools/fake-vik.mjs` : faux studio (tests, développement).
- Tests : `tests/vik.test.mjs` (13), `tests/vics.test.mjs` (6), `npm run smoke` (VIK par le relais, OSC, mode réseau HTTPS : 12 vérifications).
