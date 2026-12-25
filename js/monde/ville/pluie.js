import { CanvasTexture, DoubleSide, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';

/**
 * La pluie de billets : ils voltigent jusqu'au sol, dans la rue devant l'immeuble, et on les attrape en passant.
 * Ils servent aussi de gerbe quand on ouvre une caisse pleine d'argent.
 */

const NOMBRE = CONFIG.evenements.pluie.billets;
const GERBE = 26;
/** Où ils tombent : milieu et demi-largeurs, puis d'où et pendant combien de secondes on les lâche. */
const RUE = { x: 4, z: 0, dx: 10, dz: 6 };
const [CIEL, HAUT, LACHER] = [6, 10, 15];
const CHUTE = 1.25;
const [PORTEE, VOL] = [1.1, 0.24];
const [L, H] = [0.34, 0.174];

/** Un billet qui n'existe nulle part ailleurs : la Banque des robots. */
function dessin() {
  const c = document.createElement('canvas');
  [c.width, c.height] = [512, 256];
  const x = c.getContext('2d');
  x.fillStyle = '#dfe9d2';
  x.fillRect(0, 0, 512, 256);
  x.strokeStyle = 'rgba(38, 104, 84, 0.34)';
  x.lineWidth = 1.6;
  for (let k = 0; k < 26; k += 1) {
    x.beginPath();
    for (let i = 0; i <= 64; i += 1) x[i ? 'lineTo' : 'moveTo'](i * 8, 128 + Math.sin(i * 0.2 + k * 0.24) * (14 + k * 4));
    x.stroke();
  }
  x.strokeStyle = '#1f5f4d';
  x.lineWidth = 9;
  x.strokeRect(12, 12, 488, 232);
  x.lineWidth = 2;
  x.strokeRect(25, 25, 462, 206);
  // Le portrait : un robot qui sourit
  x.fillStyle = '#eef3e4';
  x.beginPath();
  x.ellipse(256, 128, 72, 90, 0, 0, 7);
  x.fill();
  x.lineWidth = 4;
  x.stroke();
  x.fillStyle = '#1f5f4d';
  x.beginPath();
  x.roundRect(208, 88, 96, 76, 20);
  x.fill();
  x.fillRect(252, 62, 8, 28);
  x.beginPath();
  x.arc(256, 60, 9, 0, 7);
  x.fill();
  x.strokeStyle = '#eef3e4';
  x.lineWidth = 7;
  x.lineCap = 'round';
  for (const [cx, cy, r, a, b] of [[236, 124, 9, Math.PI, 0], [276, 124, 9, Math.PI, 0], [256, 136, 13, 0.5, Math.PI - 0.5]]) {
    x.beginPath();
    x.arc(cx, cy, r, a, b);
    x.stroke();
  }
  x.font = '600 62px Barlow, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (const cx of [106, 406]) x.fillText('100', cx, 118);
  x.font = '600 21px Barlow, sans-serif';
  for (const cx of [106, 406]) x.fillText('robots', cx, 164);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const p = new Vector3();
const q = new Quaternion();
const e = new Euler();
const taille = new Vector3();
const m = new Matrix4();
const lisse = (t) => t * t * (3 - 2 * t);

export class Pluie {
  /** surAttrape(point) : un billet vient d'être pris. */
  constructor(scene, { surAttrape }) {
    const feuille = new PlaneGeometry(L, H, 6, 1);
    const { position } = feuille.attributes;
    for (let i = 0; i < position.count; i += 1) position.setZ(i, 0.026 * Math.cos((position.getX(i) / L) * Math.PI * 1.7));
    feuille.computeVertexNormals();
    this.vue = new InstancedMesh(feuille, new MeshStandardMaterial({ map: dessin(), roughness: 0.75, side: DoubleSide }), NOMBRE + GERBE);
    this.vue.frustumCulled = false;
    this.vue.visible = false;
    scene.add(this.vue);
    this.surAttrape = surAttrape;
    this.billets = Array.from({ length: NOMBRE + GERBE }, () => ({ etat: 'rien', x: 0, y: 0, z: 0, t: 0, a: 0, v: new Vector3(), de: new Vector3() }));
  }

  get active() {
    return this.vue.visible;
  }

  tomber() {
    for (const [i, b] of this.billets.entries()) {
      if (i >= NOMBRE) continue;
      Object.assign(b, {
        etat: 'attente', t: -(i / NOMBRE) * LACHER, a: Math.random() * 6.3,
        x: RUE.x + (Math.random() * 2 - 1) * RUE.dx, y: CIEL + Math.random() * HAUT, z: RUE.z + (Math.random() * 2 - 1) * RUE.dz,
      });
    }
    this.vue.visible = true;
  }

  /** Une gerbe de billets qui jaillit d'ici, juste pour le plaisir. */
  jaillir({ x, y, z }) {
    for (const b of this.billets.slice(NOMBRE)) {
      const a = Math.random() * Math.PI * 2;
      const v = 0.7 + Math.random() * 1.5;
      Object.assign(b, { etat: 'gerbe', t: 0, a: Math.random() * 6.3, x, y, z });
      b.v.set(Math.cos(a) * v, 3.2 + Math.random() * 2.4, Math.sin(a) * v);
    }
    this.vue.visible = true;
  }

  /** C'est fini : ceux qui restent s'effacent. */
  finir() {
    for (const [i, b] of this.billets.entries()) if (i < NOMBRE && b.etat !== 'rien' && b.etat !== 'pris') Object.assign(b, { etat: 'part', t: 0 });
  }

  /** Vers où courir, pour la consigne. Une fois dessous, plus besoin de flèche : il y en a partout. */
  but({ x, z }) {
    return Math.abs(x - RUE.x) < RUE.dx + 1 && Math.abs(z - RUE.z) < RUE.dz + 1 ? null : { x: RUE.x, y: 1.1, z: RUE.z };
  }

  avancer(dt, joueur, visible) {
    if (!this.vue.visible) return;
    const { position: j, yeux } = joueur;
    let vivants = 0;
    this.billets.forEach((b, i) => {
      if (b.etat === 'rien') return;
      vivants += 1;
      b.t += dt;
      const sol = Math.abs(b.z) < 4 ? -0.12 : 0;
      let grandeur = 1;
      if (b.etat === 'attente') {
        grandeur = 0;
        if (b.t >= 0) b.etat = 'vole';
      } else if (b.etat === 'vole' || b.etat === 'gerbe') {
        if (b.etat === 'gerbe') {
          b.v.y -= 7 * dt;
          b.v.multiplyScalar(Math.exp(-dt * 1.3));
          b.x += b.v.x * dt;
          b.z += b.v.z * dt;
          b.y += Math.max(-CHUTE, b.v.y) * dt;
          if (b.t > 3) grandeur = Math.max(0, 1 - (b.t - 3) * 2);
        } else {
          b.x += Math.sin(b.t * 1.7 + b.a) * 0.55 * dt;
          b.z += Math.cos(b.t * 1.3 + b.a * 2) * 0.45 * dt;
          b.y -= CHUTE * (0.75 + 0.45 * Math.sin(b.t * 3.4 + b.a)) * dt;
        }
        if (b.y < sol + 0.03) {
          b.y = sol + 0.03;
          if (b.etat === 'vole') b.etat = 'pose';
        }
        if (grandeur === 0) b.etat = 'rien';
      } else if (b.etat === 'pris') {
        const k = Math.min(1, b.t / VOL);
        [b.x, b.y, b.z] = [b.de.x + (yeux.x - b.de.x) * lisse(k), b.de.y + (yeux.y - 0.35 - b.de.y) * lisse(k), b.de.z + (yeux.z - b.de.z) * lisse(k)];
        grandeur = 1 - 0.75 * k;
        if (k === 1) b.etat = 'rien';
      } else if (b.etat === 'part') {
        grandeur = 1 - b.t * 2;
        if (grandeur <= 0) b.etat = 'rien';
      }
      if ((b.etat === 'vole' || b.etat === 'pose') && Math.hypot(b.x - j.x, b.z - j.z) < PORTEE && b.y > j.y - 0.4 && b.y < j.y + 2.15) {
        b.de.set(b.x, b.y, b.z);
        Object.assign(b, { etat: 'pris', t: 0 });
        this.surAttrape(b.de);
      }
      if (b.etat === 'pose') e.set(-Math.PI / 2 + 0.05 * Math.sin(b.a), 0, b.a);
      else e.set(-1.1 + 0.7 * Math.sin(b.t * 3.4 + b.a), b.a + b.t * 0.9, 0.6 * Math.sin(b.t * 2.6 + b.a));
      this.vue.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q.setFromEuler(e), taille.setScalar(b.etat === 'rien' ? 0 : Math.max(0, grandeur))));
    });
    this.vue.instanceMatrix.needsUpdate = true;
    // Personne ne regarde : on ne dessine rien, mais ils continuent de tomber.
    this.vue.count = visible ? this.billets.length : 0;
    if (!vivants) this.vue.visible = false;
  }
}
