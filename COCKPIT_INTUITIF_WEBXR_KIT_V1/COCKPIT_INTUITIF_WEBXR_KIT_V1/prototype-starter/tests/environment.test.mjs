// Synchronisation de l'environnement 360° avec les scénarios (sans navigateur).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestCore } from './helpers.mjs';

const commands = (core) => core.logger.all().filter((e) => e.type === 'environment.command').map((e) => e.payload.action);
const last = (core) => core.logger.all().filter((e) => e.type === 'environment.command').at(-1).payload;

test('au démarrage : image fixe (aucune vidéo qui défile)', () => {
  const { core } = createTestCore();
  assert.equal(core.environment.status, 'still');
  assert.equal(last(core).action, 'still');
});

test('S1 se joue véhicule à l’arrêt : image fixe', () => {
  const { core } = createTestCore();
  core.act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
  assert.equal(core.environment.status, 'still');
  assert.equal(last(core).reason, 'scenario_start');
});

test('lecture expérimentateur, puis pause du scénario → vidéo en pause, reprise → lecture', () => {
  const { core } = createTestCore();
  core.act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
  core.act('environment.toggle');
  assert.equal(core.environment.status, 'playing');
  core.act('scenario.pause');
  assert.equal(core.environment.status, 'paused');
  assert.equal(last(core).action, 'pause');
  core.act('scenario.pause'); // reprise
  assert.equal(core.environment.status, 'playing');
  assert.equal(last(core).action, 'resume');
});

test('une image fixe reste fixe pendant pause / reprise (aucune commande parasite)', () => {
  const { core } = createTestCore();
  core.act('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
  const before = commands(core).length;
  core.act('scenario.pause');
  core.act('scenario.pause');
  assert.equal(commands(core).length, before);
});

test('reset : retour à l’image fixe', () => {
  const { core } = createTestCore();
  core.act('environment.toggle');
  core.act('scenario.reset');
  assert.equal(core.environment.status, 'still');
  assert.equal(last(core).reason, 'scenario_reset');
});

test('le rendu signale une vidéo indisponible : retour à l’état « still »', () => {
  const { core } = createTestCore();
  core.act('environment.toggle');
  core.bus.emit('environment.state', { status: 'unavailable', timeS: 0 }, 'system');
  assert.equal(core.environment.status, 'still');
});

test('qualité : seules les sources déclarées sont acceptées', () => {
  const { core } = createTestCore();
  assert.equal(core.act('environment.quality', { quality: '8k' }), false);
  assert.equal(core.act('environment.quality', { quality: '2k' }), true);
  assert.equal(core.environment.quality, '2k');
});
