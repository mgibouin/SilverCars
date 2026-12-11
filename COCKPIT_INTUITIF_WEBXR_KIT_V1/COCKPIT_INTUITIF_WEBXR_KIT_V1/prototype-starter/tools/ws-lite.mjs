// WebSocket côté serveur, minimal (RFC 6455, messages texte), sans dépendance.
// Utilisé par le relais VIK de tools/serve.mjs et par le faux studio tools/fake-vik.mjs.
import crypto from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function frame(opcode, payload = Buffer.alloc(0)) {
  const n = payload.length;
  const head = n < 126 ? Buffer.from([0x80 | opcode, n]) : n < 65536
    ? Buffer.from([0x80 | opcode, 126, n >> 8, n & 255])
    : Buffer.concat([Buffer.from([0x80 | opcode, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b; })()]);
  return Buffer.concat([head, payload]);
}

/**
 * Accepte une demande de connexion WebSocket (événement « upgrade » d'un serveur http/https).
 * @returns {{ send(text: string): void, close(): void }}
 */
export function acceptWebSocket(req, socket, { onText = () => {}, onClose = () => {} } = {}) {
  const accept = crypto.createHash('sha1').update(`${req.headers['sec-websocket-key']}${GUID}`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  let open = true;
  let buf = Buffer.alloc(0);
  const close = () => {
    if (!open) return;
    open = false;
    try { socket.end(frame(0x8)); } catch { /* déjà fermée */ }
    onClose();
  };
  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 0x0f;
      let len = buf[1] & 0x7f;
      let o = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); o = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); o = 10; }
      const masked = (buf[1] & 0x80) !== 0;
      const need = o + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      const data = Buffer.from(buf.subarray(o + (masked ? 4 : 0), need));
      if (masked) { const mask = buf.subarray(o, o + 4); for (let i = 0; i < data.length; i++) data[i] ^= mask[i % 4]; }
      buf = buf.subarray(need);
      if (op === 0x1) onText(data.toString('utf8'));
      else if (op === 0x8) { close(); return; }
      else if (op === 0x9 && open) socket.write(frame(0xA, data)); // ping → pong
    }
  });
  socket.on('close', () => { if (open) { open = false; onClose(); } });
  socket.on('error', () => { if (open) { open = false; onClose(); } });
  return {
    send(text) { if (open) socket.write(frame(0x1, Buffer.from(text, 'utf8'))); },
    close,
  };
}
