// Environnement extérieur 360° — RÉGLAGES MODIFIABLES.
// Fichiers générés par `npm run video` (voir tools/prepare-video.mjs) dans assets/environment/.

export const ENVIRONMENT = {
  sources: {
    '4k': 'assets/environment/env-4k.mp4',   // 3840×1920 — casque, grand écran
    '2k': 'assets/environment/env-2k.mp4',   // 2048×1024 — machine modeste, tests
  },
  defaultQuality: '4k',
  // Source : « video interactions finale(1).mp4 » (racine SilverCars, Insta360, 5760×2880 HEVC 25 i/s, 105,28 s).
  //   npm run video -- --src "../../../video interactions finale(1).mp4" --still 0.0
  // Image fixe extraite à `stillAtS` (doit correspondre à `--still` ci-dessus) : véhicule à l'arrêt à 0:00.
  still: 'assets/environment/env-still.jpg',
  stillAtS: 0.0,
  // Reflets et éclairage du cockpit, tirés de la même image : intérieur cohérent avec l'extérieur.
  envMap: 'assets/environment/env-map.jpg',
  durationS: 105.28,

  // Orientation : le centre de l'image équirectangulaire = sens de marche de la prise de vue.
  // Ajuster ici si l'avant du véhicule et la route ne coïncident pas (degrés, + = vers la gauche).
  yawOffsetDeg: 0,
  sphereRadiusM: 50,

  // Projection de la prise de vue (retour équipe du 11/12/2026 : en casque, « on survole la route » et « on roule sur
  // le trottoir »). Une sphère de 50 m centrée sur la tête met la route à 50 m en relief stéréo : on a l'impression de
  // voler. Le bas de l'image est donc posé sur un SOL PLAT à la hauteur de la caméra 360, et le centre de projection
  // est placé là où était la caméra par rapport aux yeux du conducteur.
  // Estimations sur la vidéo (image à 20 s) : bord gauche de la chaussée à 12,5° sous l'horizon, trottoir droit à 40°
  // → caméra à ≈ 1,35 m du sol, ≈ 1,6 m du trottoir de droite, soit ≈ 0,7 m à droite d'un conducteur dans sa voie.
  // Réglable en direct au panneau expérimentateur (mémorisé sur l'appareil) et par l'adresse :
  //   ?camH=1.35&camRight=0.7&camAhead=0&yaw=0
  projection: {
    cameraHeightM: 1.35,  // hauteur de la caméra 360 au tournage (sol de la vidéo)
    cameraRightM: 0.7,    // caméra à droite des yeux du conducteur (m)
    cameraAheadM: 0,      // caméra devant les yeux du conducteur (m)
    radiusM: 40,          // distance des façades (sphère) ; le sol est plat en dessous de l'horizon
    // Personne qui filme, juste derrière la caméra : secteur arrière très assombri (vitres arrière surteintées).
    // Angles depuis l'avant de l'image ; level = luminosité restante.
    rearTint: { fromDeg: 95, toDeg: 120, level: 0.05 },
  },

  // Synchronisation avec les scénarios.
  //   still : image fixe (véhicule à l'arrêt) — aucun mouvement, aucun décodage vidéo continu ;
  //   play  : lecture de fromS à toS (pause/reprise suivent la pause du scénario).
  // S1 se joue véhicule à l'arrêt (dossier §05) : image fixe.
  idle: { mode: 'still' },
  // Démarrage du véhicule (src/drive.js) : au levier de vitesse, première image pendant holdS secondes (« park »,
  // immobile), puis lecture de fromS à la fin de la vidéo.
  drive: { holdS: 5, fromS: 0 },
  scenarios: {
    S1_FOG_LIGHTS: { mode: 'still' },
    // TODO lot 2 : choisir le segment de trajet du carrefour et caler les événements sur le temps vidéo.
    S2_INTERSECTION_CYCLIST: { mode: 'play', fromS: 0, toS: 105.28 },
  },
};
