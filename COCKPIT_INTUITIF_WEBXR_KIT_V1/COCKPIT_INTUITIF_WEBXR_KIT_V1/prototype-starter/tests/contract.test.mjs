// Confrontation code ↔ contrat data/*.json, et audit des textes (T24 partiel).
// Les écarts ne sont pas masqués : ils sont listés à l'exécution et documentés dans LOT1.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestCore, loadData } from './helpers.mjs';
import { CONTENT } from '../src/content/index.js';
import { AGENT_STATES } from '../src/agent.js';

// Événements émis par le code mais absents des JSON : diagnostics et sous-étapes de prototypage.
// Toute nouvelle entrée doit être justifiée dans LOT1.md (section « Écarts »).
const DOCUMENTED_EXTRAS = new Set([
  'agent.state.changed',     // trace des transitions de l'agent (diagnostic)
  'scenario.state.changed',  // trace des transitions du scénario (diagnostic)
  'input.ignored',           // entrée refusée : debounce, pause, état incompatible, scénario non livré
  'experiment.resume',       // pendant de experiment.pause (H04 ne nomme que la pause)
  'scenario.resumed',        // idem
  'system.error',            // diagnostic de panne (dossier §08 « Résilience »)
  // Itération 2 — environnement 360° et bande LED (voir ITERATION2.md)
  'environment.command',     // décision : image fixe / lecture / pause / reprise / qualité
  'environment.state',       // confirmation du rendu (lecture réelle, bloquée, indisponible)
  'environment.toggle',      // expérimentateur : lecture / pause de l'aperçu du trajet
  'environment.quality',     // expérimentateur : 4K / 2K
  'led.test',                // expérimentateur : contrôle visuel de la bande LED (Vue 3)
  'led.rendered',            // confirmation du rendu LED (chaîne … → led.rendered du §08)
  'cockpit.model.loaded',    // habitacle GLB chargé (sinon repli sur les volumes primitifs)
  'cockpit.model.unavailable',
  'led.timeline',            // bande LED pilotée par les dangers repérés dans la vidéo (src/ledTimeline.js)
  'led.mode',
  'led.sound',               // expérimentateur : variante du son du radar (src/content/led.fr.js > LED_SOUND)
  'speed.display',
  'indicator.state',
  'indicator.prompt',        // rappel « clignotant à mettre soi-même » (src/content/car.fr.js > MANUAL_INDICATOR)
  'indicator.manual',        // clignotant mis par le conducteur : délai depuis le rappel, attente de la vidéo         // clignotant (gauche / droite / éteint) au fil de la vidéo (src/steering.js)           // vitesse affichée au combiné et en tête haute, d'après la vidéo (src/speed.js)                // expérimentateur : bande LED automatique (vidéo) / manuelle
  'drive.state',             // démarrage du véhicule : Start & Stop, levier de vitesse (cockpit v30, voir INTEGRATION_COCKPIT_V30.md)
  // Itération 3 — agent vocal VIK (voir INTEGRATION_VIK.md)
  'profile.agent.changed', 'vik.request', 'vik.command', 'vik.link', 'vik.hello', 'vik.state', 'vik.decision',
  'vik.signal', 'vik.effect', 'vik.stage', 'vik.user.text', 'vik.bot.end', 'vik.choices', 'vik.error',
  'vik.script.injected', 'vik.osc',
]);

function fullS1Run() {
  const { core, env, T } = createTestCore();
  const go = (action, args) => { core.act(action, args); env.advance(T.debounceMs + 1); };
  go('scenario.start', { scenarioId: 'S1_FOG_LIGHTS' });
  go('agent.submit', { text: 'blabla' });
  env.advance(T.interpretMs + T.respondMs);
  go('agent.choose', { intentId: 'locate.fogLights' });
  env.advance(T.interpretMs + T.respondMs);
  go('agent.repeat');
  go('agent.explain');
  go('agent.submit', { text: 'Freine' });
  env.advance(T.interpretMs + T.respondMs);
  go('agent.button');
  go('agent.stop');
  env.advance(T.cancelledMs);
  go('scenario.pause');
  go('scenario.pause');
  go('profile.mode', { mode: 'explanatory' });
  go('profile.voice', { wanted: true });
  go('camera.recenter', { heightM: 1.5 });
  go('control.focus', { target: 'FOG_LIGHT_BUTTON', device: 'mouse' });
  go('agent.submit', { text: 'Où sont les antibrouillards' });
  env.advance(T.interpretMs + T.respondMs);
  go('control.press', { target: 'FOG_LIGHT_BUTTON', device: 'mouse' });
  go('experiment.export');
  go('scenario.reset');
  return core;
}

test('chaque événement émis existe dans data/*.json ou figure dans la liste documentée des ajouts', () => {
  const core = fullS1Run();
  const emitted = [...new Set(core.logger.all().map((e) => e.type))].sort();
  const unknown = emitted.filter((t) => !core.contract.isKnownEvent(t) && !DOCUMENTED_EXTRAS.has(t));
  assert.deepEqual(unknown, [], `événements hors contrat non documentés : ${unknown.join(', ')}`);
  const extras = emitted.filter((t) => !core.contract.isKnownEvent(t));
  console.log(`[contrat] ${emitted.length} types d’événements émis, dont ${extras.length} ajouts documentés hors JSON : ${extras.join(', ')}`);
});

test('chaque événement porte le contrat commun (id, type, atMs, scenarioId, source, payload)', () => {
  const core = fullS1Run();
  const sources = new Set(['user', 'researcher', 'simulation', 'simulated-perception', 'system']);
  for (const e of core.logger.all()) {
    assert.match(e.id, /^evt-\d{4,}$/);
    assert.equal(typeof e.atMs, 'number');
    assert.ok(sources.has(e.source), `source invalide ${e.source}`);
    assert.ok('scenarioId' in e && 'payload' in e);
  }
});

test('les interactions P0 du lot 1 sont toutes tracées dans le journal', () => {
  const core = fullS1Run();
  const seen = new Set(core.logger.all().flatMap((e) => e.interactionIds));
  // H03 (test.capture) n'est pas un événement : c'est le journal lui-même, vérifié par les autres tests.
  for (const id of ['A01', 'A02', 'A03', 'A04', 'A05', 'B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'G04', 'H02', 'H04']) {
    assert.ok(seen.has(id), `interaction ${id} jamais tracée`);
  }
});

test('états de l’agent = data/state_machines.json', () => {
  const { state_machines: sm } = loadData();
  assert.deepEqual([...AGENT_STATES].sort(), [...sm.agent.states].sort());
});

test('invariants de sécurité du config.json respectés par le code', () => {
  const { config } = loadData();
  assert.equal(config.agent.allowPhysicalDrivingActions, false);
  assert.equal(config.agent.voiceDefault, false);
  const { core } = createTestCore();
  assert.equal(core.profile.voiceWanted(), false, 'voix désactivée par défaut');
});

test('chaque commande du contrat est un nom obligatoire du contrat 3D et a ses trois modes', () => {
  const { interactions, config } = loadData();
  for (const [id, control] of Object.entries(CONTENT.contractControls)) {
    assert.ok(interactions.objects.cockpit.includes(id), `${id} absent de interactions.json > objects.cockpit`);
    for (const mode of Object.keys(config.displayModes)) assert.ok(control.answer[mode], `${id} : réponse manquante pour le mode ${mode}`);
  }
});

// Écart documenté (INTEGRATION_COCKPIT_V30.md) : les commandes de l'inventaire v30 ne sont pas dans interactions.json
// (contrat du lot 1, non modifié). Elles sont marquées comme telles et ont les mêmes textes que les autres.
test('commandes de l’inventaire v30 : hors contrat mais signalées, avec leurs trois modes', () => {
  const { config } = loadData();
  const extra = Object.entries(CONTENT.controls).filter(([id]) => !(id in CONTENT.contractControls));
  assert.ok(extra.length >= 60, `${extra.length} commandes de l’inventaire`);
  for (const [id, control] of extra) {
    assert.equal(control.source, 'inventaire v30', `${id} : origine non signalée`);
    for (const mode of Object.keys(config.displayModes)) assert.ok(control.answer[mode], `${id} : réponse manquante pour le mode ${mode}`);
  }
});

test('T24 (partiel) — aucun terme infantilisant ni référence à l’âge dans les textes', () => {
  const forbidden = /\b(âgé|âge|vieux|vieille|senior|papy|mamie|mamy|petit|bravo|super|ma(?:\s|-)chère|mon(?:\s|-)cher|ne vous inquiétez)\b/i;
  const strings = JSON.stringify([CONTENT.texts, CONTENT.controls]);
  const match = strings.match(forbidden);
  assert.equal(match, null, `terme à revoir : ${match?.[0]}`);
});
