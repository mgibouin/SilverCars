// Son de la bande LED (demande de l'équipe, 14/12/2026) — bips synthétisés (Web Audio), aucun fichier.
// Le son suit la zone allumée : il s'intensifie avec la gravité (plus rapide, plus aigu, plus fort) et vient du côté du
// danger (panoramique gauche / droite). Réglages : src/content/led.fr.js (LED_ALERTS[…].sound, LED_GLIDE.pan).
//
// Les navigateurs n'autorisent le son qu'après un geste : unlock() est appelé au premier clic, à l'entrée dans le casque
// et à chaque appui sur une commande du cockpit.

export function createLedSound({ alerts, pan = {}, makeContext = defaultContext, timers = globalThis }) {
  let ctx = null;
  let enabled = true;
  let current = null; // { key, sound, pan }
  let timer = null;
  let beeps = 0;

  function ensure() {
    if (!ctx) { try { ctx = makeContext(); } catch { ctx = null; } }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c?.state === 'suspended') c.resume?.().catch?.(() => {});
  }

  function beep({ hz, gain, ms }, side) {
    const c = ensure();
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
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

  function start() {
    stop();
    if (!current || !enabled) return;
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

  function setEnabled(on) {
    enabled = !!on;
    if (enabled) start(); else stop();
  }

  return { update, unlock, setEnabled, get enabled() { return enabled; }, get playing() { return !!timer; }, get beeps() { return beeps; } };
}

function defaultContext() {
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return AC ? new AC() : null;
}
