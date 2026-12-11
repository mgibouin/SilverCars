/* global AFRAME */
// Rendu de l'environnement 360° autour de l'habitacle.
// - deux sphères : image fixe (S1, à l'arrêt) et vidéo (trajet) ; une seule est visible à la fois ;
//   « sol plat » : le bas de l'image est posé sur un plan à la hauteur de la caméra 360 (relief juste en casque),
//   centre de projection fixé à la voiture, là où était la caméra par rapport aux yeux du conducteur
//   (réglages : plan.projection, panneau expérimentateur, adresse) ; secteur arrière assombri (personne qui filme) ;
// - exécute environment.command et confirme par environment.state (lecture réelle, bloquée, indisponible) ;
// - carte d'environnement (reflets et lumière du cockpit) tirée de la même prise de vue ;
// - si l'image et la vidéo manquent : décor synthétique (volumes) conservé — rien n'est masqué en silence.

const THREE = AFRAME.THREE;

/** Place la sphère à chaque image (fonction fournie par attachEnvironmentView : suit la place des yeux du modèle). */
AFRAME.registerComponent('ci-env-anchor', {
  tick() { this.el.ciPlace?.(); },
});

const params = new URLSearchParams(location.search);
const STORE = 'ci.env.projection';

/** Sphère dont la partie sous l'horizon est aplatie en sol à `height` sous le centre (cf. three GroundedSkybox),
 *  et couleur de sommet = assombrissement du secteur arrière. Avant de l'image = +X local (avant rotation). */
export function groundedSphereGeometry({ radiusM: R, cameraHeightM: h, rearTint: t }, segW = 160, segH = 96) {
  const g = new THREE.SphereGeometry(R, segW, segH);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const y1 = -1.5 * h;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let k = 1;
    if (t) {
      const az = Math.abs(THREE.MathUtils.radToDeg(Math.atan2(v.z, v.x)));
      const s = THREE.MathUtils.clamp((az - t.fromDeg) / (t.toDeg - t.fromDeg), 0, 1);
      k = 1 + (t.level - 1) * s * s * (3 - 2 * s);
    }
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = k;
    if (v.y < 0) {
      const f = v.y < y1 ? -h / v.y : 1 - (v.y * v.y) / (3 * y1 * y1);
      v.multiplyScalar(f);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeBoundingSphere();
  return g;
}

export function attachEnvironmentView({ core, scene, plan }) {
  const { bus } = core;
  const rig = document.getElementById('DRIVER_RIG');
  const decor = document.getElementById('SYNTHETIC_DECOR');
  const disabled = params.get('video') === 'off';
  let quality = ['2k', '4k'].includes(params.get('video')) ? params.get('video') : plan.defaultQuality;
  if (quality !== plan.defaultQuality) core.environment.setQuality(quality, 'system');

  // ---------- projection (sol plat, position de la caméra 360) ----------
  const num = (k) => (params.has(k) && Number.isFinite(Number(params.get(k))) ? Number(params.get(k)) : undefined);
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) ?? '{}'); } catch { saved = {}; }
  const base = { ...plan.projection, yawOffsetDeg: plan.yawOffsetDeg };
  const fromUrl = Object.fromEntries(Object.entries({ cameraHeightM: num('camH'), cameraRightM: num('camRight'), cameraAheadM: num('camAhead'), yawOffsetDeg: num('yaw') }).filter(([, x]) => x !== undefined));
  const proj = { ...base, ...saved, ...fromUrl };
  const spheres = [];
  const cockpit = document.getElementById('COCKPIT_ROOT');

  /** Centre de projection : place des yeux du modèle (DRIVER_RIG.dataset.seat) + position de la caméra 360. */
  function place(el) {
    const seat = rig.dataset.seat ? rig.dataset.seat.split(' ').map(Number) : [rig.object3D.position.x, rig.object3D.position.z];
    el.object3D.position.set(seat[0] + proj.cameraRightM, proj.cameraHeightM, seat[1] - proj.cameraAheadM);
  }
  function shape(el) {
    const mesh = el.getObject3D('mesh');
    if (!mesh) return;
    mesh.geometry.dispose();
    mesh.geometry = groundedSphereGeometry(proj);
    // Convention A-Frame (a-sky) : centre de l'image vers -X ; −90° le ramène devant le conducteur (-Z).
    el.object3D.rotation.set(0, THREE.MathUtils.degToRad(-90 + proj.yawOffsetDeg), 0);
    mesh.material.vertexColors = true;
    mesh.material.needsUpdate = true;
  }

  const sphere = (id) => {
    const el = document.createElement('a-entity');
    el.id = id;
    el.setAttribute('geometry', { primitive: 'sphere', radius: proj.radiusM, segmentsWidth: 16, segmentsHeight: 8 });
    el.setAttribute('material', { shader: 'flat', side: 'back', color: '#FFF' });
    el.setAttribute('scale', '-1 1 1');
    el.ciPlace = () => place(el);
    el.setAttribute('ci-env-anchor', '');
    el.object3D.visible = false;
    el.object3D.renderOrder = -10;
    el.addEventListener('loaded', () => shape(el));
    el.addEventListener('materialtextureloaded', () => {
      const mesh = el.getObject3D('mesh');
      if (mesh) { mesh.material.toneMapped = false; mesh.material.vertexColors = true; mesh.material.needsUpdate = true; }
    });
    // Fixée à la voiture (et non à la tête) : en VR, le relief du sol reste juste quand on bouge la tête.
    cockpit.appendChild(el);
    spheres.push(el);
    return el;
  };

  /** Réglage en direct (panneau expérimentateur) ; mémorisé sur l'appareil. */
  function setProjection(next, { persist = true } = {}) {
    Object.assign(proj, next);
    for (const el of spheres) shape(el);
    if (persist) {
      const { cameraHeightM, cameraRightM, cameraAheadM, yawOffsetDeg } = proj;
      try { localStorage.setItem(STORE, JSON.stringify({ cameraHeightM, cameraRightM, cameraAheadM, yawOffsetDeg })); } catch { /* stockage indisponible */ }
    }
  }
  function resetProjection() {
    try { localStorage.removeItem(STORE); } catch { /* rien */ }
    setProjection({ ...base }, { persist: false });
  }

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
  // ---------- panneau expérimentateur : calage de la prise de vue ----------
  const fields = { 'env-cam-h': 'cameraHeightM', 'env-cam-right': 'cameraRightM', 'env-cam-ahead': 'cameraAheadM', 'env-yaw': 'yawOffsetDeg' };
  const syncFields = () => {
    for (const [id, key] of Object.entries(fields)) {
      const input = document.getElementById(id);
      if (!input) continue;
      input.value = proj[key];
      const out = document.getElementById(`${id}-v`);
      if (out) out.textContent = Number(proj[key]).toFixed(key === 'yawOffsetDeg' ? 0 : 2);
    }
  };
  for (const [id, key] of Object.entries(fields)) {
    document.getElementById(id)?.addEventListener('input', (e) => { setProjection({ [key]: Number(e.target.value) }); syncFields(); });
  }
  document.getElementById('env-proj-reset')?.addEventListener('click', () => { resetProjection(); syncFields(); });
  syncFields();

  return { video, get showing() { return showing; }, setProjection, get projection() { return { ...proj }; } };
}
