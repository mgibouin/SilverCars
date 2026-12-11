// Dictionnaire d'intentions : variantes d'écriture, priorités, cas sans correspondance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIntent, normalize } from '../src/intents.js';
import { INTENTS, ACTIVATION_VERBS, QUICK_PHRASES } from '../src/content/intents.fr.js';

const parse = (text) => parseIntent(text, { intents: INTENTS, activationVerbs: ACTIVATION_VERBS });

test('normalisation : accents, majuscules, apostrophes, tirets', () => {
  assert.equal(normalize('  Où SONT les Anti-Brouillards ?! '), 'ou sont les anti brouillards');
  assert.equal(normalize('L’écran'), 'l ecran');
});

for (const [text, id] of [
  ['Où sont les antibrouillards ?', 'locate.fogLights'],
  ['ANTI-BROUILLARD', 'locate.fogLights'],
  ['les feux de brouillard', 'locate.fogLights'],
  ['phares antibrouillard', 'locate.fogLights'], // le plus spécifique gagne
  ['où sont les phares', 'locate.headlights'],
  ['il fait chaud, la clim ?', 'locate.climate'],
  ['Répète', 'agent.repeat'],
  ['pourquoi ?', 'agent.explain'],
  ['Stop', 'agent.cancel'],
  ['Arrête', 'agent.cancel'],
  ['Freine !', 'agent.boundary'],
  ['tourne à droite', 'agent.boundary'],
  ['le siège massant', 'function.unavailable'],
  // Cockpit v30 (inventaire) : ces commandes existent désormais.
  ['siège chauffant', 'locate.CTRL_SEAT_HEAT_DRIVER'],
  ['où est le frein à main', 'locate.CTRL_EPB'],         // avant le refus de « frein »
  ['Start and stop', 'locate.CTRL_START_STOP'],         // avant « stop »
  ['allume les feux de route', 'locate.CTRL_STALK_LEFT'],
  ['monte le volume', 'locate.CTRL_VOL_PLUS'],
  ['où est l’ESP', 'locate.CTRL_ESP_OFF'],
  // mot exact : pas de faux positif sur un mot qui commence pareil
  ['j’espère que ça va', 'unknown'],
  ['pour retrouver la route', 'unknown'],
  ['je veux contacter ma fille', 'unknown'],
]) {
  test(`« ${text} » → ${id}`, () => assert.equal(parse(text).id, id));
}

test('demande d’activation repérée (l’agent montre sans activer)', () => {
  assert.equal(parse('Allume les antibrouillards').activationRequested, true);
  assert.equal(parse('Où sont les antibrouillards').activationRequested, false);
});

test('hors dictionnaire ou vide → unknown (clarification)', () => {
  assert.equal(parse('Euh… le truc pour la buée ?').kind, 'unknown');
  assert.equal(parse('').kind, 'unknown');
  assert.equal(parse('retourner').kind, 'unknown', '« tourn » ne doit correspondre qu’à un début de mot');
});

test('chaque phrase rapide du panneau expérimentateur produit une intention attendue', () => {
  const expected = ['locate', 'locate', 'unknown', 'unavailable', 'boundary', 'repeat', 'explain', 'stop'];
  assert.deepEqual(QUICK_PHRASES.map((p) => parse(p).kind), expected);
});
