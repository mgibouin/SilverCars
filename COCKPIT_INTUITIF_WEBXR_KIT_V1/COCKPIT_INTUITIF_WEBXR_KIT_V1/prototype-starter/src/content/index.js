// Point d'entrée unique des contenus modifiables (textes, commandes, intentions, temporisations).
import { TEXTS } from './texts.fr.js';
import { CONTROLS } from './controls.fr.js';
import { INVENTORY_CONTROLS } from './inventory.fr.js';
import { INVENTORY } from './inventory.data.js';
import { INTENTS, ACTIVATION_VERBS, QUICK_PHRASES } from './intents.fr.js';
import { TIMINGS } from './timings.js';
import { ENVIRONMENT } from './environment.js';
import { LED_ALERTS, LED_GLIDE, LED_SOUND, LED_ZONES } from './led.fr.js';
import { LED_TIMELINE } from './ledTimeline.fr.js';
import { CAR_SOUNDS, MANUAL_INDICATOR } from './car.fr.js';
import { SPEED } from './speed.data.js';
import { STEERING } from './steering.data.js';
import { ROUTE } from './route.fr.js';
import { DETECTION } from './detection.fr.js';

export const CONTENT = Object.freeze({
  texts: TEXTS,
  // Commandes localisables : les 3 du contrat 3D (controls.fr.js), puis celles de l'inventaire v30 (inventory.fr.js).
  controls: { ...CONTROLS, ...INVENTORY_CONTROLS },
  contractControls: CONTROLS,
  inventory: INVENTORY,
  intents: INTENTS,
  activationVerbs: ACTIVATION_VERBS,
  quickPhrases: QUICK_PHRASES,
  timings: TIMINGS,
  environment: ENVIRONMENT,
  ledAlerts: LED_ALERTS,
  ledZones: LED_ZONES,
  ledTimeline: LED_TIMELINE,
  ledGlide: LED_GLIDE,
  ledSound: LED_SOUND,
  carSounds: CAR_SOUNDS,
  manualIndicator: MANUAL_INDICATOR,
  speed: SPEED,
  steering: STEERING,
  route: ROUTE,
  detection: DETECTION,
});
