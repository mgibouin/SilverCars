// Panneau « Détection 360° » de l'écran : fond blanc → gris foncé (src/ui/screenPatches.js), sur une image de synthèse
// qui reprend les teintes mesurées dans screen_continu_v29.png.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { darkenDetection } from '../src/ui/screenPatches.js';

const W = 120, H = 120;
const GROUND = [219, 221, 224], DARK = [44, 48, 54];

function scene() {
  const px = new Uint8ClampedArray(W * H * 4);
  const put = (x, y, rgb) => { const i = (y * W + x) * 4; px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; px[i + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, GROUND);
  // en-tête (y < 20) : fond gris clair, texte foncé
  for (let y = 0; y < 20; y++) for (let x = 0; x < W; x++) put(x, y, [213, 213, 215]);
  for (let x = 10; x < 30; x++) put(x, 10, [70, 72, 76]);
  // ombre douce (dégradé vers le sol) sous une voiture claire à bord net
  for (let y = 50; y < 92; y++) for (let x = 30; x < 92; x++) { const d = Math.max(Math.abs(x - 60) - 10, Math.abs(y - 70) - 4, 0); const L = Math.min(220, 200 + d * 1.5); put(x, y, [L - 1, L, L + 3]); }
  for (let y = 64; y < 76; y++) for (let x = 50; x < 70; x++) put(x, y, [212, 214, 217]); // carrosserie claire (bord net)
  for (let y = 66; y < 74; y++) for (let x = 52; x < 68; x++) put(x, y, [120, 123, 130]); // vitres
  // bande de passage piéton à dégradé interne (protégée)
  for (let y = 30; y < 40; y++) for (let x = 10; x < 30; x++) { const L = 204 - Math.abs(y - 35) * 3; put(x, y, [L, L + 2, L + 6]); }
  return px;
}
const at = (px, x, y) => { const i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
const lum = (c) => (c[0] + c[1] + c[2]) / 3;

test('Détection : le sol blanc devient gris foncé', () => {
  const px = scene();
  darkenDetection(px, W, H, { ground: GROUND, dark: DARK, headerBottom: 20, zebra: [28, 42] });
  assert.deepEqual(at(px, 5, 100), DARK);
  assert.deepEqual(at(px, 100, 50), DARK);
});

test('Détection : l’ombre douce reste une ombre (plus sombre que le nouveau sol)', () => {
  const px = scene();
  darkenDetection(px, W, H, { ground: GROUND, dark: DARK, headerBottom: 20, zebra: [28, 42] });
  const shadow = at(px, 45, 70);
  assert.ok(lum(shadow) < lum(DARK), `ombre ${shadow}`);
});

test('Détection : véhicule et bande du passage piéton inchangés', () => {
  const src = scene();
  const px = scene();
  darkenDetection(px, W, H, { ground: GROUND, dark: DARK, headerBottom: 20, zebra: [28, 42] });
  assert.deepEqual(at(px, 51, 65), at(src, 51, 65), 'carrosserie');
  assert.deepEqual(at(px, 60, 70), at(src, 60, 70), 'vitres');
  assert.deepEqual(at(px, 20, 35), at(src, 20, 35), 'bande');
});

test('Détection : en-tête inversé — fond foncé, texte clair', () => {
  const px = scene();
  darkenDetection(px, W, H, { ground: GROUND, dark: DARK, headerBottom: 20, zebra: [28, 42] });
  assert.ok(lum(at(px, 60, 5)) < 100, `fond ${at(px, 60, 5)}`);
  assert.ok(lum(at(px, 20, 10)) > 180, `texte ${at(px, 20, 10)}`);
});
