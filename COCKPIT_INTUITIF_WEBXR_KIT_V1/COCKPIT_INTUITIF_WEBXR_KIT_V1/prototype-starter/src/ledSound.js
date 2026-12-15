// Son de la bande LED (demande de l'équipe, 14/12/2026) — ping radar de l'équipe (assets/sounds/radar-*.mp3, tirés de
// « bruit radar usagers.mp3 », variante au choix) ; bips synthétisés en repli si le fichier ne se charge pas.
// Le son suit la zone allumée : il s'intensifie avec la gravité (plus rapide, plus aigu, plus fort) et vient du côté du
// danger (panoramique gauche / droite). Réglages : src/content/led.fr.js (LED_ALERTS[…].sound, LED_GLIDE.pan).
//
// Les navigateurs n'autorisent le son qu'après un geste : unlock() est appelé au premier clic, à l'entrée dans le casque
// et à chaque appui sur une commande du cockpit.

export function createLedSound({ alerts, pan = {}, makeContext = defaultContext, timers = globalThis, sample = null }) {
  let ctx = null;
  let enabled = true;
  let current = null; // { key, sound, pan }
  let timer = null;
  let beeps = 0;

  function ensure() {
    if (!ctx) { try { ctx = makeContext(); } catch { ctx = null; } }
    return ctx;
  }

  // Limiteur de sortie : les pings rapprochés (rouge : 5 par seconde) se chevauchent ; plus forts, ils satureraient.
  let limiter = null;
  function output(c) {
    if (!c.createDynamicsCompressor) return c.destination;
    if (!limiter) {
      limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 4;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.12;
      limiter.connect(c.destination);
    }
    return limiter;
  }

  function unlock() {
    const c = ensure();
    if (c?.state === 'suspended') c.resume?.().catch?.(() => {});
  }

  function beep({ hz, gain, ms, rate = 1, sampleGain }, side) {
    const c = ensure();
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    // Fichier de l'équipe (« bruit radar usagers » : ping de sonar) : plus aigu et plus fort avec la gravité.
    if (sample?.buffer) {
      const src = c.createBufferSource();
      src.buffer = sample.buffer;
      src.playbackRate.value = rate;
      const g = c.createGain();
      g.gain.value = sampleGain ?? gain * 4;
      src.connect(g);
      const out = output(c);
      if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = side; g.connect(p); p.connect(out); } else g.connect(out);
      src.start(t);
      beeps += 1;
      return;
    }
    const end = t + ms / 1000;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(g);
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.setValueAtTime(side, t);
      g.connect(p);
      p.connect(c.destination);
    } else g.connect(c.destination);
    osc.start(t);
    osc.stop(end + 0.02);
    beeps += 1;
  }

  function stop() { if (timer) { timers.clearInterval(timer); timer = null; } }

  let paused = false;
  function start() {
    stop();
    if (!current || !enabled || paused) return;
    const fire = () => beep(current.sound, current.pan);
    fire();
    timer = timers.setInterval(fire, 1000 / current.sound.perS);
  }

  /** Zone et niveau affichés par la bande (null = rien à signaler : silence). */
  function update(direction, level) {
    const sound = level && alerts[level]?.sound;
    const key = direction && sound ? `${direction}|${level}` : null;
    if (key === (current?.key ?? null)) return;
    current = key ? { key, sound, pan: pan[direction] ?? 0 } : null;
    start();
  }

  /** Écoute d'un niveau sans toucher à la bande (choix du son dans le panneau) : quelques pings, au centre. */
  function preview(level, count = 3) {
    const sound = alerts[level]?.sound;
    if (!sound) return;
    for (let i = 0; i < count; i++) timers.setTimeout(() => beep(sound, 0), (i * 1000) / Math.max(1, sound.perS));
  }

  /** Prototype en pause (levier de vitesse pendant le trajet) : la bande se tait, puis reprend. */
  function setPaused(on) {
    paused = !!on;
    if (paused) stop(); else start();
  }

  function setEnabled(on) {
    enabled = !!on;
    if (enabled) start(); else stop();
  }

  return { update, unlock, setEnabled, setPaused, preview, get enabled() { return enabled; }, get playing() { return !!timer; }, get beeps() { return beeps; } };
}

function defaultContext() {
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return AC ? new AC() : null;
}
