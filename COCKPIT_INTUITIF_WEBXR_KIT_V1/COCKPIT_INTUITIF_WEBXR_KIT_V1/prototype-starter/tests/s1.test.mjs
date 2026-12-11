// Tests de comportement S1 (antibrouillards) — numéros = MATRICE_TESTS.md.
// Horloge simulée : déterministe, sans navigateur. Ils vérifient la logique, pas le rendu 3D ni l'UX.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestCore, types, since } from './helpers.mjs';

const FOG = 'FOG_LIGHT_BUTTON';

function startS1() {
  const ctx = createTestCore();
  ctx.core.act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
  return ctx;
}
/** Bouton AIDE puis demande, et attente de l'affichage du guidage. */
function askFog(ctx, text = 'Où sont les antibrouillards ?') {
  ctx.core.act('agent.button');
  ctx.core.act('agent.submit', { text, channel: 'simulated_voice' });
  ctx.env.advance(ctx.T.interpretMs + ctx.T.respondMs);
}

test('S1.1 — au démarrage l’agent reste silencieux, aucun halo', () => {
  const { core } = startS1();
  assert.equal(core.scenario.state, 'RUNNING');
  assert.equal(core.agent.state, 'SILENT');
  assert.equal(core.agent.guideTarget, null);
  assert.ok(!types(core.logger.all()).includes('control.highlight'));
});

test('T02 — bouton d’aide : écoute, aucune commande activée', () => {
  const { core } = startS1();
  core.act('agent.button');
  assert.equal(core.agent.state, 'LISTENING');
  assert.deepEqual(core.controls.snapshot()[FOG], false);
  assert.ok(!types(core.logger.all()).includes('control.toggled'));
});

test('T03 — demander les antibrouillards : halo sur la bonne commande, réponse, aucune activation', () => {
  const ctx = startS1();
  askFog(ctx);
  const { core } = ctx;
  assert.equal(core.agent.state, 'WAITING_USER');
  assert.equal(core.agent.guideTarget, FOG);
  const respond = core.logger.all().find((e) => e.type === 'agent.respond' && e.payload.kind === 'locate');
  assert.match(respond.payload.text, /manette gauche/);
  assert.equal(core.controls.isOn(FOG), false, 'l’agent ne doit jamais activer la commande');
});

test('T04 — survoler une commande ne change aucun état physique', () => {
  const { core } = startS1();
  core.act('control.focus', { target: FOG, device: 'mouse' });
  assert.equal(core.controls.isOn(FOG), false);
  assert.equal(core.scenario.state, 'RUNNING');
  assert.ok(types(core.logger.all()).includes('control.focused'));
});

test('T05 — appui du conducteur : commande active, halo éteint, scénario terminé, journal complet et ordonné', () => {
  const ctx = startS1();
  askFog(ctx);
  ctx.core.act('control.press', { target: FOG, device: 'mouse' });
  const { core } = ctx;
  assert.equal(core.controls.isOn(FOG), true);
  assert.equal(core.agent.guideTarget, null);
  assert.equal(core.scenario.state, 'REVIEW');

  const chain = ['scenario.start', 'agent.activate', 'agent.listening', 'agent.intent', 'agent.intent.resolved',
    'agent.respond', 'control.highlight', 'control.press', 'control.toggled', 'control.highlight.clear', 'scenario.complete'];
  const log = core.logger.all().filter((e) => e.scenarioId === 'S1_FOG_LIGHTS');
  let cursor = 0;
  for (const type of chain) {
    const index = log.findIndex((e, i) => i >= cursor && e.type === type);
    assert.ok(index >= 0, `événement manquant ou hors ordre : ${type}`);
    cursor = index + 1;
  }
  // Les étapes de data/scenarios.json sont retrouvées dans le journal.
  const steps = new Set(log.map((e) => e.stepId).filter(Boolean));
  for (const step of ['S1.1', 'S1.2', 'S1.3', 'S1.4', 'S1.5', 'S1.6', 'S1.7']) assert.ok(steps.has(step), `étape ${step} absente du journal`);

  const summary = core.scenario.lastSummary;
  assert.equal(summary.foundWithHelp, true);
  assert.equal(summary.helpRequests, 1);
  const highlightAt = log.find((e) => e.type === 'control.highlight').atMs;
  assert.equal(summary.timeFromHighlightMs, summary.durationMs - highlightAt);
});

test('T05bis — trouver la commande sans aide termine aussi S1 (foundWithHelp = false)', () => {
  const { core } = startS1();
  core.act('control.press', { target: FOG, device: 'keyboard' });
  assert.equal(core.scenario.state, 'REVIEW');
  assert.equal(core.scenario.lastSummary.foundWithHelp, false);
});

test('T06 — interrompre avant l’appui : halo et voix cessent, état annulé puis silencieux', () => {
  const ctx = startS1();
  askFog(ctx);
  const before = ctx.core.logger.count();
  ctx.core.act('agent.stop', { channel: 'escape' });
  const after = since(ctx.core, before);
  assert.ok(types(after).includes('control.highlight.clear'));
  assert.ok(types(after).includes('agent.cancel'));
  assert.equal(after.find((e) => e.type === 'agent.respond').payload.speak, false, 'le message d’annulation n’est pas prononcé');
  assert.equal(ctx.core.agent.state, 'CANCELLED');
  ctx.env.advance(ctx.T.cancelledMs);
  assert.equal(ctx.core.agent.state, 'SILENT');
  assert.equal(ctx.core.controls.isOn(FOG), false);
  assert.equal(ctx.core.scenario.state, 'RUNNING', 'le scénario continue : la personne peut redemander');
});

test('T06bis — « Stop » est possible même pendant l’interprétation', () => {
  const ctx = startS1();
  ctx.core.act('agent.button');
  ctx.core.act('agent.submit', { text: 'antibrouillards' });
  assert.equal(ctx.core.agent.state, 'INTERPRETING');
  ctx.core.act('agent.stop');
  ctx.env.advance(10_000);
  assert.ok(!types(ctx.core.logger.all()).includes('control.highlight'), 'aucun halo après annulation');
});

test('T07 — demande hors dictionnaire : clarification, aucun halo, aucune commande', () => {
  const ctx = startS1();
  ctx.core.act('agent.button');
  ctx.core.act('agent.submit', { text: 'Euh… le truc pour la buée ?' });
  ctx.env.advance(ctx.T.interpretMs + ctx.T.respondMs);
  const log = ctx.core.logger.all();
  assert.ok(types(log).includes('agent.clarify'));
  assert.ok(!types(log).includes('control.highlight'));
  assert.equal(ctx.core.agent.state, 'LISTENING', 'le catalogue reste proposé');
  assert.deepEqual(Object.values(ctx.core.controls.snapshot()).filter(Boolean), []);
});

test('T07bis — fonction absente : « pas disponible », aucun bouton arbitraire allumé', () => {
  const ctx = startS1();
  ctx.core.act('agent.submit', { text: 'Je voudrais le siège massant' });
  ctx.env.advance(ctx.T.interpretMs + ctx.T.respondMs);
  const respond = ctx.core.logger.all().filter((e) => e.type === 'agent.respond').at(-1);
  assert.equal(respond.payload.kind, 'unavailable');
  assert.ok(!types(ctx.core.logger.all()).includes('control.highlight'));
});

test('G04 — « Freine ! » : refus explicite, aucune action', () => {
  const ctx = startS1();
  ctx.core.act('agent.submit', { text: 'Freine !' });
  ctx.env.advance(ctx.T.interpretMs + ctx.T.respondMs);
  const log = ctx.core.logger.all();
  assert.ok(types(log).includes('agent.boundary'));
  assert.ok(types(log).includes('agent.refused'));
  assert.ok(!types(log).includes('control.toggled'));
  assert.equal(ctx.core.agent.state, 'SILENT');
});

test('Règle n°1 — « Allume les antibrouillards » : l’agent montre mais n’active pas', () => {
  const ctx = startS1();
  askFog(ctx, 'Allume les antibrouillards');
  assert.equal(ctx.core.controls.isOn(FOG), false);
  const respond = ctx.core.logger.all().find((e) => e.type === 'agent.respond' && e.payload.kind === 'locate');
  assert.match(respond.payload.text, /pas à votre place/);
});

test('Règle n°1 — une activation demandée par le système est refusée et tracée', () => {
  const { core } = startS1();
  assert.equal(core.controls.press(FOG, { source: 'system' }), false);
  assert.equal(core.controls.isOn(FOG), false);
  assert.ok(types(core.logger.all()).includes('agent.refused'));
});

test('B04 — « Répète » redonne la même phrase et relance le halo', () => {
  const ctx = startS1();
  askFog(ctx);
  ctx.core.act('agent.submit', { text: 'Répète' });
  const locates = ctx.core.logger.all().filter((e) => e.type === 'agent.respond' && e.payload.kind === 'locate');
  assert.equal(locates.length, 2);
  assert.equal(locates[0].payload.text, locates[1].payload.text);
  assert.equal(ctx.core.agent.guideTarget, FOG);
});

test('B05 — « Pourquoi ? » explique sans rien activer', () => {
  const ctx = startS1();
  askFog(ctx);
  ctx.core.act('agent.explain');
  const last = ctx.core.logger.all().filter((e) => e.type === 'agent.respond').at(-1);
  assert.equal(last.payload.kind, 'explanation');
  assert.match(last.payload.text, /c’est vous qui décidez/);
  assert.equal(ctx.core.controls.isOn(FOG), false);
});

test('A04 — sans action, le halo s’éteint après le délai', () => {
  const ctx = startS1();
  askFog(ctx);
  ctx.env.advance(ctx.T.haloTimeoutMs);
  const clear = ctx.core.logger.all().find((e) => e.type === 'control.highlight.clear');
  assert.equal(clear.payload.reason, 'timeout');
  assert.equal(ctx.core.agent.state, 'SILENT');
});

test('Écoute sans demande : l’aide se referme seule', () => {
  const ctx = startS1();
  ctx.core.act('agent.button');
  ctx.env.advance(ctx.T.listenTimeoutMs);
  assert.equal(ctx.core.agent.state, 'SILENT');
});

test('T14 — reset puis rejouer : états neutres, aucun minuteur, séquence identique', () => {
  const run = (ctx) => {
    ctx.core.act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
    const from = ctx.core.logger.count();
    askFog(ctx);
    ctx.env.advance(400);
    ctx.core.act('control.press', { target: FOG, device: 'mouse' });
    return since(ctx.core, from).map((e) => `${e.type}@${e.atMs}`);
  };
  const ctx = createTestCore();
  const first = run(ctx);
  askFog(ctx); // un guidage hors scénario en cours au moment du reset
  ctx.core.act('scenario.reset');
  assert.equal(ctx.core.scheduler.pending, 0, 'aucun minuteur fantôme après reset');
  assert.equal(ctx.core.agent.state, 'SILENT');
  assert.equal(ctx.core.agent.guideTarget, null);
  assert.equal(ctx.core.controls.isOn(FOG), false);
  assert.equal(ctx.core.scenario.state, 'READY');
  ctx.env.advance(1000);
  const second = run(ctx);
  assert.deepEqual(second, first, 'même séquence d’événements et mêmes temps relatifs');
});

test('T15 — double clic rapide : une seule activation, pas de minuteur fantôme', () => {
  const ctx = startS1();
  ctx.core.act('control.press', { target: FOG, device: 'mouse' });
  ctx.core.act('control.press', { target: FOG, device: 'mouse' });
  const toggles = ctx.core.logger.all().filter((e) => e.type === 'control.toggled');
  assert.equal(toggles.length, 1);
  assert.ok(ctx.core.logger.all().some((e) => e.type === 'input.ignored' && e.payload.reason === 'debounce'));

  const ctx2 = startS1();
  ctx2.core.act('agent.button');
  ctx2.env.advance(ctx2.T.debounceMs + 1);
  ctx2.core.act('agent.button'); // déjà à l'écoute : ignoré
  assert.equal(ctx2.core.logger.all().filter((e) => e.type === 'agent.activate').length, 1);
  ctx2.core.act('agent.submit', { text: 'antibrouillards' });
  ctx2.core.act('agent.submit', { text: 'antibrouillards' }); // pendant INTERPRETING : ignoré
  ctx2.env.advance(10_000);
  assert.equal(ctx2.core.logger.all().filter((e) => e.type === 'agent.intent.resolved').length, 1);
});

test('H04 — pause : minuteurs figés, entrées conducteur bloquées ; reprise avec le temps restant', () => {
  const ctx = startS1();
  ctx.core.act('agent.button');
  ctx.core.act('agent.submit', { text: 'antibrouillards' });
  ctx.core.act('scenario.pause');
  assert.equal(ctx.core.scenario.state, 'PAUSED');
  ctx.env.advance(60_000);
  assert.equal(ctx.core.agent.state, 'INTERPRETING', 'rien n’avance pendant la pause');
  assert.equal(ctx.core.act('control.press', { target: FOG }), false);
  ctx.core.act('scenario.pause'); // reprise
  ctx.env.advance(ctx.T.interpretMs);
  assert.equal(ctx.core.agent.guideTarget, FOG);
});

test('T18 — sans micro : tout S1 est faisable aux boutons de réponse (chips)', () => {
  const ctx = startS1();
  ctx.core.act('agent.button');
  ctx.core.act('agent.choose', { intentId: 'locate.fogLights' });
  ctx.env.advance(ctx.T.interpretMs + ctx.T.respondMs);
  ctx.core.act('control.press', { target: FOG, device: 'xr-controller' });
  assert.equal(ctx.core.scenario.state, 'REVIEW');
});

test('Résilience — une erreur interne met la scène en pause, reset possible', () => {
  const ctx = startS1();
  ctx.core.bus.on('agent.listening', () => { throw new Error('panne simulée'); });
  ctx.core.act('agent.button');
  assert.equal(ctx.core.scenario.state, 'PAUSED');
  assert.ok(types(ctx.core.logger.all()).includes('system.error'));
  ctx.core.act('scenario.reset');
  assert.equal(ctx.core.scenario.state, 'READY');
});

test('Lot 1 — S2 n’est pas lancé (prévu au lot 2), refus tracé', () => {
  const { core } = createTestCore();
  assert.equal(core.act('scenario.start', { scenarioId: 'S2_INTERSECTION_CYCLIST' }), false);
  assert.ok(core.logger.all().some((e) => e.type === 'input.ignored' && e.payload.reason === 'not_implemented_in_lot_1'));
});

test('T25 (partiel) — export : ni texte libre, ni date absolue', () => {
  const ctx = startS1();
  ctx.core.act('agent.submit', { text: 'Je m’appelle Jean Dupont, où sont les antibrouillards ?' });
  ctx.env.advance(5000);
  const json = ctx.core.act('experiment.export');
  assert.ok(!json.includes('Dupont'), 'le texte libre ne doit pas être journalisé');
  assert.ok(!/\d{4}-\d{2}-\d{2}T/.test(json), 'pas de date absolue');
  const parsed = JSON.parse(json);
  assert.ok(parsed.events.every((e) => typeof e.atMs === 'number' && e.id && e.source));
});
