// Outils de test : contrat data/*.json lu depuis le disque + horloge simulée déterministe.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCore } from '../src/core.js';
import { CONTENT } from '../src/content/index.js';

export const STARTER_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
export const KIT_DIR = dirname(STARTER_DIR);

export function loadData() {
  const read = (name) => JSON.parse(readFileSync(join(KIT_DIR, 'data', `${name}.json`), 'utf8'));
  return {
    interactions: read('interactions'),
    scenarios: read('scenarios'),
    config: read('config'),
    state_machines: read('state_machines'),
  };
}

/** Horloge simulée : le temps n'avance que par advance(ms). */
export function createFakeEnv() {
  let now = 0;
  let seq = 0;
  const queue = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms) { const handle = ++seq; queue.set(handle, { fn, at: now + ms }); return handle; },
    clearTimeout(handle) { queue.delete(handle); },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [handle, timer] of queue) {
          if (timer.at <= end && (!next || timer.at < next[1].at || (timer.at === next[1].at && handle < next[0]))) next = [handle, timer];
        }
        if (!next) break;
        queue.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = end;
    },
    get queued() { return queue.size; },
  };
}

export function createTestCore() {
  const env = createFakeEnv();
  const core = createCore({ data: loadData(), content: CONTENT, env });
  core.boot();
  return { core, env, T: CONTENT.timings };
}

export const types = (events) => events.map((e) => e.type);
export const since = (core, fromCount) => core.logger.all().slice(fromCount);
