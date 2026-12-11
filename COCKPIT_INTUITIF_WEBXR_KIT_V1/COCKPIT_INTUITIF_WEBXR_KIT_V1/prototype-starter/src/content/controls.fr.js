// Catalogue des commandes physiques que l'agent sait LOCALISER (jamais activer).
// Clés = noms obligatoires du contrat 3D (dossier §09). Textes à réviser librement.
// `answer` dépend du mode d'assistance (data/config.json > displayModes).
// Emplacements décrits = cockpit Stellantis (fiches du fichier Blender) : bagues de la manette gauche, bouton A/C de la console.

export const CONTROLS = {
  FOG_LIGHT_BUTTON: {
    label: 'Antibrouillards',
    chip: 'Antibrouillards',
    request: 'Où sont les antibrouillards ?',
    answer: {
      discreet: 'Antibrouillards : bague de la manette gauche, derrière le volant.',
      standard: 'Les antibrouillards se commandent avec une bague sur la manette gauche, derrière le volant. Je vous l’indique.',
      explanatory: 'Les antibrouillards se commandent avec une bague sur la manette gauche, derrière le volant, juste avant la bague des phares. Je vous l’indique ; actionnez-la quand vous le souhaitez.',
    },
    explain: 'Vous avez demandé les antibrouillards. Je vous montre la commande, mais c’est vous qui décidez de l’activer.',
    stateLabel: { on: 'Antibrouillards (simulation) : activés', off: 'Antibrouillards (simulation) : désactivés' },
  },
  HEADLIGHT_BUTTON: {
    label: 'Phares',
    chip: 'Phares',
    request: 'Où sont les phares ?',
    answer: {
      discreet: 'Phares : bague au bout de la manette gauche, derrière le volant.',
      standard: 'Les phares se commandent avec la bague d’éclairage au bout de la manette gauche, derrière le volant. Je vous l’indique.',
      explanatory: 'Les phares se commandent avec la bague d’éclairage au bout de la manette gauche, derrière le volant, juste après celle des antibrouillards. Je vous l’indique ; actionnez-la quand vous le souhaitez.',
    },
    explain: 'Vous avez demandé les phares. Je vous montre la commande, mais c’est vous qui décidez de l’activer.',
    stateLabel: { on: 'Phares (simulation) : allumés', off: 'Phares (simulation) : éteints' },
  },
  CLIMATE_CONTROL: {
    label: 'Climatisation',
    chip: 'Climatisation',
    request: 'Où est la climatisation ?',
    answer: {
      discreet: 'Climatisation : bouton A/C de la console centrale.',
      standard: 'La climatisation se commande avec le bouton A/C de la console centrale, sous l’écran. Je vous l’indique.',
      explanatory: 'La climatisation se commande avec le bouton A/C, dans la rangée de boutons de la console centrale, sous l’écran. Je vous l’indique ; appuyez dessus quand vous le souhaitez.',
    },
    explain: 'Vous avez demandé la climatisation. Je vous montre la commande, mais c’est vous qui décidez de l’activer.',
    stateLabel: { on: 'Climatisation (simulation) : en marche', off: 'Climatisation (simulation) : arrêtée' },
  },
};
