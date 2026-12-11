// FAUX studio VIK : un hub WebSocket qui parle le protocole clients de VIK (CONTRACT.md), sans micro, sans modèle.
// Sert aux tests automatiques et à travailler l'interface VR sans le studio. Il ne remplace PAS VIK.
//
//   npm run fake-vik                         (moteur « gemini », port 8790 : comme le vrai studio)
//   npm run fake-vik -- --engine local       (moteur local : envoie aussi decision / signal, comme VIK le fait)
//   npm run fake-vik -- --say "il fait nuit" (phrase « entendue » au démarrage)
//
// Sur « start », il joue un tour de parole : listening → hearing → user.text → thinking → speaking → listening.

import http from 'node:http';
import { acceptWebSocket } from './ws-lite.mjs';
import { pathToFileURL } from 'node:url';

export function startFakeVik({ port = 8790, engine = 'gemini', say = 'il fait nuit', reply = 'Il fait sombre, Michel. Le bouton des phares est à gauche du volant.', stepMs = 250, quiet = false, clientsMayStart = true, greeting = '' } = {}) {
  let mayStart = clientsMayStart;
  const trace = []; // ordre réel des messages : { dir: 'in' | 'out', type }
  const sockets = new Set();
  const received = [];
  let state = 'idle';
  let t0 = Date.now();
  const log = (m) => { if (!quiet) console.log(m); };

  const send = (msg) => { trace.push({ dir: 'out', type: msg.type }); const text = JSON.stringify(msg); for (const c of sockets) c.send(text); };
  const event = (type, data = {}) => send({ type, state, t: Date.now() - t0, ...data });
  const setState = (next) => { const prev = state; state = next; event('state', { prev }); };
  // Comme VIK : « stop » coupe net la conversation en cours (tout tour de parole en attente est abandonné).
  let session = 0;
  const later = (ms) => { const id = session; return new Promise((r, j) => setTimeout(() => (id === session ? r() : j(new Error('stopped'))), ms)); };

  async function turn(text, typed = false) {
    setState('hearing'); event('user.start', { source: 'server' });
    if (!typed) { event('user.partial', { text: text.split(' ').slice(0, 2).join(' ') }); await later(stepMs); }
    event('user.text', { text, typed });
    event('user.end', { speechMs: 900 });
    setState('thinking'); event('thinking');
    if (engine !== 'gemini') {
      // Le moteur local décide lui-même (le faux hub imite seulement le cas « il fait nuit »).
      const night = /nuit|sombre|noir/i.test(text);
      event('decision', { text, stage: 'main', kind: night ? 'pattern' : 'free', pattern: night ? { id: 'nuit', name: 'Il fait nuit', kind: 'says' } : null, score: night ? 1 : null, entry: null, matcher: 'Words' });
      if (night) event('signal', { name: 'commande', value: 'phares' });
    }
    await later(stepMs);
    setState('speaking'); event('bot.start', { waitMs: stepMs });
    for (const part of reply.split(/(?<=\.)\s/)) { event('bot.text', { text: `${part} ` }); await later(stepMs / 2); }
    event('bot.end', { text: reply });
    setState('listening'); event('listening');
  }

  const server = http.createServer((req, res) => {
    if (req.url === '/received') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(received)); }
    if (req.url === '/trace') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(trace)); }
    if (req.url.startsWith('/config')) { mayStart = !/clientsMayStart=0/.test(req.url); res.writeHead(200); return res.end(String(mayStart)); }
    res.writeHead(404); res.end();
  });
  server.on('upgrade', (req, socket) => {
    if (!req.url.startsWith('/events')) { socket.destroy(); return; }
    const client = acceptWebSocket(req, socket, {
      onText: async (text) => {
        let cmd;
        try { cmd = JSON.parse(text); } catch { return; }
        try {
        received.push(cmd);
        trace.push({ dir: 'in', type: cmd.type });
        log(`← ${cmd.type}${cmd.type === 'context' ? ` (${cmd.text.length} car.)` : ''}`);
        if (cmd.type === 'start' && !mayStart) {
          // Comme VIK : refus diffusé à tous les clients (CONTRACT.md, code start-refused).
          send({ type: 'error', code: 'start-refused', message: 'The agent does not let clients start a conversation', fatal: false });
        } else if (cmd.type === 'start' && ['idle', 'ended', 'error'].includes(state)) {
          t0 = Date.now();
          setState('connecting'); event('connecting', { engine });
          await later(stepMs);
          setState('listening'); event('start', { engine }); event('stage', { stage: 'main', from: '' });
          if (greeting) {
            // Comme VIK : l'agent ouvre la conversation avec son message d'accueil.
            setState('speaking'); event('bot.start', { waitMs: stepMs });
            event('bot.text', { text: greeting });
            await later(stepMs * 2);
            event('bot.end', { text: greeting });
            setState('listening'); event('listening');
          }
          await later(stepMs * 2);
          if (say) await turn(say);
        } else if (cmd.type === 'text') await turn(cmd.text, true);
        else if (cmd.type === 'choose') await turn(cmd.option, true);
        else if (cmd.type === 'interrupt' && state === 'speaking') { event('interrupted', { by: 'client', said: '' }); setState('listening'); }
        else if (cmd.type === 'stop' && !['idle', 'ended'].includes(state)) { session += 1; setState('ended'); event('ended', { reason: 'client' }); }
        } catch (err) { if (err.message !== 'stopped') throw err; }
      },
      onClose: () => sockets.delete(client),
    });
    sockets.add(client);
    client.send(JSON.stringify({ type: 'hello', app: true, name: 'Louis (faux studio)', engine, state, stage: 'main', language: 'fr', userText: '', botText: '', question: '', choices: [], mood: 'neutral', status: '', levels: { user: 0, bot: 0 } }));
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => {
    const actual = server.address().port;
    resolve({ url: `ws://localhost:${actual}/events`, port: actual, received, close: () => { for (const c of sockets) c.close(); server.close(); } });
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const opt = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
  startFakeVik({ port: Number(opt('port', 8790)), engine: opt('engine', 'gemini'), say: opt('say', 'il fait nuit') })
    .then(({ url }) => console.log(`Faux studio VIK sur ${url} (moteur ${opt('engine', 'gemini')}). Ouvrir le prototype avec ?vik`));
}
