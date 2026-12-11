// Certificat HTTPS auto-signé pour le mode réseau (WebXR exige HTTPS hors « localhost »).
// Généré avec openssl (fourni avec Git pour Windows) dans prototype-starter/.certs/ (non versionné),
// valable pour localhost et les adresses IP actuelles du PC ; régénéré si ces adresses changent.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
}

function findOpenssl() {
  const candidates = [
    process.env.OPENSSL,
    'openssl',
    'C:/Program Files/Git/usr/bin/openssl.exe',
    'C:/Program Files/Git/mingw64/bin/openssl.exe',
  ].filter(Boolean);
  return candidates.find((c) => spawnSync(c, ['version'], { stdio: 'ignore' }).status === 0) ?? null;
}

/** @returns {{ key: Buffer, cert: Buffer, hosts: string[] }} */
export function ensureCert(dir) {
  mkdirSync(dir, { recursive: true });
  const keyFile = path.join(dir, 'key.pem');
  const certFile = path.join(dir, 'cert.pem');
  const metaFile = path.join(dir, 'hosts.json');
  const hosts = ['localhost', '127.0.0.1', ...lanAddresses()];
  const previous = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : [];
  const upToDate = existsSync(keyFile) && existsSync(certFile) && hosts.every((h) => previous.includes(h));
  if (!upToDate) {
    const openssl = findOpenssl();
    if (!openssl) throw new Error('openssl introuvable : installer Git pour Windows, ou définir OPENSSL=chemin/vers/openssl');
    const san = hosts.map((h) => (/^\d+\.\d+\.\d+\.\d+$/.test(h) ? `IP:${h}` : `DNS:${h}`)).join(',');
    const r = spawnSync(openssl, [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '397',
      '-keyout', keyFile, '-out', certFile,
      '-subj', '/CN=Cockpit intuitif (prototype local)',
      '-addext', `subjectAltName=${san}`,
      '-addext', 'basicConstraints=critical,CA:FALSE',
      '-addext', 'extendedKeyUsage=serverAuth',
    ], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`openssl a échoué : ${r.stderr}`);
    writeFileSync(metaFile, JSON.stringify(hosts));
  }
  return { key: readFileSync(keyFile), cert: readFileSync(certFile), hosts };
}
