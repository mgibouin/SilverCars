// Niveaux d'alerte de la bande LED du pied du pare-brise — RÉGLAGES MODIFIABLES (demande de l'équipe, 11/12/2026).
// Pour l'instant, déclenchés à la main depuis le panneau expérimentateur (section « Bande LED »), zone par zone,
// pour régler couleurs et intensités avec les retours. Ensuite : déclenchement selon les événements de la vidéo.
//
// Ces niveaux s'ajoutent à ceux du dossier (data/config.json > led.levels : INFO, VIGILANCE, URGENT), non modifiés.
// Une seule zone allumée à la fois (règle du dossier : config.json > alerts.onePrimaryAlert).
//
//   color     : couleur de la LED
//   intensity : force d'émission (au-delà de ≈ 1,5, le rendu fait virer les couleurs vers le blanc ou le rose)
//   sound     : à venir (fichier son joué à l'allumage)

export const LED_ALERTS = {
  ATTENTION: { label: 'Attention', color: '#FFC21A', intensity: 1.2, sound: null },   // jaune
  GRAVE: { label: 'Grave', color: '#FF6A00', intensity: 1.3, sound: null },          // orange
  TRES_GRAVE: { label: 'Très grave', color: '#FF1408', intensity: 1.4, sound: null }, // rouge
};

/** Zones de la bande, de gauche à droite (cockpit v30) : extrême gauche = le long de la vitre conducteur
 *  (LEDSTRIP_SIDE_L_01–06) ; gauche 1–5, centre 6–11, droite 12–16 (pied du pare-brise, LEDSTRIP_SEG_*) ;
 *  extrême droite = le long de la vitre passager (LEDSTRIP_SIDE_R_01–06). */
export const LED_ZONES = { farLeft: 'Extrême gauche', left: 'Gauche', center: 'Centre', right: 'Droite', farRight: 'Extrême droite' };
