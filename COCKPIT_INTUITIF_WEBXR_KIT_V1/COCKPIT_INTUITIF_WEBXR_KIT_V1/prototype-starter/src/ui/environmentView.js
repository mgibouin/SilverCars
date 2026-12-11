/* global AFRAME */
// Rendu de l'environnement 360° autour de l'habitacle.
// - deux sphères centrées sur la tête du conducteur : image fixe (S1, à l'arrêt) et vidéo (trajet) ;
//   une seule est visible à la fois ; la sphère suit la POSITION de la tête (jamais sa rotation) :
//   pas de parallaxe parasite, l'extérieur reste à l'infini comme dans la réalité ;
// - exécute environment.command et confirme par environment.state (lecture réelle, bloquée, indisponible) ;
// - carte d'environnement (reflets et lumière du cockpit) tirée de la même prise de vue ;
// - si l'image et la vidéo manquent : décor synthétique (volumes) conservé — rien n'est masqué en silence.

const THREE = AFRAME.THREE;

/** Copie la position (pas la rotation) d'une cible : la sphère reste centrée sur l'œil, en bureau comme en VR. */
AFRAME.registerComponent('ci-follow-position', {
  schema: { target: { type: 'selector' } },
  tick() {
    const t = this.data.target;
    if (t) this.el.object3D.position.copy(t.object3D.position);
  },
});

const params = new URLSearchParams(location.search);

export function attachEnvironmentView({ core, scene, plan }) {
  const { bus } = core;
  const rig = document.getElementById('DRIVER_RIG');
  const decor = document.getElementById('SYNTHETIC_DECOR');
  const disabled = params.get('video') === 'off';
  let quality = ['2k', '4k'].includes(params.get('video')) ? params.get('video') : plan.defaultQuality;
  if (quality !== plan.defaultQuality) core.environment.setQuality(quality, 'system');

  const sphere = (id) => {
    const el = document.createElement('a-entity');
    el.id = id;
    el.setAttribute('geometry', { primitive: 'sphere', radius: plan.sphereRadiusM, segmentsWidth: 64, segmentsHeight: 32 });
    el.setAttribute('material', { shader: 'flat', side: 'back', color: '#FFF' });
    el.setAttribute('scale', '-1 1 1');
    // Convention A-Frame (a-sky) : centre de l'image vers -X ; −90° le ramène devant le conducteur (-Z).
    el.setAttribute('rotation', `0 ${-90 + plan.yawOffsetDeg} 0`);
    el.setAttribute('ci-follow-position', { target: '#CAMERA_DRIVER' });
    el.object3D.visible = false;
    el.object3D.renderOrder = -10;
    el.addEventListener('materialtextureloaded', () => {
      const mesh = el.getObject3D('mesh');
      if (mesh) { mesh.material.toneMapped = false; mesh.material.needsUpdate = true; }
    });
    rig.appendChild(el);
    return el;
  };

  // ---------- image fixe ----------
  const stillSphere = sphere('ENV_STILL_SPHERE');
  let stillReady = false;
  const stillImg = new Image();
  stillImg.crossOrigin = 'anonymous';
  stillImg.onload = () => {
    stillReady = true;
    stillSphere.setAttribute('material', 'src', stillImg);
    refresh();
  };
  stillImg.onerror = () => { stillReady = false; refresh(); };
  if (!disabled) stillImg.src = plan.still;

  // ---------- vidéo ----------
  const video = document.createElement('video');
  video.id = 'ENV_VIDEO';
  video.crossOrigin = 'anonymous';
  video.muted = true;                 // lecture automatique autorisée sans geste (son absent de la source)
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.preload = 'metadata';
  video.loop = false;
  document.body.appendChild(video);
  video.hidden = true;
  const videoSphere = sphere('ENV_VIDEO_SPHERE');
  videoSphere.setAttribute('material', 'src', video);
  let videoBroken = disabled;
  let segmentEnd = plan.durationS;
  let showing = 'none'; // still | video | none

  function setSource() {
    if (disabled) return;
    video.src = plan.sources[quality];
  }
  setSource();
  video.addEventListener('error', () => {
    videoBroken = true;
    state('unavailable', { reason: `media_error_${video.error?.code ?? '?'}` });
    show('still');
  });
  video.addEventListener('timeupdate', () => {
    if (!video.paused && video.currentTime >= segmentEnd) {
      video.pause();
      state('ended');
    }
  });

  function state(status, extra = {}) {
    bus.emit('environment.state', { status, timeS: Math.round((video.currentTime || 0) * 100) / 100, quality, ...extra }, 'system');
  }

  function show(which) {
    showing = which;
    refresh();
  }

  function refresh() {
    const useVideo = showing === 'video' && !videoBroken;
    const useStill = !useVideo && stillReady;
    videoSphere.object3D.visible = useVideo;
    stillSphere.object3D.visible = useStill;
    // Décor synthétique seulement si aucune prise de vue réelle n'est disponible.
    if (decor) decor.object3D.visible = !useVideo && !useStill;
  }

  let retryPending = false;
  bus.on('control.press', () => { if (retryPending) { retryPending = false; play(); } });

  async function play(fromS) {
    if (videoBroken) { state('unavailable', { reason: 'no_video' }); show('still'); return; }
    video.preload = 'auto';
    if (typeof fromS === 'number') {
      try { video.currentTime = fromS; } catch { /* métadonnées pas encore chargées */ }
    }
    show('video');
    try {
      await video.play();
      state('playing');
    } catch (err) {
      // Lecture automatique refusée : on reste sur l'image fixe et on le dit (aucune fausse lecture).
      show('still');
      state('blocked', { reason: err.name });
      // Relance au prochain geste : clic souris, ou appui sur une commande du cockpit (en VR, il n'y a pas de clic souris).
      retryPending = true;
      const retry = () => { window.removeEventListener('pointerdown', retry); if (retryPending) { retryPending = false; play(); } };
      window.addEventListener('pointerdown', retry, { once: true });
    }
  }

  bus.on('environment.command', (e) => {
    const p = e.payload;
    if (['still', 'pause', 'prepare'].includes(p.action)) retryPending = false; // plus de relance si l'on s'arrête entre-temps
    switch (p.action) {
      case 'prepare': {
        // Levier de vitesse : l'image fixe reste (véhicule immobile) pendant que la vidéo se charge à fromS.
        video.pause();
        show('still');
        video.preload = 'auto';
        const seek = () => { try { video.currentTime = p.fromS ?? 0; } catch { /* rien */ } };
        if (video.readyState >= 1) seek();
        else { video.addEventListener('loadedmetadata', seek, { once: true }); video.load(); }
        state('still', { timeS: p.fromS ?? 0, preparing: true });
        break;
      }
      case 'still':
        video.pause();
        show('still');
        state('still', { timeS: p.timeS });
        break;
      case 'play':
        segmentEnd = p.toS ?? plan.durationS;
        play(p.fromS);
        break;
      case 'pause':
        video.pause();
        state('paused');
        break;
      case 'resume':
        play();
        break;
      case 'quality': {
        quality = p.quality;
        const t = video.currentTime;
        const wasPlaying = !video.paused;
        setSource();
        video.addEventListener('loadedmetadata', () => {
          video.currentTime = t;
          if (wasPlaying) play();
        }, { once: true });
        state(wasPlaying ? 'playing' : (showing === 'video' ? 'paused' : 'still'));
        break;
      }
      default: break;
    }
  });

  // ---------- reflets et éclairage d'ambiance (PBR) ----------
  if (!disabled) {
    new THREE.TextureLoader().load(plan.envMap, (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      const pmrem = new THREE.PMREMGenerator(scene.renderer);
      const env = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
      pmrem.dispose();
      scene.object3D.environment = env;
      // Même orientation que la sphère (centre de l'image devant) — À VÉRIFIER avec ?probe.
      scene.object3D.environmentRotation.y = THREE.MathUtils.degToRad(-90 + plan.yawOffsetDeg);
      scene.object3D.environmentIntensity = 1.0;
    }, undefined, () => bus.emit('environment.state', { status: 'unavailable', reason: 'env_map_missing' }, 'system'));
  }

  // Sonde de réglage (?probe) : sphère miroir devant le conducteur pour contrôler l'orientation des reflets.
  if (params.has('probe')) {
    const probe = document.createElement('a-sphere');
    probe.setAttribute('radius', 0.06);
    probe.setAttribute('material', { metalness: 1, roughness: 0 });
    probe.setAttribute('position', '0 0 -0.25');
    document.getElementById('CAMERA_DRIVER').appendChild(probe);
  }

  refresh();
  return { video, get showing() { return showing; } };
}
