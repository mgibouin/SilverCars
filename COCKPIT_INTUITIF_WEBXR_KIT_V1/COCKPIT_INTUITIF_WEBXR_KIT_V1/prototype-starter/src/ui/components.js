/* global AFRAME */
// Composants A-Frame du prototype. Ils sont posés par JavaScript APRÈS leur enregistrement
// (un composant enregistré après le chargement de la scène n'est pas appliqué aux attributs HTML).

const THREE = AFRAME.THREE;
const FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';

/**
 * ci-panel : texte rendu dans une texture canvas.
 * Remplace <a-text> : la police MSDF par défaut d'A-Frame n'a que 95 glyphes ASCII (pas de é, à, ç, ’).
 * Matériau non éclairé (MeshBasicMaterial) : coût minimal en VR (skill webxr-dev, « Material Budget »).
 * `margin` (fraction) laisse une bordure transparente : la surface cliquable dépasse le visuel (A06).
 */
AFRAME.registerComponent('ci-panel', {
  schema: {
    text: { default: '' },
    title: { default: '' },
    width: { default: 0.3 },
    height: { default: 0.1 },
    pxPerM: { default: 1400 },
    fontPx: { default: 30 },
    titlePx: { default: 20 },
    color: { default: '#EEF3FF' },
    titleColor: { default: '#9FB7F5' },
    bg: { default: '#0D1944' },
    border: { default: '' },
    borderPx: { default: 3 },
    align: { default: 'center', oneOf: ['left', 'center'] },
    margin: { default: 0 },
    radiusPx: { default: 14 },
    weight: { default: '600' },
  },

  init() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    // Opaque + alphaTest : pas de tri de transparence, la marge transparente n'écrit pas la profondeur.
    // toneMapped: false — l'interface garde ses couleurs exactes malgré le rendu « réaliste » du cockpit.
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: false, alphaTest: 0.5, side: THREE.FrontSide, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.el.setObject3D('mesh', this.mesh);
  },

  update() {
    const d = this.data;
    const w = Math.min(1024, Math.max(16, Math.round(d.width * d.pxPerM)));
    const h = Math.min(1024, Math.max(16, Math.round(d.height * d.pxPerM)));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      // Une texture déjà envoyée au GPU garde ses dimensions : on la recrée (sinon image tronquée / superposée).
      this.texture.dispose();
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.anisotropy = 4;
      this.material.map = this.texture;
      this.material.needsUpdate = true;
    }
    this.mesh.scale.set(d.width, d.height, 1);
    this.draw(w, h);
    this.texture.needsUpdate = true;
  },

  draw(w, h) {
    const d = this.data;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);
    const mx = Math.round(w * d.margin);
    const my = Math.round(h * d.margin);
    const bw = w - 2 * mx;
    const bh = h - 2 * my;
    // bg « transparent » + border = contour seul (utilisé pour le halo de localisation).
    const inset = d.border ? d.borderPx / 2 : 0;
    roundRect(ctx, mx + inset, my + inset, bw - 2 * inset, bh - 2 * inset, d.radiusPx);
    if (d.bg !== 'transparent') {
      ctx.fillStyle = d.bg;
      ctx.fill();
    }
    if (d.border) {
      ctx.lineWidth = d.borderPx;
      ctx.strokeStyle = d.border;
      ctx.stroke();
    }
    const pad = Math.round(Math.min(bw, bh) * 0.12) + 4;
    let top = my + pad;
    if (d.title) {
      ctx.font = `600 ${d.titlePx}px ${FONT}`;
      ctx.fillStyle = d.titleColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(d.title, mx + pad + d.titlePx * 0.9, top);
      top += d.titlePx * 1.5;
    }
    if (!d.text) return;
    // Texte : réduit jusqu'à tenir dans le cadre.
    const maxW = bw - 2 * pad;
    const maxH = my + bh - pad - top;
    let size = d.fontPx;
    let lines = [];
    for (; size >= 10; size -= 2) {
      ctx.font = `${d.weight} ${size}px ${FONT}`;
      lines = wrap(ctx, d.text, maxW);
      if (lines.length * size * 1.25 <= maxH) break;
    }
    ctx.fillStyle = d.color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = d.align;
    const lineH = size * 1.25;
    const blockTop = top + Math.max(0, (maxH - lines.length * lineH) / 2);
    const x = d.align === 'center' ? mx + bw / 2 : mx + pad;
    lines.forEach((line, i) => ctx.fillText(line, x, blockTop + lineH * (i + 0.5)));
  },

  remove() {
    this.el.removeObject3D('mesh');
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  },
});

/**
 * ci-clickable : cible pointable à la souris (cursor rayOrigin mouse) ET au contrôleur (laser-controls).
 * - survol / focus : anneau de focus, AUCUNE activation (A02, T04) ;
 * - clic : émet « ci-action » (traité par src/main.js) ;
 * - désactivée : retire la classe .clickable (le raycaster d'A-Frame ne teste PAS la visibilité).
 */
AFRAME.registerComponent('ci-clickable', {
  schema: {
    action: { type: 'string' },
    target: { default: '' },
    intent: { default: '' },
    enabled: { default: true },
    ringWidth: { default: 0.1 },
    ringHeight: { default: 0.06 },
    ringY: { default: 0 },
    ringZ: { default: 0 },
    ringColor: { default: '#FFFFFF' },
    // fill : plaque derrière la commande (boutons plats, le bouton en masque le centre) ;
    // outline : contour seul (petites commandes rondes, bagues de manette : rien ne masque la commande).
    ringStyle: { default: 'fill', oneOf: ['fill', 'outline'] },
  },

  init() {
    this.focused = false;
    this.ring = document.createElement('a-plane');
    this.ring.setAttribute('material', { shader: 'flat', color: this.data.ringColor });
    this.ring.setAttribute('visible', false);
    // L'anneau ne doit pas agrandir la zone cliquable : on le rend transparent au rayon.
    this.ring.addEventListener('loaded', () => {
      const mesh = this.ring.getObject3D('mesh');
      if (mesh) mesh.raycast = () => {};
    });
    this.el.appendChild(this.ring);

    this.onEnter = (evt) => this.setFocus(true, deviceOf(evt));
    this.onLeave = () => this.setFocus(false);
    this.onClick = (evt) => {
      if (!this.data.enabled || !isShown(this.el)) return;
      this.el.emit('ci-action', { action: this.data.action, target: this.data.target, intent: this.data.intent, device: deviceOf(evt), el: this.el }, true);
    };
    this.el.addEventListener('mouseenter', this.onEnter);
    this.el.addEventListener('mouseleave', this.onLeave);
    this.el.addEventListener('click', this.onClick);
  },

  update() {
    const d = this.data;
    this.ring.setAttribute('width', d.ringWidth);
    this.ring.setAttribute('height', d.ringHeight);
    this.ring.setAttribute('position', `0 ${d.ringY} ${d.ringZ}`);
    if (d.ringStyle === 'outline' && !this.outline) {
      this.outline = document.createElement('a-entity');
      this.outline.setAttribute('visible', false);
      this.outline.addEventListener('loaded', () => {
        const mesh = this.outline.getObject3D('mesh');
        if (mesh) mesh.raycast = () => {}; // le contour n'agrandit pas la zone cliquable
      });
      this.el.appendChild(this.outline);
    }
    if (this.outline) {
      this.outline.setAttribute('ci-panel', { width: d.ringWidth, height: d.ringHeight, bg: 'transparent', border: d.ringColor, borderPx: 5, radiusPx: 12 });
      this.outline.setAttribute('position', `0 ${d.ringY} ${d.ringZ}`);
    }
    this.el.classList.toggle('clickable', d.enabled);
    if (!d.enabled) this.setFocus(false);
  },

  /** Anneau de focus (souris, contrôleur ou clavier). */
  setFocus(on, device = 'mouse') {
    if (on && (!this.data.enabled || !isShown(this.el))) return;
    if (on === this.focused) return;
    this.focused = on;
    (this.data.ringStyle === 'outline' && this.outline ? this.outline : this.ring).setAttribute('visible', on);
    if (on) this.el.emit('ci-focus', { action: this.data.action, target: this.data.target, device }, true);
  },

  remove() {
    this.el.removeEventListener('mouseenter', this.onEnter);
    this.el.removeEventListener('mouseleave', this.onLeave);
    this.el.removeEventListener('click', this.onClick);
    this.el.classList.remove('clickable');
    this.ring.remove();
    this.outline?.remove();
  },
});

/** Visible si l'entité ET tous ses parents le sont. */
export function isShown(el) {
  for (let node = el; node && node.object3D; node = node.parentEl) {
    if (!node.object3D.visible) return false;
  }
  return true;
}

/** Souris (curseur de la caméra), contrôleur XR ou clavier. */
function deviceOf(evt) {
  const cursorEl = evt?.detail?.cursorEl;
  if (!cursorEl) return evt?.detail?.device ?? 'keyboard';
  return cursorEl.id === 'CAMERA_DRIVER' ? 'mouse' : 'xr-controller';
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const probe = line ? `${line} ${word}` : word;
      if (ctx.measureText(probe).width <= maxWidth || !line) line = probe;
      else { lines.push(line); line = word; }
    }
    lines.push(line);
  }
  return lines;
}
