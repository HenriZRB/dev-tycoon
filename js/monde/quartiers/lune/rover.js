import { CylinderGeometry, Group, InstancedMesh, Matrix4, Quaternion, TorusGeometry, Vector3 } from '../../../lib/three.js';
import { fusionner } from '../../fusion.js';
import { atelier, finir } from '../../objets.js';
import { boule } from '../../surfaces.js';
import { tracer } from '../../ville/carte.js';
import { tube } from '../outils.js';
import { hauteur } from './sol.js';

/** Bip 3, le rover de la base : il apporte les colis de la fusée jusque sous le dôme. Six roues, un cou, deux grands yeux. */

export const PHRASES = ['Bip. Trois cent quatre-vingt mille kilomètres, quand même.', 'Bip bip. J’ai pris un caillou pour toi. Je l’ai gardé.', 'Colis livré. Fragile ? Ici, tout tombe doucement.', 'Bip. Il fait moins cent dehors. J’adore.', 'J’ai croisé personne. Comme hier.'];

const fin = { solide: false };
const [ROUE, FOURCHE] = [0.33, 1.42];
const un = new Vector3(1, 1, 1);
const q = new Quaternion();
const axeX = new Vector3(1, 0, 0);
const m = new Matrix4();

/** Son chemin, depuis la fusée, dans le repère du dôme : [x, z] tous les 25 cm. */
export const CHEMIN = tracer([[60, 38], [44, 40], [26, 36.5], [10, 34.5], [1.6, 31], [0, 27], [0, 21], [0.15, 17], [0.85, 14.1], [1.76, 11.9]]);

function corps() {
  const c = atelier();
  const o = (teinte, reste = {}) => ({ ...fin, teinte, ...reste });
  c.boite('peint', 0, 0.42, 0, 1.12, 0.36, 1.9, o('#f1f2f1', { arrondi: 0.07 }));
  c.boite('peint', 0, 0.5, 0, 1.135, 0.17, 1.915, o('#e8702c'));
  c.boite('metal', 0, 0.32, 0, 1.0, 0.14, 1.75, o('#d9a23a'));
  c.boite('laque', 0, 0.785, -0.32, 1.02, 0.03, 1.15, o('#16315f'));
  for (let i = -2; i <= 2; i += 1) c.boite('metalSombre', i * 0.2, 0.788, -0.32, 0.012, 0.031, 1.15, o('#9fb0c4'));
  c.boite('laque', 0, 0.5, 0.955, 0.5, 0.12, 0.02, o('#e8702c'));
  // Le cou, planté à l'avant
  c.cylindre('metalSombre', 0.36, 0.76, 0.62, 0.045, 0.62, o('#c4cacf', { segments: 10 }));
  c.cylindre('metal', -0.42, 0.78, -0.78, 0.012, 0.85, o('#c4cacf', { segments: 5 }));
  c.boite('lumineux', -0.42, 1.62, -0.78, 0.05, 0.05, 0.05, o('#ff4a3a', { force: 2 }));
  // Les bras des roues
  for (const s of [-1, 1]) {
    tube(c, 'metalSombre', [s * 0.62, 0.5, 0.5], [s * 0.7, ROUE, 0.92], 0.04, { teinte: '#8b9298', segments: 7 });
    tube(c, 'metalSombre', [s * 0.62, 0.5, 0.5], [s * 0.68, 0.46, -0.45], 0.04, { teinte: '#8b9298', segments: 7 });
    for (const z of [0, -0.92]) tube(c, 'metalSombre', [s * 0.68, 0.46, -0.45], [s * 0.7, ROUE, z], 0.04, { teinte: '#8b9298', segments: 7 });
    // La fourche qui porte les colis
    c.boite('metalSombre', s * 0.3, 0.16, 1.35, 0.09, 0.05, 1.05, o('#5d656c'));
    c.boite('metalSombre', s * 0.3, 0.16, 0.9, 0.09, 0.4, 0.06, o('#5d656c'));
    c.boite('lumineux', s * 0.42, 0.62, 0.96, 0.14, 0.09, 0.02, o('#fff3d8', { force: 1.6 }));
  }
  return finir(c);
}

function roue() {
  const c = atelier();
  c.forme('metalSombre', new TorusGeometry(ROUE - 0.05, 0.055, 6, 20), 0, 0, 0, { teinte: '#4a5157', ry: Math.PI / 2, sx: 1, sz: 2.2 });
  c.forme('metalSombre', new CylinderGeometry(0.07, 0.07, 0.26, 8), 0, 0, 0, { teinte: '#c4cacf', rz: Math.PI / 2 });
  for (let i = 0; i < 6; i += 1) c.boite('metalSombre', 0, -0.145, 0, 0.03, 0.29, 0.03, { ...fin, teinte: '#9aa2a8', rx: (i * Math.PI) / 6 });
  return fusionner(finir(c)).children[0];
}

/** Sa tête : deux yeux ronds sous un petit capot. */
function tete() {
  const c = atelier();
  c.boite('peint', 0, 0, 0, 0.44, 0.2, 0.22, { ...fin, teinte: '#f1f2f1', arrondi: 0.05 });
  for (const s of [-1, 1]) {
    c.forme('laque', boule(s * 0.115, 0.1, 0.1, 0.092, 0.092, 0.05, { cotes: 16, rangs: 10 }), 0, 0, 0, { teinte: '#10161e' });
    c.forme('lumineux', new TorusGeometry(0.066, 0.012, 6, 20), s * 0.115, 0.1, 0.142, { teinte: '#7fd6ff', force: 1.6 });
  }
  return finir(c);
}

export class Rover {
  /** centre : le milieu du dôme, dans le monde. */
  constructor({ parent, collisions, centre }) {
    this.centre = centre;
    this.groupe = new Group();
    this.levage = new Group();
    this.colis = new Group();
    this.colis.position.set(0, 0.22, FOURCHE);
    this.tete = tete();
    this.tete.position.set(0.36, 1.34, 0.62);
    const r = roue();
    this.roues = new InstancedMesh(r.geometry, r.material, 6);
    this.roues.frustumCulled = false;
    this.levage.add(this.colis);
    this.groupe.add(corps(), this.levage, this.tete, this.roues);
    this.groupe.traverse((o) => { o.castShadow = o.isMesh === true; });
    parent.add(this.groupe);
    this.boite = collisions.mobile({ x0: 0, x1: 0, y0: 0, y1: 1.1, z0: 0, z1: 0, active: false });
    /** Secondes de trajet à l'aller. */
    this.duree = 11;
    this.tourne = 0;
    this.visage = { x: 0, y: 0, z: 0, taille: 0.8, visible: false };
  }

  #ou(t) {
    const s = t * t * (3 - 2 * t) * (CHEMIN.length - 1.001);
    const i = Math.floor(s);
    const k = s - i;
    const [a, b] = [CHEMIN[i], CHEMIN[i + 1]];
    const [c, d] = [CHEMIN[Math.max(0, i - 3)], CHEMIN[Math.min(CHEMIN.length - 1, i + 4)]];
    const [x, z] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    // Dehors, il suit les bosses ; une petite rampe mène au sas.
    const dehors = Math.min(1, Math.max(0, (Math.hypot(x, z) - 27.4) / 2.6));
    const sol = (px, pz) => hauteur(px, pz) * dehors;
    const cap = Math.atan2(d[0] - c[0], d[1] - c[1]);
    const [sx, sz] = [Math.sin(cap), Math.cos(cap)];
    return { x, z, y: sol(x, z), cap, pente: Math.atan2(sol(x - sx, z - sz) - sol(x + sx, z + sz), 2), s: s * 0.25 };
  }

  /** Sa distance à un point du dôme, pour ouvrir les portes. */
  distance(x, z) {
    return this.groupe.visible ? Math.hypot(this.groupe.position.x - this.centre.x - x, this.groupe.position.z - this.centre.z - z) : Infinity;
  }

  /** Le joueur est-il juste devant lui ? */
  gene(_, t, { position }) {
    const { x, z, cap } = this.#ou(t);
    return position.y < 1.5 && Math.hypot(position.x - this.centre.x - x - Math.sin(cap) * 1.5, position.z - this.centre.z - z - Math.cos(cap) * 1.5) < 1.2;
  }

  /** pose : 0 la charge en l'air, 1 posée. */
  placer(_, t, phase, dt, pose) {
    const { x, y, z, cap, pente, s } = this.#ou(t);
    const { groupe, centre } = this;
    this.tourne = s / ROUE;
    groupe.position.set(centre.x + x, y, centre.z + z);
    groupe.rotation.set(pente, cap, 0, 'YXZ');
    this.levage.position.y = 0.3 * (1 - pose);
    q.setFromAxisAngle(axeX, this.tourne);
    for (let i = 0; i < 6; i += 1) this.roues.setMatrixAt(i, m.compose(new Vector3(i % 2 ? 0.72 : -0.72, ROUE, [0.92, 0, -0.92][i >> 1]), q, un));
    this.roues.instanceMatrix.needsUpdate = true;
    Object.assign(this.visage, { x: groupe.position.x, y: groupe.position.y, z: groupe.position.z, visible: true });
    Object.assign(this.boite, { x0: groupe.position.x - 0.7, x1: groupe.position.x + 0.7, z0: groupe.position.z - 0.95, z1: groupe.position.z + 0.95, active: true });
  }

  /** Il suit le joueur des yeux. */
  regarder(dt, { x, z }) {
    const { position, rotation } = this.groupe;
    const vers = Math.atan2(x - position.x, z - position.z) - rotation.y;
    const a = Math.max(-1.5, Math.min(1.5, Math.atan2(Math.sin(vers), Math.cos(vers))));
    this.tete.rotation.y += (a - this.tete.rotation.y) * Math.min(1, dt * 4);
  }

  partir() {
    this.visage.visible = false;
    this.boite.active = false;
  }
}
