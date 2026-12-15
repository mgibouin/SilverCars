// GPS au fil de la vidéo (demande de l'équipe, 15/12/2026) — sans DOM, testable dans Node.
// Distances : intégrale de la vitesse mesurée (src/content/speed.data.js) entre l'instant présent et le virage.

/** Distance parcourue (m) entre 0 et t (s) d'après la courbe de vitesse (trapèzes). */
export function distanceAt(speed, t) {
  if (!speed?.kmh?.length || !(t > 0)) return 0;
  const step = speed.stepS;
  let d = 0;
  const n = Math.min(speed.kmh.length - 1, Math.floor(t / step));
  for (let i = 0; i < n; i += 1) d += ((speed.kmh[i] + speed.kmh[i + 1]) / 2 / 3.6) * step;
  const rest = t - n * step;
  if (rest > 0) d += ((speed.kmh[n] ?? 0) / 3.6) * rest;
  return d;
}

/** Arrondi d'affichage d'un GPS : 10 m sous 100 m, 50 m au-delà ; « maintenant » sous 8 m. */
export function roundDistance(m) {
  if (m < 8) return 0;
  if (m < 100) return Math.round(m / 10) * 10;
  return Math.round(m / 50) * 50;
}

export function formatDistance(m, labels = {}) {
  const r = roundDistance(m);
  if (r === 0) return labels.now ?? 'Maintenant';
  return r >= 1000 ? `${(r / 1000).toFixed(1).replace('.', ',')} km` : `${r} m`;
}

function addClock(hhmm, seconds) {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.round(h * 60 + m + seconds / 60);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * État du GPS à l'instant t de la vidéo :
 *   leg (index), street (rue actuelle), next (rue suivante), turn, distToTurnM, legFraction (0 → 1 sur l'étape),
 *   remainingM (jusqu'à l'arrivée), progress (0 → 1 sur tout le trajet), eta (heure d'arrivée affichée).
 */
export function navAt(route, speed, t) {
  const end = speed.durationS ?? speed.kmh.length * speed.stepS;
  const tt = Math.max(0, Math.min(end, t));
  const legs = route.legs;
  let i = legs.findIndex((l) => l.turnAtS == null || tt < l.turnAtS);
  if (i < 0) i = legs.length - 1;
  const leg = legs[i];
  const legStart = i === 0 ? 0 : legs[i - 1].turnAtS;
  const legEnd = leg.turnAtS ?? end;
  const dNow = distanceAt(speed, tt);
  const dStart = distanceAt(speed, legStart);
  const dEnd = distanceAt(speed, legEnd);
  const total = distanceAt(speed, end);
  const legLen = Math.max(0.01, dEnd - dStart);
  return {
    leg: i, street: leg.street, next: leg.next, turn: leg.turn,
    distToTurnM: Math.max(0, dEnd - dNow),
    legFraction: Math.min(1, Math.max(0, (dNow - dStart) / legLen)),
    remainingM: Math.max(0, total - dNow),
    progress: total > 0 ? dNow / total : 0,
    eta: addClock(route.startClock ?? '16:42', end),
  };
}
