// Traduction des messages de l'agent VIK en actions du cockpit (table src/content/vics.fr.js).
// Utilisée par src/vik/vikController.js. Ni transcription, ni nom de locuteur ne sont journalisés.

/** Traduit un message VICS en intention du prototype, ou null. Pur, testable sans navigateur. */
export function translateVicsMessage(msg, mapping) {
  if (!msg || typeof msg !== 'object') return null;
  if (msg.type === 'signal' && msg.name === 'commande') {
    const rule = mapping.signals[String(msg.value ?? '')];
    return rule ? { via: 'signal', key: msg.value, ...rule } : { via: 'signal', key: msg.value ?? null, action: null, status: 'inconnu' };
  }
  if (msg.type === 'decision' && msg.entry?.table === 'commandes') {
    const key = String(msg.entry.key ?? '').split('|')[0].trim();
    const rule = mapping.commandes[key];
    return rule ? { via: 'decision', key, ...rule } : { via: 'decision', key, action: null, status: 'inconnu' };
  }
  return null;
}

/** Ce qui peut être journalisé d'un message VICS : type et clés techniques seulement. */
export function safeSummary(msg) {
  return { type: msg?.type ?? null, name: msg?.name ?? null, value: msg?.type === 'signal' ? (msg.value ?? null) : null, table: msg?.entry?.table ?? null };
}
