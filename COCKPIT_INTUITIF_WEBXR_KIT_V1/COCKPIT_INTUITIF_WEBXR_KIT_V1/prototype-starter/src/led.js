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

/** Adaptateur « segment » : maillage du GLB (matériau PBR cloné par segment). */
export function meshSegment(mesh) {
  // Base du segment (blanche dans le cockpit v30) : noire pendant l'allumage, sinon la couleur de la LED est délavée
  // (vérifié sur capture : jaune, orange et rouge viraient au blanc crème).
  const base = mesh.material.color.clone();
  return {
    on(color, level, intensity) {
      mesh.material.color.set('#000000');
      mesh.material.emissive.set(color);
      mesh.material.emissiveIntensity = intensity ?? INTENSITY[level] ?? 1.3;
    },
    off() { mesh.material.color.copy(base); mesh.material.emissive.set('#000000'); mesh.material.emissiveIntensity = 0; },
  };
}

/** extraLevels : niveaux d'alerte de l'équipe (src/content/led.fr.js), en plus de ceux du dossier (config.json). */
export function createLedView({ config, regions = null, doc = globalThis.document, extraLevels = {} }) {
  const levels = { ...(config.led?.levels ?? {}), ...extraLevels };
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

  return { set, setSegments, clear, litCount: () => lit, segmentCount: () => Object.values(segs).reduce((a, l) => a + l.length, 0) };
}
