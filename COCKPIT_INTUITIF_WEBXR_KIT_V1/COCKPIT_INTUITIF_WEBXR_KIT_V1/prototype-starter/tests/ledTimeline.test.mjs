// Bande LED pilotée par la vidéo : arbitrage (une seule zone), anti-clignotement, suivi du temps vidéo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLedPlan, alertAt, zoneForBearing, createLedTimeline } from '../src/ledTimeline.js';
import { LED_TIMELINE } from '../src/content/ledTimeline.fr.js';
import { LED_ALERTS, LED_ZONES } from '../src/content/led.fr.js';
import { createBus } from '../src/eventBus.js';

const A = (id, ...phases) => ({ id, label: id, phases });
const P = (fromS, toS, zone, level, extra = {}) => ({ fromS, toS, zone, level, ...extra });

test('zones selon la direction du danger', () => {
  assert.equal(zoneForBearing(-90), 'farLeft');
  assert.equal(zoneForBearing(-30), 'left');
  assert.equal(zoneForBearing(0), 'center');
  assert.equal(zoneForBearing(30), 'right');
  assert.equal(zoneForBearing(100), 'farRight');
});

test('une seule zone à la fois : le plus grave l’emporte', () => {
  const plan = buildLedPlan([A('pieton', P(0, 4, 'center', 'ATTENTION')), A('velo', P(1, 3, 'right', 'GRAVE'))]);
  assert.equal(alertAt(plan, 0.5).alertId, 'pieton');
  assert.equal(alertAt(plan, 2).alertId, 'velo');
  assert.equal(alertAt(plan, 3.5).alertId, 'pieton');
  for (let t = 0; t < 4; t += 0.1) assert.ok(plan.filter((r) => t >= r.fromS && t < r.toS).length <= 1, `t=${t}`);
});

test('à gravité égale : le moins perçu, puis le plus proche', () => {
  const plan = buildLedPlan([
    A('devant', P(0, 3, 'center', 'GRAVE', { distanceM: 3 })),
    A('cote', P(0, 3, 'farLeft', 'GRAVE', { distanceM: 6 })),
  ]);
  assert.equal(alertAt(plan, 1).alertId, 'cote', 'latéral/caché avant central');
  const plan2 = buildLedPlan([
    A('loin', P(0, 3, 'left', 'ATTENTION', { distanceM: 12 })),
    A('pres', P(0, 3, 'right', 'ATTENTION', { distanceM: 4 })),
  ]);
  assert.equal(alertAt(plan2, 1).alertId, 'pres');
});

test('anti-clignotement : un changement bref et moins grave est absorbé ; un danger plus grave passe toujours', () => {
  const plan = buildLedPlan([
    A('long', P(0, 2, 'left', 'GRAVE'), P(2.3, 5, 'left', 'GRAVE')),
    A('bref', P(2, 2.3, 'right', 'ATTENTION')),
  ], { minS: 0.8 });
  assert.equal(alertAt(plan, 2.1).alertId, 'long');
  const plan2 = buildLedPlan([A('long', P(0, 5, 'left', 'ATTENTION')), A('choc', P(2, 2.4, 'center', 'TRES_GRAVE'))], { minS: 0.8 });
  assert.equal(alertAt(plan2, 2.2).alertId, 'choc');
  assert.equal(alertAt(plan2, 3).alertId, 'long');
});

test('suit le temps de la vidéo (lecture, retour en arrière, pause, arrêt) et cède la main au manuel', () => {
  const bus = createBus();
  const events = [];
  bus.on('led.timeline', (e) => events.push(e.payload));
  let t = 0;
  let tickFn = null;
  const timers = { setInterval: (fn) => { tickFn = fn; return 1; }, clearInterval: () => { tickFn = null; } };
  const lt = createLedTimeline({ bus, plan: buildLedPlan([A('velo', P(10, 14, 'right', 'GRAVE'))]), getTime: () => t, timers });
  bus.emit('environment.state', { status: 'playing', timeS: 0 }, 'system');
  t = 11; tickFn();
  assert.deepEqual([events.at(-1).direction, events.at(-1).level], ['right', 'GRAVE']);
  t = 5; tickFn();
  assert.equal(events.at(-1).direction, null, 'retour en arrière : éteinte');
  t = 12; tickFn();
  const n = events.length;
  bus.emit('environment.state', { status: 'paused', timeS: 12 }, 'system');
  assert.equal(events.length, n, 'pause : la bande garde son état');
  bus.emit('environment.state', { status: 'playing', timeS: 12 }, 'system');
  lt.setMode('manual');
  t = 20;
  assert.equal(tickFn, null, 'manuel : plus de suivi');
  bus.emit('environment.state', { status: 'still', timeS: 0 }, 'system');
  assert.equal(events.length, n, 'manuel : la vidéo ne touche plus la bande');
  lt.setMode('auto');
  bus.emit('environment.state', { status: 'still', timeS: 0 }, 'system');
  assert.equal(events.at(-1).direction, null);
});

test('le fichier des dangers de la vidéo est cohérent', () => {
  const ids = new Set();
  for (const a of LED_TIMELINE.alerts) {
    assert.ok(!ids.has(a.id), `id unique : ${a.id}`);
    ids.add(a.id);
    assert.ok(a.label, `${a.id} : libellé`);
    for (const p of a.phases) {
      assert.ok(p.toS > p.fromS && p.fromS >= 0 && p.toS <= 105.3, `${a.id} : ${p.fromS}–${p.toS}`);
      assert.ok(p.zone in LED_ZONES, `${a.id} : zone ${p.zone}`);
      assert.ok(p.level in LED_ALERTS, `${a.id} : niveau ${p.level}`);
    }
  }
  const plan = buildLedPlan(LED_TIMELINE.alerts, { minS: LED_TIMELINE.minS });
  for (let i = 1; i < plan.length; i += 1) assert.ok(plan[i].fromS >= plan[i - 1].toS - 1e-9, 'plages sans chevauchement');
});

// ---------- repère glissant, son, temps de réaction ----------
import { createLedGlide } from '../src/led.js';
import { createLedSound } from '../src/ledSound.js';
import { anticipate } from '../src/ledTimeline.js';
import { LED_GLIDE } from '../src/content/led.fr.js';

function fakeGlide() {
  let t = 0;
  let fn = null;
  const timers = { setInterval: (f) => { fn = f; return 1; }, clearInterval: () => { fn = null; } };
  const seg = () => ({ v: 0, color: null, on(c, l, i) { this.color = c; this.v = i; }, off() { this.color = null; this.v = 0; } });
  const n = (k) => Array.from({ length: k }, seg);
  const regions = { farLeft: n(6), left: n(5), center: n(6), right: n(5), farRight: n(6) };
  const strip = ['farLeft', 'left', 'center', 'right', 'farRight'].flatMap((z) => regions[z]);
  const leds = createLedGlide({ regions, levels: LED_ALERTS, glide: LED_GLIDE, timers, now: () => t });
  const run = (ms) => { for (let s = 0; s < ms && fn; s += 16) { t += 16; fn(); } };
  const lit = () => strip.map((s) => (s.v > 0.3 ? 1 : 0)).join('');
  return { leds, run, lit, strip, moving: () => !!fn };
}

test('repère : point central au repos quand la voiture est démarrée, rien quand elle est éteinte', () => {
  const g = fakeGlide();
  assert.equal(g.lit(), '0'.repeat(28));
  g.leds.setRest(true); g.run(600);
  assert.equal(g.lit(), '0000000000000110000000000000', 'deux segments au milieu du centre');
  assert.equal(g.moving(), false, 'animation arrêtée une fois arrivée');
  g.leds.setRest(false); g.run(600);
  assert.equal(g.lit(), '0'.repeat(28));
});

test('danger : le point glisse du centre vers la zone (en passant par les zones intermédiaires), puis revient', () => {
  const g = fakeGlide();
  g.leds.setRest(true); g.run(600);
  g.leds.set('farLeft', 'ATTENTION');
  g.run(48);
  const mid = g.leds.snapshot().pos;
  assert.ok(mid < 13.5 && mid > 2.5, `en chemin : position ${mid.toFixed(1)}`);
  g.run(600);
  assert.equal(g.lit(), '1111110000000000000000000000', 'toute l’extrême gauche, rien ailleurs');
  assert.equal(g.leds.snapshot().color, LED_ALERTS.ATTENTION.color.toLowerCase());
  g.leds.set('farLeft', 'TRES_GRAVE'); g.run(600);
  assert.equal(g.leds.snapshot().color, LED_ALERTS.TRES_GRAVE.color.toLowerCase(), 'jaune → rouge');
  g.leds.clear(); g.run(800);
  assert.equal(g.lit(), '0000000000000110000000000000', 'retour au repère central');
});

test('anticipation : l’aggravation est avancée du temps de réaction, sans changer la zone ni précéder l’apparition', () => {
  const [a] = anticipate([A('p', P(10, 12, 'right', 'ATTENTION'), P(12, 13, 'center', 'GRAVE'), P(13, 15, 'left', 'TRES_GRAVE'))], 1);
  assert.deepEqual(a.phases.map((p) => [p.fromS, p.toS, p.zone, p.level]), [
    [10, 11, 'right', 'ATTENTION'], [11, 12, 'right', 'GRAVE'], [12, 13, 'center', 'TRES_GRAVE'], [13, 15, 'left', 'TRES_GRAVE']]);
  const [b] = anticipate([A('q', P(5, 5.5, 'farLeft', 'GRAVE'), P(5.5, 7, 'farLeft', 'TRES_GRAVE'))], 1);
  assert.equal(b.phases[0].fromS, 5, 'jamais avant l’apparition');
  assert.equal(b.phases[0].level, 'TRES_GRAVE');
});

test('son : s’intensifie avec la gravité, vient du côté du danger, se tait quand plus rien n’est signalé', () => {
  const made = [];
  const ctx = {
    state: 'running', currentTime: 0, destination: {},
    createOscillator: () => ({ type: '', frequency: { setValueAtTime: (v) => made.push({ hz: v }) }, connect() {}, start() {}, stop() {} }),
    createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime(v) { if (v > 0.001) made.at(-1).gain = v; } }, connect() {} }),
    createStereoPanner: () => ({ pan: { setValueAtTime: (v) => { made.at(-1).pan = v; } }, connect() {} }),
  };
  let every = null;
  const timers = { setInterval: (f, ms) => { every = ms; return 1; }, clearInterval: () => { every = null; } };
  const s = createLedSound({ alerts: LED_ALERTS, pan: LED_GLIDE.pan, makeContext: () => ctx, timers });
  s.update('farLeft', 'ATTENTION');
  const slow = every;
  assert.equal(made.at(-1).pan, -1);
  s.update('farLeft', 'TRES_GRAVE');
  assert.ok(every < slow, 'bips plus rapprochés');
  assert.ok(made.at(-1).hz > made[0].hz && made.at(-1).gain > made[0].gain, 'plus aigu, plus fort');
  s.update('right', 'GRAVE');
  assert.ok(made.at(-1).pan > 0, 'à droite');
  s.update(null, null);
  assert.equal(s.playing, false);
  s.update('left', 'GRAVE'); s.setEnabled(false);
  assert.equal(s.playing, false, 'son coupé au panneau');
});

test('son de la bande avec le ping radar de l’équipe : plus rapide, plus aigu et plus fort avec la gravité, du côté du danger', () => {
  const played = [];
  const ctx = {
    state: 'running', currentTime: 0, destination: {},
    createBufferSource: () => { const s = { playbackRate: { value: 1 }, connect() {}, start() { played.push(s); } }; return s; },
    createGain: () => { const g = { gain: { value: 1 }, connect() {} }; played.gain = g; return g; },
    createStereoPanner: () => ({ pan: { value: 0 }, connect() {} }),
  };
  const gains = [];
  const origGain = ctx.createGain;
  ctx.createGain = () => { const g = origGain(); gains.push(g); return g; };
  let every = null;
  const timers = { setInterval: (f, ms) => { every = ms; return 1; }, clearInterval: () => {} };
  const s = createLedSound({ alerts: LED_ALERTS, pan: LED_GLIDE.pan, makeContext: () => ctx, timers, sample: { buffer: { duration: 0.6 } } });
  s.update('left', 'ATTENTION');
  const slow = { every, rate: played.at(-1).playbackRate.value, gain: gains.at(-1).gain.value };
  s.update('left', 'TRES_GRAVE');
  assert.ok(every < slow.every && played.at(-1).playbackRate.value > slow.rate && gains.at(-1).gain.value > slow.gain);
  assert.equal(played.length, 2, 'ping de l’échantillon (aucun oscillateur)');
});
