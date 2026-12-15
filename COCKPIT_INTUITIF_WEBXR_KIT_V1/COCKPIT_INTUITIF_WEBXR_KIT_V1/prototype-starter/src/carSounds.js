// Sons du véhicule (demande de l'équipe, 14/12/2026) — synthétisés (Web Audio), aucun fichier, aucun son existant copié.
// Voiture ÉLECTRIQUE : pas de moteur thermique. Inspirés des usages des électriques et hybrides (mise sous tension
// douce puis carillon « prêt » ; clic du sélecteur puis confirmation), mais composés ici.
//   start()  : Start & Stop → montée feutrée (≈ 1,2 s) puis deux notes cristallines « prêt »
//   drive()  : levier sur D → clic du sélecteur puis deux notes brèves montantes
//   tick(lit): clignotant → « tic » (feu allumé) / « tac » (feu éteint)
//   reminder(): rappel « mettez votre clignotant » (clignotant à mettre soi-même)
// Réglages : src/content/car.fr.js (CAR_SOUNDS).

export function createCarSounds({ getContext, settings, muted = () => false, samples = {} }) {
  const played = []; // diagnostic : sons réellement joués
  async function ready() {
    if (muted() || !settings.enabled) return null;
    const ctx = getContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch { return null; } }
    return ctx.state === 'running' ? ctx : null;
  }

  function out(ctx, gain) {
    const g = ctx.createGain();
    g.gain.value = gain * settings.volume;
    g.connect(ctx.destination);
    return g;
  }

  function tone(ctx, dest, { at, freq, dur, gain = 0.2, type = 'sine', attack = 0.006, to = null }) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  function bell(ctx, dest, at, freq, gain) {
    // Note « cristalline » : fondamentale + partiels inharmoniques qui s'éteignent plus vite.
    tone(ctx, dest, { at, freq, dur: 1.1, gain });
    tone(ctx, dest, { at, freq: freq * 2.01, dur: 0.6, gain: gain * 0.35 });
    tone(ctx, dest, { at, freq: freq * 3.02, dur: 0.3, gain: gain * 0.12 });
  }

  function noise(ctx, dest, { at, dur, gain, type = 'highpass', freq = 2000, q = 0.7, to = null }) {
    const n = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, at);
    if (to) f.frequency.exponentialRampToValueAtTime(to, at + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.01, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  return {
    get played() { return [...played]; },
    /** Mise sous tension (Start & Stop). */
    async start() {
      const ctx = await ready();
      if (!ctx) return false;
      const t = ctx.currentTime + 0.02;
      const bus = out(ctx, 1);
      // Montée feutrée : deux sinus graves qui glissent vers le haut, filtrés (aucun grondement de moteur).
      const swell = ctx.createBiquadFilter();
      swell.type = 'lowpass';
      swell.frequency.setValueAtTime(300, t);
      swell.frequency.exponentialRampToValueAtTime(1800, t + 1.2);
      swell.connect(bus);
      tone(ctx, swell, { at: t, freq: 70, to: 140, dur: 1.4, gain: 0.22, attack: 0.5 });
      tone(ctx, swell, { at: t, freq: 140, to: 280, dur: 1.3, gain: 0.12, attack: 0.55, type: 'triangle' });
      noise(ctx, bus, { at: t + 0.1, dur: 1.1, gain: 0.025, type: 'bandpass', freq: 300, to: 2400, q: 1.2 }); // souffle
      // « Prêt » : deux notes cristallines (mi 5 → si 5).
      bell(ctx, bus, t + 1.05, 659.3, 0.14);
      bell(ctx, bus, t + 1.27, 987.8, 0.12);
      played.push('start');
      return true;
    },
    /** Clignotant : « tic » à l'allumage du feu, « tac » à l'extinction (clic de relais). */
    async tick(lit) {
      const ctx = await ready();
      if (!ctx) return false;
      const t = ctx.currentTime + 0.005;
      const bus = out(ctx, settings.indicatorVolume ?? 0.8);
      // Fichier de l'équipe (« bruit clignotant » : un clic par battement) : joué à l'allumage du feu seulement.
      if (samples.indicator?.buffer) {
        if (lit) playSample(ctx, bus, samples.indicator.buffer, { at: t });
        played.push(lit ? 'tic' : 'tac');
        if (played.length > 50) played.splice(0, played.length - 50);
        return true;
      }
      noise(ctx, bus, { at: t, dur: 0.018, gain: lit ? 0.2 : 0.14, type: 'bandpass', freq: lit ? 2600 : 1700, q: 3 });
      tone(ctx, bus, { at: t, freq: lit ? 1900 : 1300, dur: 0.03, gain: 0.05, type: 'square', attack: 0.002 });
      played.push(lit ? 'tic' : 'tac');
      if (played.length > 50) played.splice(0, played.length - 50);
      return true;
    },
    /** Rappel « mettez votre clignotant » : deux notes douces descendantes (distinct du tic-tac et des bips de la bande). */
    async reminder() {
      const ctx = await ready();
      if (!ctx) return false;
      const t = ctx.currentTime + 0.02;
      const bus = out(ctx, settings.reminderVolume ?? 0.9);
      bell(ctx, bus, t, 880, 0.09);      // la 5
      bell(ctx, bus, t + 0.16, 698.5, 0.08); // fa 5
      played.push('reminder');
      if (played.length > 50) played.splice(0, played.length - 50);
      return true;
    },
    /** Passage en marche avant (levier sur D). */
    async drive() {
      const ctx = await ready();
      if (!ctx) return false;
      const t = ctx.currentTime + 0.02;
      const bus = out(ctx, 1);
      noise(ctx, bus, { at: t, dur: 0.035, gain: 0.22, freq: 1800 });         // clic du sélecteur
      noise(ctx, bus, { at: t + 0.05, dur: 0.025, gain: 0.08, freq: 3000 });  // petit rebond
      tone(ctx, bus, { at: t + 0.12, freq: 784, dur: 0.16, gain: 0.11, type: 'triangle' });  // sol 5
      tone(ctx, bus, { at: t + 0.26, freq: 1175, dur: 0.3, gain: 0.11, type: 'triangle' });  // ré 6
      played.push('drive');
      return true;
    },
  };
}

/** Un seul contexte audio pour toute la page (bande LED, sons du véhicule), créé au premier besoin. */
export function createAudioContextProvider() {
  let ctx = null;
  return () => {
    if (!ctx) {
      const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      try { ctx = AC ? new AC() : null; } catch { ctx = null; }
    }
    return ctx;
  };
}

/** Échantillon sonore (fichier de l'équipe) décodé une fois ; null tant qu'il n'est pas prêt (repli : son synthétisé). */
export function loadSample(getContext, url) {
  const state = { buffer: null, error: null };
  if (!url) return state;
  const ctx = getContext();
  if (!ctx?.decodeAudioData) return state;
  fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((data) => new Promise((ok, ko) => ctx.decodeAudioData(data, ok, ko)))
    .then((buffer) => { state.buffer = buffer; })
    .catch((err) => { state.error = String(err?.message ?? err); console.warn('[son]', url, state.error); });
  return state;
}

/** Joue un échantillon : volume, hauteur (playbackRate), position gauche/droite. */
export function playSample(ctx, dest, buffer, { at = ctx.currentTime, gain = 1, rate = 1, pan = 0 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest); } else g.connect(dest);
  src.start(at);
  return src;
}
