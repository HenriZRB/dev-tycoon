import { Group } from '../../../lib/three.js';
import { HANGARS } from '../../plan.js';
import { atelier, finir } from '../../objets.js';
import { tracer } from '../../ville/carte.js';

/** Le chariot élévateur du port, et Josiane qui le conduit : elle apporte les colis jusque dans les hangars. */

const CONDUCTRICE = { tenue: ['chignon', 'casquette'], couleurs: { haut: '#e8a12c', bas: '#2b3a4c', chaussures: '#2a2521', accent: '#f4f2ea', peau: '#d9a57c', cheveux: '#5a3424' }, taille: 0.98 };
/** Ce qu'elle dit en posant un colis. */
export const JOSIANE = ['Chaud devant ! Enfin, lourd devant.', 'Bip bip. Voilà pour toi !', 'Je l’ai à peine secoué.', 'Encore une tour ? Tu vas faire couler le quai.', 'Signe avec le doigt, ça ira.', 'Fragile, qu’ils disent. On verra bien.'];

/** Distance entre le milieu du chariot et sa charge. */
const FOURCHE = 1.72;

function corps() {
  const c = atelier();
  const jaune = '#e8a12c';
  const noir = '#1b1d20';
  const o = (teinte, reste = {}) => ({ teinte, solide: false, ...reste });
  // Contrepoids arrondi à l'arrière, plancher, capot sous le siège
  c.boite('laque', 0, 0.3, -0.78, 1.06, 0.62, 0.56, o(jaune, { arrondi: 0.12, segments: 3 }));
  c.boite('laque', 0, 0.34, -0.3, 1.0, 0.42, 0.7, o(jaune, { arrondi: 0.05 }));
  c.boite('mat', 0, 0.24, 0.3, 0.94, 0.12, 0.8, o(noir));
  c.boite('mat', 0, 0.36, 0.56, 0.94, 0.4, 0.14, o('#2b2f34', { rx: 0.0, arrondi: 0.03 }));
  c.boite('mat', 0, 0.76, -0.28, 0.5, 0.12, 0.46, o(noir, { arrondi: 0.04 }));
  c.boite('mat', 0, 0.86, -0.54, 0.48, 0.5, 0.1, o(noir, { arrondi: 0.04 }));
  // Volant et colonne
  c.cylindre('mat', 0, 0.72, 0.42, 0.03, 0.4, o(noir, { segments: 8, rx: -0.5 }));
  c.cylindre('mat', 0, 1.1, 0.28, 0.17, 0.03, o(noir, { segments: 18, rx: 0.6 }));
  // Roues
  for (const s of [-1, 1]) {
    c.cylindre('mat', s * 0.47, 0.06, 0.42, 0.26, 0.22, o(noir, { rz: Math.PI / 2, segments: 20 }));
    c.cylindre('mat', s * 0.46, 0.02, -0.72, 0.21, 0.18, o(noir, { rz: Math.PI / 2, segments: 18 }));
    c.cylindre('metal', s * 0.585, 0.17, 0.42, 0.13, 0.02, o('#c9ced2', { rz: Math.PI / 2, segments: 16 }));
    // Arceau de protection
    c.boite('metalSombre', s * 0.46, 0.7, -0.62, 0.06, 1.42, 0.07, o(noir));
    c.boite('metalSombre', s * 0.46, 0.6, 0.6, 0.06, 1.52, 0.07, o(noir, { rx: -0.1 }));
    // Mât
    c.boite('metalSombre', s * 0.27, 0.08, 0.86, 0.09, 2.05, 0.12, o('#33383d'));
    c.boite('lumineux', s * 0.36, 2.0, 0.63, 0.12, 0.09, 0.05, o('#fff3d8', { force: 1.3 }));
    c.boite('lumineux', s * 0.4, 0.74, -1.07, 0.1, 0.07, 0.02, o('#ff4a3a'));
  }
  for (let i = 0; i < 6; i += 1) c.boite('metalSombre', 0, 2.11, -0.58 + i * 0.22, 0.96, 0.03, 0.05, o(noir));
  for (const s of [-1, 1]) c.boite('metalSombre', s * 0.46, 2.1, -0.04, 0.06, 0.05, 1.26, o(noir));
  c.boite('metalSombre', 0, 1.98, 0.86, 0.62, 0.08, 0.1, o('#33383d'));
  // Gyrophare
  c.cylindre('lumineux', 0.3, 2.15, -0.5, 0.05, 0.1, o('#ffb03a', { segments: 12, force: 1.2 }));
  return finir(c);
}

function fourches() {
  const c = atelier();
  const gris = { teinte: '#4a5157', solide: false };
  for (const y of [0.1, 0.42]) c.boite('metalSombre', 0, y, 0.97, 0.92, 0.09, 0.05, gris);
  for (const s of [-1, 1]) {
    c.boite('metalSombre', s * 0.27, 0, 1.0, 0.11, 0.62, 0.05, gris);
    c.boite('metalSombre', s * 0.27, 0, 1.5, 0.11, 0.045, 1.02, gris);
  }
  // Une palette de bois sous la charge
  for (let i = 0; i < 5; i += 1) c.boite('bois', 0, 0.15, FOURCHE - 0.4 + i * 0.2, 1.1, 0.025, 0.13, { teinte: '#c89a62', solide: false });
  for (const s of [-1, 0, 1]) c.boite('bois', s * 0.48, 0.05, FOURCHE, 0.09, 0.1, 0.92, { teinte: '#b98a54', solide: false });
  return finir(c);
}

/** Le chemin jusqu'au carré de livraison d'un hangar : depuis l'allée, par le portail. [x, z] tous les 25 cm. */
function chemin(lieu) {
  const h = HANGARS[lieu];
  const [u, v] = h.livraison;
  return tracer([[u + 9.4, -9.4], [u + 4, -8.4], [u * 0.6 + 0.4, -4.8], [u * 0.82, -0.4], [u, v - FOURCHE + 0.15]].map(([a, b]) => { const p = h.point(a, b); return [p.x, p.z]; }));
}

export class Chariot {
  constructor({ parent, gens, collisions }) {
    this.groupe = new Group();
    this.levage = new Group();
    this.colis = new Group();
    this.colis.position.set(0, 0.18, FOURCHE);
    this.levage.add(fourches(), this.colis);
    this.groupe.add(corps(), this.levage);
    this.groupe.traverse((o) => { o.castShadow = o.isMesh === true; });
    parent.add(this.groupe);
    this.josiane = gens.ajouter(CONDUCTRICE);
    this.josiane.visible = false;
    this.chemins = new Map();
    this.boite = collisions.mobile({ x0: 0, x1: 0, y0: 0, y1: 2.1, z0: 0, z1: 0, active: false });
    /** Secondes de trajet à l'aller. */
    this.duree = 6.2;
    this.recul = false;
  }

  #ou(lieu, t) {
    if (!this.chemins.has(lieu)) this.chemins.set(lieu, chemin(lieu));
    const points = this.chemins.get(lieu);
    // Elle démarre et freine en douceur.
    const s = t * t * (3 - 2 * t) * (points.length - 1.001);
    const i = Math.floor(s);
    const k = s - i;
    const [a, b] = [points[i], points[i + 1]];
    const [c, d] = [points[Math.max(0, i - 3)], points[Math.min(points.length - 1, i + 4)]];
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, cap: Math.atan2(d[0] - c[0], d[1] - c[1]) };
  }

  /** Le joueur est-il juste devant elle ? */
  gene(lieu, t, { position }) {
    const { x, z, cap } = this.#ou(lieu, t);
    return position.y < 2 && Math.hypot(position.x - x - Math.sin(cap) * 1.7, position.z - z - Math.cos(cap) * 1.7) < 1.25;
  }

  /** pose : 0 la charge en l'air, 1 posée. */
  placer(lieu, t, phase, dt, pose) {
    const { x, z, cap } = this.#ou(lieu, t);
    this.recul = phase === 'retour';
    this.groupe.position.set(x, 0, z);
    this.groupe.rotation.y = cap;
    this.levage.position.y = 0.02 + 0.3 * (1 - pose);
    Object.assign(this.josiane, { x: x - Math.sin(cap) * 0.3, y: 0.44, z: z - Math.cos(cap) * 0.3, cap, attitude: 'assis', allure: 0, visible: true });
    Object.assign(this.boite, { x0: x - 0.62, x1: x + 0.62, z0: z - 0.9, z1: z + 0.9, active: true });
  }

  partir() {
    this.josiane.visible = false;
    this.boite.active = false;
  }
}
