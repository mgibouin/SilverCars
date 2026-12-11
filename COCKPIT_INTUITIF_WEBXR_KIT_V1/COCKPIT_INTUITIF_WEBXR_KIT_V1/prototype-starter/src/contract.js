// Lecture du contrat fonctionnel data/*.json (vérité fonctionnelle du kit, dossier §08).
// Le code ne recopie pas les IDs : il les retrouve ici, pour que le journal reste aligné sur les JSON.

const DATA_FILES = ['interactions', 'scenarios', 'config', 'state_machines'];

/** Navigateur : charge ../../data/*.json relativement à ce module (indépendant de l'URL de la page). */
export async function loadContractData(baseUrl = new URL('../../data/', import.meta.url)) {
  const entries = await Promise.all(DATA_FILES.map(async (name) => {
    const response = await fetch(new URL(`${name}.json`, baseUrl), { cache: 'no-store' });
    if (!response.ok) throw new Error(`${name}.json : HTTP ${response.status}`);
    return [name, await response.json()];
  }));
  return Object.fromEntries(entries);
}

// Écart signalé (LOT1.md) : scenarios.json nomme l'étape S1.3 « agent.intent.locate_fog_lights »,
// alors que interactions.json (B02) et le dossier §05 émettent « agent.intent.resolved »
// avec l'intention « locate.fogLights ». On garde l'événement B02 et on fait la correspondance ici.
const STEP_EVENT_ALIASES = {
  'agent.intent.locate_fog_lights': (evt) => evt.type === 'agent.intent.resolved' && evt.payload.intent === 'locate.fogLights',
};

export function createContract(data) {
  const { interactions, scenarios, config } = data;

  const interactionsByEvent = new Map();
  for (const row of interactions.interactions) {
    for (const type of [row.input_event, row.output_event]) {
      if (!type) continue;
      const ids = interactionsByEvent.get(type) ?? [];
      if (!ids.includes(row.id)) ids.push(row.id);
      interactionsByEvent.set(type, ids);
    }
  }

  const scenarioById = new Map(scenarios.scenarios.map((s) => [s.id, s]));

  // Pour les événements génériques, on ne rattache à une étape que ceux qui concernent la cible du scénario.
  function stepGuard(scenarioId, stepEvent, evt) {
    const target = config.scenarioDefaults?.[scenarioId]?.target;
    if (['control.highlight', 'control.press'].includes(stepEvent)) return !target || evt.payload.target === target;
    if (stepEvent === 'agent.respond') return evt.payload.kind === 'locate' && (!target || evt.payload.target === target);
    return true;
  }

  function stepFor(scenarioId, evt) {
    const scenario = scenarioById.get(scenarioId);
    if (!scenario) return null;
    const step = scenario.steps.find((s) =>
      (s.event === evt.type || STEP_EVENT_ALIASES[s.event]?.(evt)) && stepGuard(scenarioId, s.event, evt));
    return step?.step_id ?? null;
  }

  // Événements nommés dans les trois JSON : interactions, étapes de scénario, graphes d'états.
  const graphEvents = Object.values(data.state_machines?.scenario_graph ?? {})
    .flatMap((edges) => edges.flatMap((edge) => [edge.on, ...(edge.effects ?? [])]))
    .map((name) => name.split(':')[0]);
  const knownEvents = new Set([
    ...interactionsByEvent.keys(),
    ...scenarios.scenarios.flatMap((s) => s.steps.map((step) => step.event)),
    ...graphEvents,
  ]);

  return {
    data,
    config,
    scenario: (id) => scenarioById.get(id) ?? null,
    interactionsFor: (type) => interactionsByEvent.get(type) ?? [],
    stepFor,
    isKnownEvent: (type) => knownEvents.has(type),
    displayModes: () => Object.keys(config.displayModes ?? {}),
  };
}
