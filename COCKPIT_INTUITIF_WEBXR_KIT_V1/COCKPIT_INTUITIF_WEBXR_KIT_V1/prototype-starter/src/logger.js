// Journal UX (TEST_LOGGER, H03 / H06). Chaque événement est enrichi, à partir des JSON du kit,
// de l'étape de scénario (stepId) et des IDs d'interaction concernés.
// Aucune donnée personnelle : pas de texte libre, pas d'audio, pas de date absolue.

export function createLogger({ bus, contract, profile, maxEvents = 5000 }) {
  const events = [];

  bus.on('*', (evt) => {
    events.push({
      ...evt,
      payload: { ...evt.payload },
      stepId: contract.stepFor(evt.scenarioId, evt),
      interactionIds: contract.interactionsFor(evt.type),
      mode: profile.mode(),
    });
    if (events.length > maxEvents) events.shift();
  });

  return {
    all: () => events.slice(),
    last: (n) => events.slice(-n),
    count: () => events.length,
    exportJSON() {
      return JSON.stringify({
        prototype: 'Cockpit intuitif — prototype-starter (lot 1)',
        logSchema: 'cockpit-log/1',
        note: 'Simulation UX. atMs = millisecondes depuis le début du scénario. Aucun nom, aucun texte libre, aucun audio, aucune date absolue.',
        eventCount: events.length,
        events,
      }, null, 2);
    },
  };
}
