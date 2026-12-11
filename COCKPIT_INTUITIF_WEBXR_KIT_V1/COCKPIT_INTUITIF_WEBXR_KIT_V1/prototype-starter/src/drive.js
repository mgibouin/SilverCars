// Démarrage du véhicule (demande de l'équipe, 11/12/2026) — sans DOM, testable dans Node.
//
//   off      voiture éteinte : seul le combiné est allumé, sans itinéraire ; écran central éteint ; image fixe 360°
//   started  Start & Stop appuyé : écran central allumé, toujours sans itinéraire ; image fixe
//   drive    levier de vitesse actionné (voiture démarrée) : itinéraire affiché ; la vidéo reste 5 s sur sa
//            première image (véhicule immobile), puis roule (src/environment.js)
//
// Ce sont les appuis du CONDUCTEUR (control.toggled) qui font avancer la séquence : l'assistant ne démarre jamais la
// voiture. Un second appui sur Start & Stop l'éteint ; le reset de l'expérimentateur revient à « off ».
//   drive.state { state, from, reason }

export const DRIVE_CONTROLS = Object.freeze({ startStop: 'CTRL_START_STOP', gear: 'CTRL_GEAR_SELECTOR' });

export function createDrive({ bus, controls = DRIVE_CONTROLS }) {
  let state = 'off';

  function set(next, reason) {
    if (next === state) return;
    const from = state;
    state = next;
    bus.emit('drive.state', { state, from, reason }, 'system');
  }

  bus.on('control.toggled', (e) => {
    const { target, enabled } = e.payload;
    if (target === controls.startStop) set(enabled ? 'started' : 'off', enabled ? 'start_stop_on' : 'start_stop_off');
    else if (target === controls.gear && state === 'started') set('drive', 'gear_selector');
  });
  bus.on('scenario.reset', () => set('off', 'reset'));

  return { get state() { return state; } };
}
