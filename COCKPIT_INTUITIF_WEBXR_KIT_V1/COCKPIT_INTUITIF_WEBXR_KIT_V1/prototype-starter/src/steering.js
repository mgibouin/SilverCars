// Volant et clignotants au fil de la vidéo (demande de l'équipe, 14/12/2026) — sans DOM, testable dans Node.
// Données mesurées sur la vidéo : src/content/steering.data.js (npm run steering).
//   - levier sur D et vidéo en lecture : angle du volant et clignotant de l'instant de la vidéo ;
//   - vidéo en pause : tout reste figé (clignotant compris, comme l'image) ;
//   - voiture éteinte, au parking, image fixe : volant droit, clignotants éteints.
// Le clignotant bat à ~90 par minute (feu + « tic-tac ») : onLamp(side, lit) à chaque demi-période.

export function wheelAt(data, t) {
  if (!data?.wheelDeg?.length || !(t >= 0)) return 0;
  const x = t / data.stepS;
  const i = Math.floor(x);
  if (i >= data.wheelDeg.length - 1) return data.wheelDeg.at(-1);
  return data.wheelDeg[i] + (data.wheelDeg[i + 1] - data.wheelDeg[i]) * (x - i);
}

export function indicatorAt(data, t) {
  return data?.indicators?.find((m) => t >= m.fromS && t < m.toS)?.side ?? null;
}

/**
 * manual : clignotant à mettre soi-même dans une situation (src/content/car.fr.js > MANUAL_INDICATOR) :
 *   { side, control, promptAtS, holdAtS, untilS, reminderEveryS }
 *   rappel (flèche fixe + son) → la vidéo attend le clic à holdAtS → clic sur la commande → clignotant normal.
 */
export function createSteeringPlayer({ bus, data, getTime, applyWheel = () => {}, onIndicator = () => {}, onLamp = () => {},
  manual = null, onPrompt = () => {}, onReminder = () => {}, pauseVideo = () => {}, resumeVideo = () => {},
  now = () => globalThis.performance?.now() ?? Date.now(), halfPeriodMs = 333, timers = globalThis }) {
  let drive = 'off';
  let playing = false;
  let paused = false;
  let wheel = 0;
  let side = null;
  let lit = false;
  let blink = null;

  function setSide(next) {
    if (next === side) return;
    if (blink) { timers.clearInterval(blink); blink = null; }
    if (side && lit) onLamp(side, false);
    side = next;
    lit = false;
    onIndicator(side);
    bus.emit('indicator.state', { side }, 'system');
    if (side) {
      const flip = () => { lit = !lit; onLamp(side, lit); };
      flip(); // allumé tout de suite
      blink = timers.setInterval(flip, halfPeriodMs);
    }
  }
  function setWheel(deg) {
    if (Math.abs(deg - wheel) < 0.2) return;
    wheel = deg;
    applyWheel(deg);
  }

  // ---------- clignotant à mettre soi-même ----------
  let task = 'idle'; // idle → prompt → waiting (vidéo figée) → done
  let promptAt = 0;
  let waitedAt = null;
  let reminder = null;
  const inManual = (t) => manual && t >= manual.promptAtS && t < manual.untilS;
  function stopReminder() { if (reminder) { timers.clearInterval(reminder); reminder = null; } }
  function resetTask() {
    if (task === 'prompt' || task === 'waiting') onPrompt(manual.side, false);
    stopReminder(); // pas de relance de la vidéo ici : voiture coupée ou retour en arrière, l'image est gérée ailleurs
    task = 'idle';
    waitedAt = null;
  }
  function manualStep(t) {
    if (!manual) return;
    if (t < manual.promptAtS - 0.25 || t >= manual.untilS) { if (task !== 'idle' && task !== 'done') resetTask(); if (t < manual.promptAtS - 0.25) task = 'idle'; return; }
    if (task === 'idle' && inManual(t)) {
      task = 'prompt';
      promptAt = now();
      onPrompt(manual.side, true);
      onReminder();
      bus.emit('indicator.prompt', { side: manual.side, control: manual.control }, 'system');
    }
    if (task === 'prompt' && t >= manual.holdAtS) {
      task = 'waiting';
      waitedAt = now();
      pauseVideo();
      onReminder();
      reminder = timers.setInterval(onReminder, (manual.reminderEveryS ?? 3) * 1000);
      bus.emit('indicator.prompt', { side: manual.side, control: manual.control, waiting: true }, 'system');
    }
  }
  bus.on('control.press', (e) => {
    if (!manual || e.payload.target !== manual.control || (task !== 'prompt' && task !== 'waiting')) return;
    const waited = task === 'waiting';
    stopReminder();
    onPrompt(manual.side, false);
    task = 'done';
    bus.emit('indicator.manual', {
      side: manual.side, outcome: 'activated', delayMs: Math.round(now() - promptAt), videoWaitedMs: waited ? Math.round(now() - waitedAt) : 0,
    }, 'system');
    setSide(manual.side);
    if (waited) resumeVideo();
  });

  /** À appeler à chaque image (rendu) : suit le temps de la vidéo. */
  function tick() {
    if (drive !== 'drive') return;
    const t = getTime();
    if (typeof t !== 'number' || !Number.isFinite(t)) return;
    if (playing) manualStep(t);
    if (!playing) return;
    setWheel(wheelAt(data, t));
    // Situation « à la main » : pas de clignotant automatique ; une fois mis, il bat jusqu'à la fin de la manœuvre.
    if (inManual(t)) setSide(task === 'done' ? manual.side : null);
    else setSide(indicatorAt(data, t));
  }
  function rest() { setWheel(0); setSide(null); if (manual) resetTask(); }

  bus.on('drive.state', (e) => { drive = e.payload.state; if (drive !== 'drive') rest(); });
  bus.on('environment.state', (e) => {
    const { status } = e.payload;
    playing = status === 'playing';
    // La vidéo attend le clignotant : une reprise (fin d'une pause du prototype) ne doit pas la relancer.
    if (playing && task === 'waiting') { pauseVideo(); return; }
    if (status === 'paused') {
      paused = true;
      if (blink) { timers.clearInterval(blink); blink = null; } // clignotant figé avec l'image
    } else if (playing && paused) {
      paused = false;
      const s = side; side = null; setSide(s); // reprise du battement
    } else if (!playing) { paused = false; rest(); }
  });
  bus.on('scenario.reset', () => { if (manual) { resetTask(); task = 'idle'; } });

  return { tick, get wheel() { return wheel; }, get side() { return side; }, get task() { return task; } };
}
