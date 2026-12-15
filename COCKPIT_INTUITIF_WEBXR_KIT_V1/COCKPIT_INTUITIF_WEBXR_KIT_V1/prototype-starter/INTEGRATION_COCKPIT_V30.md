# Intégration du cockpit v30 (Citadine Pebble)

Cockpit par défaut du prototype depuis le 11/12/2026.

## Sources

- Modèle : `citadine_pebble_cockpit_v30_COMPLET.blend` (racine `SilverCars`). Le fichier est lu, jamais modifié.
- Référence de fonctionnement : `inventaire_commandes_cockpit_v30_complet.txt`, avec sa version `.json` (80 commandes, lumières, couleurs).
- Export : `npm run model:pebble` → `assets/models/cockpit-pebble-v30.glb`. L'export est fait tel quel, comme pour la version précédente : 665 maillages, 1,29 million de triangles, 147 Mo. Il utilise le même script que la version Stellantis (`tools/blender/build_cockpit_stellantis.py`).
- La version précédente reste disponible avec `?model=stellantis`.

La v30 reprend la modélisation du cockpit Stellantis : mêmes noms d'objets, même repère, même place des yeux (`ANCHOR_DRIVER_HEAD`). Elle ajoute principalement :

- la nouvelle interface de l'écran central (v29) ;
- le micro de la barre d'état ;
- les anneaux lumineux propres à chaque bague de la manette (v28) ;
- les ceintures.

Deux objets ont disparu (`COLUMN_ADJUST_LEVER`, `DOOR_DASH_JUNCTION_L`). Le prototype ne les utilisait pas.

## Commandes rattachées

Le comportement de chaque commande est inchangé.

| Prototype | Objet (inventaire) | Lumières (inventaire) |
|---|---|---|
| `FOG_LIGHT_BUTTON` | `KNOB_FOG_RING` (`CTRL_FOG_RING`, manette gauche derrière le volant) | guidage : `HALO_FOG_RING` ; activé : témoin vert `TT_FOG_FRONT` |
| `HEADLIGHT_BUTTON` | `KNOB_LIGHT_RING` (`CTRL_LIGHT_RING`) | `HALO_LIGHT_RING` ; témoin vert `TT_LIGHTS_LOWBEAM` |
| `CLIMATE_CONTROL` | `BTN_AC` (`CTRL_AC`, barre de la console) | `HALO_AC` ; témoin vert `TT_AC` |
| `AGENT_BUTTON` | `BTN_VOICE` (`CTRL_VOICE`, volant) | `HALO_VOICE` ; témoin bleu `TT_VOICE` pendant l'écoute |
| `AGENT_BUTTON_CONSOLE` | `BTN_VOICE_CONSOLE` (`CTRL_VOICE_CONSOLE`, console) | `HALO_VOICE_CONSOLE` ; témoin bleu `TT_VOICE_CONSOLE` pendant l'écoute |

Les couleurs des témoins sont celles du fichier (`default_emission_color`). Leur intensité allumée est 2,5, comme `TT_GEAR_D`, le seul témoin allumé dans le fichier. Le fond de studio `Studio_Cyclo` est masqué au chargement.

## Bande LED : allumage manuel par zone et niveau d'alerte (demande de l'équipe, 11/12/2026)

C'est une première étape, pour régler les couleurs avec les retours. Ensuite, la bande suivra les événements de la vidéo, et des sons seront ajoutés.

- **Panneau expérimentateur**, section « Bande LED » : une ligne par zone et un bouton par niveau. Les zones sont : **Extrême gauche** (`LEDSTRIP_SIDE_L_01–06`, le long de la vitre conducteur), Gauche (segments 1–5), Centre (6–11), Droite (12–16) et **Extrême droite** (`LEDSTRIP_SIDE_R_01–06`, le long de la vitre passager). Les niveaux sont :
  - **Attention**, en jaune ;
  - **Grave**, en orange ;
  - **Très grave**, en rouge.

  Le bouton actif est encadré, et l'état s'affiche sous la grille. « Éteindre la bande LED » éteint tout.
- **Réglages** dans [src/content/led.fr.js](src/content/led.fr.js) : couleur, intensité et `sound` (prévu pour les sons, encore vide). Ajouter un niveau dans ce fichier ajoute une colonne au panneau.
- **Une seule zone allumée à la fois**, selon la règle du dossier (`alerts.onePrimaryAlert`). Les niveaux du dossier (`INFO`, `VIGILANCE`, `URGENT` de `data/config.json`) restent disponibles pour le code.
- **Base des segments.** Elle est blanche dans le modèle. Elle est passée en noir pendant l'allumage, sinon les couleurs viraient au blanc crème (vérifié sur capture), puis restaurée à l'extinction.
- **Vérifications** : 12 tests unitaires (`tests/led.test.mjs`). Le test dans le navigateur clique sur les 15 boutons et contrôle la couleur réellement affichée sur chacun des 28 segments. Captures : `test-output/08c` à `08g`.

## Retours du test en casque du 11/12/2026

### 1. « On survole la route », « on roule sur le trottoir »

- **Cause du survol.** La vidéo était plaquée sur une sphère de 50 m centrée sur la tête. Sur écran, la distance ne se perçoit pas. En casque, le relief stéréo met la route à 50 m sous les yeux : on a l'impression de voler.
- **Correction** ([src/ui/environmentView.js](src/ui/environmentView.js)) :
  - Le bas de l'image est posé sur un **sol plat**, à la hauteur de la caméra 360 (même principe que `GroundedSkybox` de three.js). Le haut reste sur une sphère de 40 m.
  - Les sphères sont **fixées à la voiture** et non plus à la tête, avec leur centre là où était la caméra par rapport aux yeux du conducteur.
- **Réglages** (`projection` dans [src/content/environment.js](src/content/environment.js)), estimés sur la vidéo (image à 20 s : bord gauche de la chaussée à 12,5° sous l'horizon, trottoir de droite à 40°) :
  - caméra à **1,35 m** du sol ;
  - caméra à **0,7 m à droite** du conducteur. Elle roulait à environ 1,6 m du trottoir, ce qui plaçait la carrosserie presque sur le trottoir.
- **Calage en direct.** Ces valeurs sont des estimations. Le panneau expérimentateur (section Environnement 360°) a des curseurs : hauteur, décalage à droite, décalage vers l'avant, cap. Ils agissent en direct sur le casque et restent mémorisés sur l'appareil. On peut aussi les passer dans l'adresse : `?camH=1.35&camRight=0.7&camAhead=0&yaw=0`.
- **Tenue de route instable.** Elle n'est pas corrigée ici. Le sol à la bonne distance devrait rendre la scène moins déstabilisante, mais les secousses viennent de la prise de vue (caméra tenue ou portée). Deux pistes :
  - réexporter dans Insta360 Studio avec **FlowState** et **Horizon lock** activés, **Direction lock** désactivé ;
  - vérifier la cadence en casque : un modèle lourd (960 appels de rendu) peut faire saccader l'image.

### 2. Personne qui filme, derrière

- **La personne est collée à la caméra**, dans toute la partie arrière de l'image 360. Elle ne peut pas être effacée de la vidéo sans retouche image par image.
- **Dans le prototype**, le secteur arrière (à partir de 95° de l'avant, noir à 120°) est assombri à 5 % : les vitres arrière apparaissent très teintées, et la personne n'est plus visible (réglage `rearTint`).
- **Pour la retirer vraiment**, il faut refilmer avec la caméra fixée à un véhicule (ventouse sur le toit, par exemple), l'opérateur hors champ ou caché sous la caméra.

### 3. « On rentre dans le siège »

- **Cause.** En v26, les sièges avant ont été avancés de 120 mm (assise, dossier, boucles de ceinture), mais `ANCHOR_DRIVER_HEAD` n'a pas été déplacé. L'avant de l'appui-tête se trouvait à 5 cm derrière les yeux, alors que l'arrière du crâne est à environ 10 cm.
- **Correction** (`seatBack` du profil, [src/ui/cockpitModel.js](src/ui/cockpitModel.js)) : les deux sièges avant et leurs boucles reculent de 120 mm au chargement. L'appui-tête est maintenant à 18 cm derrière les yeux (vérifié par le test). Les yeux, le volant et les pédales ne bougent pas, et le fichier Blender n'est pas modifié.

## Démarrage du véhicule (demande de l'équipe, 11/12/2026)

Le prototype commence voiture éteinte. C'est le conducteur qui le démarre ([src/drive.js](src/drive.js), événement `drive.state`).

| Étape | Geste | Écrans ([src/ui/cockpitModel.js](src/ui/cockpitModel.js), `power`) | Extérieur 360° |
|---|---|---|---|
| `off` | — (au chargement, et après un reset) | Seul le combiné est allumé, sans la carte d'itinéraire « 350 m ». Écran central, colonne d'infos et micro éteints. Tête haute masquée. Témoin **P** allumé | image fixe |
| `started` | appui sur **Start & Stop** | Écran central allumé, mais les cartes GPS et « Vue du trajet » restent masquées. Tête haute masquée | image fixe |
| `drive` | appui sur le **levier de vitesse** | Tout l'écran, itinéraire compris, combiné et tête haute. Témoin **D** allumé | première image pendant **5 s** (véhicule immobile, vidéo préchargée), puis la vidéo roule jusqu'à la fin |

- **Avant Start & Stop**, le levier est sans effet. Un second appui sur Start & Stop éteint la voiture et revient à l'image fixe.
- **Les zones éteintes ou masquées** le sont dans le shader de l'écran (émission remplacée par la couleur du fond mesurée, ou noire). C'est instantané, sans texture supplémentaire ni objet posé par-dessus. Les zones sont mesurées en pixels de `screen_continu_v29.png`.
- **Durée d'immobilité :** `drive.holdS` dans [src/content/environment.js](src/content/environment.js) (5 s).
- **Vidéo en VR.** Avant ce changement, la vidéo ne jouait que dans le scénario S2, ou par le bouton « Lire / pause le trajet » du panneau expérimentateur, sur le PC. Au repos et en S1, l'extérieur était l'image fixe : dans le casque, rien ne lançait donc la vidéo. Elle démarre désormais au levier de vitesse. Elle est muette, donc la lecture automatique est autorisée. Si le navigateur la refuse quand même, elle repart au prochain appui sur une commande du cockpit (en VR, il n'y a pas de clic souris).
- **Scénarios.** S1 garde son image fixe, le panneau expérimentateur garde son bouton de lecture, et le reset revient à la voiture éteinte.

## Toutes les commandes de l'inventaire (demande de l'équipe, 11/12/2026)

Les commandes de `inventaire_commandes_cockpit_v30_complet.json` sont cliquables et se guident à la voix, comme les antibrouillards.

- **Données.** `npm run inventory` (`tools/build-inventory.mjs`) génère [src/content/inventory.data.js](src/content/inventory.data.js) à partir de l'inventaire. Pour chaque commande, il reprend le nom, l'emplacement, les objets 3D, les anneaux `HALO_*`, le témoin et sa couleur, et la zone de l'écran. Le fichier de l'équipe n'est pas modifié.
- **Voix.** Les mots-clés et les textes de l'assistant sont dans [src/content/inventory.fr.js](src/content/inventory.fr.js), modifiable à la main. Les intentions sont rangées du plus précis au plus général. Un mot suivi de `$` doit être exact : « esp$ » ne reconnaît pas « j'espère », et « retro$ » ne reconnaît pas « retrouver ».
- **67 commandes branchées**, en plus des 5 déjà en place (antibrouillards, phares, A/C, les deux touches vocales) :
  - **21 interrupteurs à témoin** (régulateur, ESP OFF, frein de parking, feux de détresse, sièges chauffants…). Un appui allume le témoin dans la couleur de l'inventaire. Les témoins des feux de détresse et du SOS clignotent.
  - **34 touches, molettes, leviers et manettes sans état** (volume, lève-vitres, rétroviseurs, klaxon…). Les touches s'enfoncent ; les autres font briller brièvement leur anneau.
  - **12 zones tactiles de l'écran** (GPS, trajet, détection, applications, températures, sièges, ventilation). Elles n'ont pas d'anneau LED : un cadre bleu clignote autour de l'icône pour guider.
- **Guidage.** Les anneaux de la commande clignotent en bleu jusqu'à l'appui, ainsi que tous ceux d'une manette : 2 à gauche, 4 à droite. Le klaxon n'a pas d'anneau (choix de l'équipe) : c'est la pièce elle-même qui s'éclaire.
- **Zones de clic.** Elles sont calculées sur chaque pièce, avec une marge de 4 mm. La zone de la manette gauche exclut ses deux bagues, pour ne pas voler le clic des antibrouillards.
- **Écarts avec l'inventaire :**
  - **Klaxon :** `BTN_HORN` est remplacé dans le fichier par `STEERING_HUB_COVER` (propriété `remplace_par`), qui sert de zone de clic.
  - **Crans des bagues :** les 5 « positions » ne sont pas des touches. Ce sont des alias vocaux (« feux de position », « croisement »…) vers les deux bagues.
  - **Sélecteur de vitesses :** il a plusieurs témoins (P R N D), laissés tels que dans le fichier.
  - **Exclus :** le micro de l'écran (voyant seulement, décision de l'équipe) et les deux réglages du menu Véhicule, qui ne sont pas affichés à l'écran.
- **Contrat 3D.** Ces commandes ne figurent pas dans `data/interactions.json` (contrat du lot 1, non modifié). Elles sont marquées `source: 'inventaire v30'`. Le test du contrat vérifie toujours les 3 commandes du contrat, et un second test vérifie les commandes de l'inventaire.
- **VIK.** La table [src/content/vics.fr.js](src/content/vics.fr.js) pointe désormais vers les commandes de l'inventaire :
  - désembuage, essuie-glaces, feux de détresse, clignotant, radio, frein à main, marche arrière, rétroviseurs ;
  - le signal « telephone », qui renvoie vers l'application Téléphone.
  Avec Gemini, le prototype reconnaît en plus toute commande nommée par la personne, si le script de l'équipe n'en montre aucune, y compris les antibrouillards, absents de l'agent. Les emplacements de toutes les commandes sont ajoutés au contexte envoyé à Gemini, à la suite du script de l'équipe, pour que Louis décrive le bon endroit.
- **Limites connues :**
  - « buée » n'est volontairement pas un mot-clé : « le truc pour la buée » reste le cas de clarification du lot 1 (T07).
  - « ferme… » et « arrête… » restent l'ordre d'arrêter l'assistant : « fermer les portes » l'arrête. Dites « verrouiller les portes ».
  - Les molettes ne tournent pas : un appui suffit.

## Guidage vers une commande (demande de l'équipe, 11/12/2026)

Quand VIK, ou l'agent simulé, montre une commande au conducteur, seule la **zone d'éclairage prévue dans le fichier Blender** s'allume. Le prototype n'ajoute plus aucun contour.

- **Touches :** l'anneau LED `HALO_<ID>` de 0,5 mm sous la touche.
- **Bagues de la manette :** les deux filets de part et d'autre de la bague (`HALO_FOG_RING`, `HALO_LIGHT_RING`).
- **La lumière est bleue et clignote** (0,4 s allumée, 0,4 s éteinte) jusqu'à ce que la commande soit actionnée. Elle s'éteint alors aussitôt.
- **Couleur et force :** bleu (0,01 ; 0,12 ; 1) à la force 3. L'inventaire suggère « 6 à 10 bien visible », mais à la force 8 le rendu fait virer la lumière au blanc (vérifié sur capture).
- **Durée, guidage VIK :** il n'a plus de délai et reste jusqu'à l'action du conducteur. Il s'éteint aussi en cas de nouvelle demande, d'arrêt ou de reset.
- **Durée, agent simulé :** son guidage garde le délai de 20 s du lot 1 (A04).

## Bagues de la manette gauche (inventaire : « bague rotative crantée »)

Le fichier décrit le pivot de chaque bague (`CTRL_FOG_RING`, `CTRL_LIGHT_RING`) : « rotation autour de Z local (axe de la manette) ; la position active est celle placée face au repère blanc (angle -90°) ». Activer la commande fait tourner la bague d'un cran (animation de 0,2 s) :

- **Antibrouillards :** du repère « 0 » à « antibrouillards avant » (`CTRL_FOG_FRONT`, `angle_deg` −58°), soit une rotation de −32°.
- **Phares :** de AUTO (−90°, position par défaut) à « croisement » (`CTRL_LIGHTS_LOWBEAM`, −18°), soit −72°.
- **Désactivation :** la bague revient à sa position de départ.

Le test dans le navigateur mesure la position « antibrouillards avant » sur la bague : −58° au repos, −90° (face au repère) une fois enclenchée.

## Écran et activité de l'IA (décision de l'équipe, 11/12/2026)

- **L'écran central affiche l'interface de l'équipe telle quelle.** Le prototype ne pose plus rien par-dessus : ni écran d'assistant, ni boutons de réponse, ni voyant, ni combiné.
- **Aucune transcription n'est affichée** : ni ce que dit le conducteur, ni ce que dit l'IA. On l'entend seulement.
- **Seul le micro de la barre d'état (`CTRL_SCREEN_MIC`) montre l'activité de l'IA :**
  - pendant un échange (écoute, réponse, guidage, VIK en conversation), le micro est souligné en bleu et la pastille est verte ;
  - sans échange, il n'y a pas de soulignement et la pastille est rouge (état « inactif » de l'inventaire).
- **Les témoins bleus `TT_VOICE` et `TT_VOICE_CONSOLE` s'allument pendant l'écoute.**
- **Carte « Assistant prêt »** de la colonne d'infos, à droite du volant (demande de l'équipe, 11/12/2026) : pendant l'échange, son titre devient « Assistant à l'écoute », puis il revient à « Assistant prêt ».
  - Le texte fait partie de la texture de l'écran (`screen_continu_v29.png`). Seule la bande du titre est réécrite **dans** cette texture, par une copie partielle sur le GPU : rien n'est posé par-dessus l'écran et aucune texture n'est ajoutée.
  - Le vert (#7AD6C1), le fond (#1E242A), la taille et la position du texte sont mesurés sur l'image d'origine.
  - Le sous-titre « Appuyez sur le micro » ne change pas.
  - Comme la police d'origine (type Inter) n'est pas fournie, le navigateur prend la plus proche disponible : Segoe UI sur PC, Roboto sur Quest.
- **Panneau « Détection 360° »** (demande de l'équipe, 11/12/2026) : le fond blanc est passé en gris foncé (#2C3036), une fois pour toutes, au chargement.
  - Ce panneau est un rendu 3D (sol blanc, véhicules, ombres douces, marquages) : il n'y a pas de calque « fond » séparé. [`src/ui/screenPatches.js`](src/ui/screenPatches.js) repère le sol pixel par pixel. Il part du sol pur et s'étend de proche en proche tant que la teinte varie doucement, ce qui inclut les ombres et s'arrête aux contours.
  - Le sol devient gris foncé et les ombres sont assombries dans la même proportion. Véhicules, piétons, cycliste et marquages sont inchangés. Les bandes du passage piéton sont protégées, car leur dégradé interne les ferait confondre avec une ombre. L'en-tête est inversé : fond foncé, texte clair.
  - Comme pour la carte « Assistant », le calcul porte sur l'image d'origine et le résultat est recopié dans la texture de l'écran.
  - C'est une retouche d'un rendu : de très près, de petits liserés subsistent au contact de certaines ombres. Pour un résultat parfait, il faut refaire ce rendu avec un sol foncé dans l'outil de l'équipe ; l'image pourra alors simplement remplacer celle du fichier.
- **Les anneaux bleus `RING_LIGHT_VOICE` et `RING_LIGHT_VOICE_CONSOLE` restent allumés en permanence,** comme dans le fichier. Le prototype n'y touche plus.
- **Le micro de l'écran n'est pas cliquable.** Seules les deux touches vocales déclenchent l'assistant.

### Conséquences sur le parcours

- **Agent simulé :** sans boutons de réponse à l'écran, la demande se fait à la voix (VIK) ou, pour les tests, par le champ « dire » du panneau expérimentateur.
- **VIK :** quand le studio refuse le démarrage, l'explication apparaît dans le panneau expérimentateur (état VIK). Le cockpit n'affiche aucun texte.
- **Combiné et affichage tête haute :** ils font partie de la texture du modèle et sont statiques. Le combiné montre « D » et 50 km/h, même véhicule à l'arrêt.

## Bande LED pilotée par la vidéo (demande de l'équipe, 14/12/2026)

**Analyse de la vidéo.** La vidéo « video interactions finale(1).mp4 » a été analysée image par image :
- planches avant, côtés et arrière toutes les 0,5 s ;
- vérification à l'instant précis sur les moments clés ;
- indice de vitesse calculé sur la chaussée, pour repérer les freinages et les arrêts.

Bilan : 12 situations. Ce sont des piétons qui traversent ou marchent sur la chaussée, un cycliste qui double au ras de la portière, des voitures qui coupent la voie ou freinent devant, et un fourgon au carrefour. Elles sont listées dans `src/content/ledTimeline.fr.js`, une ligne par phase (début, fin, zone, niveau, direction, distance, perception). Ce fichier est modifiable par l'équipe.
- **Les niveaux sont des propositions à valider.**
- Deux coupes de montage, à 59,6 s et 85,44 s : aucune alerte ne les traverse.
- L'équipe de tournage n'est pas comptée.

**Règles de rendu** (`src/ledTimeline.js`, `src/led.js`, `src/ledSound.js`) :
- **Une seule zone à la fois.** À chaque instant, la bande montre le danger le plus grave, puis à gravité égale le moins perçu (latéral/caché, puis périphérique, puis central), puis le plus proche. Anti-clignotement : un changement de moins de 0,8 s est ignoré, sauf s'il est plus grave.
- **Repère central.** Il reste allumé en vert-turquoise tant que la voiture est démarrée et qu'il ne se passe rien. Au danger, il glisse en environ 0,25 s vers la zone du danger, en passant du jaune à l'orange puis au rouge (fondu), puis il revient au centre.
- **Son.** Des bips synthétisés, sans fichier. Ils sont plus rapides, plus aigus et plus forts avec la gravité, et sont placés du côté du danger (panoramique). Le son n'est autorisé qu'après un premier geste : clic, entrée dans le casque ou appui sur une commande.
- **Temps de réaction** (`reactionS: 1.0`). Chaque aggravation (passage à Grave ou à Très grave) est annoncée 1 s plus tôt que dans la vidéo, sans changer la zone et jamais avant l'apparition de l'usager.
- **Suivi de la vidéo.** La bande suit le temps réel de la lecture (pause, retour en arrière, changement de qualité). Elle s'éteint quand la vidéo s'arrête ou que la voiture est coupée.
- **Panneau.** Le bouton « Mode : automatique (vidéo) / manuel » bascule le pilotage ; un appui sur la grille passe en manuel. Le bouton « Son : activé / coupé » coupe ou rétablit les bips.

Les réglages se trouvent dans `src/content/led.fr.js` : couleurs, intensités, sons, repère, vitesse de glissement, panoramique.

## Mains plutôt que pointeurs en VR (demande de l'équipe, 15/12/2026)
- **Mains nues (mode principal).** On pose les manettes : le casque suit les mains, et l'on appuie sur une commande en la **touchant du bout de l'index**. La session VR demande le suivi des mains ; il doit aussi être activé dans les réglages du Quest.
- **Pas d'appui accidentel.** Un appui ne compte que si le doigt **arrive par l'avant** de la commande, c'est-à-dire s'il est passé juste devant dans la demi-seconde. Une main qui traverse le tableau de bord par le côté ou par derrière n'appuie sur rien. Tant que le doigt reste sur la commande, il ne compte qu'un appui. À quelques centimètres, un anneau de survol montre la commande visée.
- **Pointeurs laser désactivés par défaut.** Avec les manettes en main, les mains virtuelles appuient de la même façon, en touchant. Pour rétablir les pointeurs (rayon et gâchette), ajouter `?pointeurs=on` à l'adresse.
- **Vue spectateur.** Le public voit les mains de la personne : squelette des doigts couleur peau, 25 articulations par main. Avec une manette sans pointeur, il voit le point de contact.
- **Recentrage.** Sans manette, le geste système du Quest (bouton Meta, appui long) recentre la place conducteur, comme avant.

## Levier de vitesse : P au parking, pause pendant le trajet (demande de l'équipe, 15/12/2026)
- **Combiné, P R N D.** Tant que le levier n'a pas été actionné (voiture éteinte ou démarrée au parking), c'est **P** qui est encadré et blanc, et D est gris comme R et N. En marche avant, on retrouve l'image d'origine, avec D encadré. Les formes viennent de l'image d'origine : le cadre turquoise du D est déplacé, les lettres sont recolorées.
- **Levier pendant le trajet = pause.** Le prototype et la vidéo se figent : vidéo, volant, clignotant, vitesse, bande LED, et le ping de la bande se tait. Le combiné et le voyant du sélecteur passent sur **P**, sans l'inscription « DRIVE ». Un nouvel appui sur le levier fait reprendre et repasse en **D**. Pendant les 5 s d'arrêt du départ, la pause retient aussi le départ.
- **Start & Stop = retour au début,** même en pause : voiture éteinte, image fixe, pause levée. On redémarre ensuite par Start & Stop, puis le levier.
- **Pendant la pause,** seules ces deux commandes répondent ; les autres attendent la reprise.
- **Clignotant à mettre soi-même :** si la vidéo attendait la manette quand on a mis en pause, elle continue d'attendre après la reprise.
- **Écran spectateur :** il affiche « ⏸ Pause ».

## Sons fournis par l'équipe (15/12/2026)
Les deux fichiers déposés à la racine du dépôt sont des boucles de 20 s, à 90 battements par minute :
- `bruit clignotant` : un clic de relais par battement ;
- `bruit radar usagers.mp3` : un ping de sonar grave, qui s'éteint en 0,35 s.

Les fichiers d'origine sont versionnés à la racine du dépôt. Le prototype en tire des extraits courts, fabriqués par `npm run sounds` (`tools/build-sounds.mjs`, à partir des fichiers de la racine) :
- **Clic du clignotant** (`assets/sounds/clignotant-tic.mp3`) : extrait tel quel et rendu plus fort. Il est joué à chaque allumage de la flèche, pour tous les clignotants, y compris celui à mettre soi-même. Réglage : `CAR_SOUNDS.indicatorSample` dans `src/content/car.fr.js`.
- **Ping de la bande LED.** Après deux retours de l'équipe (« plus grave », puis « on n'aime pas »), le prototype propose **trois variantes dans la même tonalité grave** (environ 195 Hz, 5 demi-tons sous le fichier d'origine), toutes tirées du ping de l'équipe :
  - **Sonar** (`radar-sonar.mp3`, par défaut) : le ping seul, feutré, avec un léger écho ;
  - **Pulsation** (`radar-pulse.mp3`) : deux impulsions brèves et rondes (« ba-dum ») ;
  - **Carillon grave** (`radar-carillon.mp3`) : le ping et sa quinte, en retrait.

  On choisit la variante dans le panneau (section Bande LED > « Son du radar ») ; les boutons A, G et TG font écouter chaque niveau. Le choix est mémorisé sur l'appareil et repris par l'écran spectateur ; on peut aussi l'imposer par l'adresse avec `?radar=sonar|pulse|carillon`.

  Réglages : `LED_SOUND` et `LED_ALERTS[…].sound` dans `src/content/led.fr.js`, et les variantes (`VARIANTS`) dans `tools/build-sounds.mjs`.

| Niveau | Pings | Hauteur (`rate`) | Volume |
|---|---|---|---|
| Attention | 1 toutes les 2 s | ≈ 195 Hz (× 1) | 0,6 |
| Grave | 2 par seconde | ≈ 195 Hz (× 1) | 0,8 |
| Très grave | 4 par seconde | ≈ 218 Hz (× 1,12) | 1,15 |

Si un fichier ne se charge pas, le son synthétisé d'avant prend le relais. Un limiteur sur la sortie de la bande évite que les pings rapprochés du niveau rouge saturent.

## Écran central vivant : GPS et Détection 360° (demande de l'équipe, 15/12/2026)

L'interface reste **celle de l'écran du modèle**. Chaque bloc est redessiné à partir des pixels d'origine de `screen_continu_v29.png`, puis affiché sur une fine surface posée exactement sur l'écran. Cette surface utilise le même matériau, donc les mêmes reflets et la même intensité, et l'étalonnage du casque s'y applique.

Le code est dans `src/ui/screenLive.js`, et les mesures en pixels dans `cockpitModel.js` > `live`.

### GPS
Itinéraire : `src/content/route.fr.js`. Calcul : `src/navigation.js`.
- **Étapes :** l'itinéraire suit le trajet réel de la vidéo. Rue Principale, puis virage à droite à 36,4 s ; Rue des Tilleuls, puis virage à droite au STOP à 85,6 s ; enfin la rue le long du parc, jusqu'à l'arrivée à la fin de la vidéo. Les deux virages sont ceux mesurés pour le volant.
- **Distances :** elles sont intégrées à partir de la vitesse mesurée, soit environ 186 m au total. La distance au virage décompte en roulant et reste fixe à l'arrêt. Elle est arrondie comme sur un vrai GPS : 10 m sous 100 m, 50 m au-delà, « Maintenant » sous 8 m.
- **Carte :**
  - le tracé d'origine est effacé puis redessiné, en gris pour la partie parcourue et en turquoise pour le reste ;
  - la flèche de position avance sur le tracé et suit son orientation ;
  - le tracé se prolonge par la Rue des Tilleuls puis la rue le long du parc, jusqu'à l'épingle d'arrivée, reprise de la Vue du trajet ;
  - l'étiquette « Rue des Tilleuls » reste lisible par-dessus le tracé.
- **Encart de consigne :** il affiche la distance et la rue suivante ; sur la dernière étape, une flèche droite et « Arrivée ».
- **Vue du trajet :** elle montre la progression (ligne et point) et l'en-tête « Arrivée 16:44 · N m ».
- **Combiné et affichage tête haute :** ils affichent la même consigne. Ils sont retouchés dans leurs textures seulement quand l'affichage change.

### Détection 360°
Pistes : `src/content/detection.fr.js`. Calcul : `src/detection.js`.
- **Usagers montrés :** tous les usagers repérés dans la vidéo, y compris ceux qui ne méritent pas d'alerte LED. Chacun est placé à sa distance et sur son côté, dans la perspective de la route du panneau (point de fuite et voies de 3,5 m mesurés sur l'image).
- **Silhouettes :** ce sont les silhouettes grises 3D de l'image d'origine, découpées au chargement : véhicule, piéton, notre voiture. Le cycliste est composé du buste du piéton d'origine sur une roue, car le cycliste de l'image ne se détache pas proprement de son ombre. Les silhouettes d'origine sont effacées du sol.
- **Compteurs :** l'en-tête compte les véhicules, les piétons, les vélos et trottinettes.
- **Surlignage :** l'usager signalé par la bande LED est entouré de la couleur de son alerte.

### Rendu et performance
- Le panneau de détection est mis à jour 10 fois par seconde au plus, le GPS environ 3 fois par seconde, et seulement quand quelque chose change.
- Les toiles sont à 40 % de la résolution d'origine, encore environ 4 fois plus fines que ce que l'œil distingue à cette distance.
- La grande texture de l'écran n'est jamais retouchée en continu.

**Alimentation.** Voiture éteinte : rien. Au parking : panneau de détection seulement, la carte étant éteinte comme avant. En Drive : tout.

## Moins d'alertes, volant et clignotants (retour de l'équipe, 14/12/2026)

### Clignotant à mettre soi-même (décision de l'équipe, 15/12/2026)
**Situation.** Dans une seule situation de la vidéo, le clignotant ne part pas tout seul : à 68 s, la voiture est arrêtée derrière le véhicule qui a pilé (environ 4,3 s immobile), puis elle déboîte à gauche. C'est la plus longue fenêtre avant de tourner, et la voiture est à l'arrêt : cliquer n'y présente aucun danger. Réglages : `MANUAL_INDICATOR` dans `src/content/car.fr.js`.

**Déroulé.**
- **67,0 s, rappel :**
  - la flèche gauche du combiné s'allume fixe ;
  - l'extrémité de la manette gauche s'éclaire en vert. C'est la seule partie de la manette visible à gauche de la jante depuis le siège, et celle que l'on clique ; la flèche du combiné est en grande partie cachée par la jante ;
  - un petit son de rappel retentit (deux notes douces, distinctes du tic-tac).
- **70,6 s,** juste avant de tourner le volant : si le clignotant n'est pas mis, la vidéo attend, et le rappel sonore se répète toutes les 3 s.
- **Clic sur la manette gauche :** le clignotant gauche bat (flèche et tic-tac) jusqu'au retour du volant, et la vidéo repart si elle attendait.

Le reste du trajet ne change pas : les autres clignotants restent automatiques, y compris celui pour se rabattre juste après.

**Journal.**
- `indicator.prompt` : rappel, puis attente de la vidéo.
- `indicator.manual` : délai entre le rappel et le clic (`delayMs`) et durée d'attente de la vidéo (`videoWaitedMs`).

**Vue spectateur.** Le déroulé s'y reproduit : rappel, attente de la vidéo, puis reprise au clic du casque.

### Bande LED : alertes inutiles retirées
- **Alertes supprimées**, car sans danger réel :
  - le passage piéton avec STOP à 84 s, où il ne se passe rien ;
  - le fourgon aperçu 0,9 s avant la coupe de 85,4 s ;
  - le cycliste à 25 m à 19 s ;
  - la voiture qui tourne au loin à 58 s.
- **Voiture arrêtée = danger perçu** (`releaseOnStop` dans `src/content/ledTimeline.fr.js`). Dès que la voiture est arrêtée depuis 0,5 s, d'après la vitesse mesurée, l'alerte en cours se tait et la bande revient au repère vert. On ne suit plus la traversée du piéton ni la voiture qui tourne en nous frôlant. Après le redémarrage, seule une suite au moins **Grave** revient, par exemple le dépassement serré de la voiture arrêtée à 71 s.
- **Anti-clignotement :** un passage plus grave mais trop bref pour être lu (moins de 0,27 s) est fondu dans la plage précédente.

### Volant et clignotants
Données : `tools/build-steering.mjs`, lancé par `npm run steering` après `npm run speed`. Il produit `src/content/steering.data.js`.

**Mesure.** La rotation de la voiture vient du glissement horizontal du décor à l'horizon : valeur médiane de centaines de points suivis, bruit de caméra filtré. Résultat : virage à droite à 36–39 s ; écart à gauche puis retour à droite à 70,5–74 s, pour contourner la voiture arrêtée ; virage à droite au STOP à 85–88 s.

**Volant.** L'angle suit le modèle géométrique d'une voiture : empattement 2,6 m, démultiplication 14, butée 450°, rotation au plus 450°/s. Tout le groupe `STEERING_WHEEL` tourne autour de l'axe de la jante, calculé sur sa géométrie. Les zones cliquables des commandes du volant suivent la rotation : le bouton vocal reste utilisable en plein virage.

**Clignotants.** Ils s'allument environ 3 s avant le virage et s'éteignent au retour du volant :
- droite 33,5–40,25 s, pendant l'attente du passage de la voiture puis le virage ;
- gauche 68,25–72,25 s, pour déboîter ;
- droite 72,25–74,25 s, pour se rabattre ;
- droite 82,5–88,75 s, au STOP.

Ils battent à environ 90 par minute :
- la flèche du combiné s'allume en vert vif, par le shader de l'écran, sans retouche de texture ;
- un « tic-tac » de relais est synthétisé (volume : `indicatorVolume` dans `src/content/car.fr.js`) ;
- la manette gauche s'incline vers le haut pour la droite, vers le bas pour la gauche.

**Pause et arrêt.** En pause, volant et clignotant restent figés avec l'image. Voiture coupée ou au parking : volant droit, clignotants éteints.

## Sons du véhicule, DRIVE et vitesse (demande de l'équipe, 14/12/2026)

### Sons
Ils sont synthétisés dans `src/carSounds.js` : aucun fichier, aucun son existant copié. Ils sont pensés pour une voiture électrique, donc sans moteur thermique :
- **Start & Stop** (voiture éteinte → démarrée) : mise sous tension feutrée (≈ 1,2 s), puis carillon « prêt » en deux notes ;
- **levier sur D** : clic du sélecteur, puis deux notes brèves montantes.

Réglages (activation, volume) : `src/content/car.fr.js`. La bande LED et le véhicule partagent un seul contexte audio. Sur l'écran spectateur, les sons sont aussi joués, sauf pendant le rattrapage d'une séance en cours.

### DRIVE et vitesse
Ils sont réécrits dans les textures du modèle (`screen_continu_v29.png`, `screen_hud.png`), sans aucun objet posé par-dessus les écrans :
- **DRIVE**, en turquoise, sous la carte de la flèche du combiné, à hauteur de P R N D, tant que le levier est sur D ;
- **vitesse** au combiné (chiffres, et arc de 0 à 150 km/h) et dans l'affichage tête haute. Elle vaut 0 voiture éteinte, au parking et pendant l'arrêt de 5 s, puis la vitesse mesurée à chaque instant de la vidéo. En pause, la dernière valeur reste affichée.

Pour ménager le casque, le compteur est retouché au plus 2,5 fois par seconde : la texture fait 8000 px, et chaque retouche recalcule ses niveaux de détail.

### Mesure de la vitesse
Script `tools/build-speed.mjs`, à relancer par `npm run speed` si la vidéo change ; il produit `src/content/speed.data.js`. Il n'y a pas de GPS dans la vidéo :
- l'outil suit le glissement du bitume, environ 2 m devant la caméra, sur des centaines de points par image ;
- il retient la valeur médiane, ce qui neutralise un piéton ou une voiture qui passe dans le champ ;
- il convertit ce glissement en mètres grâce à la hauteur de la caméra (1,35 m).

Résultat : environ 10 à 12 km/h en croisière, au plus 14 km/h, précision ≈ ±25 %. On retrouve des arrêts complets à 23–27 s, 33–35 s, 66–70 s et 93–97 s, exactement aux dangers repérés. C'est la vitesse réelle du tournage, cohérente avec le défilement vu dans le casque. Le réglage `scale` de l'outil permet d'afficher plus vite, au prix de cette cohérence.

## Vue spectateur pour les présentations (demande de l'équipe, 14/12/2026)

Le public voit en temps réel, sur le vidéoprojecteur, ce que la personne voit et fait dans le casque.

### Mode d'emploi
1. Sur le PC, lancer `npm run serve:lan` comme d'habitude. Le terminal affiche deux adresses : celle du casque et celle de la **vue spectateur** (`…/prototype-starter/?spectateur&k=…`).
2. Sur le PC relié au vidéoprojecteur, ouvrir l'adresse spectateur dans Chrome ou Edge, puis appuyer sur **F11** pour passer en plein écran. Ce peut être le même PC que le serveur, ou un autre PC du même réseau.
3. Cliquer une fois sur l'encart « Vue spectateur » en haut à droite. Ce clic active le son de la bande LED sur le PC ; les navigateurs exigent un geste avant de jouer un son.
4. Dans le casque, ouvrir l'adresse habituelle et entrer en VR. Le bandeau du spectateur passe à « ● En direct du casque (VR) ».

### Fonctionnement
- Ce n'est **pas une recopie d'écran**. Le casque envoie au serveur ses actions (appuis, Start & Stop, levier, ce que déclenche VIK), l'état affiché par VIK, la pose de sa tête et de ses manettes, et le temps de la vidéo. Le PC redessine la même scène en pleine résolution.
- **Commandes.** Les actions sont rejouées avec leur heure d'origine : l'anti-rebond donne exactement les mêmes décisions que dans le casque, et les écrans, voyants, guidages bleus de VIK, démarrage et bande LED réagissent pareil.
- **Caméra.** Elle suit la tête du casque, avec un léger lissage (60 ms) pour le confort du public. Les rayons des manettes sont tracés jusqu'au point visé.
- **Vidéo 360°.** Elle est recalée en continu : un écart de moins de 0,4 s est corrigé en douceur, au-delà la vidéo saute directement au bon instant. Le calage de projection réglé dans le casque est repris.
- **Arrivée en retard.** Un spectateur ouvert en cours de séance rattrape l'état exact. Si la page du casque est rechargée, le spectateur repart de zéro, sans se recharger lui-même.
- **Plusieurs pages ouvertes.** Si la page du PC et celle du casque sont ouvertes en même temps, le spectateur suit **celle qui est en VR**. Pour qu'une page ne diffuse pas, ajouter `&diffusion=off` à son adresse.

### Ce qui n'est pas transmis
- La **voix de VIK** et les paroles de la personne : on les entend par le casque (ou par la diffusion Meta, option 1).
- Les **transcriptions** : le spectateur voit l'état de VIK (écoute, parle), pas les textes.
- Les **mains** suivies sans manette.

Rien n'est enregistré : le serveur garde l'historique de la séance en mémoire uniquement, pour le rattrapage.

### Réglages par l'adresse
- `&fov=75` : champ de vision vertical, en degrés.
- `&lissage=60` : lissage des mouvements de tête, en ms ; `0` pour aucun lissage.
- `&infos=off` : sans bandeau. La touche **H** affiche ou masque le bandeau.

### Vérification
`npm run spectator-check` ouvre deux navigateurs, l'un comme casque, l'autre comme spectateur, et contrôle :
- la caméra : moins de 0,1° d'écart ;
- les commandes et le guidage ;
- la vidéo : 0,05 s d'écart après un saut ;
- la bande LED ;
- le rattrapage d'un spectateur en retard et le rechargement du casque.

Captures : `test-output/13a-casque.png` et `13b-spectateur.png`. Reste à confirmer en casque réel : la pose de la tête **en VR**, que l'essai sans casque ne peut pas simuler.

## Vérifications

`npm test` : 121/121. `npm run smoke` : 94/94. Le test dans le navigateur vérifie :

- le chargement du cockpit v30 par défaut ;
- l'absence de surcouche sur l'écran ;
- l'état du micro et des témoins au repos, en écoute, pendant le guidage, quand VIK parle et quand le studio refuse le démarrage ;
- la touche vocale du volant et celle de la console ;
- la bague antibrouillards (guidage, activation, témoin) ;
- la bande LED ;
- l'appui du doigt en VR ;
- le chargement de la version Stellantis et de l'ancien cockpit.

La capture `test-output/03b-micro-ecran-ecoute.png` montre le micro pendant l'écoute. Rien n'a encore été vérifié en casque.

## Points ouverts

0. **Visibilité du guidage depuis la place conducteur.** Les filets font 0,5 mm. Les bagues de la manette gauche sont en partie cachées par la jante du volant depuis `ANCHOR_DRIVER_HEAD`. En VR, on peut se pencher ou regarder. À vérifier en casque ; si c'est trop discret, on peut allumer aussi la touche ou la bague elle-même.

1. **Performance en casque.** Le modèle demande 960 appels de rendu par image, pour un repère d'environ 100 à 150 sur Quest, et le fichier fait 147 Mo. C'est le même ordre de grandeur que la version précédente. À mesurer en casque.
2. **Commandes de l'inventaire.** Elles sont toutes branchées (voir plus haut). Les zones de clic des petites touches voisines (volant, porte) sont à vérifier en casque, au laser et au doigt.
3. **« Points à vérifier » de l'inventaire.** Ils sont laissés tels quels dans le fichier :
   - `HALO_START_STOP` est allumé en bleu, alors que les autres anneaux sont éteints ;
   - `TT_GEAR_D` est allumé ;
   - `HALO_VOICE`, `HALO_VOICE_CONSOLE`, `HALO_CLUSTER_NAV` et `HALO_GEAR_SELECTOR` gardent une couleur de départ orange. Pour les deux touches vocales, le prototype impose son bleu de guidage quand il les allume.
4. **Taille des fichiers pour GitHub.** Le GLB (147 Mo) et le `.blend` (255 Mo) dépassent la limite de 100 Mo par fichier.
