// Appui du bout de l'index sur une commande (mains nues en VR) : géométrie pure, testée dans Node.

/**
 * Le bout de l'index (coordonnées locales de la commande) est-il sur sa face avant ?
 * spec : { w, h, y, z } = largeur, hauteur, centre vertical et face avant (z) de la zone cliquable.
 * Retour : 'press' (contact), 'near' (à quelques cm devant : anneau de focus) ou null.
 */
export function pokeZone(p, spec, { margin = 0.008, depth = 0.03, front = 0.012, hover = 0.06 } = {}) {
  const inside = Math.abs(p.x) <= spec.w / 2 + margin && Math.abs(p.y - spec.y) <= spec.h / 2 + margin;
  if (!inside) return null;
  const dz = p.z - spec.z;
  if (dz <= front && dz >= -depth) return 'press';
  if (dz > front && dz <= hover) return 'near';
  return null;
}
