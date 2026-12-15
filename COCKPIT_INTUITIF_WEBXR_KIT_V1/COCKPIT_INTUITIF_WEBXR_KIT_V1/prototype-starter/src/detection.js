// Panneau « Détection 360° » au fil de la vidéo (demande de l'équipe, 15/12/2026) — sans DOM, testable dans Node.
// Pistes : src/content/detection.fr.js. Repère : X = à droite (m), Z = devant (m), depuis le conducteur.

export const CATEGORY = { voiture: 'vehicles', camion: 'vehicles', bus: 'vehicles', 'deux-roues': 'vehicles',
  pieton: 'pedestrians', cycliste: 'bikes', trottinette: 'bikes' };

const toXZ = (bearingDeg, d) => { const b = (bearingDeg * Math.PI) / 180; return [d * Math.sin(b), d * Math.cos(b)]; };

/** Usagers présents à l'instant t (position interpolée) et compteurs par catégorie. */
export function detectAt(detection, t) {
  const users = [];
  for (const tr of detection.tracks) {
    const p = tr.points;
    if (!p.length || t < p[0][0] || t > p.at(-1)[0]) continue;
    let k = p.findIndex((q) => q[0] > t);
    if (k < 0) k = p.length - 1;
    const a = p[Math.max(0, k - 1)];
    const b = p[k];
    const [ax, az] = toXZ(a[1], a[2]);
    const [bx, bz] = toXZ(b[1], b[2]);
    const f = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0;
    users.push({ id: tr.id, type: tr.type, category: CATEGORY[tr.type] ?? 'vehicles', x: ax + (bx - ax) * f, z: az + (bz - az) * f });
  }
  const counts = { vehicles: 0, pedestrians: 0, bikes: 0 };
  for (const u of users) counts[u.category] += 1;
  return { users, counts };
}
