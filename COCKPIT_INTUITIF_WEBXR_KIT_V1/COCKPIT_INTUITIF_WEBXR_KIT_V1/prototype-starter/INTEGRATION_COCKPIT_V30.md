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
