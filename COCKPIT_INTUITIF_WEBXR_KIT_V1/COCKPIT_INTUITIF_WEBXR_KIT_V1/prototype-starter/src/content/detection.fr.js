// Usagers montrés dans le panneau « Détection 360° » de l'écran central — RÉGLAGES MODIFIABLES (demande du 15/12/2026).
// Même analyse de la vidéo que la bande LED (src/content/ledTimeline.fr.js), mais le panneau montre TOUS les usagers
// repérés autour de la voiture, y compris ceux qui ne méritent pas d'alerte (cycliste au loin, voiture qui tourne loin
// devant…) : détecter n'est pas alerter. L'usager signalé par la bande LED y est entouré de la couleur de l'alerte.
//
// Une piste = un usager : type (pieton | cycliste | trottinette | voiture | camion | deux-roues) et points [t, direction,
// distance] : t = temps vidéo (s), direction vue du conducteur (degrés, 0 = devant, − = gauche, ±180 = derrière),
// distance (m, ±30 %). Position entre deux points : interpolée. id = celui de l'alerte LED correspondante (surlignage).

export const DETECTION = {
  tracks: [
    { id: 'pietonne-traverse-16s', type: 'pieton', points: [[13.0, 22, 6], [14.0, 22, 6], [15.2, 16, 3.6], [15.7, 8, 3.6], [16.25, -5, 3], [17.0, -30, 3], [18.25, -63, 3], [19.0, -63, 3]] },
    { id: 'fourgon-carrefour-20s', type: 'camion', points: [[15.5, -30, 15], [19.0, -30, 15], [22.5, -30, 15]] },
    { id: 'cycliste-carrefour-19s', type: 'cycliste', points: [[19.0, 2, 25], [20.75, 2, 25], [22.5, 2, 25]] },
    { id: 'pietonne-passage-24s', type: 'pieton', points: [[21.0, -74, 4], [21.75, -74, 4], [23.5, -57, 3], [24.55, -46, 3], [25.45, -28, 3], [26.9, 0, 3], [28.0, 23, 4], [28.5, 23, 4]] },
    { id: 'voiture-sort-rue-droite-33s', type: 'voiture', points: [[29.5, 35, 11], [30.5, 35, 11], [31.9, 20, 4.5], [32.4, 9, 4.5], [32.75, -3, 1.5], [33.45, -29, 1.5], [34.45, -48, 1.5], [35.5, -92, 3], [36.0, -92, 3]] },
    { id: 'cycliste-double-gauche-52s', type: 'cycliste', points: [[51.0, -138, 2], [51.25, -138, 2], [51.9, -85, 1], [52.4, -37, 1], [52.9, -20, 4], [53.4, -11, 4], [54.75, 1, 10], [56.0, 1, 10]] },
    { id: 'voiture-tourne-carrefour-58s', type: 'voiture', points: [[56.5, -3, 35], [57.0, -3, 35], [58.25, 5, 20], [59.3, 15, 20], [59.6, 15, 20]] },
    { id: 'voiture-devant-freine-65s', type: 'voiture', points: [[59.6, -1, 15], [61.55, -1, 15], [64.0, 0, 10], [65.25, 0, 8], [68.25, -1, 8], [70.75, 6, 2], [71.5, 25, 2], [72.5, 70, 1], [73.0, 70, 1]] },
    { id: 'pietonne-sur-chaussee-79s', type: 'pieton', points: [[72.5, -7, 15], [74.0, -7, 15], [76.0, -14, 15], [77.5, -20, 6], [78.8, -37, 1.5], [79.3, -50, 1.5], [80.0, -88, 1.5], [80.5, -88, 1.5]] },
    { id: 'fourgon-arrive-gauche-85s', type: 'camion', points: [[84.5, -60, 15], [84.97, -60, 15], [85.44, -60, 15]] },
    { id: 'pietonne-passage-95s', type: 'pieton', points: [[87.0, -38, 4], [88.0, -38, 4], [90.5, -57, 4], [92.75, -65, 3], [94.1, -54, 3], [95.45, -40, 3], [96.65, 0, 4], [97.3, 19, 4], [98.0, 35, 4], [98.5, 35, 4]] },
  ],
};
