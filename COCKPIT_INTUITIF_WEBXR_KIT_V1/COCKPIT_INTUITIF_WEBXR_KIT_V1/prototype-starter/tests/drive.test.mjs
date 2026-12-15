// Démarrage du véhicule (src/drive.js) et vidéo du trajet (src/environment.js) : Start & Stop, puis levier de vitesse,
// puis 5 s immobile sur la première image, puis lecture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestCore } from './helpers.mjs';

const START = 'CTRL_START_STOP', GEAR = 'CTRL_GEAR_SELECTOR';
function setup() {
  const ctx = createTestCore();
  const press = (target) => { ctx.core.act('control.press', { target, device: 'test' }); ctx.env.advance(ctx.T.debounceMs + 1); };
  const envCommands = () => ctx.core.logger.all().filter((e) => e.type === 'environment.command').map((e) => e.payload.action);
  return { ...ctx, press, envCommands };
}

test('voiture éteinte au départ ; le levier seul ne fait rien', () => {
  const { core, press, envCommands } = setup();
  assert.equal(core.drive.state, 'off');
  press(GEAR);
  assert.equal(core.drive.state, 'off');
  assert.ok(!envCommands().includes('play'));
});

test('Start & Stop → démarrée ; levier → 5 s immobile sur la première image, puis la vidéo roule', () => {
  const { core, env, press, envCommands } = setup();
  press(START);
  assert.equal(core.drive.state, 'started');
  assert.ok(!envCommands().includes('play'), 'Start & Stop seul : image fixe');
  press(GEAR);
  assert.equal(core.drive.state, 'drive');
  assert.equal(envCommands().at(-1), 'prepare');
  env.advance(4600); // + 301 ms déjà écoulées après l'appui (anti-rebond du test)
  assert.ok(!envCommands().includes('play'), 'immobile pendant 5 s');
  env.advance(200);
  const play = core.logger.all().filter((e) => e.type === 'environment.command').at(-1).payload;
  assert.equal(play.action, 'play');
  assert.equal(play.fromS, 0);
  assert.equal(core.environment.status, 'playing');
});

test('second appui sur Start & Stop pendant le trajet → voiture éteinte, image fixe', () => {
  const { core, env, press, envCommands } = setup();
  press(START); press(GEAR); env.advance(6000);
  press(START);
  assert.equal(core.drive.state, 'off');
  assert.equal(envCommands().at(-1), 'still');
});

test('reset pendant les 5 s : aucune lecture ensuite, aucun minuteur restant', () => {
  const { core, env, press, envCommands } = setup();
  press(START); press(GEAR);
  core.act('scenario.reset', { source: 'researcher' });
  env.advance(10000);
  assert.equal(core.drive.state, 'off');
  assert.ok(!envCommands().includes('play'));
  assert.equal(core.scheduler.pending, 0);
});

test('pendant le trajet : le levier met le prototype et la vidéo en pause, puis reprend ; les autres commandes attendent', () => {
  const { core, env, press, envCommands } = setup();
  press(START);
  press(GEAR);
  env.advance(5000);
  assert.equal(core.environment.status, 'playing');
  press(GEAR);
  assert.equal(core.scenario.state, 'PAUSED', 'pause');
  assert.equal(envCommands().at(-1), 'pause');
  assert.equal(core.drive.state, 'drive', 'toujours en marche avant');
  assert.equal(core.act('control.press', { target: 'FOG_LIGHT_BUTTON', device: 'test' }), false, 'autre commande : en attente');
  env.advance(400);
  press(GEAR);
  assert.notEqual(core.scenario.state, 'PAUSED', 'reprise');
  assert.equal(envCommands().at(-1), 'resume');
});

test('pause pendant les 5 s immobiles : le départ attend la reprise', () => {
  const { core, env, press, envCommands } = setup();
  press(START);
  press(GEAR);
  env.advance(1000);
  press(GEAR); // pause pendant l'arrêt
  env.advance(10000);
  assert.ok(!envCommands().includes('play'), 'toujours immobile en pause');
  press(GEAR); // reprise
  env.advance(5000);
  assert.ok(envCommands().includes('play'));
});

test('Start & Stop pendant la pause : retour au début (voiture éteinte, image fixe, pause levée)', () => {
  const { core, env, press, envCommands } = setup();
  press(START);
  press(GEAR);
  env.advance(5000);
  press(GEAR);
  assert.equal(core.scenario.state, 'PAUSED');
  press(START);
  assert.equal(core.drive.state, 'off');
  assert.notEqual(core.scenario.state, 'PAUSED');
  assert.equal(envCommands().at(-1), 'still', 'image fixe, la vidéo ne repart pas');
  press(START);
  press(GEAR);
  assert.equal(core.drive.state, 'drive', 'on peut repartir du début');
});
