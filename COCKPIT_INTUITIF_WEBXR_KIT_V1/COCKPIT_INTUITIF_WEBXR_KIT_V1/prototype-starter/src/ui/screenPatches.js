// Retouches de l'image de l'écran du modèle (texture screen_continu_v29.png), calculées dans le navigateur.
// Fonctions pures sur des pixels RGBA (Uint8ClampedArray d'un ImageData) : testables sans navigateur (tests/screen.test.mjs).

/**
 * Panneau « Détection 360° » : fond blanc → gris foncé (demande de l'équipe, 11/12/2026).
 * Le panneau est un RENDU 3D (sol blanc, véhicules, ombres douces, marquages) : il n'y a pas de calque « fond » à recolorer.
 *   1. Sol : remplissage depuis le sol pur (couleur `ground`), de proche en proche tant que la teinte varie doucement
 *      (pas < `step`) : les ombres douces sont incluses, les contours nets des véhicules et des marquages arrêtent le
 *      remplissage. Les bandes du passage piéton (`zebra`, lignes y) ont un dégradé interne : elles sont protégées.
 *   2. Sol et ombres → gris foncé `dark`, assombri dans le même rapport que l'ombre d'origine (les ombres restent des ombres).
 *   3. Bord anticrénelé entre le sol et un objet : mélange selon la proximité de la couleur du sol.
 *   4. En-tête (lignes y < `headerBottom`) : teintes inversées → fond gris foncé, texte clair.
 *   5. Bords du panneau (mélange avec le noir extérieur) : transition noir → gris foncé, sans liseré clair.
 * Coordonnées de `opts` dans le repère de la zone (pixels).
 */
export function darkenDetection(px, w, h, opts) {
  const { ground, dark, step = 2.5, headerBottom = 0, zebra = null, outsideMax = 20 } = opts;
  const n = w * h;
  const lum = new Float32Array(n);
  const sat = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    lum[i] = (r + g + b) / 3;
    sat[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }
  const src = new Uint8ClampedArray(px); // copie d'origine (lecture)
  const dist = (i) => Math.hypot(src[i * 4] - ground[0], src[i * 4 + 1] - ground[1], src[i * 4 + 2] - ground[2]);
  const groundL = (ground[0] + ground[1] + ground[2]) / 3;
  const darkL = (dark[0] + dark[1] + dark[2]) / 3;

  // 1. remplissage du sol
  const mask = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;
  for (let y = headerBottom; y < h; y++) {
    for (let x = 0; x < w; x++) { const i = y * w + x; if (dist(i) < 4) { mask[i] = 1; queue[tail++] = i; } }
  }
  const zebraAt = (y, i) => zebra && y >= zebra[0] && y <= zebra[1] && lum[i] > 150;
  while (head < tail) {
    const i = queue[head++];
    const x = i % w, y = (i / w) | 0;
    for (let k = 0; k < 4; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || ny < headerBottom || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (mask[j] || sat[j] >= 10 || lum[j] <= 120 || Math.abs(lum[j] - lum[i]) >= step || zebraAt(ny, j)) continue;
      mask[j] = 1;
      queue[tail++] = j;
    }
  }
  const set = (i, rgb) => { px[i * 4] = rgb[0]; px[i * 4 + 1] = rgb[1]; px[i * 4 + 2] = rgb[2]; };
  // 2. sol et ombres
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    const s = Math.min(1.05, lum[i] / groundL);
    set(i, dark.map((c) => Math.round(c * s)));
  }
  // 3. bord anticrénelé sol / objet
  for (let y = headerBottom; y < h; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (mask[i]) continue;
      if (!(mask[i - 1] || mask[i + 1] || (y > headerBottom && mask[i - w]) || (y < h - 1 && mask[i + w]))) continue;
      const m = Math.max(0, 1 - dist(i) / 60);
      set(i, [0, 1, 2].map((c) => Math.round(m * dark[c] + (1 - m) * src[i * 4 + c])));
    }
  }
  // 4. en-tête : inversion (fond clair → gris foncé, texte foncé → clair), noir extérieur intact
  for (let y = 0; y < Math.min(headerBottom, h); y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (lum[i] < outsideMax) continue;
      const nl = 255 + darkL - lum[i];
      set(i, [0, 1, 2].map((c) => Math.round(nl - (lum[i] - src[i * 4 + c]) + (dark[c] - darkL))));
    }
  }
  // 5. bords du panneau : pixels clairs voisins du noir extérieur = mélange noir / fond → noir / gris foncé
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (lum[i] < outsideMax || sat[i] >= 12 || mask[i]) continue;
      let edge = false;
      for (let dy = -2; dy <= 2 && !edge; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && lum[yy * w + xx] < outsideMax) { edge = true; break; }
        }
      }
      if (!edge || lum[i] < 120) continue; // texte ou objet sombre près du bord : inchangé
      const t = Math.min(1, Math.max(0, (lum[i] - outsideMax) / (groundL - outsideMax)));
      set(i, [0, 1, 2].map((c) => Math.round(10 + t * (dark[c] - 10))));
    }
  }
  return { groundPixels: mask.reduce((a, v) => a + v, 0) };
}
