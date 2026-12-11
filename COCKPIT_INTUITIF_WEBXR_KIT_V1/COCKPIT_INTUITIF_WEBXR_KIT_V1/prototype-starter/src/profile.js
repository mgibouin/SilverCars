// Préférences EXPLICITES et réversibles (F01, F02). Aucune inférence d'âge, de santé ou de capacité.

export function createProfile({ bus, config }) {
  const modes = Object.keys(config.displayModes ?? { standard: {} });
  let mode = modes.includes('standard') ? 'standard' : modes[0];
  let voiceWanted = Boolean(config.agent?.voiceDefault);
  let voiceSupported = false;
  let agentMode = 'simulated'; // simulated : agent simulé du prototype ; vik : agent vocal VIK de l'équipe

  return {
    mode: () => mode,
    modes: () => [...modes],
    voiceWanted: () => voiceWanted,
    voiceSupported: () => voiceSupported,
    /** La voix n'est utilisée que si la personne l'a choisie ET si le navigateur la permet. */
    voiceEnabled: () => voiceWanted && voiceSupported,
    setMode(next, source = 'researcher') {
      if (!modes.includes(next) || next === mode) return false;
      bus.emit('profile.assistance', { mode: next }, source);
      mode = next;
      bus.emit('profile.mode.changed', { mode }, 'system');
      return true;
    },
    setVoice(wanted, source = 'researcher') {
      voiceWanted = Boolean(wanted);
      bus.emit('profile.channels', { voice: voiceWanted }, source);
      bus.emit('profile.channels.changed', { voice: voiceWanted, voiceSupported }, 'system');
    },
    setVoiceSupported(supported) { voiceSupported = Boolean(supported); },
    agentMode: () => agentMode,
    setAgentMode(next, source = 'researcher') {
      if (!['simulated', 'vik'].includes(next) || next === agentMode) return false;
      agentMode = next;
      bus.emit('profile.agent.changed', { agentMode }, source);
      return true;
    },
  };
}
