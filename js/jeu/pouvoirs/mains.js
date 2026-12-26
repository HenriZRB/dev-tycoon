import { Euler, Group, Quaternion, Vector3 } from '../../lib/three.js';
import { atelier, finir } from '../../monde/pieces/atelier.js';
import { manche } from '../coups.js';
import { mainEntiere, plier, refleter } from '../paume.js';

/**
 * Les mains du joueur quand il se sert d'un pouvoir, vues par ses yeux : une main creuse qui porte ce qu'elle fabrique,
 * et les deux bras écartés, comme un enfant qui fait l'avion, quand il vole.
 */

const DEMI = Math.PI / 2;
const pose = (x, y, z, rx, ry, rz, tour = 0) => ({ p: new Vector3(x, y, z), q: new Quaternion().setFromEuler(new Euler(rx, ry, rz, 'YXZ')).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), tour)) });
/** La main droite : place devant l'œil, angles, puis demi-tour autour de l'avant-bras pour tourner la paume vers le haut. */
const POSES = {
  bas: pose(0.3, -0.75, -0.35, -0.9, 0.1, 0, Math.PI),
  creux: pose(0.21, -0.335, -0.5, -DEMI + 0.62, 0.3, 0.05, Math.PI),
  pousse: pose(0.05, -0.2, -0.78, -0.1, 0.05, 0.1, 0),
  leve: pose(0.16, -0.1, -0.56, -DEMI + 0.8, 0.25, 0.05, Math.PI),
  tient: pose(0.24, -0.27, -0.52, -0.75, 0.22, -0.35, -0.5),
  boit: pose(0.13, -0.17, -0.36, -0.35, 0.5, 0.35, -0.9),
};
/** Où se trouve ce que la main creuse porte, dans son repère. */
const PAUME = new Vector3(-0.004, 0.078, -0.04);

const lisse = (t) => t * t * (3 - 2 * t);
const [v, e] = [new Vector3(), new Euler()];
const q = new Quaternion();

function gant(peau) {
  const c = atelier();
  c.forme('mat', peau, 0, 0, 0, { couleurs: true, uvMonde: false });
  manche(c);
  return finir(c);
}

export class MainsPouvoir {
  constructor(camera) {
    this.camera = camera;
    this.temps = 0;
    const creuse = plier(mainEntiere(), [[0.5], [0.44], [0.46], [0.54], [0.2, 0.42, 0.3]]);
    this.droite = this.#accrocher(gant(creuse));
    this.ailes = [1, -1].map((s) => {
      const c = atelier();
      const plate = plier(mainEntiere(), [[0.04], [0.02], [0.03], [0.06], [0.05]]);
      c.forme('mat', s > 0 ? plate : refleter(plate), 0, 0, 0, { couleurs: true, uvMonde: false });
      manche(c);
      return this.#accrocher(finir(c));
    });
    this.nom = 'bas';
    this.p = POSES.bas.p.clone();
    this.q = POSES.bas.q.clone();
    this.elan = 0;
    this.vol = 0;
    this.geste = null;
  }

  #accrocher(objet) {
    const g = new Group();
    g.add(objet);
    g.traverse((o) => {
      o.layers.set(1);
      if (o.isMesh) Object.assign(o, { castShadow: false, receiveShadow: false });
    });
    g.visible = false;
    this.camera.add(g);
    return g;
  }

  /** Un objet tenu devant l'œil, à cette place, caché tant qu'on ne s'en sert pas. */
  tendre(objet, x, y, z) {
    const g = this.#accrocher(objet);
    g.position.set(x, y, z);
    return g;
  }

  /** Un objet dans la main droite, caché tant qu'on ne s'en sert pas. */
  porter(objet, x = PAUME.x, y = PAUME.y, z = PAUME.z) {
    objet.position.set(x, y, z);
    objet.traverse((o) => {
      o.layers.set(1);
      if (o.isMesh) Object.assign(o, { castShadow: false, receiveShadow: false });
    });
    objet.visible = false;
    this.droite.add(objet);
    return objet;
  }

  get visible() {
    return this.droite.visible || this.ailes[0].visible;
  }

  /** Ce que fait la main droite : 'creux', 'leve', 'tient', ou null pour la baisser. */
  prendre(nom) {
    this.nom = nom ?? 'bas';
  }

  /** Un geste bref par-dessus la pose : 'pousse' (elle lance) ou 'leve'. */
  gester(nom, duree = 0.34) {
    this.geste = { nom, t: 0, duree };
  }

  /** Le creux de la main, dans le repère de l'œil. */
  paume(sortie = new Vector3()) {
    return sortie.copy(PAUME).applyQuaternion(this.droite.quaternion).add(this.droite.position);
  }

  /** vole : les bras s'écartent. roulis : de combien on penche. tremble : la main vibre sous l'effort. */
  avancer(dt, { vole = false, roulis = 0, tremble = 0, balance = 0, pas = 0 } = {}) {
    this.temps += dt;
    const { droite, geste } = this;
    // Téléphone debout : le champ est étroit, tout se rapproche du milieu.
    const etroit = Math.min(1, 0.42 + this.camera.aspect * 0.42);
    let vise = POSES[this.nom];
    let vif = 11;
    if (geste) {
      geste.t += dt;
      vise = POSES[geste.nom];
      vif = 26;
      if (geste.t > geste.duree) this.geste = null;
    }
    const k = 1 - Math.exp(-dt * vif);
    this.p.lerp(vise.p, k);
    this.q.slerp(vise.q, k);
    droite.visible = this.p.y > POSES.bas.p.y + 0.06;
    if (droite.visible) {
      const m = pas * Math.PI * 2;
      const secoue = tremble * 0.0035;
      droite.position.set(this.p.x * etroit + Math.sin(m) * 0.009 * balance + (Math.random() - 0.5) * secoue, this.p.y + Math.abs(Math.cos(m)) * 0.009 * balance + Math.sin(this.temps * 1.7) * 0.004 + (Math.random() - 0.5) * secoue, this.p.z);
      droite.quaternion.copy(this.q);
    }
    this.vol = Math.min(1, Math.max(0, this.vol + (vole ? dt : -dt) * 3.2));
    const d = lisse(this.vol);
    this.ailes.forEach((aile, i) => {
      aile.visible = d > 0.02;
      if (!aile.visible) return;
      const s = i ? -1 : 1;
      // L'air fait onduler les mains ; du côté où l'on penche, elle descend.
      const onde = Math.sin(this.temps * 5.1 + i * 1.3) * 0.006 + Math.sin(this.temps * 2.3 + i) * 0.008;
      aile.position.set(s * (0.3 + 0.17 * d) * etroit, -0.62 + 0.38 * d + onde - s * roulis * 0.16, -0.42 - 0.06 * d);
      aile.quaternion.setFromEuler(e.set(-DEMI + 0.1 + onde * 4, 0, -s * (0.62 - 0.12 * d) + roulis * 0.25, 'YXZ'));
      aile.quaternion.multiply(q.setFromAxisAngle(v.set(0, 1, 0), s * (0.28 + onde * 3) - roulis * 0.5));
    });
  }
}
