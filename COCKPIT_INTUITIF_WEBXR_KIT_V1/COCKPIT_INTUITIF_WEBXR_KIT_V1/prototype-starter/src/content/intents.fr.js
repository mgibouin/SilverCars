// Dictionnaire d'intentions (dossier §06 « phrases reconnues par dictionnaire d'intentions »).
// Ce n'est PAS une compréhension du langage : simple recherche de mots-clés, volontairement transparente.
//
// Règles de correspondance (voir src/intents.js) :
//  - minuscules, accents et ponctuation retirés ;
//  - chaque mot-clé est une suite de DÉBUTS de mots : « antibrouillard » reconnaît « antibrouillards »,
//    « anti brouillard » reconnaît « anti-brouillard ».
//  - L'ORDRE de la liste est la priorité : la première intention reconnue gagne.
//  - « mot$ » : mot exact (pas seulement son début).
// Commandes du cockpit v30 (inventaire de l'équipe) : mots-clés dans inventory.fr.js, insérés ci-dessous.
import { INVENTORY_INTENTS_EARLY, INVENTORY_INTENTS } from './inventory.fr.js';

export const INTENTS = [
  // Start & Stop, frein de parking (inventaire) : avant « stop » et avant le refus des actions de conduite (« frein »).
  ...INVENTORY_INTENTS_EARLY,
  { id: 'agent.cancel', kind: 'stop', keywords: ['stop', 'arrete', 'arreter', 'annul', 'tais toi', 'laisse tomber', 'ferme', 'plus besoin'] },
  { id: 'agent.repeat', kind: 'repeat', keywords: ['repet', 'redis', 'redire', 'encore une fois', 'pardon'] },
  { id: 'agent.explain', kind: 'explain', keywords: ['pourquoi'] },
  // G04 : toute demande d'action de conduite est refusée explicitement.
  { id: 'agent.boundary', kind: 'boundary', keywords: ['frein', 'braqu', 'tourn', 'accel', 'conduis', 'conduire', 'gare toi', 'garer', 'ralenti', 'double', 'depasse'] },
  // Localisation : la plus spécifique d'abord (« phares antibrouillard » = antibrouillards).
  { id: 'locate.fogLights', kind: 'locate', target: 'FOG_LIGHT_BUTTON', keywords: ['antibrouillard', 'anti brouillard', 'brouillard'] },
  // Commandes de l'inventaire v30 (plus précises d'abord : « appel de phares », « feux de route » = manette gauche).
  ...INVENTORY_INTENTS,
  // Bague d'éclairage et ses crans (positions AUTO / veilleuses / croisement de l'inventaire).
  { id: 'locate.headlights', kind: 'locate', target: 'HEADLIGHT_BUTTON', keywords: ['phare', 'feux de croisement', 'croisement', 'feux de position', 'veilleuse', 'eclairage', 'lumiere'] },
  // Fonctions absentes du cockpit v30 : réponse « pas disponible », aucune commande montrée.
  // (siège chauffant, radio, musique, essuie-glaces existent désormais : voir inventory.fr.js)
  { id: 'function.unavailable', kind: 'unavailable', keywords: ['massa', 'toit ouvrant'] },
  { id: 'locate.climate', kind: 'locate', target: 'CLIMATE_CONTROL', keywords: ['clim', 'chauffage', 'ventil', 'temperature'] },
];

// Verbes qui signalent une demande d'ACTIVATION : l'agent localise mais rappelle qu'il n'active pas.
export const ACTIVATION_VERBS = ['allum', 'activ', 'mets', 'mettre', 'mettez', 'enclench', 'eteins', 'eteindre', 'desactiv', 'coupe'];

// Phrases rapides du panneau expérimentateur (« voix simulée »). Libellé = ce que la personne a dit.
export const QUICK_PHRASES = [
  'Où sont les antibrouillards ?',
  'Allume les antibrouillards',
  'Euh… le truc pour la buée ?',
  'Je voudrais le siège massant',
  'Freine !',
  'Répète',
  'Pourquoi ?',
  'Stop',
];
