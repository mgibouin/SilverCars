// Écran central vivant (demande de l'équipe, 15/12/2026) : GPS et panneau « Détection 360° » au fil de la vidéo.
//
// L'interface reste CELLE DE L'ÉCRAN DU MODÈLE : chaque bloc est redessiné à partir des pixels d'origine de la texture
// (screen_continu_v29.png) — carte, rues, cartes de texte, sol et marquages du panneau, silhouettes grises 3D découpées
// dans l'image —, puis affiché sur une fine surface posée exactement sur l'écran (même matériau que l'écran, même
// éclairage). Pourquoi pas une retouche de la texture elle-même : elle fait 8000 px ; la mettre à jour 5 à 10 fois par
// seconde coûterait trop cher en casque. Ici : petites toiles (40 % de la résolution d'origine, encore 4 fois plus fines
// que ce que l'œil distingue à cette distance), redessinées seulement quand quelque chose change.
//
// Coordonnées : pixels de la texture (x vers la droite, y vers le bas). Réglages : profil du cockpit (cockpitModel.js > live).

export function createScreenLive({ THREE, mesh, rel, eye, image, darken, spec, texts }) {
  const [W, H] = spec.textureSize;
  const S = spec.scale ?? 0.4;
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const font = (weight, px) => `${weight} ${px}px ${spec.family}`;
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

  // ---------- géométrie : point de l'écran pour une coordonnée de texture ----------
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const uvA = geo.attributes.uv;
  const index = geo.index ? geo.index.array : Array.from({ length: pos.count }, (_, i) => i);
  const M = rel(mesh);
  const tri = [];
  for (let i = 0; i < index.length; i += 3) tri.push([index[i], index[i + 1], index[i + 2]]);
  function uvTo3D(px, py) {
    const u = px / W;
    const v = py / H; // glTF : v compté depuis le haut (comme les pixels)
    // Triangle qui contient le point ; à défaut (bord de l'image hors de l'écran), le plus proche, prolongé.
    let best = null;
    let bestOut = Infinity;
    for (const [a, b, c] of tri) {
      const ax = uvA.getX(a), ay = uvA.getY(a), bx = uvA.getX(b), by = uvA.getY(b), cx = uvA.getX(c), cy = uvA.getY(c);
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(d) < 1e-12) continue;
      const l1 = ((by - cy) * (u - cx) + (cx - bx) * (v - cy)) / d;
      const l2 = ((cy - ay) * (u - cx) + (ax - cx) * (v - cy)) / d;
      const l3 = 1 - l1 - l2;
      const out = -Math.min(l1, l2, l3);
      if (out < bestOut) { bestOut = out; best = [a, b, c, l1, l2, l3]; }
      if (out <= 1e-4) break;
    }
    if (!best || bestOut > 2) return null;
    const [a, b, c, l1, l2, l3] = best;
    return new THREE.Vector3().fromBufferAttribute(pos, a).multiplyScalar(l1)
      .add(new THREE.Vector3().fromBufferAttribute(pos, b).multiplyScalar(l2))
      .add(new THREE.Vector3().fromBufferAttribute(pos, c).multiplyScalar(l3))
      .applyMatrix4(M);
  }

  /** Surface posée sur l'écran au-dessus d'un rectangle de la texture (grille qui épouse un écran galbé). */
  function overlay(rect, name) {
    const [x, y, w, h] = rect;
    const nx = 8, ny = 10;
    const verts = [];
    const uvs = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const p = uvTo3D(x + (w * i) / nx, y + (h * j) / ny);
        if (!p) return null;
        verts.push(p);
        uvs.push(i / nx, 1 - j / ny);
      }
    }
    // Décollement de 0,4 mm vers le conducteur (au-dessus de l'écran, sans scintillement).
    const c = verts[Math.floor(verts.length / 2)];
    const n = new THREE.Vector3().subVectors(verts[nx], verts[0]).cross(new THREE.Vector3().subVectors(verts[ny * (nx + 1)], verts[0])).normalize();
    if (n.dot(new THREE.Vector3().subVectors(eye, c)) < 0) n.negate();
    const arr = new Float32Array(verts.length * 3);
    verts.forEach((p, k) => p.clone().addScaledVector(n, 0.0004).toArray(arr, k * 3));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
    g.setIndex(idx);
    g.computeVertexNormals();
    const cv = canvas(w * S, h * S);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    // Même matériau que l'écran (reflets, intensité d'émission), avec la toile comme image émise.
    const mat = mesh.material.clone();
    mat.map = null;
    mat.emissiveMap = tex;
    mat.onBeforeCompile = THREE.Material.prototype.onBeforeCompile;
    mat.customProgramCacheKey = THREE.Material.prototype.customProgramCacheKey;
    delete mat.userData.ciGraded; // l'étalonnage du casque s'y applique comme au reste de la scène
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -1;
    mat.polygonOffsetUnits = -4;
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.visible = false;
    m.raycast = () => {};
    return { mesh: m, canvas: cv, tex, rect };
  }

  /** Pixels d'origine d'une zone (toile pleine résolution). */
  function region([x, y, w, h]) {
    const c = canvas(w, h);
    c.getContext('2d', { willReadFrequently: true }).drawImage(image, x, y, w, h, 0, 0, w, h);
    return c;
  }
  const pixel = (c, rect, x, y) => Array.from(c.getContext('2d', { willReadFrequently: true }).getImageData(Math.round(x - rect[0]), Math.round(y - rect[1]), 1, 1).data.slice(0, 3));
  /** Police dont le texte de référence prend la largeur mesurée sur l'image. */
  function fitFont(g, weight, text, width) {
    g.font = font(weight, 100);
    return font(weight, (100 * width) / g.measureText(text).width);
  }
  /** Bouche-trou : pixels masqués remplacés par l'interpolation des plus proches non masqués (ligne, sinon colonne). */
  function inpaint(img, w, h, masked) {
    const d = img.data;
    const out = new Uint8ClampedArray(d);
    const R = 70;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!masked[i]) continue;
        let l = -1, r = -1;
        for (let k = 1; k <= R; k++) { if (l < 0 && x - k >= 0 && !masked[i - k]) l = x - k; if (r < 0 && x + k < w && !masked[i + k]) r = x + k; if (l >= 0 && r >= 0) break; }
        let a, b, f;
        if (l >= 0 && r >= 0) { a = y * w + l; b = y * w + r; f = (x - l) / (r - l); } else {
          let u = -1, dn = -1;
          for (let k = 1; k <= R; k++) { if (u < 0 && y - k >= 0 && !masked[i - k * w]) u = y - k; if (dn < 0 && y + k < h && !masked[i + k * w]) dn = y + k; if (u >= 0 && dn >= 0) break; }
          if (u < 0 && dn < 0) continue;
          a = (u >= 0 ? u : dn) * w + x; b = (dn >= 0 ? dn : u) * w + x; f = u >= 0 && dn >= 0 ? (y - u) / (dn - u) : 0;
        }
        for (let c = 0; c < 3; c++) out[i * 4 + c] = d[a * 4 + c] + (d[b * 4 + c] - d[a * 4 + c]) * f;
      }
    }
    d.set(out);
  }

  // =====================================================================================================
  // GPS : carte + carte « Vue du trajet »
  // =====================================================================================================
  const mp = spec.map;
  const map = overlay(mp.rect, 'LIVE_MAP');
  let mapBase = null;
  const sprite = { label: null, pin: null };
  let routePts = null;
  if (map) {
    const [rx, ry, rw, rh] = mp.rect;
    const src = region(mp.rect);
    const g = src.getContext('2d', { willReadFrequently: true });
    // Étiquette de rue posée par-dessus le tracé, et épingle d'arrivée (copiées avant tout effacement).
    const cut = (r, alphaOf) => {
      const c = canvas(r[2], r[3]);
      const cg = c.getContext('2d', { willReadFrequently: true });
      cg.drawImage(src, r[0] - rx, r[1] - ry, r[2], r[3], 0, 0, r[2], r[3]);
      const im = cg.getImageData(0, 0, r[2], r[3]);
      for (let i = 0; i < im.data.length; i += 4) im.data[i + 3] = alphaOf(im.data[i], im.data[i + 1], im.data[i + 2]);
      cg.putImageData(im, 0, 0);
      return c;
    };
    sprite.label = cut(mp.label, (r, gg, b) => Math.max(0, Math.min(255, (Math.min(r, gg, b) - 150) * 3)));
    const bg = mp.trip.bg;
    sprite.pin = cut(mp.pin.from, (r, gg, b) => Math.max(0, Math.min(255, (Math.hypot(r - bg[0], gg - bg[1], b - bg[2]) - 25) * 5)));
    // Effacement du tracé turquoise (et de sa pointe) et de la flèche de position, sur la carte seulement.
    const im = g.getImageData(0, 0, rw, rh);
    const masked = new Uint8Array(rw * rh);
    const mapBottom = mp.mapBottom - ry;
    for (let y = 0; y < Math.min(rh, mapBottom); y++) {
      for (let x = 0; x < rw; x++) {
        const i = y * rw + x;
        const r = im.data[i * 4], gg = im.data[i * 4 + 1], b = im.data[i * 4 + 2];
        if (b - r > 45 && gg - r > 35 && !mp.keep.some(([kx, ky, kw, kh]) => x + rx >= kx && x + rx < kx + kw && y + ry >= ky && y + ry < ky + kh)) masked[i] = 1;
      }
    }
    for (const [cx, cy, rad] of mp.discs) {
      for (let y = Math.max(0, cy - rad - ry); y < Math.min(rh, cy + rad - ry); y++) {
        for (let x = Math.max(0, cx - rad - rx); x < Math.min(rw, cx + rad - rx); x++) {
          if (Math.hypot(x + rx - cx, y + ry - cy) <= rad) masked[y * rw + x] = 1;
        }
      }
    }
    // élargir d'un pixel (bord anticrénelé)
    const grow = masked.slice();
    for (let y = 1; y < rh - 1; y++) for (let x = 1; x < rw - 1; x++) { const i = y * rw + x; if (!masked[i] && (masked[i - 1] || masked[i + 1] || masked[i - rw] || masked[i + rw])) grow[i] = 1; }
    inpaint(im, rw, rh, grow);
    g.putImageData(im, 0, 0);
    // Ancien point de progression de la Vue du trajet : effacé (fond moyen autour).
    const [ox, oy, orad] = mp.trip.oldDot;
    const ring = [];
    for (let a = 0; a < 16; a++) ring.push(pixel(src, mp.rect, ox + Math.cos(a / 16 * Math.PI * 2) * (orad + 6), oy + Math.sin(a / 16 * Math.PI * 2) * (orad + 6)));
    const avg = [0, 1, 2].map((k) => Math.round(ring.reduce((s, p) => s + p[k], 0) / ring.length));
    g.fillStyle = rgb(avg);
    g.beginPath(); g.arc(ox - rx, oy - ry, orad, 0, Math.PI * 2); g.fill();
    mp.trip.todo ??= pixel(region(mp.rect), mp.rect, ...mp.trip.todoAt);
    // Base réduite (dessinée à chaque mise à jour) + mesures de texte.
    mapBase = canvas(rw * S, rh * S);
    mapBase.getContext('2d').drawImage(src, 0, 0, rw * S, rh * S);
    // Tracé complet (déjà parcouru avant le départ + étapes) et longueurs cumulées.
    routePts = { before: mp.route.before, legs: mp.route.legs };
  }

  const segLen = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  function pointAlong(pts, f) {
    const total = segLen(pts);
    let d = Math.max(0, Math.min(1, f)) * total;
    for (let i = 1; i < pts.length; i++) {
      const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= L || i === pts.length - 1) {
        const k = L ? Math.min(1, d / L) : 0;
        return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k,
          heading: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), i };
      }
      d -= L;
    }
    return { x: pts[0][0], y: pts[0][1], heading: 0, i: 1 };
  }
  /** Coupe une ligne brisée à la fraction f : [partie parcourue, partie restante]. */
  function splitAt(pts, f) {
    const p = pointAlong(pts, f);
    return [[...pts.slice(0, p.i), [p.x, p.y]], [[p.x, p.y], ...pts.slice(p.i)]];
  }
  function stroke(g, pts, color, width) {
    if (pts.length < 2) return;
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke();
  }
  function navArrow(g, x, y, heading, r) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(28,34,42,0.88)';
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3; g.stroke();
    g.rotate(heading + Math.PI / 2);
    g.fillStyle = '#FFFFFF';
    const s = r * 0.62;
    g.beginPath(); g.moveTo(0, -s * 1.15); g.lineTo(s * 0.78, s * 0.85); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.78, s * 0.85); g.closePath(); g.fill();
    g.restore();
  }
  function straightIcon(g, [x, y, w, h], color) {
    g.fillStyle = color;
    const cx = x + w / 2;
    const bw = w * 0.22;
    g.fillRect(cx - bw / 2, y + h * 0.32, bw, h * 0.66);
    g.beginPath(); g.moveTo(cx, y + h * 0.04); g.lineTo(cx + w * 0.42, y + h * 0.4); g.lineTo(cx - w * 0.42, y + h * 0.4); g.closePath(); g.fill();
  }
  /** Texte réécrit dans une case : police calée sur le texte d'origine (ref), case effacée (clear), largeur bornée. */
  function textBox(g, box, text, { color, weight, ref, bg, align = 'left', clear = null, maxW = null }) {
    const [x, y, w, h] = box;
    if (bg && clear) { g.fillStyle = rgb(bg); g.fillRect(...clear); }
    g.font = fitFont(g, weight, ref, w);
    g.fillStyle = typeof color === 'string' ? color : rgb(color);
    g.textBaseline = 'alphabetic';
    g.textAlign = align;
    const ax = align === 'right' ? x + w : align === 'center' ? x + w / 2 : x;
    g.fillText(text, ax, y + h, maxW ?? undefined);
  }

  let mapKey = '';
  function drawMap(nav) {
    if (!map) return false;
    const key = [nav.leg, Math.round(nav.legFraction * 400), nav.distLabel, nav.remainingLabel].join('|');
    if (key === mapKey) return false;
    mapKey = key;
    const [rx, ry] = mp.rect;
    const g = map.canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(mapBase, 0, 0);
    g.setTransform(S, 0, 0, S, -rx * S, -ry * S);
    // Tracé : parcouru (gris) / restant (turquoise), flèche de position sur l'étape en cours.
    const legs = routePts.legs;
    const done = [...routePts.before];
    const todo = [];
    legs.forEach((leg, i) => {
      if (i < nav.leg) done.push(...leg);
      else if (i === nav.leg) { const [a, b] = splitAt(leg, nav.legFraction); done.push(...a); todo.push(...b); } else todo.push(...leg);
    });
    stroke(g, todo, mp.route.color, mp.route.width);
    stroke(g, done, mp.route.done, mp.route.width);
    g.drawImage(sprite.label, mp.label[0], mp.label[1]);
    const end = legs.at(-1).at(-1);
    g.drawImage(sprite.pin, end[0] - mp.pin.from[2] / 2, end[1] - mp.pin.from[3]);
    const here = pointAlong(legs[nav.leg], nav.legFraction);
    navArrow(g, here.x, here.y, here.heading, mp.arrowRadius);
    // Consigne (encart en haut à gauche de la carte).
    const c = mp.card;
    textBox(g, c.dist, nav.distLabel, { color: '#FFFFFF', weight: 700, ref: '350 m', bg: c.bg, clear: c.distClear, maxW: c.distClear[2] - 8 });
    textBox(g, c.street, nav.next, { color: c.streetColor, weight: 400, ref: 'Rue des Tilleuls', bg: c.bg, clear: c.streetClear, maxW: c.streetClear[2] - 8 });
    if (nav.turn === 'arrive') { g.fillStyle = rgb(c.bg); g.fillRect(...c.icon); straightIcon(g, c.icon, mp.route.color); }
    // Vue du trajet : en-tête + progression.
    const t = mp.trip;
    textBox(g, t.header, `${texts.arrive} ${nav.eta} · ${nav.remainingLabel}`, { color: '#FFFFFF', weight: 500, ref: 'Arrivée 17:12 · 8 km', bg: t.bg, align: 'right', clear: t.headerClear, maxW: t.headerClear[2] - 8 });
    const [tDone, tTodo] = splitAt(t.line, nav.progress);
    stroke(g, tTodo, rgb(t.todo), t.width + 2);
    stroke(g, tDone, t.done, t.width);
    const dot = pointAlong(t.line, nav.progress);
    g.fillStyle = 'rgba(40,212,230,0.28)'; g.beginPath(); g.arc(dot.x, dot.y, t.dot[1], 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(dot.x, dot.y, t.dot[0], 0, Math.PI * 2); g.fill();
    map.tex.needsUpdate = true;
    return true;
  }

  // =====================================================================================================
  // Détection 360° : sol et marquages d'origine, silhouettes grises 3D découpées dans l'image d'origine
  // =====================================================================================================
  const dt = spec.detection;
  const det = overlay(dt.rect, 'LIVE_DETECTION');
  let detBase = null;
  const sprites = {};
  let header = null;
  if (det) {
    const [rx, ry, rw, rh] = dt.rect;
    const orig = region(dt.rect);
    const og = orig.getContext('2d', { willReadFrequently: true });
    const oim = og.getImageData(0, 0, rw, rh);
    const G = dt.ground;
    const lumG = (G[0] + G[1] + G[2]) / 3;
    const lineDist = (x, y, line) => { const [[x1, y1], [x2, y2]] = line; return Math.abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / Math.hypot(y2 - y1, x2 - x1); };
    // L'assombrissement (même retouche que l'écran) ne touche que le sol et les ombres : un pixel resté intact
    // appartient à un objet (véhicule, personne, marquage). Silhouette = pixels intacts du cadre ; ombre = sol assombri.
    const orig8 = new Uint8ClampedArray(oim.data);
    darken(oim.data, rw, rh, dt.darken);
    const changed = (k) => Math.abs(orig8[k] - oim.data[k]) + Math.abs(orig8[k + 1] - oim.data[k + 1]) + Math.abs(orig8[k + 2] - oim.data[k + 2]) > 6;
    const erase = new Uint8Array(rw * rh);
    for (const [name, s] of Object.entries(dt.sprites)) {
      const [sx, sy, sw, sh] = s.rect;
      const c = canvas(sw, sh);
      const cg = c.getContext('2d');
      const im = cg.createImageData(sw, sh);
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const X = sx + x - rx, Y = sy + y - ry;
          const k = (Y * rw + X) * 4;
          const o = (y * sw + x) * 4;
          const lum = (orig8[k] + orig8[k + 1] + orig8[k + 2]) / 3;
          if (s.cut?.some(([cx, cy, cw, ch]) => sx + x >= cx && sx + x < cx + cw && sy + y >= cy && sy + y < cy + ch)) continue; // marquage voisin
          const dG = Math.hypot(orig8[k] - G[0], orig8[k + 1] - G[1], orig8[k + 2] - G[2]);
          const edgeFade = Math.min(1, Math.min(x, sw - 1 - x, y, sh - 1 - y) / 14); // ombre fondue au bord du cadre
          if (!changed(k) && dG < 8) continue; // sol clair enfermé (dans une roue, entre deux jambes) : transparent
          if (!changed(k)) {
            // objet, sauf marquage passant derrière (ligne de bord) ou bande du passage piéton (plus claires)
            // ligne de bord : gris moyen (≈ 145–205 mesuré) ; une roue (sombre) ou un corps (clair) n'en font pas partie
            const behind = s.lines?.some((ln) => lineDist(sx + x, sy + y, ln) < 7) && lum >= 140 && lum < (s.bodyMinLum ?? 206);
            const zebra = dt.zebra && sy + y >= dt.zebra[0] && sy + y <= dt.zebra[1] && lum > (s.zebraMaxLum ?? 205);
            if (behind || zebra) continue;
            // bord de la silhouette (voisin du sol) : à moitié transparent, sans liseré clair
            const border = [k - 4, k + 4, k - rw * 4, k + rw * 4].some((q) => q >= 0 && q < orig8.length && changed(q));
            const mix = border ? 0.5 : 0;
            for (let ch = 0; ch < 3; ch++) im.data[o + ch] = Math.round(orig8[k + ch] * (1 - mix) + dt.darken.dark[ch] * mix);
            im.data[o + 3] = border ? 170 : 255;
            erase[Y * rw + X] = 1;
          } else {
            const shade = lum / lumG; // ombre portée : noir translucide
            const a = Math.max(0, Math.min(0.4, (0.97 - shade) * 2.5)) * edgeFade;
            if (a > 0.02) { im.data[o + 3] = Math.round(a * 255); erase[Y * rw + X] = 1; }
          }
        }
      }
      cg.putImageData(im, 0, 0);
      sprites[name] = { canvas: c, ...s, footX: s.foot[0], footY: s.foot[1], refD: dt.projection.kh / (s.foot[1] - dt.projection.vpy) };
    }
    // Cycliste composé à partir du buste du piéton d'origine (même rendu 3D gris) sur une roue vue de dos : le cycliste
    // de l'image a une ombre en anneau qui enferme du sol jamais assombri, impossible à séparer proprement.
    if (dt.synthBike && sprites.ped) {
      const ped = sprites.ped;
      const pw = ped.canvas.width, ph = ped.canvas.height;
      const torso = ph * 0.56; // tête + buste (jusqu'aux hanches)
      const wheelH = ph * 0.46;
      const c = canvas(pw, torso + wheelH * 0.92);
      const cg = c.getContext('2d');
      const wx = pw / 2, wy = c.height - wheelH / 2;
      cg.fillStyle = 'rgba(0,0,0,0.3)'; cg.beginPath(); cg.ellipse(wx - pw * 0.08, c.height - 3, pw * 0.3, 5, 0, 0, Math.PI * 2); cg.fill(); // ombre
      cg.strokeStyle = 'rgb(34,36,40)'; cg.lineWidth = Math.max(3, pw * 0.1);
      cg.beginPath(); cg.ellipse(wx, wy, pw * 0.09, wheelH / 2 - cg.lineWidth / 2, 0, 0, Math.PI * 2); cg.stroke();           // roue
      cg.fillStyle = 'rgb(150,154,160)'; cg.fillRect(wx - pw * 0.05, torso - 4, pw * 0.1, wheelH * 0.35);                     // tige de selle
      cg.drawImage(ped.canvas, 0, 0, pw, torso, 0, 0, pw, torso);
      sprites.bike = { canvas: c, rect: [0, 0, pw, c.height], footX: wx, footY: c.height, refD: ped.refD, foot: [wx, c.height] };
      sprites.bike.rect = [0, 0, pw, c.height];
    }
    // Fond : objets d'origine et leurs ombres effacés. Le sol assombri est uni : on le remet tel quel (une interpolation
    // étirerait les marquages voisins en traînées).
    const dark = dt.darken.dark;
    for (let r = 0; r < 2; r++) { // élargir de 2 px (bords anticrénelés)
      const prev = erase.slice();
      for (let y = 1; y < rh - 1; y++) for (let x = 1; x < rw - 1; x++) { const i = y * rw + x; if (!prev[i] && (prev[i - 1] || prev[i + 1] || prev[i - rw] || prev[i + rw]) && changed(i * 4)) erase[i] = 1; }
    }
    for (let i = 0; i < rw * rh; i++) if (erase[i]) { oim.data[i * 4] = dark[0]; oim.data[i * 4 + 1] = dark[1]; oim.data[i * 4 + 2] = dark[2]; }
    og.putImageData(oim, 0, 0);
    // En-tête : couleurs relevées sur le panneau assombri, lignes de compteurs effacées.
    header = dt.header.lines.map(([x, y, w, h, ref]) => ({ x, y, w, h, ref,
      bg: pixel(orig, dt.rect, dt.header.bgAt[0], y + h / 2), color: dt.header.color }));
    for (const l of header) { og.fillStyle = rgb(l.bg); og.fillRect(l.x - rx - 4, l.y - ry - 6, l.w + 260, l.h + 12); }
    detBase = canvas(rw * S, rh * S);
    detBase.getContext('2d').drawImage(orig, 0, 0, rw * S, rh * S);
  }

  let detKey = '';
  function drawDetection({ users, counts }, highlight) {
    if (!det) return false;
    const P = dt.projection;
    const items = users.map((u) => {
      let { x, z } = u;
      // pas dans la carrosserie de notre voiture : à côté
      if (Math.abs(x) < P.egoHalfWidth && z > -P.egoRear && z < P.egoFront) x = Math.sign(x || -1) * P.egoHalfWidth;
      const D = z + P.z0;
      return { ...u, x, z, D };
    }).filter((u) => u.D > P.minD);
    const key = JSON.stringify([items.map((u) => [u.id, Math.round(u.x * 10), Math.round(u.z * 10)]), counts, highlight]);
    if (key === detKey) return false;
    detKey = key;
    const [rx, ry] = dt.rect;
    const g = det.canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(detBase, 0, 0);
    g.setTransform(S, 0, 0, S, -rx * S, -ry * S);
    // Compteurs de l'en-tête.
    const values = [counts.vehicles, counts.pedestrians, counts.bikes];
    header.forEach((l, i) => {
      g.font = fitFont(g, 400, l.ref, l.w);
      g.fillStyle = rgb(l.color);
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillText(`${dt.header.labels[i]} ${values[i]}`, l.x, l.y + l.h);
    });
    // Usagers et notre voiture, du plus loin au plus proche.
    const all = [...items, { id: '__ego', type: 'ego', x: 0, z: P.egoZ, D: P.egoZ + P.z0 }];
    all.sort((a, b) => b.D - a.D);
    g.save();
    g.beginPath(); dt.clip.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip(); // forme du panneau
    for (const u of all) {
      const sp = sprites[dt.spriteFor[u.type] ?? 'car'];
      if (!sp) continue;
      const k = u.type === 'ego' ? 1 : sp.refD / u.D * (dt.sizeFor?.[u.type] ?? 1);
      const fx = u.type === 'ego' ? sp.footX : P.vpx + (P.k * u.x) / u.D;
      const fy = u.type === 'ego' ? sp.footY : P.vpy + P.kh / u.D;
      const w = sp.rect[2] * k, h = sp.rect[3] * k;
      const ox = (sp.footX - sp.rect[0]) * k, oy = (sp.footY - sp.rect[1]) * k;
      if (highlight && u.id === highlight.id) {
        g.save();
        g.translate(fx, fy - h * 0.05);
        g.scale(1, 0.32);
        g.fillStyle = highlight.fill; g.beginPath(); g.arc(0, 0, w * 0.62, 0, Math.PI * 2); g.fill();
        g.strokeStyle = highlight.color; g.lineWidth = Math.max(4, 9 * k); g.stroke();
        g.restore();
      }
      g.drawImage(sp.canvas, fx - ox, fy - oy, w, h);
    }
    g.restore();
    det.tex.needsUpdate = true;
    return true;
  }

  let power = 'off';
  function setPower(state) {
    power = state;
    if (map) map.mesh.visible = state === 'drive';
    if (det) det.mesh.visible = state === 'started' || state === 'drive';
  }

  return {
    meshes: [map?.mesh, det?.mesh].filter(Boolean),
    setPower,
    drawMap,
    drawDetection,
    get ready() { return { map: Boolean(map), detection: Boolean(det) }; },
    get power() { return power; },
  };
}
