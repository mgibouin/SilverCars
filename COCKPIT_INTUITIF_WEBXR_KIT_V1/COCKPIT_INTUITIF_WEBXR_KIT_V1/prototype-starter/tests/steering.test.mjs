// Volant et clignotants au fil de la vidéo ; bande LED muette une fois la voiture arrêtée (danger perçu).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../src/eventBus.js';
import { createSteeringPlayer, wheelAt, indicatorAt } from '../src/steering.js';
import { STEERING } from '../src/content/steering.data.js';
import { SPEED } from '../src/content/speed.data.js';
import { stopsFrom, releaseOnStop, buildLedPlan, alertAt } from '../src/ledTimeline.js';
import { LED_TIMELINE } from '../src/content/ledTimeline.fr.js';

test('données du volant : virages à droite (37 s, 86 s), écart à gauche (71 s), ligne droite ailleurs', () => {
  assert.ok(wheelAt(STEERING, 37.2) > 300, `37 s : ${wheelAt(STEERING, 37.2)}°`);
  assert.ok(wheelAt(STEERING, 86.3) > 200);
  assert.ok(wheelAt(STEERING, 71.4) < -100);
  assert.equal(wheelAt(STEERING, 10), 0);
  assert.equal(wheelAt(STEERING, 60), 0);
  assert.equal(indicatorAt(STEERING, 35), 'right', 'clignotant mis avant de tourner');
  assert.equal(indicatorAt(STEERING, 70), 'left');
  assert.equal(indicatorAt(STEERING, 86), 'right');
  assert.equal(indicatorAt(STEERING, 50), null);
});

test('lecteur : suit la vidéo en Drive, bat à ~90/min, se fige en pause, se remet droit à l’arrêt', () => {
  const bus = createBus();
  let t = 0;
  let every = null;
  let blink = null;
  const timers = { setInterval: (f, ms) => { blink = f; every = ms; return 1; }, clearInterval: () => { blink = null; } };
  const wheel = [];
  const lamps = [];
  const sides = [];
  const p = createSteeringPlayer({ bus, data: STEERING, getTime: () => t, timers,
    applyWheel: (d) => wheel.push(d), onIndicator: (s) => sides.push(s), onLamp: (s, l) => lamps.push([s, l]) });
  bus.emit('drive.state', { state: 'drive' }, 'system');
  bus.emit('environment.state', { status: 'playing' }, 'system');
  t = 37.2; p.tick();
  assert.ok(wheel.at(-1) > 300);
  assert.equal(sides.at(-1), 'right');
  assert.deepEqual(lamps.at(-1), ['right', true]);
  assert.ok(Math.abs(60000 / (2 * every) - 90) < 2, `${60000 / (2 * every)} battements/min`);
  blink(); assert.deepEqual(lamps.at(-1), ['right', false]);
  bus.emit('environment.state', { status: 'paused' }, 'system');
  assert.equal(blink, null, 'pause : battement figé');
  bus.emit('environment.state', { status: 'playing' }, 'system');
  assert.ok(blink, 'reprise du battement');
  bus.emit('drive.state', { state: 'off' }, 'system');
  assert.equal(wheel.at(-1), 0);
  assert.equal(sides.at(-1), null);
});

test('voiture arrêtée = danger perçu : la bande se tait pendant l’arrêt, ne suit plus le piéton qui traverse', () => {
  const stops = stopsFrom(SPEED, LED_TIMELINE.releaseOnStop);
  assert.ok(stops.some((s) => s.fromS < 25 && s.toS > 26), 'arrêt au passage piéton (≈ 23–29 s)');
  const plan = buildLedPlan(LED_TIMELINE.alerts, { ...LED_TIMELINE, speed: SPEED });
  assert.equal(alertAt(plan, 26), null, '26 s : piétonne qui traverse devant la voiture arrêtée → plus d’alerte');
  assert.equal(alertAt(plan, 95.5), null, '95,5 s : idem');
  assert.equal(alertAt(plan, 35), null, '35 s : voiture qui tourne en nous frôlant, voiture arrêtée → plus d’alerte');
  assert.equal(alertAt(plan, 52.5)?.level, 'TRES_GRAVE', 'en roulant, le cycliste qui double reste signalé');
  assert.equal(alertAt(plan, 71.6)?.level, 'GRAVE', 'après le redémarrage, le dépassement serré revient');
  const [a] = releaseOnStop([{ id: 'x', phases: [{ fromS: 0, toS: 10, zone: 'center', level: 'ATTENTION' }] }],
    { stepS: 1, kmh: [10, 10, 0, 0, 0, 10, 10, 10, 10, 10] }, { holdS: 0.5, resumeKmh: 2, resumeMinLevel: 'GRAVE' });
  assert.deepEqual(a.phases.map((q) => [q.fromS, q.toS]), [[0, 2.5]], 'Attention : ne revient pas après l’arrêt');
});

test('alertes sans danger réel retirées', () => {
  const ids = LED_TIMELINE.alerts.map((a) => a.id);
  for (const gone of ['carrefour-stop-84s', 'fourgon-arrive-gauche-85s', 'cycliste-carrefour-19s', 'voiture-tourne-carrefour-58s']) assert.ok(!ids.includes(gone), gone);
});

import { MANUAL_INDICATOR } from '../src/content/car.fr.js';

function manualRig() {
  const bus = createBus();
  let t = 0;
  let clock = 0;
  const intervals = new Map();
  let id = 0;
  const timers = { setInterval: (f) => { intervals.set(++id, f); return id; }, clearInterval: (k) => intervals.delete(k) };
  const log = { prompt: [], reminders: 0, pauses: 0, resumes: 0, events: [] };
  bus.on('indicator.manual', (e) => log.events.push(e.payload));
  const untilS = STEERING.indicators.find((m) => m.side === 'left' && m.toS > MANUAL_INDICATOR.holdAtS).toS;
  const p = createSteeringPlayer({ bus, data: STEERING, getTime: () => t, timers, now: () => clock,
    manual: { ...MANUAL_INDICATOR, untilS },
    onPrompt: (s, on) => log.prompt.push([s, on]), onReminder: () => { log.reminders += 1; },
    pauseVideo: () => { log.pauses += 1; }, resumeVideo: () => { log.resumes += 1; } });
  bus.emit('drive.state', { state: 'drive' }, 'system');
  bus.emit('environment.state', { status: 'playing' }, 'system');
  return { bus, p, log, at: (s, ms = 0) => { t = s; clock += ms; p.tick(); } };
}

test('clignotant à mettre soi-même (68 s) : rappel, pas de clignotant auto, la vidéo attend le clic, puis tout repart', () => {
  const { bus, p, log, at } = manualRig();
  at(66.8);
  assert.deepEqual(log.prompt, []);
  at(MANUAL_INDICATOR.promptAtS + 0.1);
  assert.deepEqual(log.prompt.at(-1), ['left', true], 'flèche fixe');
  assert.equal(log.reminders, 1, 'petit son');
  at(68.6, 1500);
  assert.equal(p.side, null, 'pas de clignotant automatique dans cette situation');
  at(MANUAL_INDICATOR.holdAtS + 0.02, 2000);
  assert.equal(log.pauses, 1, 'la vidéo attend');
  assert.equal(p.task, 'waiting');
  bus.emit('environment.state', { status: 'paused' }, 'system');
  bus.emit('control.press', { target: 'CTRL_STALK_RIGHT' }, 'user');
  assert.equal(p.task, 'waiting', 'une autre commande ne compte pas');
  bus.emit('control.press', { target: MANUAL_INDICATOR.control }, 'user');
  assert.equal(log.resumes, 1, 'la vidéo repart');
  assert.deepEqual(log.prompt.at(-1), ['left', false]);
  assert.equal(p.side, 'left', 'le clignotant bat');
  assert.equal(log.events[0].outcome, 'activated');
  assert.ok(log.events[0].delayMs >= 3500 && log.events[0].videoWaitedMs >= 0, JSON.stringify(log.events[0]));
  bus.emit('environment.state', { status: 'playing' }, 'system');
  at(71.5);
  assert.equal(p.side, 'left');
  at(72.6);
  assert.equal(p.side, 'right', 'la suite (se rabattre) reste automatique');
});

test('clignotant mis pendant le rappel, avant le moment de déboîter : la vidéo ne s’arrête pas', () => {
  const { bus, p, log, at } = manualRig();
  at(MANUAL_INDICATOR.promptAtS + 0.2);
  bus.emit('control.press', { target: MANUAL_INDICATOR.control }, 'user');
  assert.equal(p.side, 'left');
  at(MANUAL_INDICATOR.holdAtS + 0.1);
  assert.equal(log.pauses, 0);
  assert.equal(log.events[0].videoWaitedMs, 0);
});
