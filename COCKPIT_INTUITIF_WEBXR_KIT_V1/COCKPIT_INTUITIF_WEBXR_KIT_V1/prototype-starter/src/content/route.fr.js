// Itinéraire GPS au fil de la vidéo — RÉGLAGES MODIFIABLES (demande de l'équipe, 15/12/2026).
// Les étapes suivent le trajet RÉEL de la vidéo : les deux virages à droite mesurés (src/content/steering.data.js :
// ≈ 36,4 s et ≈ 85,6 s). Distances calculées avec la vitesse mesurée (src/content/speed.data.js) : la distance au
// prochain virage décompte réellement pendant la conduite. Noms de rues : ceux de la carte de l'écran (fictifs) ;
// la 3e rue longe le parc de la carte.
//   turnAtS : instant du virage (temps vidéo, s) ; null = arrivée à la fin de la vidéo
//   turn    : 'right' | 'left' | 'arrive'
export const ROUTE = {
  legs: [
    { street: 'Rue Principale', turnAtS: 36.4, turn: 'right', next: 'Rue des Tilleuls' },
    { street: 'Rue des Tilleuls', turnAtS: 85.6, turn: 'right', next: 'Rue du Parc' },
    { street: 'Rue du Parc', turnAtS: null, turn: 'arrive', next: 'Arrivée' },
  ],
  startClock: '16:42', // heure de la barre d'état de l'écran au départ : heure d'arrivée = départ + durée du trajet
  labels: { arrive: 'Arrivée', now: 'Maintenant', arrived: 'Arrivé' },
};
