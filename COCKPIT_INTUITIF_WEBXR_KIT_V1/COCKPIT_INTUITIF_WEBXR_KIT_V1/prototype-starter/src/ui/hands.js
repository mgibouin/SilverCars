// Mains en VR (retour de l'équipe, 15/12/2026 : « du hand tracking plutôt que les pointeurs »).
//   - Mains nues (suivi des mains du casque) : mains suivies (hand-tracking-controls) et appui DU BOUT DE L'INDEX
//     sur les commandes (ci-hand-poke), comme sur un vrai tableau de bord. C'est le mode principal.
//   - Manettes en main : des mains animées (hand-controls) ; sans pointeur, on appuie aussi en touchant la commande
//     avec le bout de la main virtuelle (ci-hand-poke, source « controller »).
//   - Pointeurs laser : désactivés par défaut en VR ; ?pointeurs=on les rétablit (rayon + gâchette).
// Un appui ne compte que si le doigt ARRIVE PAR L'AVANT de la commande (il est passé juste devant) : une main qui
// traverse le tableau de bord par le côté ou par derrière n'appuie sur rien.
// Tout est dans DRIVER_RIG : les mains suivent le recalage de la place conducteur, comme la tête.

import { isShown } from './components.js';
import { pokeZone } from './poke.js';

const THREE = AFRAME.THREE;
const SKIN = '#D9B39A';

AFRAME.registerComponent('ci-hand-poke', {
  schema: {
    hand: { default: 'right' },
    source: { default: 'hand' },                              // hand (suivi des mains) | controller (main virtuelle)
    tipOffset: { type: 'vec3', default: { x: 0, y: -0.02, z: -0.075 } }, // manette : bout de la main virtuelle
    armMs: { default: 450 },                                  // délai max entre « juste devant » et le contact
  },

  init() {
    this.tip = new THREE.Vector3();
    this.local = new THREE.Vector3();
    this.pressed = null;   // commande enfoncée par ce doigt (relâchée quand le doigt sort de la zone)
    this.hovered = null;
    this.front = new Map(); // commande → dernier instant où le doigt était juste devant (arrivée par l'avant)
  },

  /** Bout de l'index (ou de la main virtuelle) en coordonnées monde, ou null si rien n'est suivi. */
  readTip() {
    if (!this.el.sceneEl.is('vr-mode')) return null;
    if (this.data.source === 'controller') {
      if (!this.el.components['tracked-controls']?.controller || this.el.getAttribute('raycaster')?.enabled) return null;
      const o = this.data.tipOffset;
      return this.el.object3D.localToWorld(this.tip.set(o.x, o.y, o.z));
    }
    const hand = this.el.components['hand-tracking-controls'];
    if (!hand?.hasPoses) return null;
    // Les poses des articulations sont exprimées dans l'espace de référence XR, c.-à-d. dans le repère de l'entité.
    return this.el.object3D.localToWorld(this.tip.copy(hand.indexTipPosition));
  },

  tick(time) {
    const tip = this.readTip();
    if (!tip) { this.release(); this.hover(null); this.front.clear(); return; }
    let press = null;
    let near = null;
    for (const el of this.el.sceneEl.querySelectorAll('.clickable')) {
      const c = el.components['ci-clickable'];
      if (!c?.data.enabled || !isShown(el)) continue;
      const d = c.data;
      const zone = pokeZone(el.object3D.worldToLocal(this.local.copy(tip)), { w: d.ringWidth, h: d.ringHeight, y: d.ringY, z: d.ringZ });
      if (zone === 'near') { this.front.set(el, time); if (!near) near = el; }
      // Contact : seulement si le doigt vient de passer devant cette commande (ou l'enfonce déjà).
      if (zone === 'press' && (el === this.pressed || time - (this.front.get(el) ?? -1e9) <= this.data.armMs)) { press = el; break; }
    }
    if (this.pressed && press !== this.pressed) this.release();
    if (press && !this.pressed) {
      this.pressed = press;
      press.emit('click', { device: this.data.source === 'controller' ? 'xr-controller-touch' : 'xr-hand', hand: this.data.hand }, false);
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

export function attachHands({ scene, pointers = false }) {
  const rig = document.getElementById('DRIVER_RIG');
  for (const hand of ['left', 'right']) {
    const el = document.createElement('a-entity');
    el.id = `HAND_${hand.toUpperCase()}`;
    el.setAttribute('hand-tracking-controls', { hand, modelStyle: 'mesh', modelColor: SKIN });
    el.setAttribute('ci-hand-poke', { hand });
    rig.appendChild(el);
  }
  // Manettes : sans pointeur (par défaut), le rayon est coupé et la main virtuelle appuie en touchant la commande.
  for (const hand of ['left', 'right']) {
    const el = document.getElementById(`CONTROLLER_${hand.toUpperCase()}`);
    if (!el) continue;
    el.setAttribute('ci-hand-poke', { hand, source: 'controller' });
    if (pointers) continue;
    const noRay = () => {
      el.setAttribute('raycaster', { enabled: false, showLine: false });
      if (el.components.line) el.setAttribute('line', 'visible', false);
    };
    noRay();
    // laser-controls réactive le rayon quand une manette se connecte : on le recoupe juste après.
    el.addEventListener('controllerconnected', () => setTimeout(noRay, 0));
  }
  return { scene, pointers };
}
