import { CapsuleGeometry, Group, LatheGeometry, Quaternion, TorusGeometry, Vector2, Vector3 } from '../lib/three.js';
import { atelier, contour, finir, plaque } from '../monde/pieces/atelier.js';
import { arrondi } from '../monde/maison/outils.js';
import { entre, lisse, surface } from '../monde/surfaces.js';
import { main, ongles } from './paume.js';

/** Le pied et la main du joueur, vus par ses yeux : un coup part, touche au bon moment, et le membre revient. */

const DEMI = Math.PI / 2;
/** Durée d'un coup, et l'instant où il touche. */
const TEMPS = { pied: [0.52, 0.15], main: [0.46, 0.13] };

/** Une basket en toile, le bout blanc, les lacets ; et le bas du jean. Le bout du pied vers +z, la semelle en y = 0. */
export function basket() {
  const c = atelier();
  const [toile, blanc, jean] = ['#1f6f78', '#f1ede3', '#3c5575'];
  const bord = (k = 1) => Array.from({ length: 40 }, (_, i) => {
    const u = (i / 40) * Math.PI * 2;
    const [s, co] = [Math.sin(u), Math.cos(u)];
    return [s * (0.044 + 0.006 * Math.max(0, co)) * k, co * (co > 0 ? 0.165 : 0.095) * k];
  });
  c.forme('mat', plaque(contour(bord(1.04)), 0.03, { biseau: 0.004 }), 0, 0.03, 0, { rx: DEMI, teinte: blanc, uvMonde: false });
  c.forme('mat', plaque(contour(bord(1.055)), 0.005, { biseau: 0.001 }), 0, 0.022, 0, { rx: DEMI, teinte: '#c8452f', uvMonde: false });
  // Le dessus : du bord de la semelle au cou-de-pied
  c.forme('tissu', surface((u, v, q) => {
    const b = u * Math.PI * 2;
    const [s, co] = [Math.sin(b), Math.cos(b)];
    const large = (0.043 + 0.005 * Math.max(0, co)) * (1 - 0.42 * v ** 2.6);
    const long = co > 0 ? 0.158 * (1 - 0.72 * v ** 1.25) : 0.09 * (1 - 0.3 * v ** 2);
    return q.set(s * large, 0.026 + 0.098 * (1 - (1 - v) ** 1.7) * (1 + 0.05 * lisse(Math.max(0, -co))), co * long - 0.008 * v);
  }, 40, 14), 0, 0, 0, { teinte: toile, uvMonde: false });
  c.forme('mat', surface((u, v, q) => {
    const b = (u - 0.5) * 2.5;
    const k = 1 - 0.5 * v ** 1.6;
    return q.set(Math.sin(b) * 0.0505 * k, 0.026 + 0.034 * Math.sin(v * DEMI) * (1 - 0.72 * Math.abs(b / 1.25) ** 5), Math.cos(b) * 0.163 * (1 - 0.24 * v ** 1.3));
  }, 18, 8, { ferme: false }), 0, 0.001, 0, { teinte: blanc, uvMonde: false });
  // La languette, puis cinq rangs de lacets croisés et une boucle, posés sur le cou-de-pied
  const dessus = (v) => [0.026 + 0.098 * (1 - (1 - v) ** 1.7), 0.158 * (1 - 0.72 * v ** 1.25) - 0.008 * v];
  const lacet = (x0, x1, v0, v1, r = 0.0036) => {
    const [y0, z0] = dessus(v0);
    const [y1, z1] = dessus(v1);
    const long = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const barre = new CapsuleGeometry(r, long, 3, 8);
    barre.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(x1 - x0, y1 - y0, z1 - z0).divideScalar(long)));
    c.forme('tissu', barre, (x0 + x1) / 2, (y0 + y1) / 2 + 0.0025, (z0 + z1) / 2, { teinte: blanc, uvMonde: false });
  };
  for (let i = 0; i < 5; i += 1) {
    const v = 0.34 + i * 0.115;
    const large = 0.0195 - i * 0.0006;
    lacet(-large, large, v, v);
    if (i < 4) for (const k of [-1, 1]) lacet(-large * k, large * k, v + 0.012, v + 0.1, 0.0026);
    // Les œillets
    for (const k of [-1, 1]) {
      const [y, z] = dessus(v);
      c.forme('metal', new TorusGeometry(0.0046, 0.0013, 5, 12), k * (large + 0.003), y - 0.0015, z, { rx: -0.9, teinte: '#e6e2d6', uvMonde: false });
    }
  }
  const [yn, zn] = dessus(0.86);
  for (const k of [-1, 1]) {
    c.forme('tissu', new TorusGeometry(0.013, 0.0028, 6, 18), k * 0.015, yn + 0.006, zn + 0.004, { rx: -0.75, ry: k * 0.35, sx: 1.35, teinte: blanc, uvMonde: false });
    c.forme('tissu', new CapsuleGeometry(0.0026, 0.03, 3, 6), k * 0.021, yn - 0.004, zn + 0.026, { rx: -0.95, rz: k * 0.7, teinte: blanc, uvMonde: false });
  }
  // Chaussette, puis la jambe du pantalon, avec son ourlet
  const tour = (profil, n = 26) => new LatheGeometry(profil.map(([r, y]) => new Vector2(r, y)), n);
  c.forme('tissu', tour([[0.036, 0.1], [0.038, 0.13], [0.037, 0.2]]), 0, 0, -0.03, { teinte: blanc, uvMonde: false });
  c.forme('tissu', surface((u, v, q) => {
    const b = u * Math.PI * 2;
    // Le jean casse sur la chaussure, puis se tend vers le genou ; une couture court sur le côté.
    const pli = 1 + 0.085 * Math.sin(v * 30 + 1.8 * Math.sin(b + 0.6)) * Math.exp(-v * 4.2) + 0.018 * Math.sin(v * 13 + 3 * Math.sin(b * 2));
    const couture = 1 + 0.022 * Math.exp(-(((Math.sin(b) - 1) / 0.012) ** 2)) + 0.022 * Math.exp(-(((Math.sin(b) + 1) / 0.012) ** 2));
    const r = (0.066 + 0.026 * v) * pli * couture;
    return q.set(Math.sin(b) * r, 0.145 + v * 0.5, -0.03 + Math.cos(b) * r * 1.06 + v * 0.05);
  }, 48, 34), 0, 0, 0, { teinte: jean, uvMonde: false });
  c.forme('tissu', tour([[0.0665, 0.146], [0.0705, 0.15], [0.0705, 0.176], [0.067, 0.18]], 30), 0, 0, -0.029, { teinte: '#34496a', uvMonde: false });
  return finir(c);
}

/** La main ouverte et sa manche : doigts vers +y, paume vers -z, le poignet en (0, 0, 0). */
export function paume() {
  const c = atelier();
  c.forme('mat', main(), 0, 0, 0, { couleurs: true, uvMonde: false });
  for (const f of ongles) c.forme('laque', surface(f, 8, 8, { ferme: false, envers: true }), 0, 0, 0, { teinte: '#dba893', uvMonde: false });
  manche(c);
  return finir(c);
}

/** La manche du sweat, à enfiler sur un poignet en (0, 0, 0). */
export function manche(c) {
  const [sweat, bord] = ['#56636f', '#414d58'];
  // Le poignet en côtes, puis la manche qui fait des plis au-dessus
  c.forme('tissu', surface((u, v, q) => {
    const b = u * Math.PI * 2;
    const r = 0.0315 + 0.0035 * Math.sin(v * Math.PI) + 0.0009 * Math.cos(b * 34);
    return q.set(Math.sin(b) * r * 1.16, -0.05 - v * 0.052, Math.cos(b) * r);
  }, 136, 8, { envers: true }), 0, 0, 0, { teinte: bord, uvMonde: false });
  c.forme('tissu', surface((u, v, q) => {
    const b = u * Math.PI * 2;
    const r = 0.0315 - 0.006 * v;
    return q.set(Math.sin(b) * r * 1.14, -0.0505 - v * 0.03, Math.cos(b) * r);
  }, 26, 2), 0, 0, 0, { teinte: '#2a323a', uvMonde: false });
  c.forme('tissu', surface((u, v, q) => {
    const b = u * Math.PI * 2;
    const pli = Math.sin(v * 38 + 1.6 * Math.sin(b + 0.8)) * Math.exp(-v * 4.6) * 0.0052 + 0.0022 * Math.sin(v * 15 + 2.6 * Math.sin(b * 2 + 1));
    const r = 0.037 + 0.014 * Math.min(1, v * 9) ** 0.6 + 0.017 * v + pli;
    return q.set(Math.sin(b) * r * 1.08, -0.1 - v * 0.42, Math.cos(b) * r);
  }, 40, 40, { envers: true }), 0, 0, 0, { teinte: sweat, uvMonde: false });
}

export class Coups {
  constructor(camera) {
    this.camera = camera;
    this.vues = { pied: this.#accrocher(basket()), main: this.#accrocher(paume()) };
    this.actif = null;
    this.t = 0;
    /** Le recul de la caméra, en radians. */
    this.secousse = 0;
  }

  #accrocher(objet) {
    const g = new Group();
    g.add(objet);
    g.visible = false;
    g.traverse((o) => {
      o.layers.set(1);
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    this.camera.add(g);
    return g;
  }

  /** Lance un coup. surImpact : au moment où il touche. Faux si le précédent n'est pas fini. */
  lancer(nom, surImpact) {
    if (this.actif && this.t < TEMPS[this.actif][0] * 0.72) return false;
    if (this.actif) this.vues[this.actif].visible = false;
    Object.assign(this, { actif: nom, t: 0, touche: false, surImpact });
    this.vues[nom].visible = true;
    this.#poser();
    return true;
  }

  avancer(dt) {
    this.secousse *= Math.exp(-dt * 9);
    if (!this.actif) return;
    const [duree, impact] = TEMPS[this.actif];
    this.t += dt;
    if (!this.touche && this.t >= impact) {
      this.touche = true;
      this.secousse = this.actif === 'pied' ? 0.035 : 0.02;
      this.surImpact?.();
    }
    if (this.t < duree) {
      this.#poser();
      return;
    }
    this.vues[this.actif].visible = false;
    this.actif = null;
  }

  #poser() {
    const { actif, t, vues } = this;
    const [duree, impact] = TEMPS[actif];
    // Il part vite, s'arrête net sur la cible, puis revient sans se presser.
    const k = t < impact ? (t / impact) ** 1.7 : 1 - lisse(entre(t, impact + 0.07, duree));
    const vue = vues[actif];
    // Téléphone debout : le champ est haut et étroit, on ramène le geste vers le milieu.
    const etroit = Math.min(1, this.camera.aspect * 1.1);
    if (actif === 'pied') {
      // Le pied monte du bas de l'écran, semelle en avant et lacets vers nous.
      vue.position.set(0.13 * etroit * (1 - 0.55 * k), -1.05 + 0.72 * k, -0.3 - 0.62 * k);
      vue.rotation.set(-0.55 - 1.13 * k, Math.PI - 0.12 * (1 - k), 0.16 - 0.1 * k, 'YXZ');
    } else {
      // La main traverse l'écran de droite à gauche, touche au milieu, et file de l'autre côté.
      const f = t < impact ? -1 + (t / impact) ** 1.5 : lisse(entre(t, impact + 0.04, duree));
      const large = 0.45 + 0.55 * etroit;
      const sortie = f > 0 ? f : 0;
      const elan = f < 0 ? -f : 0;
      vue.position.set((0.03 + 0.46 * elan - 0.44 * sortie) * large, -0.2 - 0.1 * elan - 0.2 * sortie * sortie, -0.56 + 0.17 * elan + 0.1 * sortie);
      vue.rotation.set(-0.1 + 0.25 * elan - 0.12 * sortie, 0.62 + 0.5 * elan + 0.55 * sortie, 0.12 - 0.62 * elan + 0.75 * sortie, 'YXZ');
    }
  }
}
