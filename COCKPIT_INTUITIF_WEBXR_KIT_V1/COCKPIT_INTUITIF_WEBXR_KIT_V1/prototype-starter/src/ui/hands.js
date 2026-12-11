// Mains en VR.
//   - Manettes en main : des mains animées par les boutons (hand-controls) remplacent le modèle de manette ;
//     le rayon (laser-controls) reste pour viser et la gâchette pour appuyer.
//   - Mains nues (suivi des mains du casque) : mains suivies (hand-tracking-controls) et appui DU BOUT DE L'INDEX
//     sur les commandes (ci-hand-poke), comme sur un vrai tableau de bord.
// Les deux sont dans DRIVER_RIG : elles suivent le recalage de la place conducteur, comme la tête.

import { isShown } from './components.js';
import { pokeZone } from './poke.js';

const THREE = AFRAME.THREE;
const SKIN = '#D9B39A';

AFRAME.registerComponent('ci-hand-poke', {
  schema: { hand: { default: 'right' } },

  init() {
    this.tip = new THREE.Vector3();
    this.local = new THREE.Vector3();
    this.pressed = null;   // commande enfoncée par ce doigt (relâchée quand le doigt sort de la zone)
    this.hovered = null;
  },

  /** Bout de l'index en coordonnées monde, ou null si la main n'est pas suivie. */
  readTip() {
    const hand = this.el.components['hand-tracking-controls'];
    if (!hand?.hasPoses || !this.el.sceneEl.is('vr-mode')) return null;
    // Les poses des articulations sont exprimées dans l'espace de référence XR, c.-à-d. dans le repère de l'entité.
    return this.el.object3D.localToWorld(this.tip.copy(hand.indexTipPosition));
  },

  tick() {
    const tip = this.readTip();
    if (!tip) { this.release(); this.hover(null); return; }
    let press = null;
    let near = null;
    for (const el of this.el.sceneEl.querySelectorAll('.clickable')) {
      const c = el.components['ci-clickable'];
      if (!c?.data.enabled || !isShown(el)) continue;
      const d = c.data;
      const zone = pokeZone(el.object3D.worldToLocal(this.local.copy(tip)), { w: d.ringWidth, h: d.ringHeight, y: d.ringY, z: d.ringZ });
      if (zone === 'press') { press = el; break; }
      if (zone === 'near' && !near) near = el;
    }
    if (this.pressed && press !== this.pressed) this.release();
    if (press && !this.pressed) {
      this.pressed = press;
      press.emit('click', { device: 'xr-hand', hand: this.data.hand }, false);
    }
    this.hover(press ?? near);
  },

  release() { this.pressed = null; },

  hover(el) {
    if (el === this.hovered) return;
    this.hovered?.components['ci-clickable']?.setFocus(false);
    this.hovered = el;
    el?.components['ci-clickable']?.setFocus(true, 'xr-hand');
  },
});

export function attachHands({ scene }) {
  const rig = document.getElementById('DRIVER_RIG');
  for (const hand of ['left', 'right']) {
    const el = document.createElement('a-entity');
    el.id = `HAND_${hand.toUpperCase()}`;
    el.setAttribute('hand-tracking-controls', { hand, modelStyle: 'mesh', modelColor: SKIN });
    el.setAttribute('ci-hand-poke', { hand });
    rig.appendChild(el);
  }
  return { scene };
}
