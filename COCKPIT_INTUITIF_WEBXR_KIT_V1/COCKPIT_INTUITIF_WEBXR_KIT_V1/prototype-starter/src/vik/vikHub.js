// Liaison avec le studio VIK.
//   - WebSocket : le « hub » de VIK, ws://localhost:8790/events (VIK CONTRACT.md) : TOUS les états et événements,
//     quel que soit le moteur (local ou Gemini), et les commandes (start, stop, interrupt, context, signal, choose…).
//   - OSC : VIK n'envoie de l'OSC que pour l'action « Envoyer OSC » d'un pattern (vers oscTo, 127.0.0.1:10000 pour
//     l'agent de l'équipe). Un navigateur ne lit pas l'UDP : tools/serve.mjs le relaie à la page (/bridge/osc, SSE).
//
// reduceVik() est PUR : il reconstruit l'état de VIK à partir des messages (testé sans VIK).

export const VIK_STATES = ['idle', 'connecting', 'listening', 'hearing', 'thinking', 'speaking', 'ended', 'error'];

export function initialVikState() {
  return {
    link: 'off',          // off | connecting | open | closed — la liaison WebSocket
    app: false,           // le studio VIK est-il ouvert (hello.app) ?
    name: '', engine: '', state: 'idle', stage: '', language: '',
    userPartial: '', userText: '', botText: '', question: '', choices: [], mood: 'neutral',
    levels: { user: 0, bot: 0 }, status: '', error: null, lastDecision: null, lastSignal: null,
  };
}

/** État suivant après un message du hub. */
export function reduceVik(s, msg) {
  if (!msg || typeof msg !== 'object') return s;
  const n = { ...s };
  if (typeof msg.state === 'string' && VIK_STATES.includes(msg.state)) n.state = msg.state;
  switch (msg.type) {
    case 'hello':
      Object.assign(n, {
        app: Boolean(msg.app), name: msg.name ?? n.name, engine: msg.engine ?? n.engine, stage: msg.stage ?? n.stage,
        language: msg.language ?? n.language, userText: msg.userText ?? '', botText: msg.botText ?? '',
        question: msg.question ?? '', choices: Array.isArray(msg.choices) ? msg.choices : [], mood: msg.mood || 'neutral',
      });
      break;
    case 'connecting': case 'start': if (msg.engine) n.engine = msg.engine; n.error = null; break;
    case 'state': if (n.state === 'connecting' || n.state === 'listening') n.error = null; break;
    case 'status': n.status = String(msg.text ?? ''); break;
    case 'user.start': n.userPartial = ''; break;
    case 'user.partial': n.userPartial = String(msg.text ?? ''); break;
    case 'user.text': n.userText = String(msg.text ?? ''); n.userPartial = ''; n.botText = ''; n.choices = []; n.question = ''; break;
    case 'bot.start': n.botText = ''; break;
    case 'bot.text': n.botText = `${n.botText}${msg.text ?? ''}`; break;
    case 'bot.end': if (msg.text) n.botText = String(msg.text); break;
    case 'ui.choices': n.question = String(msg.question ?? ''); n.choices = Array.isArray(msg.options) ? msg.options : []; break;
    case 'ui.mood': n.mood = String(msg.mood ?? 'neutral'); break;
    case 'stage': n.stage = String(msg.stage ?? ''); break;
    case 'language': n.language = String(msg.language ?? ''); break;
    case 'decision': n.lastDecision = { pattern: msg.pattern ?? null, score: msg.score ?? null, entry: msg.entry ?? null, kind: msg.kind ?? '' }; break;
    case 'signal': n.lastSignal = { name: msg.name ?? '', value: msg.value ?? '' }; break;
    case 'levels': n.levels = { user: Number(msg.user) || 0, bot: Number(msg.bot) || 0 }; break;
    case 'error': n.error = { code: msg.code ?? '', message: msg.message ?? '', fatal: Boolean(msg.fatal) }; break;
    case 'ended': n.choices = []; n.question = ''; break;
    default: break;
  }
  return n;
}

/**
 * Connexion WebSocket au hub (navigateur). Reconnexion automatique toutes les 3 s.
 * onMessage(msg) reçoit chaque message ; send(cmd) envoie une commande (ignorée si la liaison est fermée).
 */
export function connectHub({ url, onMessage, onLink, WebSocketImpl = globalThis.WebSocket, retryMs = 3000 }) {
  let ws = null;
  let stopped = false;
  let timer = null;
  function open() {
    onLink('connecting');
    try { ws = new WebSocketImpl(url); } catch { onLink('closed'); retry(); return; }
    ws.addEventListener('open', () => onLink('open'));
    ws.addEventListener('close', () => { onLink('closed'); retry(); });
    ws.addEventListener('error', () => { /* suivi d'un close */ });
    ws.addEventListener('message', (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch { return; }
      onMessage(msg);
    });
  }
  function retry() {
    if (stopped) return;
    clearTimeout(timer);
    timer = setTimeout(open, retryMs);
  }
  open();
  return {
    send(cmd) {
      if (ws?.readyState !== 1) return false;
      ws.send(JSON.stringify(cmd));
      return true;
    },
    close() { stopped = true; clearTimeout(timer); ws?.close(); },
  };
}

/** Messages OSC relayés par tools/serve.mjs (Server-Sent Events). */
export function connectOscBridge({ url = '/bridge/osc', onMessage, onLink }) {
  if (typeof EventSource !== 'function') return null;
  const es = new EventSource(url);
  es.addEventListener('open', () => onLink?.('open'));
  es.addEventListener('error', () => onLink?.('closed'));
  es.addEventListener('message', (e) => {
    try { onMessage(JSON.parse(e.data)); } catch { /* message illisible */ }
  });
  return { close: () => es.close() };
}
