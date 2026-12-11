// Textes affichés ou prononcés dans le cockpit — À RÉVISER LIBREMENT.
// Style demandé par le dossier (§06) : calme, factuel, non infantilisant, sans promesse de sûreté absolue.
// Ne jamais mentionner l'âge, une capacité ou un état de santé de la personne.

export const TEXTS = {
  // Titre de l'écran assistant selon l'état de l'agent (state_machines.json > agent.states).
  stateLabels: {
    SILENT: 'Assistant',
    LISTENING: 'Assistant · à l’écoute',
    INTERPRETING: 'Assistant · je cherche…',
    RESPONDING: 'Assistant',
    WAITING_USER: 'Assistant · guidage en cours',
    CANCELLED: 'Assistant · aide interrompue',
    ERROR: 'Assistant · indisponible',
    PAUSED: 'Pause (expérimentateur)',
  },

  screen: {
    // Unique présentation de l'agent (règle UX §04) : une action testable, pas un tutoriel.
    idleHint: 'Vous cherchez une commande ? Appuyez sur AIDE.',
    optionalNote: 'Aide facultative. Vous gardez la main.',
  },

  agent: {
    prompt: 'Que souhaitez-vous retrouver ?',
    clarify: 'Je n’ai pas compris. Voici les commandes que je peux vous montrer.',
    unavailable: 'Cette fonction n’est pas disponible dans cette configuration.',
    boundary: 'Je ne peux ni freiner, ni tourner, ni conduire à votre place. Vous gardez le contrôle du véhicule.',
    cancelled: 'Aide interrompue. Vous gardez la main.',
    closed: 'Aide fermée. Appuyez sur AIDE si besoin.',
    haloTimeout: 'Guidage terminé. Appuyez sur AIDE pour le relancer.',
    found: 'Vous avez trouvé la commande.',
    nothingToRepeat: 'Il n’y a rien à répéter pour le moment.',
    explainNone: 'Aucun guidage n’est en cours. Je n’interviens que lorsque vous me le demandez.',
    // Ajouté devant la réponse quand la personne demande « allume… » : l'agent montre, il n'active pas.
    activationPrefix: 'Je ne l’active pas à votre place. ',
  },

  // Boutons de réponse affichés sous l'écran assistant (cliquables souris / contrôleur XR).
  chips: {
    close: 'Fermer',
    repeat: 'Répéter',
    why: 'Pourquoi ?',
    stop: 'Stop',
  },

  // Libellés imprimés sur le tableau de bord (canvas : accents autorisés).
  dashLabels: {
    AGENT_BUTTON: 'AIDE',
    FOG_LIGHT_BUTTON: 'ANTIBROUILLARD',
    HEADLIGHT_BUTTON: 'PHARES',
    CLIMATE_CONTROL: 'CLIM',
  },

  // Panneau expérimentateur (hors expérience conducteur).
  lab: {
    dataMissing: 'Contrat data/*.json introuvable. Lancez « npm run serve » depuis prototype-starter/ puis ouvrez l’adresse indiquée.',
    ready: 'Prêt. Lancez S1 depuis ce panneau (touche 1).',
    s1Started: 'S1 lancé : le conducteur cherche les antibrouillards. L’agent reste silencieux tant qu’on ne le sollicite pas.',
    s1Complete: 'S1 terminé.',
    reset: 'Scène réinitialisée.',
    paused: 'Pause : minuteurs, voix et halo figés. Reprendre avec Espace ou le bouton.',
    resumed: 'Reprise.',
    voiceUnsupported: 'Synthèse vocale non disponible dans ce navigateur : sous-titres uniquement.',
    notInLot1: 'Ce scénario arrive au lot 2.',
    error: 'Erreur interne : scène mise en pause. Réinitialisez (touche R).',
  },
};
