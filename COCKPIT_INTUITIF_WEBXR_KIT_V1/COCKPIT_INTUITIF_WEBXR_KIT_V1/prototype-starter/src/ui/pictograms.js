/* global AFRAME */
// Pictogrammes automobiles conventionnels (inspirés des symboles ISO 2575 / ISO 7000), dessinés en canvas :
// nets à toute distance, modifiables ici, sans fichier image externe.
// Chaque fonction dessine dans un carré de 100 × 100 unités, trait de couleur `c`.

const THREE = AFRAME.THREE;

function lampFacingLeft(ctx) {
  // Projecteur en « D » orienté vers la gauche (convention des symboles d'éclairage).
  ctx.beginPath();
  ctx.moveTo(62, 26);
  ctx.bezierCurveTo(90, 26, 90, 74, 62, 74);
  ctx.closePath();
  ctx.stroke();
}

export const ICONS = {
  /** Feux de croisement : faisceaux inclinés vers le bas. */
  headlight(ctx) {
    lampFacingLeft(ctx);
    for (const y of [32, 44, 56, 68]) {
      ctx.beginPath(); ctx.moveTo(52, y); ctx.lineTo(18, y + 10); ctx.stroke();
    }
  },
  /** Antibrouillard avant : faisceaux horizontaux traversés par une ligne ondulée. */
  fogFront(ctx) {
    lampFacingLeft(ctx);
    for (const y of [34, 50, 66]) {
      ctx.beginPath(); ctx.moveTo(52, y); ctx.lineTo(16, y); ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(36, 20);
    ctx.bezierCurveTo(26, 35, 46, 45, 36, 52);
    ctx.bezierCurveTo(26, 60, 46, 70, 36, 82);
    ctx.stroke();
  },
  /** Dégivrage lunette arrière : cadre + trois flèches ondulées. */
  rearDemist(ctx) {
    ctx.beginPath(); ctx.roundRect(18, 28, 64, 44, 6); ctx.stroke();
    for (const x of [36, 50, 64]) wavyArrowUp(ctx, x, 64, 36);
  },
  /** Désembuage pare-brise : arc de pare-brise + trois flèches ondulées. */
  frontDefrost(ctx) {
    ctx.beginPath(); ctx.moveTo(16, 70); ctx.quadraticCurveTo(50, 18, 84, 70); ctx.closePath(); ctx.stroke();
    for (const x of [38, 50, 62]) wavyArrowUp(ctx, x, 64, 40);
  },
  /** Feux de détresse : double triangle. */
  hazard(ctx) {
    triangle(ctx, 50, 54, 40);
    triangle(ctx, 50, 56, 20);
  },
  /** Climatisation. */
  ac(ctx) {
    ctx.font = '700 30px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A/C', 50, 64);
    snowflake(ctx, 50, 30, 12);
  },
  /** Recyclage de l'air : silhouette + flèche circulaire. */
  recirculation(ctx) {
    ctx.beginPath(); ctx.moveTo(14, 70); ctx.lineTo(24, 46); ctx.lineTo(70, 46); ctx.lineTo(86, 58); ctx.lineTo(86, 70); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(50, 34, 14, Math.PI * 0.15, Math.PI * 1.75); ctx.stroke();
    arrowHead(ctx, 50 + 14 * Math.cos(Math.PI * 1.75), 34 + 14 * Math.sin(Math.PI * 1.75), Math.PI * 1.75 + Math.PI / 2);
  },
  auto(ctx) {
    ctx.font = '700 28px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AUTO', 50, 52);
  },
  /** Commande vocale : microphone. */
  microphone(ctx) {
    ctx.beginPath(); ctx.roundRect(38, 12, 24, 44, 12); ctx.fill();
    ctx.beginPath(); ctx.arc(50, 40, 22, 0.05 * Math.PI, 0.95 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(50, 62); ctx.lineTo(50, 80); ctx.moveTo(36, 82); ctx.lineTo(64, 82); ctx.stroke();
  },
};

function wavyArrowUp(ctx, x, yBottom, height) {
  const top = yBottom - height;
  ctx.beginPath();
  ctx.moveTo(x, yBottom);
  ctx.bezierCurveTo(x - 6, yBottom - height * 0.3, x + 6, yBottom - height * 0.6, x, top + 6);
  ctx.stroke();
  arrowHead(ctx, x, top + 2, -Math.PI / 2);
}

function arrowHead(ctx, x, y, angle) {
  const s = 7;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * s, y + Math.sin(angle) * s);
  ctx.lineTo(x + Math.cos(angle + 2.4) * s, y + Math.sin(angle + 2.4) * s);
  ctx.lineTo(x + Math.cos(angle - 2.4) * s, y + Math.sin(angle - 2.4) * s);
  ctx.closePath();
  ctx.fill();
}

function triangle(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
}

function snowflake(ctx, cx, cy, r) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }
}

/**
 * ci-picto : pictogramme posé sur la face avant d'une commande.
 * `on` allume un petit témoin au-dessus du symbole (vert = éclairage, orange = autres), comme sur un vrai bouton.
 */
AFRAME.registerComponent('ci-picto', {
  schema: {
    icon: { type: 'string' },
    width: { default: 0.05 },
    height: { default: 0.03 },
    color: { default: '#E9EEF7' },
    on: { default: false },
    onColor: { default: '#5FD08A' },
    tellTale: { default: true },
  },
  init() {
    this.canvas = document.createElement('canvas');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.mesh.raycast = () => {}; // décor : la zone de clic reste celle de la commande
    this.el.setObject3D('mesh', this.mesh);
  },
  update() {
    const d = this.data;
    const px = 360;
    const w = Math.round(px * Math.min(1, d.width / d.height));
    const h = Math.round(px * Math.min(1, d.height / d.width));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.texture.dispose(); // dimensions GPU figées : nouvelle texture
      this.texture = new THREE.CanvasTexture(this.canvas);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.anisotropy = 4;
      this.material.map = this.texture;
      this.material.needsUpdate = true;
    }
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    // Symbole centré dans un carré de 100 unités, avec une marge pour le témoin.
    const box = Math.min(w, h) * (d.tellTale ? 0.78 : 0.92);
    ctx.save();
    ctx.translate((w - box) / 2, (h - box) / 2 + (d.tellTale ? h * 0.07 : 0));
    ctx.scale(box / 100, box / 100);
    ctx.strokeStyle = d.color;
    ctx.fillStyle = d.color;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    (ICONS[d.icon] ?? (() => {}))(ctx);
    ctx.restore();
    if (d.tellTale) {
      ctx.fillStyle = d.on ? d.onColor : '#3A4256';
      ctx.beginPath();
      ctx.roundRect(w / 2 - w * 0.12, h * 0.04, w * 0.24, h * 0.07, h * 0.03);
      ctx.fill();
    }
    this.mesh.scale.set(d.width, d.height, 1);
    this.texture.needsUpdate = true;
  },
  remove() {
    this.el.removeObject3D('mesh');
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
  },
});
