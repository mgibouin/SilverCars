// Mains nues en VR : appui du bout de l'index sur la face avant d'une commande (src/ui/poke.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pokeZone } from '../src/ui/poke.js';

// Bouton de 8 × 6 cm, face avant à z = 0,01 (repère local de la commande).
const BTN = { w: 0.08, h: 0.06, y: 0, z: 0.01 };

test('doigt sur la face avant → appui', () => {
  assert.equal(pokeZone({ x: 0, y: 0, z: 0.012 }, BTN), 'press');
  assert.equal(pokeZone({ x: 0.03, y: -0.02, z: 0.0 }, BTN), 'press', 'un peu enfoncé, près du bord');
});

test('doigt à quelques cm devant → survol (anneau de focus), pas d’appui', () => {
  assert.equal(pokeZone({ x: 0, y: 0, z: 0.05 }, BTN), 'near');
});

test('doigt à côté, trop loin devant ou traversé de part en part → rien', () => {
  assert.equal(pokeZone({ x: 0.07, y: 0, z: 0.01 }, BTN), null, 'à côté');
  assert.equal(pokeZone({ x: 0, y: 0, z: 0.2 }, BTN), null, 'loin devant');
  assert.equal(pokeZone({ x: 0, y: 0, z: -0.1 }, BTN), null, 'derrière la commande');
});

test('zone décalée verticalement (ringY) respectée', () => {
  const chip = { w: 0.1, h: 0.03, y: 0.02, z: 0 };
  assert.equal(pokeZone({ x: 0, y: 0.02, z: 0 }, chip), 'press');
  assert.equal(pokeZone({ x: 0, y: -0.02, z: 0 }, chip), null);
});
