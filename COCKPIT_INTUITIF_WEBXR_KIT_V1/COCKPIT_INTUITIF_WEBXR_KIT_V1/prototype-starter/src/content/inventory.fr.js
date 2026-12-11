// Commandes du cockpit v30 issues de l'inventaire de l'équipe — RÉGLAGES MODIFIABLES.
// Données (noms, emplacements, objets 3D, témoins) : inventory.data.js, généré par « npm run inventory ».
// Ici : les mots-clés de la voix et les textes de l'assistant.
//
// Ces commandes s'ajoutent aux trois commandes du contrat 3D (controls.fr.js) : elles ne figurent pas dans
// data/interactions.json (contrat du lot 1, non modifié) — écart documenté dans INTEGRATION_COCKPIT_V30.md.
// Même règle que pour les antibrouillards : l'assistant MONTRE la commande (zone d'éclairage bleue qui clignote),
// seul le conducteur l'actionne.
//
// Mots-clés : même syntaxe que intents.fr.js (minuscules sans accents, suites de DÉBUTS de mots) ; « mot$ » = mot exact
// (la voix VIK passe par ce dictionnaire pour chaque phrase : « esp » seul reconnaîtrait « j'espère »).
// L'ordre est la priorité : le plus précis d'abord (« volume plus » avant « volume »).
import { INVENTORY } from './inventory.data.js';

/** En tête de liste : « Start & Stop » avant l'ordre « stop » donné à l'assistant ; frein de parking avant le refus des
 *  actions de conduite (« frein »). */
export const EARLY_KEYWORDS = [
  ['CTRL_START_STOP', ['start and stop', 'start et stop', 'start stop']],
  ['CTRL_EPB', ['frein de parking', 'frein a main', 'frein electrique', 'frein de stationnement']],
];

export const KEYWORDS = [
  // Volant
  ['CTRL_CRUISE', ['regulateur', 'cruise', 'vitesse de croisiere']],
  ['CTRL_LIMITER', ['limiteur']],
  ['CTRL_SPEED_PLUS', ['set plus', 'vitesse plus']],
  ['CTRL_SPEED_MINUS', ['set moins', 'vitesse moins']],
  ['CTRL_RES', ['reprise du regulateur', 'reprendre la vitesse', 'bouton res']],
  ['CTRL_CANCEL', ['cancel', 'suspendre le regulateur', 'suspendre le limiteur']],
  ['CTRL_VOL_PLUS', ['volume plus', 'monte le volume', 'augment le volume', 'monte le son', 'plus fort']],
  ['CTRL_VOL_MINUS', ['volume moins', 'baisse le volume', 'diminue le volume', 'baisse le son', 'moins fort']],
  ['CTRL_TRACK_NEXT', ['piste suivante', 'station suivante', 'chanson suivante', 'morceau suivant']],
  ['CTRL_TRACK_PREV', ['piste precedente', 'station precedente', 'chanson precedente', 'morceau precedent']],
  ['CTRL_PHONE_ANSWER', ['decroch', 'prendre l appel', 'repondre au telephone', 'journal d appel']],
  ['CTRL_PHONE_HANGUP', ['raccroch', 'refuser l appel']],
  ['CTRL_CLUSTER_NAV', ['molette du combine', 'molette du volant', 'pages du combine']],
  ['CTRL_HORN', ['klaxon', 'avertisseur sonore', 'corne$']],
  // Manettes derrière le volant (les bagues : controls.fr.js / intents.fr.js)
  ['CTRL_STALK_LEFT', ['clignot', 'feux de route', 'pleins phares', 'appel de phare', 'manette gauche']],
  ['CTRL_STALK_RIGHT', ['essuie', 'lave glace', 'lave vitre', 'manette droite']],
  // Planche de bord, à gauche du volant
  ['CTRL_ESP_OFF', ['esp$', 'antipatinage', 'anti patinage', 'controle de stabilite']],
  ['CTRL_LANE_ASSIST', ['maintien de voie', 'aide au maintien', 'franchissement de ligne']],
  ['CTRL_SPEED_ALERT_OFF', ['alerte de vitesse', 'alerte vitesse', 'isa$', 'alarme de vitesse', 'bip de vitesse']],
  ['CTRL_STEERING_HEAT', ['volant chauffant', 'chauffer le volant', 'chauffage du volant']],
  ['CTRL_CHARGE_FLAP', ['trappe de recharge', 'trappe de charge', 'prise de recharge', 'recharg']],
  ['CTRL_TAILGATE', ['hayon', 'coffre']],
  // Console : climatisation (les plus précis avant « clim », « chauffage », « temperature » des antibrouillards/clim)
  ['CTRL_CLIMATE_AUTO', ['clim auto', 'climatisation auto', 'mode auto']],
  ['CTRL_TEMP_PASSENGER', ['temperature passager', 'temperature cote passager', 'temperature du passager']],
  ['CTRL_TEMP_DRIVER', ['temperature conducteur', 'temperature cote conducteur', 'temperature de mon cote']],
  ['CTRL_FAN', ['ventil', 'soufflerie']],
  ['CTRL_AIRFLOW', ['repartition de l air', 'diffusion de l air', 'sortie d air', 'flux d air']],
  ['CTRL_RECIRC', ['recycl', 'recirculation', 'air exterieur']],
  ['CTRL_DEFROST_REAR', ['lunette arriere', 'degivrage arriere', 'degivrer l arriere', 'retroviseurs chauffants', 'retro chauffant']],
  ['CTRL_DEFROST_FRONT', ['desembu', 'degivr', 'pare brise']],
  ['CTRL_SEAT_HEAT_PASSENGER', ['siege chauffant passager', 'siege passager', 'chauffer le siege passager']],
  ['CTRL_SEAT_HEAT_DRIVER', ['siege chauffant', 'chauffer le siege', 'chauffage du siege', 'chauffe siege']],
  ['CTRL_HAZARD', ['warning', 'feux de detresse', 'detresse']],
  ['CTRL_MEDIA_POWER', ['multimedia', 'autoradio', 'radio$']],
  ['CTRL_VOLUME', ['volume', 'molette de volume']],
  // Console : conduite
  ['CTRL_GEAR_SELECTOR', ['selecteur', 'levier de vitesse', 'boite de vitesse', 'marche arriere', 'point mort', 'rapport$']],
  ['CTRL_PARK_BUTTON', ['bouton p', 'position parking', 'mode parking']],
  ['CTRL_START_STOP', ['start$', 'demarr', 'bouton de demarrage', 'contact$']],
  ['CTRL_AUTO_HOLD', ['auto hold', 'autohold', 'maintien a l arret']],
  // Porte conducteur et passager
  ['CTRL_MIRROR_FOLD', ['rabattre les retro', 'rabattement', 'replier les retro']],
  ['CTRL_MIRROR_SELECT_L', ['retroviseur gauche', 'retro gauche']],
  ['CTRL_MIRROR_SELECT_R', ['retroviseur droit', 'retro droit']],
  ['CTRL_MIRROR_ADJUST', ['retro$', 'retros$', 'retroviseur', 'regler les retro']],
  ['CTRL_DOOR_UNLOCK', ['deverrouill', 'ouvrir les portes']],
  ['CTRL_WINDOW_LOCK', ['securite enfant', 'bloquer les vitres', 'verrouillage des vitres']],
  ['CTRL_DOOR_LOCK', ['verrouill', 'condamnation']],
  ['CTRL_WINDOW_PASSENGER', ['vitre passager', 'fenetre passager']],
  ['CTRL_WINDOW_FR', ['vitre avant droite']],
  ['CTRL_WINDOW_RL', ['vitre arriere gauche']],
  ['CTRL_WINDOW_RR', ['vitre arriere droite']],
  ['CTRL_WINDOW_FL', ['vitre avant gauche', 'vitre conducteur', 'fenetre', 'leve vitre', 'vitre']],
  // Plafonnier, plancher
  ['CTRL_SOS', ['sos$', 'appel d urgence', 'urgence', 'ecall']],
  ['CTRL_HOOD_RELEASE', ['capot']],
  ['CTRL_FUEL_FLAP', ['trappe a carburant', 'trappe a essence', 'reservoir', 'carburant', 'essence']],
  // Écran central (zones tactiles) — après les commandes physiques du même nom
  ['CTRL_SCREEN_GPS_LIVE', ['gps$', 'carte$', 'la carte']],
  ['CTRL_SCREEN_TRIP_OVERVIEW', ['vue du trajet', 'trajet', 'itineraire', 'heure d arrivee']],
  ['CTRL_SCREEN_DETECTION', ['detection', 'pietons autour', 'vehicules autour']],
  ['CTRL_SCREEN_APP_NAVIGATION', ['navigation']],
  ['CTRL_SCREEN_APP_PHONE', ['telephone', 'appeler']],
  ['CTRL_SCREEN_APP_MUSIC', ['musique']],
  ['CTRL_SCREEN_APP_VEHICLE', ['application vehicule', 'menu vehicule', 'reglages du vehicule']],
  ['CTRL_SCREEN_TEMP_DRIVER', ['temperature conducteur a l ecran', 'temperature sur l ecran']],
  ['CTRL_SCREEN_TEMP_PASSENGER', ['temperature passager a l ecran']],
  ['CTRL_SCREEN_SEAT_HEAT_DRIVER', ['siege chauffant a l ecran', 'siege chauffant sur l ecran']],
  ['CTRL_SCREEN_SEAT_HEAT_PASSENGER', ['siege passager a l ecran']],
  ['CTRL_SCREEN_CLIMATE', ['clim a l ecran', 'ventilation a l ecran', 'climatisation sur l ecran']],
];

const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Entrées du catalogue des commandes (même forme que controls.fr.js). */
export const INVENTORY_CONTROLS = Object.fromEntries(INVENTORY.map((c) => [c.target, {
  label: c.label,
  chip: c.label,
  request: `Où est la commande « ${c.label} » ?`,
  answer: {
    discreet: `${c.label} : ${lc(c.place)}.`,
    standard: `${c.label} : ${lc(c.place)}. Je vous l’indique.`,
    explanatory: `${c.label} : ${lc(c.place)} (${lc(c.zone)}). Je vous l’indique ; actionnez la commande quand vous le souhaitez.`,
  },
  explain: `Vous avez demandé : ${c.label}. Je vous montre la commande, mais c’est vous qui décidez de l’actionner.`,
  momentary: c.kind !== 'latch', // touche, molette, levier ou zone d'écran : pas d'état allumé / éteint
  source: 'inventaire v30',
}]));

const toIntent = ([target, keywords]) => ({ id: `locate.${target}`, kind: 'locate', target, keywords });
export const INVENTORY_INTENTS_EARLY = EARLY_KEYWORDS.map(toIntent);
export const INVENTORY_INTENTS = KEYWORDS.map(toIntent);

/** Contexte donné à Gemini (VIK) avec le script de l'équipe : où se trouve chaque commande du cockpit. */
export function inventoryContext(contractControls) {
  const lines = ['Commandes du cockpit (emplacements exacts, à utiliser pour guider la personne ; ne jamais dire que tu actionnes une commande) :'];
  for (const c of Object.values(contractControls)) lines.push(`- ${c.label} : ${c.answer.discreet.split(' : ').slice(1).join(' : ')}`);
  for (const c of INVENTORY) lines.push(`- ${c.label} : ${lc(c.place)}`);
  return lines.join('\n');
}
