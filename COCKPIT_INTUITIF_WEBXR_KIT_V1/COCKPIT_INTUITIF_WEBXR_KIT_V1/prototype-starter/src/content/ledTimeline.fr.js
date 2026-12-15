// Dangers repérés dans la vidéo 360° — RÉGLAGES MODIFIABLES (demande de l'équipe, 14/12/2026).
// La bande LED suit ces alertes pendant la lecture de la vidéo (src/ledTimeline.js), en mode « automatique » du panneau.
//
// Origine : analyse image par image de « video interactions finale(1).mp4 » (planches avant / côtés / arrière toutes les
// 0,5 s, vérification image à l'instant précis sur les moments clés, indice de vitesse pour repérer freinages et arrêts).
// Retirées après le retour de l'équipe (14/12/2026), car sans danger réel : passage piéton et STOP à 84 s (personne),
// fourgon aperçu 0,9 s dans la rue de gauche avant la coupe de 85,4 s, cycliste à 25 m au carrefour (19 s), voiture qui
// tourne au loin à 58 s (20 à 35 m).
// Le NIVEAU est une proposition à valider par l'équipe. Coupes de montage à 59,6 s et 85,44 s : aucune alerte ne les
// traverse. L'équipe de tournage (personne en fourrure, personne à lunettes collées à la caméra) n'est pas comptée.
//
// RÈGLE : UNE SEULE zone allumée à la fois (charge mentale). À chaque instant, la bande montre le danger :
//   1. le plus grave ; 2. à gravité égale, le moins perçu (latéral/caché > périphérique > central) ; 3. le plus proche.
//
// Une alerte = un usager ; ses phases suivent son déplacement (zone) et l'évolution du risque (niveau).
//   fromS / toS : temps vidéo (s)        zone   : farLeft | left | center | right | farRight (src/content/led.fr.js)
//   level       : ATTENTION | GRAVE | TRES_GRAVE      bearingDeg : direction vue du conducteur (0 = devant, − = gauche)
//   distanceM   : distance estimée (±30 %)            perception : central | périphérique | latéral/caché
// Pour corriger : modifier une ligne (temps, zone, niveau) puis recharger la page. Couleurs, sons, repère : led.fr.js.

export const LED_TIMELINE = {
  minS: 0.8, // anti-clignotement : un changement de zone plus court est ignoré (sauf s'il est plus grave)
  // Voiture arrêtée = le conducteur a perçu le danger et réagi (retour de l'équipe, 14/12/2026) : l'alerte en cours se
  // tait (la bande revient au repère central) au lieu de suivre la traversée du piéton ou la voiture qui tourne. Après
  // le redémarrage, seule une suite au moins aussi grave que resumeMinLevel réapparaît (ex. dépassement serré).
  //   holdS : durée d'arrêt avant de taire · resumeKmh : vitesse de redémarrage (vitesse : src/content/speed.data.js)
  releaseOnStop: { holdS: 0.5, resumeKmh: 2, resumeMinLevel: 'GRAVE' },
  // Temps de réaction moyen du conducteur (≈ 1 s pour un danger attendu, 1,5 à 2 s pour un imprévu) : chaque
  // aggravation (→ Grave, → Très grave) est annoncée d'autant plus tôt que dans la vidéo. 0 = aucune anticipation.
  reactionS: 1.0,
  alerts: [
    { id: 'pietonne-traverse-16s', label: 'Piétonne qui traverse de droite à gauche, hors passage piéton', phases: [
      { fromS: 13.0, toS: 15.0, zone: 'right', level: 'ATTENTION', bearingDeg: 22, distanceM: 6, perception: 'central' },
      { fromS: 15.0, toS: 15.4, zone: 'right', level: 'GRAVE', bearingDeg: 16, distanceM: 3.6, perception: 'central' },
      { fromS: 15.4, toS: 16.0, zone: 'center', level: 'GRAVE', bearingDeg: 8, distanceM: 3.6, perception: 'central' },
      { fromS: 16.0, toS: 16.5, zone: 'center', level: 'TRES_GRAVE', bearingDeg: -5, distanceM: 3, perception: 'central' },
      { fromS: 16.5, toS: 17.5, zone: 'left', level: 'TRES_GRAVE', bearingDeg: -30, distanceM: 3, perception: 'central' },
      { fromS: 17.5, toS: 19.0, zone: 'farLeft', level: 'ATTENTION', bearingDeg: -63, distanceM: 3, perception: 'latéral/caché' },
    ] },
    { id: 'fourgon-carrefour-20s', label: 'Fourgon qui traverse le carrefour devant', phases: [
      { fromS: 15.5, toS: 22.5, zone: 'left', level: 'ATTENTION', bearingDeg: -30, distanceM: 15, perception: 'central' },
    ] },
    { id: 'pietonne-passage-24s', label: 'Piétonne qui longe le trottoir gauche puis traverse le passage piéton juste devant', phases: [
      { fromS: 21.0, toS: 22.5, zone: 'farLeft', level: 'ATTENTION', bearingDeg: -74, distanceM: 4, perception: 'latéral/caché' },
      { fromS: 22.5, toS: 24.5, zone: 'farLeft', level: 'GRAVE', bearingDeg: -57, distanceM: 3, perception: 'périphérique' },
      { fromS: 24.5, toS: 24.6, zone: 'farLeft', level: 'TRES_GRAVE', bearingDeg: -46, distanceM: 3, perception: 'périphérique' },
      { fromS: 24.6, toS: 26.3, zone: 'left', level: 'TRES_GRAVE', bearingDeg: -28, distanceM: 3, perception: 'central' },
      { fromS: 26.3, toS: 27.5, zone: 'center', level: 'TRES_GRAVE', bearingDeg: 0, distanceM: 3, perception: 'central' },
      { fromS: 27.5, toS: 28.5, zone: 'right', level: 'ATTENTION', bearingDeg: 23, distanceM: 4, perception: 'central' },
    ] },
    { id: 'voiture-sort-rue-droite-33s', label: 'Voiture qui sort de la rue de droite et nous frôle à contresens', phases: [
      { fromS: 29.5, toS: 31.5, zone: 'right', level: 'ATTENTION', bearingDeg: 35, distanceM: 11, perception: 'périphérique' },
      { fromS: 31.5, toS: 32.3, zone: 'right', level: 'GRAVE', bearingDeg: 20, distanceM: 4.5, perception: 'central' },
      { fromS: 32.3, toS: 32.5, zone: 'center', level: 'GRAVE', bearingDeg: 9, distanceM: 4.5, perception: 'central' },
      { fromS: 32.5, toS: 33.0, zone: 'center', level: 'TRES_GRAVE', bearingDeg: -3, distanceM: 1.5, perception: 'central' },
      { fromS: 33.0, toS: 33.9, zone: 'left', level: 'TRES_GRAVE', bearingDeg: -29, distanceM: 1.5, perception: 'central' },
      { fromS: 33.9, toS: 35.0, zone: 'farLeft', level: 'TRES_GRAVE', bearingDeg: -48, distanceM: 1.5, perception: 'périphérique' },
      { fromS: 35.0, toS: 36.0, zone: 'farLeft', level: 'ATTENTION', bearingDeg: -92, distanceM: 3, perception: 'latéral/caché' },
    ] },
    { id: 'cycliste-double-gauche-52s', label: 'Cycliste qui double par la gauche au ras de la portière et se rabat devant', phases: [
      { fromS: 51.0, toS: 51.5, zone: 'farLeft', level: 'GRAVE', bearingDeg: -138, distanceM: 2, perception: 'latéral/caché' },
      { fromS: 51.5, toS: 52.3, zone: 'farLeft', level: 'TRES_GRAVE', bearingDeg: -85, distanceM: 1, perception: 'latéral/caché' },
      { fromS: 52.3, toS: 52.5, zone: 'left', level: 'TRES_GRAVE', bearingDeg: -37, distanceM: 1, perception: 'périphérique' },
      { fromS: 52.5, toS: 53.3, zone: 'left', level: 'GRAVE', bearingDeg: -20, distanceM: 4, perception: 'central' },
      { fromS: 53.3, toS: 53.5, zone: 'center', level: 'GRAVE', bearingDeg: -11, distanceM: 4, perception: 'central' },
      { fromS: 53.5, toS: 56.0, zone: 'center', level: 'ATTENTION', bearingDeg: 1, distanceM: 10, perception: 'central' },
    ] },
    { id: 'voiture-devant-freine-65s', label: 'Voiture devant qui freine jusqu’à l’arrêt, puis que l’on dépasse en la frôlant', phases: [
      { fromS: 59.6, toS: 63.5, zone: 'center', level: 'ATTENTION', bearingDeg: -1, distanceM: 15, perception: 'central' },
      { fromS: 63.5, toS: 64.5, zone: 'center', level: 'GRAVE', bearingDeg: 0, distanceM: 10, perception: 'central' },
      { fromS: 64.5, toS: 66.0, zone: 'center', level: 'TRES_GRAVE', bearingDeg: 0, distanceM: 8, perception: 'central' },
      { fromS: 66.0, toS: 70.5, zone: 'center', level: 'ATTENTION', bearingDeg: -1, distanceM: 8, perception: 'central' },
      { fromS: 70.5, toS: 71.0, zone: 'center', level: 'GRAVE', bearingDeg: 6, distanceM: 2, perception: 'central' },
      { fromS: 71.0, toS: 72.0, zone: 'right', level: 'GRAVE', bearingDeg: 25, distanceM: 2, perception: 'central' },
      { fromS: 72.0, toS: 73.0, zone: 'farRight', level: 'GRAVE', bearingDeg: 70, distanceM: 1, perception: 'latéral/caché' },
    ] },
    { id: 'pietonne-sur-chaussee-79s', label: 'Piétonne qui marche sur la chaussée face à nous et ne s’écarte qu’au dernier moment', phases: [
      { fromS: 72.5, toS: 75.5, zone: 'center', level: 'ATTENTION', bearingDeg: -7, distanceM: 15, perception: 'central' },
      { fromS: 75.5, toS: 76.5, zone: 'left', level: 'ATTENTION', bearingDeg: -14, distanceM: 15, perception: 'central' },
      { fromS: 76.5, toS: 78.5, zone: 'left', level: 'GRAVE', bearingDeg: -20, distanceM: 6, perception: 'central' },
      { fromS: 78.5, toS: 79.1, zone: 'left', level: 'TRES_GRAVE', bearingDeg: -37, distanceM: 1.5, perception: 'périphérique' },
      { fromS: 79.1, toS: 79.5, zone: 'farLeft', level: 'TRES_GRAVE', bearingDeg: -50, distanceM: 1.5, perception: 'périphérique' },
      { fromS: 79.5, toS: 80.5, zone: 'farLeft', level: 'ATTENTION', bearingDeg: -88, distanceM: 1.5, perception: 'latéral/caché' },
    ] },
    { id: 'pietonne-passage-95s', label: 'Piétonne qui longe le trottoir gauche puis traverse le passage piéton juste devant', phases: [
      { fromS: 87.0, toS: 89.0, zone: 'left', level: 'ATTENTION', bearingDeg: -38, distanceM: 4, perception: 'périphérique' },
      { fromS: 89.0, toS: 92.0, zone: 'farLeft', level: 'ATTENTION', bearingDeg: -57, distanceM: 4, perception: 'périphérique' },
      { fromS: 92.0, toS: 93.5, zone: 'farLeft', level: 'GRAVE', bearingDeg: -65, distanceM: 3, perception: 'latéral/caché' },
      { fromS: 93.5, toS: 94.7, zone: 'farLeft', level: 'TRES_GRAVE', bearingDeg: -54, distanceM: 3, perception: 'périphérique' },
      { fromS: 94.7, toS: 96.2, zone: 'left', level: 'TRES_GRAVE', bearingDeg: -40, distanceM: 3, perception: 'périphérique' },
      { fromS: 96.2, toS: 97.1, zone: 'center', level: 'TRES_GRAVE', bearingDeg: 0, distanceM: 4, perception: 'central' },
      { fromS: 97.1, toS: 97.5, zone: 'right', level: 'TRES_GRAVE', bearingDeg: 19, distanceM: 4, perception: 'central' },
      { fromS: 97.5, toS: 98.5, zone: 'right', level: 'ATTENTION', bearingDeg: 35, distanceM: 4, perception: 'périphérique' },
    ] },
  ],
};
