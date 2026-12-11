// Reconnaissance par dictionnaire (voir src/content/intents.fr.js). Aucune « compréhension » simulée :
// une phrase hors dictionnaire donne `unknown` → clarification, jamais une action présumée.

export function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'`´\-_]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Vrai si la suite de débuts de mots `keyword` apparaît dans `words`.
 *  Un mot suivi de « $ » doit être exact (« esp$ » reconnaît « ESP » mais pas « j'espère »). */
function matchesKeyword(words, keyword) {
  const parts = String(keyword).split(' ').filter(Boolean).map((p) => ({ w: normalize(p), exact: p.endsWith('$') }));
  for (let i = 0; i + parts.length <= words.length; i++) {
    if (parts.every((part, j) => (part.exact ? words[i + j] === part.w : words[i + j].startsWith(part.w)))) return true;
  }
  return false;
}

export function parseIntent(text, { intents, activationVerbs = [] }) {
  const words = normalize(text).split(' ').filter(Boolean);
  if (!words.length) return { id: 'unknown', kind: 'unknown', reason: 'empty' };
  for (const intent of intents) {
    const matched = intent.keywords.find((k) => matchesKeyword(words, k));
    if (!matched) continue;
    const result = { id: intent.id, kind: intent.kind, matched };
    if (intent.target) result.target = intent.target;
    if (intent.kind === 'locate') result.activationRequested = activationVerbs.some((v) => matchesKeyword(words, v));
    return result;
  }
  return { id: 'unknown', kind: 'unknown', reason: 'no_match' };
}

/** Intention construite directement (bouton de réponse « Antibrouillards », etc.). */
export function intentById(id, intents) {
  const intent = intents.find((i) => i.id === id);
  if (!intent) return { id: 'unknown', kind: 'unknown', reason: 'unknown_id' };
  return { id: intent.id, kind: intent.kind, target: intent.target, matched: null, activationRequested: false };
}
