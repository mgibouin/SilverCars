// Bande LED pilotée par la vidéo 360° (demande de l'équipe, 14/12/2026) — sans DOM, testable dans Node.
//
// La liste des dangers repérés dans la vidéo est dans src/content/ledTimeline.fr.js (modifiable par l'équipe).
// Règle : UNE SEULE zone allumée à la fois (charge mentale), dédiée au danger qui compte le plus à cet instant :
//   1. le plus grave (Très grave > Grave > Attention) ;
//   2. à gravité égale, le MOINS PERÇU par le conducteur (latéral/caché > périphérique > central) ;
//   3. puis le PLUS PROCHE (distance estimée).
// Anti-clignotement : un changement plus court que minS est absorbé par l'alerte précédente, sauf s'il est plus grave.
//
//   buildLedPlan(alerts)   → plages successives sans chevauchement [{ fromS, toS, zone, level, alertId, label }]
//   alertAt(plan, t)       → la plage active à l'instant t (ou null)
//   createLedTimeline(...) → suit le temps de la vidéo et émet led.timeline { direction, level, alertId, label, timeS }

export const LEVEL_RANK = { ATTENTION: 1, GRAVE: 2, TRES_GRAVE: 3 };
export const PERCEPTION_RANK = { central: 0, 'périphérique': 1, 'latéral/caché': 2 };

/** Zone de la bande selon la direction du danger vue du conducteur (degrés : 0 = droit devant, négatif = à gauche). */
export function zoneForBearing(deg) {
  if (deg < -45) return 'farLeft';
  if (deg < -12) return 'left';
  if (deg <= 12) return 'center';
  if (deg <= 45) return 'right';
  return 'farRight';
}

/** Perception par défaut d'une zone (si la phase ne la précise pas). */
const PERCEPTION_BY_ZONE = { center: 'central', left: 'périphérique', right: 'périphérique', farLeft: 'latéral/caché', farRight: 'latéral/caché' };

function better(a, b) {
  const lv = (LEVEL_RANK[a.level] ?? 0) - (LEVEL_RANK[b.level] ?? 0);
  if (lv) return lv > 0;
  const pa = PERCEPTION_RANK[a.perception ?? PERCEPTION_BY_ZONE[a.zone]] ?? 0;
  const pb = PERCEPTION_RANK[b.perception ?? PERCEPTION_BY_ZONE[b.zone]] ?? 0;
  if (pa !== pb) return pa > pb;
  return (a.distanceM ?? Infinity) < (b.distanceM ?? Infinity);
}

/** Phase retenue à l'instant t parmi toutes les alertes (null si aucune). */
export function pickAt(alerts, t) {
  let best = null;
  for (const alert of alerts) {
    for (const p of alert.phases) {
      if (t < p.fromS || t >= p.toS) continue;
      const cand = { ...p, alertId: alert.id, label: alert.label };
      if (!best || better(cand, best)) best = cand;
    }
  }
  return best;
}

const same = (a, b) => (a && b ? a.alertId === b.alertId && a.zone === b.zone && a.level === b.level : a === b);

/**
 * Temps de réaction du conducteur : chaque AGGRAVATION d'une alerte (passage à Grave, à Très grave) est avancée de
 * reactionS secondes, sans changer la zone (le danger est encore là où il était) ni allumer avant l'apparition de
 * l'usager. Le rouge et le son le plus intense arrivent donc assez tôt pour laisser le temps de réagir.
 */
export function anticipate(alerts, reactionS = 0) {
  if (!reactionS) return alerts;
  const rank = (l) => LEVEL_RANK[l] ?? 0;
  return alerts.map((alert) => {
    const phases = [...alert.phases].sort((a, b) => a.fromS - b.fromS);
    // Fenêtres d'anticipation : [début de l'aggravation − reactionS, début de l'aggravation).
    const windows = [];
    phases.forEach((q, i) => {
      const before = Math.max(0, ...phases.slice(0, i).map((p) => rank(p.level)));
      if (i > 0 && rank(q.level) > before) windows.push({ fromS: q.fromS - reactionS, toS: q.fromS, level: q.level });
    });
    const out = [];
    for (const p of phases) {
      const cuts = [p.fromS, p.toS, ...windows.flatMap((w) => [w.fromS, w.toS]).filter((t) => t > p.fromS && t < p.toS)]
        .sort((a, b) => a - b);
      for (let i = 0; i < cuts.length - 1; i += 1) {
        const [f, t] = [cuts[i], cuts[i + 1]];
        if (t - f < 1e-6) continue;
        let level = p.level;
        for (const w of windows) if (f >= w.fromS - 1e-9 && f < w.toS - 1e-9 && rank(w.level) > rank(level)) level = w.level;
        const prev = out[out.length - 1];
        if (prev && prev.level === level && prev.zone === p.zone && Math.abs(prev.toS - f) < 1e-6) prev.toS = t;
        else out.push({ ...p, fromS: Math.round(f * 100) / 100, toS: Math.round(t * 100) / 100, level });
      }
    }
    return { ...alert, phases: out };
  });
}

/** Arrêts de la voiture d'après la vitesse mesurée sur la vidéo : [{ fromS, toS }] (vitesse nulle pendant ≥ holdS). */
export function stopsFrom(speed, { holdS = 0.5, resumeKmh = 2 } = {}) {
  if (!speed?.kmh?.length) return [];
  const out = [];
  let start = null;
  speed.kmh.forEach((v, i) => {
    const t = i * speed.stepS;
    if (start == null && v === 0) start = t;
    else if (start != null && v >= resumeKmh) { if (t - start >= holdS) out.push({ fromS: start, toS: t }); start = null; }
  });
  if (start != null) out.push({ fromS: start, toS: speed.kmh.length * speed.stepS });
  return out;
}

/**
 * Voiture arrêtée = danger perçu (retour de l'équipe, 14/12/2026) : pendant un arrêt (après holdS), les alertes en cours
 * se taisent ; après le redémarrage, une alerte ainsi « traitée » ne revient que pour ses phases au moins resumeMinLevel.
 */
export function releaseOnStop(alerts, speed, { holdS = 0.5, resumeKmh = 2, resumeMinLevel = 'GRAVE' } = {}) {
  const stops = stopsFrom(speed, { holdS, resumeKmh });
  if (!stops.length) return alerts;
  const minRank = LEVEL_RANK[resumeMinLevel] ?? 0;
  return alerts.map((alert) => {
    let phases = alert.phases.map((p) => ({ ...p }));
    for (const stop of stops) {
      const mute = stop.fromS + holdS;
      const touched = phases.some((p) => p.fromS < stop.toS && p.toS > mute);
      if (!touched) continue;
      const next = [];
      for (const p of phases) {
        // pendant l'arrêt : rien ; après : seulement les phases graves
        const pieces = [[p.fromS, Math.min(p.toS, mute)], [Math.max(p.fromS, stop.toS), p.toS]];
        pieces.forEach(([f, t], k) => {
          if (t - f < 1e-6) return;
          if (k === 1 && (LEVEL_RANK[p.level] ?? 0) < minRank) return;
          next.push({ ...p, fromS: f, toS: t });
        });
      }
      phases = next;
    }
    return { ...alert, phases };
  }).filter((a) => a.phases.length);
}

/** Plan d'allumage : plages successives, une seule zone à la fois. */
export function buildLedPlan(rawAlerts, { stepS = 0.1, minS = 0.8, reactionS = 0, speed = null, releaseOnStop: release = null } = {}) {
  const anticipated = anticipate(rawAlerts, reactionS);
  const alerts = release && speed ? releaseOnStop(anticipated, speed, release) : anticipated;
  const end = Math.max(0, ...alerts.flatMap((a) => a.phases.map((p) => p.toS)));
  const runs = [];
  for (let i = 0; i * stepS < end; i += 1) {
    const t = Math.round(i * stepS * 1000) / 1000;
    const pick = pickAt(alerts, t + stepS / 2);
    const last = runs[runs.length - 1];
    if (last && same(last.pick, pick)) last.toS = Math.round((t + stepS) * 1000) / 1000;
    else runs.push({ fromS: t, toS: Math.round((t + stepS) * 1000) / 1000, pick });
  }
  // Anti-clignotement : une plage trop courte est absorbée par la précédente, sauf si elle est plus grave.
  const merged = [];
  for (const r of runs) {
    const prev = merged[merged.length - 1];
    const short = r.toS - r.fromS < minS;
    const tiny = r.toS - r.fromS < minS / 3; // trop bref pour être lu, même plus grave (ex. juste avant un arrêt)
    const moreSevere = r.pick && (!prev?.pick || (LEVEL_RANK[r.pick.level] ?? 0) > (LEVEL_RANK[prev.pick.level] ?? 0));
    if (prev?.pick && (tiny || (short && !moreSevere))) prev.toS = r.toS;
    else if (prev && same(prev.pick, r.pick)) prev.toS = r.toS;
    else merged.push({ ...r });
  }
  return merged
    .filter((r) => r.pick)
    .map((r) => ({ fromS: r.fromS, toS: r.toS, zone: r.pick.zone, level: r.pick.level, alertId: r.pick.alertId, label: r.pick.label }));
}

export function alertAt(plan, t) {
  return plan.find((r) => t >= r.fromS && t < r.toS) ?? null;
}

/**
 * Suit le temps de la vidéo et allume la zone du plan. Mode « auto » (vidéo) ou « manual » (boutons du panneau).
 * getTime() → temps vidéo en s ; la bande suit aussi la pause, le retour en arrière et le changement de qualité.
 */
export function createLedTimeline({ bus, plan, getTime, intervalMs = 100, timers = globalThis }) {
  let mode = 'auto';
  let playing = false;
  let current = null;
  let timer = null;

  function render(entry, timeS) {
    if (same(entry, current)) return;
    current = entry;
    bus.emit('led.timeline', {
      direction: entry?.zone ?? null, level: entry?.level ?? null, alertId: entry?.alertId ?? null,
      label: entry?.label ?? null, timeS: Math.round(timeS * 10) / 10,
    }, 'system');
  }

  function tick() {
    if (mode !== 'auto') return;
    const t = getTime();
    if (typeof t === 'number' && Number.isFinite(t)) render(alertAt(plan, t), t);
  }

  function start() { if (!timer) timer = timers.setInterval(tick, intervalMs); }
  function stop() { if (timer) { timers.clearInterval(timer); timer = null; } }

  bus.on('environment.state', (e) => {
    const { status } = e.payload;
    playing = status === 'playing';
    if (mode !== 'auto') return;
    if (playing) { start(); tick(); }
    else if (status === 'paused') stop();                  // image figée : la bande garde son état
    else { stop(); render(null, e.payload.timeS ?? 0); }   // image fixe, fin, indisponible : bande éteinte
  });
  bus.on('drive.state', (e) => { if (e.payload.state !== 'drive' && mode === 'auto') { stop(); render(null, 0); } });

  function setMode(next, source = 'researcher') {
    if (next === mode || !['auto', 'manual'].includes(next)) return false;
    mode = next;
    current = undefined; // état inconnu (la bande a pu être allumée à la main) : le prochain rendu s'applique toujours
    bus.emit('led.mode', { mode }, source);
    if (mode === 'auto') { if (playing) { start(); tick(); } else render(null, 0); } else stop();
    return true;
  }

  return { setMode, get mode() { return mode; }, get current() { return current; }, tick, plan };
}
