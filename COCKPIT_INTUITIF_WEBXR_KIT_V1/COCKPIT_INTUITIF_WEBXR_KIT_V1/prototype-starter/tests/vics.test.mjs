// Préparation VICS : traduction des messages de l'agent de l'équipe (sans connexion réelle).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { translateVicsMessage, safeSummary } from '../src/adapters/vics.js';
import { VICS } from '../src/content/vics.fr.js';
import { CONTENT } from '../src/content/index.js';
import { KIT_DIR } from './helpers.mjs';

test('signal « phares » → localiser HEADLIGHT_BUTTON (jamais activer)', () => {
  const t = translateVicsMessage({ type: 'signal', name: 'commande', value: 'phares' }, VICS);
  assert.equal(t.action, 'locate');
  assert.equal(t.target, 'HEADLIGHT_BUTTON');
  assert.equal(t.status, 'pret');
});

test('ligne de connaissance « Phares | feux | codes » → même cible', () => {
  const t = translateVicsMessage({ type: 'decision', entry: { table: 'commandes', key: 'Phares | feux | codes' } }, VICS);
  assert.equal(t.target, 'HEADLIGHT_BUTTON');
});

test('signal inconnu ou autre message → pas d’action inventée', () => {
  assert.equal(translateVicsMessage({ type: 'signal', name: 'commande', value: 'inconnu' }, VICS).action, null);
  assert.equal(translateVicsMessage({ type: 'bot.text', text: 'Bonjour Michel' }, VICS), null);
});

test('journal : ni transcription ni nom de locuteur', () => {
  const s = safeSummary({ type: 'signal', name: 'commande', value: 'phares', text: 'Bonjour Michel', speaker: 'Michel' });
  assert.ok(!JSON.stringify(s).includes('Michel'));
});

test('cibles « pret » = commandes du catalogue du prototype', () => {
  const ready = [...Object.values(VICS.signals), ...Object.values(VICS.commandes)].filter((r) => r.status === 'pret');
  for (const r of ready) assert.ok(r.target in CONTENT.controls, `${r.target} absent du catalogue`);
});

test('chaque signal émis par l’agent de l’équipe a une règle (si le fichier .vik.json est présent)', (t) => {
  const file = [join(KIT_DIR, '..', '..', 'louis-copilote-michel.vik.json'), join(KIT_DIR, 'louis-copilote-michel.vik.json')].find(existsSync);
  if (!file) { t.skip('louis-copilote-michel.vik.json non trouvé'); return; }
  const agent = JSON.parse(readFileSync(file, 'utf8'));
  const values = agent.interactions.patterns.flatMap((p) => (p.then ?? []).filter((x) => x.do === 'signal').map((x) => x.value));
  for (const v of values) assert.ok(v in VICS.signals, `signal « ${v} » sans règle`);
});
