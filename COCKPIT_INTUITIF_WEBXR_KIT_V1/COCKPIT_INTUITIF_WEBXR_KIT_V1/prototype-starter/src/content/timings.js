// Paramètres temporels du prototype — STATUT : experimental_unvalidated.
// Ce sont des valeurs de démonstration à ajuster en test utilisateur, pas des valeurs de sécurité.
// Absents de data/config.json (signalé dans LOT1.md) : ajoutés ici plutôt que de modifier le contrat.

export const TIMINGS = {
  interpretMs: 400,        // INTERPRETING → RESPONDING : temps visible de « recherche » de l'agent
  respondMs: 900,          // RESPONDING → WAITING_USER
  haloTimeoutMs: 20000,    // A04 : le halo s'éteint « à l'action ou après délai »
  listenTimeoutMs: 15000,  // LISTENING sans demande → l'aide se referme d'elle-même
  cancelledMs: 1200,       // durée d'affichage de l'état CANCELLED avant SILENT
  debounceMs: 300,         // T15 : deux appuis plus rapprochés = un seul appui
  dragThresholdPx: 6,      // un glisser de la souris (pour regarder) ne déclenche pas de clic
};
