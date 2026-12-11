// Sortie vocale FACULTATIVE (synthèse du navigateur). Désactivée par défaut (config.agent.voiceDefault).
// Si le navigateur ne la permet pas : l'interface l'annonce, et ne prétend jamais avoir parlé.
// « agent.speaking » n'est émis que lorsque la synthèse démarre réellement.

export function attachVoice({ core, lang = 'fr-FR' }) {
  const { bus, profile } = core;
  const synth = window.speechSynthesis;
  const supported = Boolean(synth) && typeof window.SpeechSynthesisUtterance === 'function';
  profile.setVoiceSupported(supported);

  bus.on('agent.respond', (evt) => {
    if (!evt.payload.speak || !supported) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(evt.payload.text);
    utterance.lang = lang;
    utterance.rate = 0.95;
    utterance.onstart = () => bus.emit('agent.speaking', { kind: evt.payload.kind }, 'system');
    utterance.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') bus.emit('voice.error', { error: e.error }, 'system');
    };
    synth.speak(utterance);
  });

  // Interrompre = la voix se tait immédiatement (T06), y compris en pause et au reset.
  for (const type of ['agent.cancel', 'scenario.reset', 'scenario.paused', 'scenario.start']) {
    bus.on(type, () => { if (supported) synth.cancel(); });
  }

  return { supported };
}
