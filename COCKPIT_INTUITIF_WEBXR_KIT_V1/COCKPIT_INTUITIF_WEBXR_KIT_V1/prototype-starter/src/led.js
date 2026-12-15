// Rendu de la bande LED (dossier §06) : trois régions logiques gauche / centre / droite.
// Deux sources de segments :
//   - habitacle primitif (repli) : un bloc par région (LED_LEFT / LED_CENTER / LED_RIGHT) ;
//   - modèle GLB : 15 segments indépendants (LED_SEG_01…15), 5 par région.
// Forme distincte par niveau (la couleur seule ne suffit pas) — valeurs PROVISOIRES :
//   INFO = segments centraux de la région (étroit) ; VIGILANCE = toute la région ; URGENT = région + intensité.
// TODO lot 2 : fondu config.led.fadeMs, respiration « medium_breathe », chaîne risk.updated → led.set → led.rendered.

const SEGMENT_IDS = { left: 'LED_LEFT', center: 'LED_CENTER', right: 'LED_RIGHT' };
const OFF = { color: '#2B3550', height: 0.012 };
const HEIGHT_BY_LEVEL = { INFO: 0.014, VIGILANCE: 0.024, URGENT: 0.036 };
// Intensités modérées : au-delà, le rendu « réaliste » (tone mapping) délave la teinte (le rouge vire au rose).
const INTENSITY = { INFO: 0.9, VIGILANCE: 1.1, URGENT: 1.3 };

/** Adaptateur « segment » : primitive A-Frame (repli). */
function primitiveSegment(el) {
  return {
    on(color, level) { el.setAttribute('material', 'color', color); el.setAttribute('height', HEIGHT_BY_LEVEL[level] ?? HEIGHT_BY_LEVEL.URGENT); },
    off() { el.setAttribute('material', 'color', OFF.color); el.setAttribute('height', OFF.height); },
  };
}

/** Adaptateur « segment » : maillage du GLB (matériau PBR cloné par segment).
 *  glow : halo lumineux autour du segment allumé (demande de l'équipe, 14/12/2026 ; réglages : led.fr.js > LED_GLIDE.glow).
 *  Petite tache douce, de la couleur de la LED, en mélange additif, face à la caméra : visible même quand la bande est
 *  vue de profil depuis le siège. Pas de post-traitement (lueur plein écran) : trop coûteux en VR sur Quest. */
export function meshSegment(mesh, { glow = null } = {}) {
  // Base du segment (blanche dans le cockpit v30) : noire pendant l'allumage, sinon la couleur de la LED est délavée
  // (vérifié sur capture : jaune, orange et rouge viraient au blanc crème).
  const base = mesh.material.color.clone();
  const halo = glow?.strength > 0 ? makeGlow(mesh, glow) : null;
  return {
    on(color, level, intensity) {
      const v = intensity ?? INTENSITY[level] ?? 1.3;
      mesh.material.color.set('#000000');
      mesh.material.emissive.set(color);
      mesh.material.emissiveIntensity = v;
      if (halo) {
        halo.material.color.set(color);
        halo.material.opacity = Math.min(1, glow.strength * v);
        halo.visible = true;
      }
    },
    off() {
      mesh.material.color.copy(base); mesh.material.emissive.set('#000000'); mesh.material.emissiveIntensity = 0;
      if (halo) halo.visible = false;
    },
    halo,
  };
}

let glowTexture = null;
function glowMap(THREE) {
  if (glowTexture) return glowTexture;
  const n = 64;
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, n, n);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

function makeGlow(mesh, glow) {
  const THREE = globalThis.AFRAME.THREE;
  mesh.updateWorldMatrix(true, false);
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  // Taille voulue en mètres (monde) → échelle locale (le modèle peut être mis à l'échelle).
  const ws = mesh.getWorldScale(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).multiply(ws);
  const lengthM = Math.max(size.x, size.y, size.z);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowMap(THREE), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  sprite.name = `${mesh.name}_GLOW`;
  sprite.position.copy(center);
  const avg = (ws.x + ws.y + ws.z) / 3 || 1;
  sprite.scale.set((lengthM * glow.widthFactor) / avg, glow.heightM / avg, 1);
  sprite.renderOrder = 5;
  sprite.visible = false;
  sprite.raycast = () => {}; // jamais visé par les rayons des manettes
  mesh.add(sprite);
  return sprite;
}

/** extraLevels : niveaux d'alerte de l'équipe (src/content/led.fr.js), en plus de ceux du dossier (config.json). */
export function createLedView({ config, regions = null, doc = globalThis.document, extraLevels = {}, glide = null, timers, now }) {
  const levels = { ...(config.led?.levels ?? {}), ...extraLevels };
  if (glide && regions) return createLedGlide({ regions, levels, glide, timers, now });
  const segs = regions ?? Object.fromEntries(Object.entries(SEGMENT_IDS)
    .map(([dir, id]) => [dir, doc.getElementById(id) ? [primitiveSegment(doc.getElementById(id))] : []]));
  let lit = 0;

  function clear() {
    for (const list of Object.values(segs)) list.forEach((s) => s.off());
    lit = 0;
  }

  /** Allume UNE région (un seul risque principal à la fois). */
  function set(direction, level) {
    clear();
    const list = segs[direction];
    const style = levels[level];
    if (!list?.length || !style) return false;
    const n = list.length;
    // Largeur selon le niveau : INFO = moitié centrale de la région ; sinon région entière.
    const chosen = level === 'INFO' && n >= 3 ? list.slice(Math.floor(n / 4), n - Math.floor(n / 4)) : list;
    chosen.forEach((s) => s.on(style.color, level, style.intensity));
    lit = chosen.length;
    return true;
  }

  /** Segments individuels (indices globaux de gauche à droite) — pour les lots suivants. */
  function setSegments(indices, level) {
    clear();
    const all = [...segs.left, ...segs.center, ...segs.right];
    const style = levels[level];
    if (!style) return false;
    for (const i of indices) all[i]?.on(style.color, level, style.intensity);
    lit = indices.filter((i) => all[i]).length;
    return true;
  }

  return { set, setSegments, clear, setRest() {}, litCount: () => lit, segmentCount: () => Object.values(segs).reduce((a, l) => a + l.length, 0) };
}

// ---------- repère lumineux glissant (demande de l'équipe, 14/12/2026 — réglages : src/content/led.fr.js > LED_GLIDE) ----------
// La bande est vue comme une ligne continue : extrême gauche → gauche → centre → droite → extrême droite.
// Au repos (voiture démarrée, rien à signaler) : un point doux au centre. Au danger : le point glisse vers la zone du
// danger et s'élargit à toute la zone, en prenant la couleur du niveau (fondu) ; puis il revient au centre.
// Animation par minuterie (pas de requestAnimationFrame : il est suspendu dans le casque pendant une session WebXR).

export const ZONE_ORDER = ['farLeft', 'left', 'center', 'right', 'farRight'];
const hexToRgb = (h) => { const n = parseInt(String(h).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbToHex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;

export function createLedGlide({ regions, levels, glide, timers = globalThis, now = () => globalThis.performance?.now() ?? Date.now(), frameMs = 16 }) {
  const strip = ZONE_ORDER.flatMap((z) => regions[z] ?? []);
  const ranges = {};
  let k = 0;
  for (const z of ZONE_ORDER) { const n = regions[z]?.length ?? 0; if (n) ranges[z] = [k, k + n - 1]; k += n; }
  const restPos = ranges.center ? (ranges.center[0] + ranges.center[1]) / 2 : (strip.length - 1) / 2;
  const rest = glide.rest;

  const cur = { pos: restPos, width: rest.width, rgb: hexToRgb(rest.color), inten: 0 };
  let tgt = { ...cur, rgb: [...cur.rgb] };
  let alert = null;      // { zone, level }
  let restOn = false;
  let timer = null;
  let last = 0;
  let lit = 0;

  function retarget() {
    if (alert) {
      const [a, b] = ranges[alert.zone];
      const style = levels[alert.level];
      tgt = { pos: (a + b) / 2, width: b - a + 1, rgb: hexToRgb(style.color), inten: style.intensity ?? 1.3 };
    } else if (restOn) {
      tgt = { pos: restPos, width: rest.width, rgb: hexToRgb(rest.color), inten: rest.intensity };
    } else {
      tgt = { pos: cur.pos, width: cur.width, rgb: [...cur.rgb], inten: 0 };
    }
    // Bande éteinte : la lumière apparaît directement à sa place (rien à faire glisser).
    if (cur.inten < 0.05) { cur.pos = tgt.pos; cur.width = tgt.width; cur.rgb = [...tgt.rgb]; }
    if (!timer) { last = now(); timer = timers.setInterval(frame, frameMs); }
    frame();
  }

  function render() {
    const half = cur.width / 2;
    const hex = rgbToHex(cur.rgb);
    lit = 0;
    strip.forEach((seg, i) => {
      const cover = Math.max(0, Math.min(1, half + 0.5 - Math.abs(i - cur.pos)));
      const v = cover * cur.inten;
      if (v > 0.01) { seg.on(hex, alert?.level ?? 'REST', v); if (cover >= 0.5) lit += 1; } else seg.off();
    });
  }

  function frame() {
    const t = now();
    const dt = Math.max(0, t - last);
    last = t;
    const move = 1 - Math.exp(-dt / (glide.glideMs / 4));
    const fade = 1 - Math.exp(-dt / (glide.colorMs / 4));
    cur.pos += (tgt.pos - cur.pos) * move;
    cur.width += (tgt.width - cur.width) * move;
    cur.inten += (tgt.inten - cur.inten) * fade;
    cur.rgb = cur.rgb.map((v, i) => v + (tgt.rgb[i] - v) * fade);
    const done = Math.abs(tgt.pos - cur.pos) < 0.01 && Math.abs(tgt.width - cur.width) < 0.01 && Math.abs(tgt.inten - cur.inten) < 0.005
      && cur.rgb.every((v, i) => Math.abs(v - tgt.rgb[i]) < 0.5);
    if (done) { Object.assign(cur, tgt, { rgb: [...tgt.rgb] }); if (timer) { timers.clearInterval(timer); timer = null; } }
    render();
  }

  return {
    set(direction, level) {
      if (!ranges[direction] || !levels[level]) { alert = null; retarget(); return false; }
      alert = { zone: direction, level };
      retarget();
      return true;
    },
    clear() { alert = null; retarget(); },
    /** Point central de repos (voiture démarrée). */
    setRest(on) { restOn = !!on; retarget(); },
    /** Segments allumés une fois le glissement terminé (zone du danger, repère central ou rien). */
    litCount: () => (alert ? ranges[alert.zone][1] - ranges[alert.zone][0] + 1 : (restOn ? Math.round(rest.width) : 0)),
    /** Segments allumés à cet instant (pendant le glissement). */
    litNow: () => lit,
    segmentCount: () => strip.length,
    /** État courant (tests, diagnostic) : position en segments depuis l'extrémité gauche. */
    snapshot: () => ({ pos: cur.pos, width: cur.width, color: rgbToHex(cur.rgb), intensity: cur.inten, moving: !!timer, restOn, alert }),
    ranges,
  };
}
