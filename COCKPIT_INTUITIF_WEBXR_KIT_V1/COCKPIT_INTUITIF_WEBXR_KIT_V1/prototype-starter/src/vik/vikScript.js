// Exécution du SCRIPT D'INTERACTION d'un agent VIK (.vik.json) côté prototype.
//
// Pourquoi : avec le moteur Gemini, VIK n'applique pas les patterns (VIK docs/DESIGN.md §7 « Not in this version :
// the patterns with Gemini Live »). Gemini parle librement, mais VIK transmet quand même la transcription
// (user.text). Le prototype décide alors lui-même quel pattern s'applique, avec la même règle que VIK,
// et produit les mêmes effets (signal, étape, choix, humeur, réplique prévue).
//
// Portage fidèle (licence MIT, © Voice Interaction Kit contributors, github.com/b2renger/voice-interaction-kit) de :
//   app/src/agent/matcher.mjs (comparateur « Words »), decide.mjs (décision), knowledge.mjs (entrées, {colonnes}),
//   csv.mjs (lecture des tables). Le comparateur « Words » est celui que VIK utilise sans modèle : mêmes scores.
// Module PUR (aucun DOM) : testé dans Node sur le vrai fichier de l'agent.

// ---------------------------------------------------------------- texte (knowledge.mjs)
export function normalize(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[’'`´]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

// ---------------------------------------------------------------- CSV (csv.mjs)
export function parseCsv(text) {
  const t = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const sep = guessSeparator(t);
  const lines = [];
  let row = [];
  let field = '';
  let quoted = false;
  let started = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (t[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      continue;
    }
    if (c === '"' && field.trim() === '') { quoted = true; field = ''; started = true; continue; }
    if (c === sep) { row.push(field); field = ''; started = true; continue; }
    if (c === '\n') { row.push(field); lines.push(row); row = []; field = ''; started = false; continue; }
    field += c;
    started = true;
  }
  if (started || field) { row.push(field); lines.push(row); }
  const kept = lines.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x !== ''));
  const head = kept.shift() || [];
  const width = kept.reduce((w, r) => Math.max(w, r.length), head.length);
  const headers = Array.from({ length: width }, (_, i) => head[i] || `column ${i + 1}`);
  const rows = kept.map((r) => Array.from({ length: width }, (_, i) => r[i] || ''));
  return { headers, rows };
}
function guessSeparator(t) {
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let quoted = false;
  for (const c of t) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === '\n') break;
    else if (!quoted && c in counts) counts[c]++;
  }
  return Object.keys(counts).reduce((a, b) => (counts[b] > counts[a] ? b : a), ',');
}

// ---------------------------------------------------------------- entrées de connaissance (knowledge.mjs)
const tableName = (id) => { const s = String(id).replace(/-/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };

export function entriesOf(tables) {
  const out = [];
  for (const t of tables) {
    for (const r of t.rows) {
      const names = String(r[0] || '').split('|').map((x) => x.trim()).filter(Boolean);
      if (!names.length) continue;
      const cells = {};
      t.headers.forEach((h, i) => { cells[h] = i === 0 ? names[0] : String(r[i] || ''); });
      out.push({ table: t.id, tableName: t.name, key: names[0], names, cells });
    }
  }
  return out;
}
export function describe(e) {
  const rest = Object.entries(e.cells).slice(1).filter(([, v]) => v).map(([h, v]) => `${h}: ${v}`).join('; ');
  const also = (e.names || []).slice(1);
  return `${e.key}${also.length ? ` (also: ${also.join(', ')})` : ''} (${e.tableName.toLowerCase()})${rest ? ` — ${rest}` : ''}`;
}
export function namedIn(sentence, key) {
  const s = ` ${normalize(sentence)} `;
  const k = normalize(key);
  const bare = k.replace(/^(?:the|a|an|le|la|les|l|un|une|des|du|de)\s+/, '');
  return [k, bare].some((x) => x.replace(/\s/g, '').length >= 3 && s.includes(` ${x} `));
}
const entryNamedIn = (sentence, e) => e.names.some((n) => namedIn(sentence, n));
const namedLength = (sentence, e) => Math.max(0, ...e.names.filter((n) => namedIn(sentence, n)).map((n) => normalize(n).length));

/** Ligne à trous : {colonne} → cellule de l'entrée, {said}, {speaker}, {value}. Un trou vide disparaît proprement. */
export function fill(template, entry, extra = {}) {
  const cells = {};
  if (entry) for (const [h, v] of Object.entries(entry.cells)) cells[normalize(h)] = v;
  for (const [k, v] of Object.entries(extra)) cells[normalize(k)] = String(v == null ? '' : v);
  let empty = false;
  const out = String(template || '').replace(/\{([^{}]{1,60})\}/g, (_, name) => { const v = cells[normalize(name)] ?? ''; if (!v) empty = true; return v; })
    .replace(/[ \t]{2,}/g, ' ').trim();
  return empty ? out.replace(/,(?=\s*[.!?…])/g, '').replace(/[ \t]+([.,…])/g, '$1').replace(/^[\s,;:]+/, '') : out;
}

// ---------------------------------------------------------------- comparateur « Words » (matcher.mjs)
const DIM = 2048;
const STOP = new Set(('a an the is are am was were be been being do does did you your yours i me my mine we us our it its '
  + 'to of in on at for and or but so can could would should will shall may might must please just some any this that '
  + 'these those there here with about have has had very really also too then than tell let lets ok '
  + 'le la les un une des du de d l est sont suis es etes je j tu il elle nous vous ils elles on me m te t se s mon ma mes ton '
  + 'ta tes son sa ses notre nos votre vos leur leurs et mais au aux en dans sur pour par avec ce c cet cette ces y ne n pas '
  + 'plait svp moi toi lui eux').split(' '));
function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
const singular = (w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
export function wordVector(text) {
  const all = normalize(text).split(' ').filter(Boolean);
  const words = all.filter((w) => !STOP.has(w));
  const v = new Float32Array(DIM);
  for (const w of (words.length ? words : all).map(singular)) {
    v[hash(`w:${w}`) % DIM] += 1;
    const p = `<${w}>`;
    for (let i = 0; i + 3 <= p.length; i++) v[hash(`t:${p.slice(i, i + 3)}`) % DIM] += 0.35;
  }
  let n = 0;
  for (let i = 0; i < DIM; i++) n += v[i] * v[i];
  n = Math.sqrt(n);
  if (n > 0) for (let i = 0; i < DIM; i++) v[i] /= n;
  return v;
}
function score(a, b) {
  let s = 0;
  for (let i = 0; i < DIM; i++) s += a[i] * b[i];
  return Math.max(0, Math.min(1, s));
}

// ---------------------------------------------------------------- agent (.vik.json)
/** Lit un export .vik.json : persona (réglages entre ---), tables CSV, patterns. */
export function loadAgent(vik) {
  const persona = String(vik.persona || '');
  const settings = {};
  const fm = /^---\n([\s\S]*?)\n---/.exec(persona.replace(/\r\n?/g, '\n'));
  if (fm) {
    for (const line of fm[1].split('\n')) {
      const m = /^([A-Za-z][\w]*):\s*(.*)$/.exec(line);
      if (!m) continue;
      let v = m[2].trim().replace(/^"(.*)"$/, '$1');
      if (v === 'true') v = true; else if (v === 'false') v = false; else if (/^-?\d+(\.\d+)?$/.test(v)) v = Number(v);
      settings[m[1]] = v;
    }
  }
  const tables = Object.entries(vik.knowledge || {}).map(([id, csv]) => ({ id, name: tableName(id), ...parseCsv(csv) }));
  const raw = vik.interactions || {};
  const stages = Array.isArray(raw.stages) && raw.stages.length ? raw.stages : [{ id: 'main', name: 'Main' }];
  const patterns = (raw.patterns || []).map((p) => ({ ...p, on: p.on !== false, stage: p.stage || '', then: Array.isArray(p.then) ? p.then : [] }));
  return {
    id: vik.id || 'agent',
    name: settings.name || vik.id || 'Agent',
    settings,
    tables,
    interactions: { start: raw.start || stages[0].id, stages, confidence: Number(raw.confidence) || 0.5, patterns },
  };
}

const AMBIGUITY = 0.15;
const RETRIEVE_MIN = 0.35;

/** Le moteur de décision de l'agent (decide.mjs), avec le comparateur « Words ». */
export function createScript(vik) {
  const agent = loadAgent(vik);
  const entries = entriesOf(agent.tables);
  const pats = agent.interactions.patterns.filter((p) => p.on).map((p) => ({
    p, vecs: p.when?.kind === 'says' ? (p.when.examples || []).map(wordVector) : [],
  }));
  const nameVecs = entries.map((e) => e.names.map(wordVector));
  const rowVecs = entries.map((e) => wordVector(describe(e)));
  const freeTalk = typeof agent.settings.freeTalk === 'boolean'
    ? agent.settings.freeTalk : !agent.interactions.patterns.some((p) => p.on && p.when?.kind === 'otherwise');

  const stageOf = (stage) => (agent.interactions.stages.some((s) => s.id === stage) ? stage : agent.interactions.start);
  const applies = (p, stage) => p.on && (!p.stage || p.stage === stage);
  const allows = (p, speaker) => !p.who || (!!speaker && p.who.some((w) => normalize(w) === normalize(speaker)));
  const round = (x) => (x == null ? null : Math.round(x * 100) / 100);

  /** Que ferait l'agent de cette phrase ? Même forme que l'événement « decision » de VIK. */
  function decide(text, { stage: st, speaker = null } = {}) {
    const stage = stageOf(st);
    const u = wordVector(text);
    const said = normalize(text);
    const entryScore = entries.map((e, i) => {
      const s = Math.max(...nameVecs[i].map((v) => score(u, v)), score(u, rowVecs[i]));
      const len = namedLength(text, e);
      return len ? Math.min(1, Math.max(s, 0.95) + Math.min(0.04, len / 1000)) : s;
    });
    const cands = [];
    for (const { p, vecs } of pats) {
      if (!applies(p, stage)) continue;
      if (p.when?.kind === 'says') {
        let best = 0;
        let example = '';
        (p.when.examples || []).forEach((x, i) => {
          const s = normalize(x) === said ? 1 : score(u, vecs[i]);
          if (s > best) { best = s; example = x; }
        });
        cands.push({ p, score: best, example, entry: null });
      } else if (p.when?.kind === 'mentions') {
        let best = -1;
        let second = 0;
        let entry = null;
        entries.forEach((e, i) => {
          if (e.table !== p.when.table) return;
          if (entryScore[i] > best) { second = Math.max(second, best); best = entryScore[i]; entry = e; } else second = Math.max(second, entryScore[i]);
        });
        const named = entry && entryNamedIn(text, entry);
        const lead = best - second;
        const s = named || lead >= AMBIGUITY ? best : best * (lead / AMBIGUITY);
        if (entry) cands.push({ p, score: Math.max(0, s), example: '', entry });
      }
    }
    cands.sort((a, b) => b.score - a.score);
    const confidence = agent.interactions.confidence;
    let chosen = cands.find((c) => c.score >= confidence && allows(c.p, speaker)) || null;
    let kind = chosen ? 'pattern' : 'free';
    if (!chosen && cands[0] && cands[0].score >= confidence) { chosen = cands[0]; kind = 'denied'; }
    const closest = entries.filter((_, i) => entryScore[i] >= RETRIEVE_MIN);
    if (!chosen && !freeTalk && !closest.length) {
      const other = pats.map((x) => x.p).filter((p) => p.when?.kind === 'otherwise' && applies(p, stage) && allows(p, speaker))
        .sort((a, b) => Number(!!b.stage) - Number(!!a.stage))[0];
      if (other) { chosen = { p: other, score: null, example: '', entry: null }; kind = 'otherwise'; } else kind = 'outside';
    }
    return {
      text: String(text), stage, matcher: 'Words (prototype)', kind,
      pattern: chosen ? { id: chosen.p.id, name: chosen.p.name, kind: chosen.p.when?.kind } : null,
      score: chosen ? round(chosen.score) : null,
      example: chosen ? chosen.example : '',
      entry: chosen?.entry ? { table: chosen.entry.table, key: chosen.entry.key } : null,
      candidates: cands.slice(0, 5).map((c) => ({ id: c.p.id, score: round(c.score), entry: c.entry ? { table: c.entry.table, key: c.entry.key } : null })),
      then: chosen && kind !== 'denied' ? chosen.p.then : [],
      entryCells: chosen?.entry ?? null,
    };
  }

  /** Pattern déclenché par un moment : « start » ou un signal d'un client (decide.mjs onMoment). */
  function onMoment(kind, { stage: st, name = '' } = {}) {
    const stage = stageOf(st);
    const p = agent.interactions.patterns.filter((x) => x.when?.kind === kind && applies(x, stage)
      && (kind !== 'signal' || normalize(x.when.name) === normalize(name)))
      .sort((a, b) => Number(!!b.stage) - Number(!!a.stage))[0];
    return p ? { text: '', stage, matcher: '', kind: 'pattern', pattern: { id: p.id, name: p.name, kind }, score: null, entry: null, then: p.then, entryCells: null } : null;
  }

  /** Les effets d'une décision, trous remplis (say, answer, signal, choices, mood, go, osc…). */
  function effects(decision, { said = '', speaker = '', value = '' } = {}) {
    const e = decision.entryCells;
    const extra = { said, speaker, value };
    return decision.then.map((step) => {
      switch (step.do) {
        case 'say': {
          const lines = String(step.text || '').split('|').map((x) => x.trim()).filter(Boolean);
          const pick = lines.length ? lines[hash(said) % lines.length] : '';
          return { do: 'say', text: fill(pick, e, extra) };
        }
        case 'answer': return { do: 'answer', instruction: fill(step.instruction, e, extra) };
        case 'signal': return { do: 'signal', name: fill(step.name, e, extra), value: fill(step.value, e, extra) };
        case 'osc': return { do: 'osc', address: fill(step.address, e, extra), value: fill(step.value, e, extra) };
        case 'choices': return { do: 'choices', question: fill(step.question, e, extra), options: (step.options || []).map((o) => fill(o, e, extra)) };
        default: return { ...step };
      }
    });
  }

  return {
    agent,
    decide,
    onMoment,
    effects,
    startStage: agent.interactions.start,
    hasStage: (s) => agent.interactions.stages.some((x) => x.id === s),
  };
}

/**
 * Le script, rédigé pour Gemini (envoyé en « context » au début de la conversation) : Gemini n'applique pas les
 * patterns, mais peut suivre ces consignes. Fidèle au script de l'équipe : aucune réplique n'est réécrite.
 */
export function compileScriptForGemini(vik) {
  const agent = loadAgent(vik);
  const quote = (s) => `« ${s} »`;
  const lines = [
    `Script d'interaction de ${agent.name} (conçu par l'équipe). Suis-le : quand une situation ci-dessous se présente, utilise la réplique prévue, mot pour mot si elle est donnée.`,
  ];
  for (const p of agent.interactions.patterns.filter((x) => x.on)) {
    const w = p.when || {};
    const when = w.kind === 'says' ? `Quand la personne dit quelque chose comme ${(w.examples || []).slice(0, 4).map(quote).join(', ')}`
      : w.kind === 'mentions' ? `Quand la personne parle d'un élément de ta connaissance « ${w.table} »`
        : w.kind === 'start' ? 'Au début de la conversation'
          : w.kind === 'otherwise' ? 'Quand rien d’autre ne correspond'
            : null;
    if (!when) continue;
    const does = p.then.map((s) => (s.do === 'say' ? `dis ${quote(String(s.text).split('|')[0].trim())}`
      : s.do === 'answer' ? `réponds ainsi : ${s.instruction}`
        : s.do === 'choices' ? `propose les choix ${(s.options || []).map(quote).join(', ')}`
          : null)).filter(Boolean);
    if (does.length) lines.push(`- ${when} : ${does.join(' ; ')}.`);
  }
  return lines.join('\n');
}
