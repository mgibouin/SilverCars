// Bande LED : niveaux d'alerte de l'équipe (src/content/led.fr.js) par zone, une seule zone à la fois.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLedView } from '../src/led.js';
import { LED_ALERTS, LED_ZONES } from '../src/content/led.fr.js';
import { loadData } from './helpers.mjs';

function fakeStrip() {
  const seg = () => ({ color: null, intensity: 0, on(c, l, i) { this.color = c; this.intensity = i; }, off() { this.color = null; this.intensity = 0; } });
  const six = () => [1, 2, 3, 4, 5, 6].map(seg);
  const regions = { farLeft: six(), left: [1, 2, 3, 4, 5].map(seg), center: [6, 7, 8, 9, 10, 11].map(seg), right: [12, 13, 14, 15, 16].map(seg), farRight: six() };
  return { regions, leds: createLedView({ config: loadData().config, regions, doc: {}, extraLevels: LED_ALERTS }) };
}

test('trois niveaux de l’équipe, cinq zones (dont les extrémités le long des vitres)', () => {
  assert.deepEqual(Object.keys(LED_ALERTS), ['ATTENTION', 'GRAVE', 'TRES_GRAVE']);
  assert.deepEqual(Object.keys(LED_ZONES), ['farLeft', 'left', 'center', 'right', 'farRight']);
});

for (const zone of Object.keys(LED_ZONES)) {
  for (const [level, alert] of Object.entries(LED_ALERTS)) {
    test(`zone ${zone} · ${alert.label} : toute la zone dans sa couleur, rien ailleurs`, () => {
      const { regions, leds } = fakeStrip();
      assert.equal(leds.set(zone, level), true);
      for (const [z, segs] of Object.entries(regions)) {
        for (const s of segs) assert.equal(s.color, z === zone ? alert.color : null, `${z}`);
      }
      assert.equal(leds.litCount(), regions[zone].length);
    });
  }
}

test('une seule zone à la fois ; « éteindre » éteint tout', () => {
  const { regions, leds } = fakeStrip();
  leds.set('left', 'ATTENTION');
  leds.set('right', 'TRES_GRAVE');
  assert.ok(regions.left.every((s) => s.color === null));
  assert.ok(regions.right.every((s) => s.color === LED_ALERTS.TRES_GRAVE.color));
  leds.clear();
  assert.equal(leds.litCount(), 0);
});

test('niveaux du dossier (config.json) toujours disponibles', () => {
  const { leds } = fakeStrip();
  assert.equal(leds.set('center', 'VIGILANCE'), true);
});
