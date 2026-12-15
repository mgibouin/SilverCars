// Serveur sans dépendance (Node ≥ 22). Sert le dossier du KIT (parent de prototype-starter/) pour que la page
// lise ../data/*.json, et sert de PONT vers le studio VIK (WebSocket relayé, OSC relayé, script de l'agent).
//
//   npm run serve        → http://localhost:8000/prototype-starter/        (ce PC seulement)
//   npm run serve:lan    → https://<ip-du-pc>:8443/prototype-starter/?k=…  (casque sur le même réseau)
//
// Mode réseau : WebXR exige HTTPS hors « localhost » → certificat auto-signé (tools/cert.mjs), à accepter une fois
// dans le casque. La page n'ouvre jamais VIK directement : elle passe par /vik/events, que ce serveur relaie vers
// ws://127.0.0.1:8790/events. VIK accepte ce relais comme un programme local (pas d'en-tête Origin), sans aucun
// réglage de VIK ; le casque n'a besoin que d'une adresse. Un jeton (?k=…, puis cookie) protège l'accès réseau :
// sans lui, personne sur le réseau ne peut lire les fichiers ni écouter les transcriptions de VIK.

import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import { createReadStream, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acceptWebSocket } from './ws-lite.mjs';
import { createSpectatorHub } from './spectatorHub.mjs';
import { ensureCert, lanAddresses } from './cert.mjs';

export const KIT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// ---------------------------------------------------------------- pont VIK
// /vik/agent.vik.json : l'export de l'agent de l'équipe, en LECTURE SEULE (variable VIK_AGENT, sinon recherché à côté
// du kit). Le prototype en lit le script d'interaction pour l'exécuter quand VIK tourne avec Gemini.
// /bridge/osc : les messages OSC reçus en UDP (port OSC_IN, 10000 par défaut = « oscTo » de l'agent), relayés à la
// page en Server-Sent Events (un navigateur ne lit pas l'UDP).
export function findAgentFile(root = KIT_ROOT) {
  if (process.env.VIK_AGENT) return path.resolve(process.env.VIK_AGENT);
  for (const dir of [root, path.resolve(root, '..'), path.resolve(root, '..', '..')]) {
    const hit = existsSync(dir) && readdirSync(dir).find((n) => n.endsWith('.vik.json'));
    if (hit) return path.join(dir, hit);
  }
  return null;
}

/** Décodage OSC 1.0 (messages et bundles) — repris de VIK app/src/osc.mjs (licence MIT). */
export function decodeOsc(buf) {
  const out = [];
  const readStr = (b, o) => { const end = b.indexOf(0, o); if (end < 0) throw new Error('fin absente'); return [b.toString('utf8', o, end), (end + 4) & ~3]; };
  const walk = (b, depth) => {
    if (b.length >= 16 && b.toString('latin1', 0, 8) === '#bundle\0') {
      for (let o = 16; o + 4 <= b.length && depth < 4;) {
        const size = b.readInt32BE(o);
        if (size <= 0 || o + 4 + size > b.length) break;
        walk(b.subarray(o + 4, o + 4 + size), depth + 1);
        o += 4 + size;
      }
      return;
    }
    let [address, o] = readStr(b, 0);
    if (!address.startsWith('/')) return;
    const args = [];
    if (o < b.length && b[o] === 0x2c) {
      let tags; [tags, o] = readStr(b, o);
      for (const t of tags.slice(1)) {
        if (t === 'i') { args.push(b.readInt32BE(o)); o += 4; } else if (t === 'f') { args.push(Number(b.readFloatBE(o).toPrecision(7))); o += 4; } else if (t === 's' || t === 'S') { let v; [v, o] = readStr(b, o); args.push(v); } else if (t === 'T') args.push(true);
        else if (t === 'F') args.push(false);
        else break;
      }
    }
    out.push({ address, args });
  };
  try { walk(Buffer.from(buf), 0); } catch { /* paquet mal formé : ce qui a été lu */ }
  return out;
}

function startOscRelay(port, quiet) {
  const clients = new Set();
  const relay = { clients, port: null, error: null };
  if (port === null) return relay;
  const sock = dgram.createSocket('udp4');
  sock.on('message', (b) => {
    for (const m of decodeOsc(b)) {
      const line = `data: ${JSON.stringify(m)}\n\n`;
      for (const res of clients) res.write(line);
      if (!quiet) console.log(`OSC ${m.address} ${m.args.join(' ')}`);
    }
  });
  sock.on('error', (e) => { relay.error = e.code ?? e.message; if (!quiet) console.warn(`Relais OSC indisponible (port ${port}) : ${relay.error}`); try { sock.close(); } catch { /* fermé */ } });
  sock.bind(port, '127.0.0.1', () => { relay.port = sock.address().port; });
  relay.close = () => { try { sock.close(); } catch { /* fermé */ } };
  return relay;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf',
};

export function startServer({ port = 8000, host = '127.0.0.1', root = KIT_ROOT, quiet = false,
  oscPort = process.env.OSC_IN === 'off' ? null : Number(process.env.OSC_IN ?? 10000), agentFile = findAgentFile(root),
  tls = null, token = null, vikUpstream = process.env.VIK_URL ?? 'ws://127.0.0.1:8790/events' } = {}) {
  const osc = startOscRelay(oscPort, quiet);
  const COOKIE = 'cockpit_k';

  /** Mode réseau : jeton dans l'URL (?k=…) la première fois, puis cookie (assets, vidéo, WebSocket, SSE). */
  function authorized(req, url) {
    if (!token) return true;
    if (url.searchParams.get('k') === token) return true;
    const cookie = String(req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
    return cookie?.slice(COOKIE.length + 1) === token;
  }

  const handler = async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!authorized(req, url)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Accès refusé : ouvrez l’adresse complète affichée par « npm run serve:lan » (avec ?k=…).');
      }
      if (token && url.searchParams.get('k') === token) {
        res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Secure`);
      }
      if (url.pathname === '/bridge/osc') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
        res.write(': relais OSC\n\n');
        osc.clients.add(res);
        req.on('close', () => osc.clients.delete(res));
        return;
      }
      if (url.pathname === '/spectator/status') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify(spectators.stats));
      }
      if (url.pathname === '/bridge/status') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(JSON.stringify({ oscPort: osc.port, oscError: osc.error, agent: agentFile ? path.basename(agentFile) : null, relay: '/vik/events', network: Boolean(token) }));
      }
      if (url.pathname === '/vik/agent.vik.json') {
        if (!agentFile || !existsSync(agentFile)) { res.writeHead(404); return res.end('Aucun agent .vik.json (variable VIK_AGENT)'); }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return createReadStream(agentFile).pipe(res);
      }
      if (url.pathname === '/') {
        res.writeHead(302, { Location: '/prototype-starter/' });
        return res.end();
      }
      const filePath = path.resolve(root, '.' + decodeURIComponent(url.pathname));
      if (filePath !== root && !filePath.startsWith(root + path.sep)) {
        res.writeHead(403);
        return res.end('Interdit');
      }
      let target = filePath;
      const info = await stat(target).catch(() => null);
      if (info?.isDirectory()) {
        if (!url.pathname.endsWith('/')) {
          res.writeHead(301, { Location: url.pathname + '/' + url.search });
          return res.end();
        }
        target = path.join(target, 'index.html');
      }
      const finalInfo = await stat(target).catch(() => null);
      if (!finalInfo?.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Introuvable');
      }
      const type = MIME[path.extname(target).toLowerCase()] ?? 'application/octet-stream';
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
      if (range && finalInfo.size > 0) {
        // Lecture par morceaux (vidéo 360° : Safari / Quest Browser l'exigent pour avancer dans le fichier).
        const startByte = range[1] ? Number(range[1]) : Math.max(0, finalInfo.size - Number(range[2]));
        const endByte = range[1] && range[2] ? Math.min(Number(range[2]), finalInfo.size - 1) : finalInfo.size - 1;
        res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${startByte}-${endByte}/${finalInfo.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': endByte - startByte + 1, 'Cache-Control': 'no-store' });
        return createReadStream(target, { start: startByte, end: endByte }).pipe(res);
      }
      res.writeHead(200, {
        'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': finalInfo.size,
        'Cache-Control': 'no-store', // évite les versions périmées (casque, PWA)
      });
      createReadStream(target).pipe(res);
      if (!quiet) console.log(`${req.method} ${url.pathname}`);
    } catch (err) {
      res.writeHead(500);
      res.end(String(err));
    }
  };

  const server = tls ? https.createServer({ key: tls.key, cert: tls.cert }, handler) : http.createServer(handler);

  // Vue spectateur : le casque diffuse, l'ordinateur du vidéoprojecteur rejoue (tools/spectatorHub.mjs).
  const spectators = createSpectatorHub();

  // Relais WebSocket page ↔ studio VIK : une connexion VIK par page ouverte.
  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/spectator/ws' && authorized(req, url)) {
      const role = url.searchParams.get('role') === 'viewer' ? 'viewer' : 'source';
      let conn = null;
      conn = acceptWebSocket(req, socket, {
        onText: (text) => { if (role === 'source') spectators.fromSource(conn, text); },
        onClose: () => { if (role === 'source') spectators.removeSource(conn); else spectators.removeViewer(conn); },
      });
      if (role === 'source') spectators.addSource(conn); else spectators.addViewer(conn);
      if (!quiet) console.log(`Vue spectateur : ${role === 'source' ? 'casque / page diffusée' : 'écran spectateur'} connecté (${req.socket.remoteAddress})`);
      return;
    }
    if (url.pathname !== '/vik/events' || !authorized(req, url)) {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    const pending = [];
    let upstream = null;
    const client = acceptWebSocket(req, socket, {
      onText: (text) => { if (upstream?.readyState === 1) upstream.send(text); else pending.push(text); },
      onClose: () => { try { upstream?.close(); } catch { /* déjà fermé */ } },
    });
    try {
      upstream = new WebSocket(vikUpstream);
    } catch {
      client.close();
      return;
    }
    upstream.addEventListener('open', () => { for (const t of pending.splice(0)) upstream.send(t); });
    upstream.addEventListener('message', (e) => client.send(typeof e.data === 'string' ? e.data : Buffer.from(e.data).toString('utf8')));
    upstream.addEventListener('close', () => client.close());
    upstream.addEventListener('error', () => { /* suivi d'un close : la page réessaie toute seule */ });
    if (!quiet) console.log(`Relais VIK ouvert (${req.socket.remoteAddress})`);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.on('close', () => { osc.close?.(); for (const r of osc.clients) r.end(); });
    server.listen(port, host, () => {
      const { port: actual } = server.address();
      const scheme = tls ? 'https' : 'http';
      // laisse le temps au port UDP de s'ouvrir avant de renvoyer son numéro
      setTimeout(() => resolve({ server, url: `${scheme}://localhost:${actual}/prototype-starter/`, port: actual, osc, agentFile, token }), 50);
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lan = process.argv.includes('--lan');
  const port = Number(process.env.PORT ?? (lan ? 8443 : 8000));
  const options = { port, host: process.env.HOST ?? (lan ? '0.0.0.0' : '127.0.0.1') };
  if (lan) {
    const certDir = path.join(KIT_ROOT, 'prototype-starter', '.certs');
    try {
      options.tls = ensureCert(certDir);
    } catch (err) {
      console.error(`Mode réseau impossible : ${err.message}`);
      process.exit(1);
    }
    // Jeton conservé d'un lancement à l'autre (.certs/token.txt) : l'adresse du casque reste la même (favori).
    // TOKEN=… le remplace ; supprimer le fichier pour en tirer un nouveau.
    const tokenFile = path.join(certDir, 'token.txt');
    const saved = existsSync(tokenFile) ? readFileSync(tokenFile, 'utf8').trim() : '';
    options.token = process.env.TOKEN ?? (/^[\w-]{6,}$/.test(saved) ? saved : crypto.randomBytes(5).toString('hex'));
    if (!process.env.TOKEN && options.token !== saved) writeFileSync(tokenFile, options.token);
  }
  startServer(options)
    .then(({ url, osc, agentFile, token }) => {
      const common = `  Script de l'agent : ${agentFile ?? 'aucun .vik.json trouvé (VIK_AGENT=chemin)'}\n  Relais VIK : page → /vik/events → ${process.env.VIK_URL ?? 'ws://127.0.0.1:8790/events'} (studio VIK ouvert sur ce PC)\n  Relais OSC : ${osc.port ? `udp 127.0.0.1:${osc.port} → page` : `inactif (${osc.error ?? 'OSC_IN=off'})`}\n  Arrêt : Ctrl+C\n`;
      if (!lan) {
        console.log(`\nCockpit intuitif — serveur local (ce PC)\n  Ouvrir : ${url}   (agent VIK automatique si le studio est ouvert)
  Vue spectateur : ${url}?spectateur\n  Casque sur le réseau : npm run serve:lan\n${common}`);
        return;
      }
      const addrs = lanAddresses();
      console.log(`\nCockpit intuitif — mode RÉSEAU (HTTPS)\n  Dans le casque (même réseau que ce PC), ouvrir :\n${addrs.map((a) => `    https://${a}:${port}/prototype-starter/?k=${token}`).join('\n') || '    (aucune adresse réseau trouvée)'}\n  Première fois : le navigateur signale un certificat non reconnu → « Paramètres avancés » → « Continuer ».\n  Windows peut demander d'autoriser Node.js sur le réseau privé : accepter.\n  Sur ce PC : https://localhost:${port}/prototype-starter/?k=${token}
  Vue spectateur (vidéoprojecteur, ce PC) : https://localhost:${port}/prototype-starter/?spectateur&k=${token}\n${common}`);
    })
    .catch((err) => {
      console.error(err.code === 'EADDRINUSE' ? `Port ${port} déjà utilisé : définir PORT (PowerShell : $env:PORT=8001)` : err);
      process.exit(1);
    });
}
