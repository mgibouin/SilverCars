// Vitesse affichée au combiné et dans l'affichage tête haute (demande de l'équipe, 14/12/2026) — sans DOM, testable.
// Courbe mesurée sur la vidéo : src/content/speed.data.js (npm run speed). Règles :
//   - voiture éteinte, démarrée au parking, ou pendant l'arrêt de 5 s après le levier : 0 km/h ;
//   - vidéo en lecture : vitesse mesurée à cet instant de la vidéo ;
//   - vidéo en pause : la dernière valeur reste affichée.
// N'émet que lorsque la valeur affichée (arrondie au km/h) change : speed.display { kmh }.

export function speedAt(data, t) {
  if (!data?.kmh?.length || !(t >= 0)) return 0;
  const x = t / data.stepS;
  const i = Math.floor(x);
  if (i >= data.kmh.length - 1) return data.kmh.at(-1);
  return data.kmh[i] + (data.kmh[i + 1] - data.kmh[i]) * (x - i);
}

export function createSpeedometer({ bus, data, getTime, apply = () => {}, intervalMs = 200, timers = globalThis }) {
  let drive = 'off';
  let playing = false;
  let shown = null;
  let timer = null;

  function show(kmh) {
    const v = Math.max(0, Math.round(kmh));
    if (v === shown) return;
    shown = v;
    apply(v);
    bus.emit('speed.display', { kmh: v }, 'system');
  }
  function tick() {
    if (drive !== 'drive' || !playing) return;
    show(speedAt(data, getTime()));
  }
  function sync() {
    const run = drive === 'drive' && playing;
    if (run && !timer) timer = timers.setInterval(tick, intervalMs);
    if (!run && timer) { timers.clearInterval(timer); timer = null; }
    if (run) tick();
  }

  bus.on('drive.state', (e) => { drive = e.payload.state; if (drive !== 'drive') show(0); sync(); });
  bus.on('environment.state', (e) => {
    const { status } = e.payload;
    playing = status === 'playing';
    if (drive === 'drive' && ['still', 'ended', 'unavailable'].includes(status)) show(0);
    sync();
  });
  show(0);
  return { get kmh() { return shown; }, tick };
}
