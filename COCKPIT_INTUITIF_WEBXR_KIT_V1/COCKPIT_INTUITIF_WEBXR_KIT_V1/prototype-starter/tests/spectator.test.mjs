// Vue spectateur : relais casque → écrans (tools/spectatorHub.mjs) et rejeu fidèle des actions (core.act + heure).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpectatorHub } from '../tools/spectatorHub.mjs';
import { createTestCore } from './helpers.mjs';

const conn = () => { const c = { got: [], send(t) { c.got.push(JSON.parse(t)); } }; return c; };
const types = (c) => c.got.map((m) => m.t);

test('le spectateur reçoit la séance en cours (rattrapage), puis le direct ; la pose n’est pas gardée en historique', () => {
  let t = 0;
  const hub = createSpectatorHub({ now: () => ++t });
  const src = conn();
  hub.addSource(src);
  hub.fromSource(src, JSON.stringify({ t: 'hello', session: 'a' }));
  hub.fromSource(src, JSON.stringify({ t: 'act', action: 'control.press', args: { target: 'CTRL_START_STOP' }, at: 1 }));
  hub.fromSource(src, JSON.stringify({ t: 'pose', xr: true, head: [0, 1, 0, 0, 0, 0, 1] }));
  hub.fromSource(src, JSON.stringify({ t: 'pose', xr: true, head: [0, 1.2, 0, 0, 0, 0, 1] }));
  const late = conn();
  hub.addViewer(late);
  assert.deepEqual(types(late), ['init', 'act', 'pose'], 'état actuel : séance + dernière pose');
  assert.equal(late.got[0].session, 'a');
  assert.equal(late.got[2].head[1], 1.2);
  assert.deepEqual(src.got.at(-1), { t: 'viewers', n: 1 }, 'la source sait que quelqu’un regarde');
  hub.fromSource(src, JSON.stringify({ t: 'act', action: 'control.press', args: { target: 'CTRL_GEAR_SELECTOR' }, at: 2 }));
  assert.equal(late.got.at(-1).args.target, 'CTRL_GEAR_SELECTOR', 'direct');
  hub.removeViewer(late);
  assert.deepEqual(src.got.at(-1), { t: 'viewers', n: 0 });
});

test('page rechargée dans le casque : nouvelle séance, historique remis à zéro', () => {
  const hub = createSpectatorHub();
  const src = conn();
  const v = conn();
  hub.addSource(src);
  hub.addViewer(v);
  hub.fromSource(src, JSON.stringify({ t: 'hello', session: 'a' }));
  hub.fromSource(src, JSON.stringify({ t: 'act', action: 'x', at: 1 }));
  hub.fromSource(src, JSON.stringify({ t: 'hello', session: 'b' }));
  assert.equal(v.got.at(-1).t, 'init');
  assert.equal(v.got.at(-1).session, 'b');
  const late = conn();
  hub.addViewer(late);
  assert.deepEqual(types(late), ['init']);
});

test('plusieurs pages diffusent : le spectateur suit celle qui est en VR', () => {
  let t = 0;
  const hub = createSpectatorHub({ now: () => ++t });
  const casque = conn();
  const pc = conn();
  const v = conn();
  hub.addViewer(v);
  hub.addSource(casque);
  hub.fromSource(casque, JSON.stringify({ t: 'hello', session: 'casque' }));
  hub.addSource(pc);
  hub.fromSource(pc, JSON.stringify({ t: 'hello', session: 'pc' }));
  assert.equal(hub.stats.active, 2, 'hors VR : la dernière connectée');
  hub.fromSource(casque, JSON.stringify({ t: 'pose', xr: true, head: [] }));
  assert.equal(hub.stats.active, 1, 'le casque passe en VR : il est suivi');
  assert.equal(v.got.filter((m) => m.t === 'init').at(-1).session, 'casque');
  hub.fromSource(pc, JSON.stringify({ t: 'act', action: 'y', at: 3 }));
  assert.notEqual(v.got.at(-1).action, 'y', 'la page du PC n’est pas relayée');
  hub.removeSource(casque);
  assert.equal(hub.stats.active, 2);
});

test('rejeu avec l’heure d’origine : l’anti-rebond décide comme dans le casque, même rejoué d’un coup', () => {
  const { core: casque, env } = createTestCore();
  const { core: ecran } = createTestCore();
  const log = [];
  const act = (action, args) => { const at = env.now(); const ok = casque.act(action, args, { at }); if (ok !== false) log.push({ action, args, at }); };
  casque.act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
  ecran.act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
  act('control.press', { target: 'FOG_LIGHT_BUTTON' });
  env.advance(320);
  act('control.press', { target: 'FOG_LIGHT_BUTTON' }); // 320 ms plus tard : accepté (anti-rebond 300 ms)
  env.advance(50);
  act('control.press', { target: 'FOG_LIGHT_BUTTON' }); // 50 ms : refusé, donc non diffusé
  assert.equal(log.length, 2);
  for (const m of log) ecran.act(m.action, m.args, { at: m.at }); // rejoués sans attendre (rattrapage)
  assert.equal(ecran.controls.isOn('FOG_LIGHT_BUTTON'), casque.controls.isOn('FOG_LIGHT_BUTTON'));
  assert.equal(ecran.controls.isOn('FOG_LIGHT_BUTTON'), false, 'allumé puis éteint, comme dans le casque');
});
