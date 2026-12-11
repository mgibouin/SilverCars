// Contrôleur de l'environnement 360° (sans DOM) : décide QUOI montrer selon le scénario,
// le rendu (src/ui/environmentView.js) exécute et confirme.
//
//   environment.command {action: still|play|pause|resume|quality, …}   (décision, source system)
//   environment.state   {status: still|playing|paused|ended|blocked|unavailable, timeS, quality} (rendu)
//
// Règles : S1 = image fixe (véhicule à l'arrêt) ; la pause du scénario met la vidéo en pause ;
// la reprise ne relance la vidéo que si elle jouait ; le reset revient à l'image fixe.
// Démarrage du véhicule (src/drive.js) : levier de vitesse → première image pendant `plan.drive.holdS` s (immobile,
// vidéo préchargée), puis lecture ; voiture éteinte (ou Start & Stop seul) → image fixe.

export function createEnvironment({ bus, plan, scheduler = null }) {
  let status = 'still';
  let quality = plan.defaultQuality;
  let timeS = plan.stillAtS;
  let resumeAfterPause = false;

  const command = (action, payload, reason) => bus.emit('environment.command', { action, ...payload, reason }, 'system');
  const planFor = (scenarioId) => plan.scenarios?.[scenarioId] ?? plan.idle;

  function apply(step, reason) {
    resumeAfterPause = false;
    if (step.mode === 'play') {
      status = 'playing';
      timeS = step.fromS ?? 0;
      command('play', { fromS: timeS, toS: step.toS ?? plan.durationS }, reason);
    } else {
      status = 'still';
      timeS = plan.stillAtS;
      command('still', { timeS }, reason);
    }
  }

  let holdTimer = null;
  const clearHold = () => { if (holdTimer != null) scheduler?.cancel(holdTimer); holdTimer = null; };

  bus.on('scenario.start', (e) => { clearHold(); apply(planFor(e.payload.scenarioId), 'scenario_start'); });
  bus.on('scenario.reset', () => { clearHold(); apply(plan.idle, 'scenario_reset'); });
  bus.on('drive.state', (e) => {
    clearHold();
    const d = plan.drive ?? { holdS: 5, fromS: plan.stillAtS };
    if (e.payload.state === 'drive') {
      // Véhicule immobile sur la première image, vidéo préchargée à cet instant ; puis le trajet roule.
      resumeAfterPause = false;
      status = 'still';
      timeS = d.fromS;
      command('prepare', { fromS: d.fromS, holdS: d.holdS }, 'drive_park');
      const go = () => { holdTimer = null; apply({ mode: 'play', fromS: d.fromS, toS: d.toS ?? plan.durationS }, 'drive_start'); };
      if (scheduler) holdTimer = scheduler.later(go, d.holdS * 1000); else go();
    } else if (e.payload.from === 'drive') {
      apply(plan.idle, `drive_${e.payload.state}`);
    }
  });
  bus.on('scenario.paused', () => {
    if (status !== 'playing') return;
    resumeAfterPause = true;
    status = 'paused';
    command('pause', {}, 'scenario_paused');
  });
  bus.on('scenario.resumed', () => {
    if (!resumeAfterPause) return;
    resumeAfterPause = false;
    status = 'playing';
    command('resume', {}, 'scenario_resumed');
  });
  // Le rendu confirme l'état réel (lecture bloquée, fin de segment, vidéo indisponible…).
  bus.on('environment.state', (e) => {
    if (typeof e.payload.timeS === 'number') timeS = e.payload.timeS;
    if (['ended', 'blocked', 'unavailable'].includes(e.payload.status)) status = e.payload.status === 'ended' ? 'paused' : 'still';
  });

  /** Expérimentateur : lecture / pause de l'aperçu du trajet. */
  function toggle(source = 'researcher') {
    bus.emit('environment.toggle', { from: status }, source);
    if (status === 'playing') {
      status = 'paused';
      command('pause', {}, 'researcher');
    } else if (status === 'paused') {
      status = 'playing';
      command('resume', {}, 'researcher');
    } else {
      status = 'playing';
      command('play', { fromS: plan.stillAtS, toS: plan.durationS }, 'researcher');
    }
    return status;
  }

  function setQuality(next, source = 'researcher') {
    if (!plan.sources[next] || next === quality) return false;
    quality = next;
    bus.emit('environment.quality', { quality }, source);
    command('quality', { quality }, 'researcher');
    return true;
  }

  function boot() { apply(plan.idle, 'boot'); }

  return {
    boot,
    toggle,
    setQuality,
    get status() { return status; },
    get quality() { return quality; },
    get timeS() { return timeS; },
  };
}
