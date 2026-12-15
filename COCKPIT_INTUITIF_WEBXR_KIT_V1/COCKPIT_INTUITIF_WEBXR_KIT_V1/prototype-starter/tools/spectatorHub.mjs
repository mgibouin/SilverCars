// Relais de la vue spectateur (demande de l'équipe, 14/12/2026) — sans dépendance, testable sans réseau.
//
// Le casque (« source ») envoie ce qu'il fait : ses actions (appuis, levier, VIK…), la pose de sa tête et de ses
// manettes, le temps de la vidéo. Les pages spectateur (« viewer », ordinateur relié au vidéoprojecteur) reçoivent
// tout cela et rejouent la même scène. Le relais garde l'historique de la séance en cours (actions seulement, en
// mémoire, jamais écrit sur disque) pour qu'un spectateur ouvert en retard rattrape l'état exact.
//
// Plusieurs pages peuvent émettre (le casque, la page de l'ordinateur) : le spectateur suit celle qui est EN VR ;
// à défaut, la dernière connectée. Messages (JSON) :
//   source → relais : hello { session } · act · agentMode · external · ledMode · settings · pose (30/s, non gardée)
//   relais → viewer : init { source, session, xr } puis l'historique ; ensuite les messages de la source suivie
//   relais → source : viewers { n } (la source n'envoie sa pose que si quelqu'un regarde)

export function createSpectatorHub({ maxHistory = 5000, now = () => Date.now() } = {}) {
  const sources = new Map(); // conn -> { id, session, xr, since, history, pose }
  const viewers = new Set();
  let active = null;
  let seq = 0;

  const send = (conn, msg) => { try { conn.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch { /* fermée */ } };

  function pick() {
    let best = null;
    for (const s of sources.values()) {
      if (!best || (s.xr && !best.xr) || (s.xr === best.xr && s.since > best.since)) best = s;
    }
    return best;
  }

  function initViewer(v) {
    send(v, { t: 'init', source: active?.id ?? null, session: active?.session ?? null, xr: Boolean(active?.xr), count: active?.history.length ?? 0 });
    if (!active) return;
    for (const m of active.history) send(v, m);
    if (active.pose) send(v, active.pose);
  }

  function reselect() {
    const next = pick();
    if (next === active) return;
    active = next;
    for (const v of viewers) initViewer(v);
  }

  function announceViewers() {
    for (const conn of sources.keys()) send(conn, { t: 'viewers', n: viewers.size });
  }

  return {
    addSource(conn) {
      const s = { id: ++seq, session: null, xr: false, since: now(), history: [], pose: null };
      sources.set(conn, s);
      send(conn, { t: 'viewers', n: viewers.size });
      reselect();
      return s;
    },
    removeSource(conn) {
      sources.delete(conn);
      reselect();
      if (!active) for (const v of viewers) send(v, { t: 'init', source: null, session: null, xr: false });
    },
    fromSource(conn, text) {
      const s = sources.get(conn);
      if (!s) return;
      let msg;
      try { msg = JSON.parse(text); } catch { return; }
      if (!msg || typeof msg.t !== 'string') return;
      if (msg.t === 'hello') {
        // Nouvelle séance (page rechargée) : historique remis à zéro.
        s.session = String(msg.session ?? '');
        s.history = [];
        s.pose = null;
        s.since = now();
        if (s === active) for (const v of viewers) initViewer(v); else reselect();
        return;
      }
      if (msg.t === 'pose') {
        s.pose = msg;
        const xr = Boolean(msg.xr);
        if (xr !== s.xr) { s.xr = xr; reselect(); }
      } else {
        s.history.push(msg);
        if (s.history.length > maxHistory) s.history.splice(0, s.history.length - maxHistory);
      }
      if (s === active) for (const v of viewers) send(v, msg);
    },
    addViewer(conn) {
      viewers.add(conn);
      initViewer(conn);
      announceViewers();
    },
    removeViewer(conn) {
      viewers.delete(conn);
      announceViewers();
    },
    get stats() { return { sources: sources.size, viewers: viewers.size, active: active?.id ?? null, xr: Boolean(active?.xr) }; },
  };
}
