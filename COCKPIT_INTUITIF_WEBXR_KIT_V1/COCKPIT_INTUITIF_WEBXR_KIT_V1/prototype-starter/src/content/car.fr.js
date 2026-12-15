// Sons du véhicule — RÉGLAGES MODIFIABLES (demande de l'équipe, 14/12/2026). Voir src/carSounds.js.
//   enabled : sons activés · volume : 0 à 1 (multiplie tous les sons du véhicule)
//   indicatorVolume : volume du « tic-tac » des clignotants (0 à 1)
//   reminderVolume : volume du rappel « mettez votre clignotant »
//   indicatorSample : clic du clignotant (extrait de « bruit clignotant », fourni par l'équipe le 15/12/2026) ; null =
//                     « tic-tac » synthétisé
export const CAR_SOUNDS = { enabled: true, volume: 1, indicatorVolume: 0.8, reminderVolume: 0.9, indicatorSample: 'assets/sounds/clignotant-tic.mp3' };

// Clignotant à mettre SOI-MÊME (décision de l'équipe, 15/12/2026) : dans UNE situation de la vidéo, le clignotant ne
// part pas tout seul. Situation choisie : 68 s, la voiture est arrêtée derrière un véhicule qui a pilé (≈ 4,3 s immobile)
// puis déboîte à gauche pour le contourner. Déroulé :
//   promptAtS : la flèche du clignotant s'allume fixe au combiné + petit son de rappel (0,5 s après l'arrêt)
//   holdAtS   : juste avant de tourner le volant : si le clignotant n'est pas mis, la VIDÉO ATTEND le clic (rappel répété
//               toutes les reminderEveryS secondes), puis repart
//   control   : la commande à actionner (manette gauche, derrière le volant)
// Une fois mis, le clignotant bat jusqu'à la fin de la manœuvre (retour du volant, src/content/steering.data.js).
// Journal : indicator.prompt (rappel), indicator.manual (clic, délai depuis le rappel, attente vidéo ou non).
// null = tous les clignotants automatiques.
export const MANUAL_INDICATOR = {
  side: 'left',
  control: 'CTRL_STALK_LEFT',
  promptAtS: 67.0,
  holdAtS: 70.6,
  reminderEveryS: 3,
};
