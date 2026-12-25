import { CylinderGeometry, Group, SphereGeometry, TorusGeometry, Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { arrondi } from '../maison/outils.js';
import { atelier, contour, finir, plaque } from '../pieces/atelier.js';
import { surface } from '../surfaces.js';

/** La caisse perdue par un avion : elle descend sous son parachute, se pose sur un trottoir, et attend qu'on l'ouvre. */

const { descente: DESCENTE } = CONFIG.evenements.largage;
const CIEL = 34;
/** Où elle peut se poser. On prend le premier endroit libre, en partant d'un point au hasard. */
const ENDROITS = [[-3.5, 5.5], [9.5, 5.4], [14.5, -5.5], [-7.5, -5.4], [-13, 5.5], [2.2, -5.5]];
const C = 0.72;
const TOILE = ['#d9572f', '#f3ead7'];
const DEMI = Math.PI / 2;

function modeleCaisse() {
  const c = atelier();
  const [bois, cadre, encre] = ['#cba46f', '#a97c4a', '#4c3320'];
  c.boite('bois', 0, 0.02, 0, C, C - 0.04, C, { solide: false, arrondi: 0.008, teinte: bois });
  // Des baguettes sur chaque arête, et une écharpe par face
  for (const x of [-1, 1]) for (const z of [-1, 1]) c.boite('bois', x * (C / 2 - 0.03), 0, z * (C / 2 - 0.03), 0.09, C, 0.09, { solide: false, arrondi: 0.006, teinte: cadre });
  for (const y of [0, C - 0.075]) {
    for (const z of [-1, 1]) c.boite('bois', 0, y, z * (C / 2 + 0.006), C + 0.02, 0.075, 0.03, { solide: false, arrondi: 0.005, teinte: cadre });
    for (const x of [-1, 1]) c.boite('bois', x * (C / 2 + 0.006), y, 0, 0.03, 0.075, C + 0.02, { solide: false, arrondi: 0.005, teinte: cadre });
  }
  for (const s of [-1, 1]) {
    c.forme('bois', plaque(contour(arrondi(0.82, 0.07, 0.006)), 0.02, { biseau: 0.003 }), 0, C / 2, s * (C / 2 + 0.002), { ry: s > 0 ? 0 : Math.PI, rz: 0.78, teinte: cadre });
    c.forme('bois', plaque(contour(arrondi(0.82, 0.07, 0.006)), 0.02, { biseau: 0.003 }), s * (C / 2 + 0.002), C / 2, 0, { ry: s * DEMI, rz: 0.78, teinte: cadre });
  }
  // Un point d'interrogation au pochoir, sur le dessus
  c.forme('mat', new TorusGeometry(0.085, 0.024, 4, 22, Math.PI * 1.35), 0.0, C + 0.001, -0.05, { rx: -DEMI, rz: -0.45, sz: 0.06, teinte: encre, uvMonde: false });
  c.forme('mat', plaque(contour(arrondi(0.046, 0.08, 0.006)), 0.002, { biseau: 0 }), 0.012, C + 0.0005, 0.09, { rx: -DEMI, teinte: encre, uvMonde: false });
  c.forme('mat', plaque(contour(arrondi(0.05, 0.05, 0.02)), 0.002, { biseau: 0 }), 0.012, C + 0.0005, 0.175, { rx: -DEMI, teinte: encre, uvMonde: false });
  // Deux sangles
  for (const x of [-0.17, 0.17]) c.boite('tissu', x, -0.004, 0, 0.05, C + 0.012, C + 0.05, { solide: false, arrondi: 0.004, teinte: '#d9572f' });
  for (const x of [-1, 1]) for (const z of [-1, 1]) c.forme('metal', new SphereGeometry(0.018, 10, 7), x * 0.3, C + 0.01, z * 0.3, { teinte: '#b9bec4', uvMonde: false });
  return finir(c);
}

/** La toile : dix fuseaux gonflés, et les suspentes jusqu'aux coins de la caisse. Le bas de la toile est en y = 0. */
function modeleToile() {
  const c = atelier();
  const N = 10;
  for (let i = 0; i < N; i += 1) {
    const fuseau = (gonfle) => (u, v, q) => {
      const a = ((i + u) / N) * Math.PI * 2;
      const t = v * DEMI;
      const r = 1.75 * Math.cos(t) ** 0.8 * (1 + 0.07 * Math.sin(u * Math.PI) * (1 - v)) - gonfle;
      return q.set(Math.sin(a) * r, 1.15 * Math.sin(t) + 0.13 * Math.sin(u * Math.PI) * (1 - v) - gonfle, Math.cos(a) * r);
    };
    c.forme('tissu', surface(fuseau(0), 6, 9, { ferme: false }), 0, 0, 0, { teinte: TOILE[i % 2], uvMonde: false });
    c.forme('tissu', surface(fuseau(0.012), 6, 9, { ferme: false, envers: true }), 0, 0, 0, { teinte: i % 2 ? '#cfc6b2' : '#a8431f', uvMonde: false });
  }
  return finir(c);
}

function modeleSuspentes() {
  const c = atelier();
  const haut = 2.1;
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const [x0, z0, x1, z1] = [Math.sign(Math.sin(a) + 0.01) * 0.3, Math.sign(Math.cos(a) + 0.01) * 0.3, Math.sin(a) * 1.74, Math.cos(a) * 1.74];
    const long = Math.hypot(x1 - x0, haut, z1 - z0);
    const plat = Math.hypot(x1 - x0, z1 - z0);
    c.forme('mat', new CylinderGeometry(0.008, 0.008, long, 4), (x0 + x1) / 2, haut / 2, (z0 + z1) / 2, { rx: Math.atan2(plat, haut), ry: Math.atan2(x1 - x0, z1 - z0), teinte: '#efe9db', uvMonde: false });
  }
  return finir(c);
}

const point = new Vector3();
const lisse = (t) => t * t * (3 - 2 * t);

export class Largage {
  /** surPose(point) : elle touche le sol. */
  constructor(scene, collisions, { surPose }) {
    Object.assign(this, { collisions, surPose });
    this.groupe = new Group();
    this.caisse = modeleCaisse();
    this.voile = new Group();
    this.toile = modeleToile();
    this.suspentes = modeleSuspentes();
    this.toile.position.y = 2.1;
    this.voile.position.y = C;
    this.voile.add(this.toile, this.suspentes);
    this.groupe.add(this.caisse, this.voile);
    this.groupe.visible = false;
    this.groupe.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(this.groupe);
    /** 'rien', 'descend', 'pose' ou 'part'. */
    this.etat = 'rien';
    this.t = 0;
    this.boite = collisions.mobile({ x0: 0, x1: 0, y0: 0, y1: C, z0: 0, z1: 0, active: false });
  }

  lancer() {
    const debut = Math.floor(Math.random() * ENDROITS.length);
    const libre = ([x, z]) => ![...this.collisions.autour(x - 0.6, x + 0.6, z - 0.6, z + 0.6)].some((b) => b.y1 > 0.06 && b.y0 < 1 && b.x1 > x - 0.6 && b.x0 < x + 0.6 && b.z1 > z - 0.6 && b.z0 < z + 0.6);
    const tour = ENDROITS.map((_, i) => ENDROITS[(debut + i) % ENDROITS.length]);
    const [x, z] = tour.find(libre) ?? tour[0];
    Object.assign(this, { x, z, etat: 'descend', t: 0 });
    Object.assign(this.boite, { x0: x - C / 2, x1: x + C / 2, z0: z - C / 2, z1: z + C / 2, active: false });
    this.groupe.visible = true;
    this.groupe.scale.setScalar(1);
    this.voile.visible = true;
    this.suspentes.visible = true;
    this.toile.scale.set(1, 1, 1);
    this.toile.position.set(0, 2.1, 0);
    this.caisse.rotation.y = Math.random() * 0.8 - 0.4;
  }

  /** Ouverte ou oubliée : elle disparaît. */
  finir() {
    if (this.etat === 'rien') return;
    Object.assign(this, { etat: 'part', t: 0 });
    this.boite.active = false;
  }

  /** Ce qu'on vise, une fois posée. */
  get cible() {
    return this.etat === 'pose' ? { x: this.x, y: C * 0.6, z: this.z } : null;
  }

  get but() {
    return { x: this.x, y: 1.3, z: this.z };
  }

  avancer(dt, joueur) {
    if (this.etat === 'rien') return;
    this.t += dt;
    const { groupe: g, t } = this;
    if (this.etat === 'descend') {
      const k = Math.min(1, t / DESCENTE);
      // Elle ralentit juste avant le sol, et se balance sous sa toile.
      const y = CIEL * (1 - k) ** 1.12;
      const elan = 0.14 * Math.min(1, y / 4);
      g.position.set(this.x + Math.sin(t * 0.7) * 1.1 * (1 - k), y, this.z + Math.sin(t * 0.5 + 1) * 0.6 * (1 - k));
      g.rotation.set(Math.sin(t * 1.5) * elan, 0, Math.sin(t * 1.15 + 0.6) * elan);
      this.toile.scale.setScalar(1 + 0.025 * Math.sin(t * 5));
      if (k === 1) {
        Object.assign(this, { etat: 'pose', t: 0 });
        g.rotation.set(0, 0, 0);
        const { position: p } = joueur;
        // Pas sur la tête du joueur : elle attend qu'il s'écarte pour devenir solide.
        this.attend = Math.hypot(p.x - this.x, p.z - this.z) < 1.1;
        this.boite.active = !this.attend;
        this.surPose(point.set(this.x, 0.1, this.z));
      }
      return;
    }
    if (this.attend && Math.hypot(joueur.position.x - this.x, joueur.position.z - this.z) > 1.1) {
      this.attend = false;
      this.boite.active = this.etat === 'pose';
    }
    // La toile se dégonfle et glisse sur le côté.
    const mou = lisse(Math.min(1, t / 1.6));
    if (this.voile.visible) {
      this.suspentes.visible = mou < 0.35;
      this.toile.scale.set(1 + 0.12 * mou, Math.max(0.04, 1 - 0.97 * mou), 1 + 0.12 * mou);
      this.toile.position.set(1.15 * mou, 2.1 - (2.1 + C - 0.05) * mou, 0.4 * mou);
      if (t > 6) this.voile.visible = false;
    }
    if (this.etat === 'part') {
      g.scale.setScalar(Math.max(0.001, 1 - t * 3.4));
      if (t > 0.3) Object.assign(this, { etat: 'rien' });
      g.visible = this.etat !== 'rien';
    }
  }
}
