// GPS et Détection 360° au fil de la vidéo (calculs, sans affichage).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { navAt, distanceAt, formatDistance, roundDistance } from '../src/navigation.js';
import { detectAt } from '../src/detection.js';
import { ROUTE } from '../src/content/route.fr.js';
import { SPEED } from '../src/content/speed.data.js';
import { STEERING } from '../src/content/steering.data.js';
import { DETECTION } from '../src/content/detection.fr.js';
import { LED_TIMELINE } from '../src/content/ledTimeline.fr.js';

test('GPS : les virages de l’itinéraire tombent sur les virages mesurés dans la vidéo', () => {
  const rightTurns = STEERING.indicators.filter((m) => m.side === 'right');
  for (const leg of ROUTE.legs.filter((l) => l.turnAtS != null)) {
    assert.ok(rightTurns.some((m) => leg.turnAtS >= m.fromS && leg.turnAtS <= m.toS), `virage à ${leg.turnAtS} s`);
  }
});

test('GPS : la distance au virage décompte avec la vitesse, l’étape change au virage, progression monotone', () => {
  let prev = navAt(ROUTE, SPEED, 0);
  assert.equal(prev.street, 'Rue Principale');
  assert.equal(prev.next, 'Rue des Tilleuls');
  for (let t = 0.5; t <= 105; t += 0.5) {
    const n = navAt(ROUTE, SPEED, t);
    assert.ok(n.progress >= prev.progress - 1e-9, `t=${t}`);
    if (n.leg === prev.leg) assert.ok(n.distToTurnM <= prev.distToTurnM + 1e-9, `t=${t}`);
    prev = n;
  }
  assert.equal(navAt(ROUTE, SPEED, 40).next, 'Rue du Parc');
  assert.equal(navAt(ROUTE, SPEED, 90).turn, 'arrive');
  assert.ok(Math.abs(navAt(ROUTE, SPEED, 105.28).remainingM) < 1);
  const stopped = [navAt(ROUTE, SPEED, 24), navAt(ROUTE, SPEED, 27)];
  assert.ok(Math.abs(stopped[0].distToTurnM - stopped[1].distToTurnM) < 0.5, 'voiture arrêtée : la distance ne bouge pas');
  assert.ok(distanceAt(SPEED, 105) > 100 && distanceAt(SPEED, 105) < 400, `${distanceAt(SPEED, 105)} m`);
});

test('GPS : arrondis d’affichage', () => {
  assert.equal(roundDistance(5), 0);
  assert.equal(roundDistance(64), 60);
  assert.equal(roundDistance(140), 150);
  assert.equal(formatDistance(3), 'Maintenant');
  assert.equal(formatDistance(37), '40 m');
});

test('Détection : usagers au bon endroit autour de la voiture, compteurs par catégorie', () => {
  const at52 = detectAt(DETECTION, 51.6);
  const bike = at52.users.find((u) => u.type === 'cycliste');
  assert.ok(bike && bike.x < 0, 'cycliste sur notre gauche');
  assert.equal(at52.counts.bikes, 1);
  const at65 = detectAt(DETECTION, 65);
  const car = at65.users.find((u) => u.id === 'voiture-devant-freine-65s');
  assert.ok(car.z > 5 && Math.abs(car.x) < 1, 'voiture devant, dans l’axe');
  assert.equal(detectAt(DETECTION, 45).users.length, 0, 'rien autour à 45 s');
  assert.equal(detectAt(DETECTION, 25).counts.pedestrians, 1, 'piétonne sur le passage');
});

test('Détection : chaque alerte de la bande LED a sa piste (surlignage possible)', () => {
  const ids = new Set(DETECTION.tracks.map((t) => t.id));
  for (const a of LED_TIMELINE.alerts) assert.ok(ids.has(a.id), a.id);
});
