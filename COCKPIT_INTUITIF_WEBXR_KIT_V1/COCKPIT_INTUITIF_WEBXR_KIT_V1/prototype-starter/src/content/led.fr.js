// Niveaux d'alerte de la bande LED du pied du pare-brise — RÉGLAGES MODIFIABLES (demande de l'équipe, 11/12/2026).
// Déclenchés par les dangers repérés dans la vidéo (src/content/ledTimeline.fr.js) ou à la main depuis le panneau
// expérimentateur (section « Bande LED »), zone par zone, pour régler couleurs, intensités et sons avec les retours.
//
// Ces niveaux s'ajoutent à ceux du dossier (data/config.json > led.levels : INFO, VIGILANCE, URGENT), non modifiés.
// Une seule zone allumée à la fois (règle du dossier : config.json > alerts.onePrimaryAlert).
//
//   color     : couleur de la LED
//   intensity : force d'émission (au-delà de ≈ 1,5, le rendu fait virer les couleurs vers le blanc ou le rose)
//   sound     : bip synthétisé (aucun fichier) — il s'intensifie avec la gravité :
//               hz = hauteur, perS = bips par seconde, gain = volume (0–1), ms = durée d'un bip

export const LED_ALERTS = {
  ATTENTION: { label: 'Attention', color: '#FFC21A', intensity: 1.2, sound: { hz: 660, perS: 1.2, gain: 0.10, ms: 90 } },   // jaune
  GRAVE: { label: 'Grave', color: '#FF6A00', intensity: 1.3, sound: { hz: 880, perS: 3, gain: 0.18, ms: 80 } },           // orange
  TRES_GRAVE: { label: 'Très grave', color: '#FF1408', intensity: 1.4, sound: { hz: 1175, perS: 6.5, gain: 0.28, ms: 60 } }, // rouge
};

// Repère lumineux (demande de l'équipe, 14/12/2026) : un point toujours allumé au centre quand la voiture est démarrée
// et qu'il ne se passe rien. Au danger, ce point GLISSE vers la zone du danger en prenant sa couleur (jaune → orange →
// rouge), puis revient au centre. Une seule zone allumée à la fois.
//   rest   : couleur, intensité et largeur (en segments) du point central au repos
//   glideMs: durée du glissement d'une zone à l'autre (rapide : le conducteur doit lire la direction d'un coup d'œil)
//   colorMs: durée du fondu de couleur entre deux niveaux
//   pan    : position du son dans l'espace selon la zone (−1 = tout à gauche, +1 = tout à droite)
//   glow   : halo lumineux autour des LED allumées
export const LED_GLIDE = {
  rest: { color: '#22E39A', intensity: 1.3, width: 2 }, // vert-turquoise « tout va bien » (distinct du bleu de VIK et des alertes)
  glideMs: 250,
  colorMs: 200,
  pan: { farLeft: -1, left: -0.55, center: 0, right: 0.55, farRight: 1 },
  // Halo lumineux autour des LED allumées : strength = force (× intensité de la LED), widthFactor = largeur du halo
  // par rapport au segment, heightM = hauteur du halo (m). strength: 0 = aucun halo.
  glow: { strength: 0.45, widthFactor: 1.6, heightM: 0.045 },
};

/** Zones de la bande, de gauche à droite (cockpit v30) : extrême gauche = le long de la vitre conducteur
 *  (LEDSTRIP_SIDE_L_01–06) ; gauche 1–5, centre 6–11, droite 12–16 (pied du pare-brise, LEDSTRIP_SEG_*) ;
 *  extrême droite = le long de la vitre passager (LEDSTRIP_SIDE_R_01–06). */
export const LED_ZONES = { farLeft: 'Extrême gauche', left: 'Gauche', center: 'Centre', right: 'Droite', farRight: 'Extrême droite' };
