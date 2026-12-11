// Agent VIK : script exécuté par le prototype (Gemini), états, commandes — sans studio VIK (faux hub).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createScript, compileScriptForGemini, parseCsv, fill } from '../src/vik/vikScript.js';
import { reduceVik, initialVikState } from '../src/vik/vikHub.js';
import { createVikController } from '../src/vik/vikController.js';
import { VICS } from '../src/content/vics.fr.js';
import { createTestCore, KIT_DIR } from './helpers.mjs';

const AGENT_FILE = [join(KIT_DIR, '..', '..', 'louis-copilote-michel.vik.json'), join(KIT_DIR, 'louis-copilote-michel.vik.json')].find(existsSync);
const vik = AGENT_FILE ? JSON.parse(readFileSync(AGENT_FILE, 'utf8')) : null;
const needAgent = (t) => { if (!vik) { t.skip('louis-copilote-michel.vik.json introuvable'); return false; } return true; };

// ---------- moteur de script (parité vérifiée avec le moteur réel de VIK : 18/18 phrases, voir INTEGRATION_VIK.md) ----------
test('script : « il fait nuit » → pattern nuit, signal commande:phares', (t) => {
  if (!needAgent(t)) return;
  const s = createScript(vik);
  const d = s.decide('il fait nuit');
  assert.equal(d.pattern.id, 'nuit');
  assert.deepEqual(s.effects(d).filter((e) => e.do === 'signal'), [{ do: 'signal', name: 'commande', value: 'phares' }]);
});

test('script : « où sont les essuie-glaces » → mention de la table commandes', (t) => {
  if (!needAgent(t)) return;
  const d = createScript(vik).decide('où sont les essuie-glaces');
  assert.equal(d.pattern.id, 'une-commande');
  assert.deepEqual(d.entry, { table: 'commandes', key: 'Essuie-glaces' });
});

test('script : {colonnes} remplies depuis l’entrée trouvée (voyant batterie)', (t) => {
  if (!needAgent(t)) return;
  const s = createScript(vik);
  const say = s.effects(s.decide('le voyant de batterie est allumé')).find((e) => e.do === 'say');
  assert.match(say.text, /batterie|Batterie/);
  assert.ok(!say.text.includes('{'), 'aucun trou non rempli');
});

test('script : hors du script → réponse libre, aucun effet', (t) => {
  if (!needAgent(t)) return;
  const s = createScript(vik);
  const d = s.decide('quel temps fait-il à Nantes');
  assert.equal(d.kind, 'free');
  assert.deepEqual(s.effects(d), []);
});

test('script pour Gemini : répliques de l’équipe reprises mot pour mot', (t) => {
  if (!needAgent(t)) return;
  const text = compileScriptForGemini(vik);
  assert.match(text, /C'est fait, Michel, j'ai monté le chauffage/);
  assert.match(text, /il fait nuit/);
});

test('CSV : guillemets, virgules et BOM', () => {
  const { headers, rows } = parseCsv('﻿name,quoi\n"A, B","dit ""oui"""\n');
  assert.deepEqual(headers, ['name', 'quoi']);
  assert.deepEqual(rows, [['A, B', 'dit "oui"']]);
  assert.equal(fill('Voilà, {name} !', null, {}), 'Voilà !');
});

// ---------- états VIK ----------
test('états : hello puis tour de parole complet', () => {
  let s = initialVikState();
  for (const m of [
    { type: 'hello', app: true, name: 'Louis', engine: 'gemini', state: 'idle' },
    { type: 'start', state: 'listening', engine: 'gemini' },
    { type: 'user.start', state: 'hearing' },
    { type: 'user.partial', state: 'hearing', text: 'il fait' },
    { type: 'user.text', state: 'thinking', text: 'il fait nuit' },
    { type: 'bot.text', state: 'speaking', text: 'J’allume ' },
    { type: 'bot.text', state: 'speaking', text: 'les phares.' },
    { type: 'levels', user: 0.1, bot: 0.6 },
  ]) s = reduceVik(s, m);
  assert.equal(s.state, 'speaking');
  assert.equal(s.engine, 'gemini');
  assert.equal(s.userText, 'il fait nuit');
  assert.equal(s.botText, 'J’allume les phares.');
  assert.equal(s.levels.bot, 0.6);
});

// ---------- contrôleur ----------
function setup() {
  const ctx = createTestCore();
  ctx.core.act('profile.agent', { mode: 'vik' });
  const sent = [];
  const ctl = createVikController({
    core: ctx.core, mapping: VICS, script: vik ? createScript(vik) : null,
    scriptContext: vik ? compileScriptForGemini(vik) : '', send: (c) => { sent.push(c); return true; }, auto: false,
  });
  return { ...ctx, ctl, sent };
}

test('Gemini : le prototype exécute le script → halo sur les phares, script envoyé en contexte', (t) => {
  if (!needAgent(t)) return;
  const { core, ctl, sent } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  ctl.handle({ type: 'start', engine: 'gemini', state: 'listening' });
  assert.ok(!sent.some((c) => c.type === 'context'), 'pas pendant l’accueil : le script couperait Gemini');
  ctl.handle({ type: 'bot.start', state: 'speaking' });
  ctl.handle({ type: 'bot.end', state: 'speaking', text: 'Bonjour Michel, je suis Louis' });
  assert.equal(sent.filter((c) => c.type === 'context').length, 1, 'script envoyé une fois, après l’accueil');
  assert.match(sent.find((c) => c.type === 'context').text, /Script d'interaction/);
  ctl.handle({ type: 'bot.end', state: 'speaking', text: 'autre réponse' });
  assert.equal(sent.filter((c) => c.type === 'context').length, 1, 'pas de second envoi');
  ctl.handle({ type: 'user.text', state: 'thinking', text: 'il fait nuit' });
  assert.equal(core.agent.guideTarget, 'HEADLIGHT_BUTTON', 'la commande est montrée');
  assert.equal(core.controls.isOn('HEADLIGHT_BUTTON'), false, 'jamais activée');
  const decision = core.logger.all().find((e) => e.type === 'vik.decision');
  assert.equal(decision.payload.origin, 'prototype');
  assert.equal(decision.payload.pattern, 'nuit');
});

test('moteur local : VIK décide lui-même — le prototype n’exécute pas le script en double', (t) => {
  if (!needAgent(t)) return;
  const { core, ctl, sent } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'local', state: 'idle' });
  ctl.handle({ type: 'start', engine: 'local', state: 'listening' });
  assert.ok(!sent.some((c) => c.type === 'context'), 'pas de script injecté');
  ctl.handle({ type: 'user.text', state: 'thinking', text: 'il fait nuit' });
  assert.equal(core.agent.guideTarget, null, 'rien tant que VIK n’a pas décidé');
  ctl.handle({ type: 'signal', state: 'thinking', name: 'commande', value: 'phares' });
  assert.equal(core.agent.guideTarget, 'HEADLIGHT_BUTTON');
});

test('Gemini : la personne parle avant la fin de l’accueil → script envoyé avant d’analyser sa phrase', (t) => {
  if (!needAgent(t)) return;
  const { ctl, sent } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  ctl.handle({ type: 'start', engine: 'gemini', state: 'listening' });
  ctl.handle({ type: 'user.text', state: 'thinking', text: 'il fait nuit' });
  assert.equal(sent.at(-1).type, 'context');
});

test('bouton vocal = Start / Stop du studio : chaque état d’une conversation → Stop', () => {
  for (const st of ['connecting', 'listening', 'hearing', 'thinking', 'speaking']) {
    const { core, ctl, sent } = setup();
    ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: st });
    core.act('agent.button');
    assert.equal(sent.at(-1).type, 'stop', st);
    assert.equal(sent.filter((c) => c.type === 'start').length, 0, `${st} : aucun redémarrage`);
  }
});

test('VIK ne démarre jamais sans appui sur le bouton bleu', () => {
  const { core, ctl, sent } = setup();
  ctl.setLink('open');
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  core.act('control.press', { target: 'FOG_LIGHT_BUTTON', device: 'mouse' });
  ctl.handleOsc({ address: '/commande', args: ['phares'] });
  ctl.handle({ type: 'ended', state: 'ended', reason: 'client' });
  assert.deepEqual(sent, [], 'rien n’est envoyé au studio tant que la conversation n’est pas lancée');
});

test('commande montrée par VIK : reste guidée jusqu’à ce que le conducteur l’actionne (pas de délai)', () => {
  const { core, ctl, env, T } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'listening' });
  ctl.handleOsc({ address: '/commande', args: ['phares'] });
  assert.equal(core.agent.guideTarget, 'HEADLIGHT_BUTTON');
  env.advance(T.haloTimeoutMs * 3);
  assert.equal(core.agent.guideTarget, 'HEADLIGHT_BUTTON', 'toujours montrée après le délai du simulé');
  core.act('control.press', { target: 'HEADLIGHT_BUTTON', device: 'mouse' });
  assert.equal(core.agent.guideTarget, null, 'éteinte une fois la commande actionnée');
  const clear = core.logger.all().find((e) => e.type === 'control.highlight.clear');
  assert.equal(clear.payload.reason, 'pressed');
});

test('Gemini : commande du cockpit nommée hors script de l’équipe → montrée par le prototype, jamais activée', () => {
  const { core, ctl } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'listening' });
  ctl.handle({ type: 'user.text', state: 'thinking', text: 'où est le frein à main ?' });
  assert.equal(core.agent.guideTarget, 'CTRL_EPB');
  assert.equal(core.controls.isOn('CTRL_EPB'), false);
  ctl.handle({ type: 'user.text', state: 'thinking', text: 'et les antibrouillards ?' });
  assert.equal(core.agent.guideTarget, 'FOG_LIGHT_BUTTON', 'aussi pour les commandes absentes de l’agent');
  ctl.handle({ type: 'user.text', state: 'thinking', text: 'j’espère qu’il fera beau' });
  assert.equal(core.agent.guideTarget, 'FOG_LIGHT_BUTTON', 'une phrase sans commande ne change rien');
});

test('signal OSC relayé (/commande phares) → même effet', () => {
  const { core, ctl } = setup();
  ctl.handleOsc({ address: '/commande', args: ['phares'] });
  assert.equal(core.agent.guideTarget, 'HEADLIGHT_BUTTON');
});

test('bouton micro (mode VIK) : 1er appui → Start, 2e appui → Stop, 3e → Start ; Stop (Échap) coupe la parole', () => {
  const { core, env, T, ctl, sent } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  core.act('agent.button');
  assert.equal(sent.at(-1).type, 'start');
  env.advance(T.debounceMs + 1);
  ctl.handle({ type: 'start', engine: 'gemini', state: 'listening' });
  ctl.handle({ type: 'bot.start', state: 'speaking' });
  core.act('agent.stop');
  assert.equal(sent.at(-1).type, 'interrupt');
  assert.equal(core.agent.state, 'SILENT', 'l’agent simulé reste muet en mode VIK');
  core.act('agent.button');
  assert.equal(sent.at(-1).type, 'stop', '2e appui → Stop');
  ctl.handle({ type: 'ended', state: 'ended', reason: 'client' });
  assert.equal(sent.at(-1).type, 'stop', 'pas de redémarrage automatique');
  env.advance(T.debounceMs + 1);
  core.act('agent.button');
  assert.equal(sent.at(-1).type, 'start', '3e appui → Start');
});

test('journal : aucune transcription, aucun texte saisi', (t) => {
  if (!needAgent(t)) return;
  const { core, ctl, sent } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  ctl.handle({ type: 'user.text', state: 'thinking', text: 'Je suis Jean Dupont, il fait nuit', speaker: 'Jean' });
  core.act('agent.submit', { text: 'Ma fille Claire arrive' });
  assert.equal(sent.at(-1).type, 'text', 'le texte saisi part bien vers VIK');
  const json = JSON.stringify(core.logger.all());
  for (const secret of ['Dupont', 'Jean', 'Claire']) assert.ok(!json.includes(secret), `${secret} journalisé`);
});

test('mode automatique : studio VIK ouvert → le bouton vocal parle à VIK ; studio fermé → agent simulé', () => {
  const ctx = createTestCore();
  const sent = [];
  const ctl = createVikController({ core: ctx.core, mapping: VICS, send: (c) => { sent.push(c); return true; } });
  assert.equal(ctx.core.profile.agentMode(), 'simulated', 'tant que VIK n’est pas joint');
  ctl.setLink('open');
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  assert.equal(ctx.core.profile.agentMode(), 'vik');
  ctx.core.act('agent.button');
  assert.equal(sent.at(-1).type, 'start', 'bouton vocal → VIK démarre');
  assert.equal(ctx.core.agent.state, 'SILENT', 'l’agent simulé ne répond pas');
  ctl.handle({ type: 'hello', app: false, engine: 'gemini', state: 'idle' });
  assert.equal(ctx.core.profile.agentMode(), 'simulated', 'studio fermé : retour à l’agent simulé');
  ctl.setLink('open');
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  ctl.setLink('closed');
  assert.equal(ctx.core.profile.agentMode(), 'simulated', 'liaison coupée : retour à l’agent simulé');
});

test('choix manuel de l’expérimentateur : plus de bascule automatique', () => {
  const ctx = createTestCore();
  const ctl = createVikController({ core: ctx.core, mapping: VICS });
  ctl.setAuto(false);
  ctx.core.act('profile.agent', { mode: 'simulated' });
  ctl.setLink('open');
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'idle' });
  assert.equal(ctx.core.profile.agentMode(), 'simulated');
});

test('conducteur appuie sur une commande → VIK en est informé (signal cockpit)', () => {
  const { core, ctl, sent } = setup();
  ctl.handle({ type: 'hello', app: true, engine: 'gemini', state: 'listening' });
  core.act('control.press', { target: 'FOG_LIGHT_BUTTON', device: 'mouse' });
  assert.deepEqual(sent.at(-1), { type: 'signal', name: 'cockpit', value: 'FOG_LIGHT_BUTTON:on' });
});
