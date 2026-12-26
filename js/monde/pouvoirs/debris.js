import { Matrix4, Quaternion, Vector3 } from '../../lib/three.js';

/**
 * De petits corps rigides : portières, capots, roues. Ils volent, tapent le sol par leurs coins, rebondissent, roulent, puis se posent à plat.
 * Chacun est une boîte ou un disque réduit à quelques points de contact. Un nombre fixe : le plus ancien laisse sa place.
 */

const PESANTEUR = 12;
const PAS = 1 / 100;
const [REBOND, FROTTEMENT] = [0.36, 0.42];
/** Personne n'est jamais touché : autour des gens, un coussin d'air de ce rayon. */
const COUSSIN = 1.5;
const { abs, hypot, max, min, random } = Math;

const [r, n, vp, rn, un] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const tour = new Quaternion();
const [m, locale] = [new Matrix4(), new Matrix4()];
const ECHELLE = new Vector3();

/** Les points qui touchent : huit coins pour une tôle, deux cercles pour une roue. */
const coins = ([a, b, c]) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => new Vector3(a * i * 0.94, b * j * 0.94, c * k * 0.94))));
const cercle = (rayon, large) => [-1, 1].flatMap((s) => Array.from({ length: 12 }, (_, i) => new Vector3(Math.cos((i / 12) * Math.PI * 2) * rayon, Math.sin((i / 12) * Math.PI * 2) * rayon, s * large)));

class Corps {
  constructor() {
    Object.assign(this, { p: new Vector3(), v: new Vector3(), q: new Quaternion(), w: new Vector3(), vie: 0, t: 0, calme: 0, sol: -0.12, choc: 0, gonfle: new Vector3(1, 1, 1), points: [], rayon: 0.3, inertie: 0.05, piece: null });
  }
}

export class Debris {
  /** collisions : le décor. surChoc(point, force) : une pièce vient de taper. */
  constructor(collisions, { places = 40, surChoc = () => {} } = {}) {
    Object.assign(this, { collisions, surChoc });
    this.liste = Array.from({ length: places }, () => new Corps());
    this.suivant = 0;
    this.boites = [];
    this.reste = 0;
    /** Ceux qu'on ne touche pas : [{ x, z }], tenu à jour par celui qui s'en sert. */
    this.gens = [];
    this.vivants = 0;
  }

  /**
   * Lance une pièce. piece : ce que Voitures3D dessine ({ cle, matrice, visible, … }). demi : ses demi-mesures ; roue : [rayon, demi-largeur] à la place.
   * gonfle : échelle à donner à sa forme, points de contact compris. taille : son vrai rayon, si cette échelle le change.
   */
  lancer(piece, { p, q, v, w, demi = null, roue = null, gonfle = null, taille = null, vie = 11 }) {
    const c = this.liste[this.suivant];
    this.suivant = (this.suivant + 1) % this.liste.length;
    if (c.piece) c.piece.visible = false;
    c.p.copy(p);
    c.q.copy(q);
    c.v.copy(v);
    c.w.copy(w);
    if (gonfle) c.gonfle.copy(gonfle);
    else c.gonfle.set(1, 1, 1);
    // Les mêmes mesures reviennent sans cesse : on garde leurs points.
    const cle = roue ? `r${roue}` : `b${demi.map((x) => x.toFixed(2))}`;
    this.formes ??= new Map();
    if (!this.formes.has(cle)) this.formes.set(cle, roue ? cercle(...roue) : coins(demi));
    const rayon = taille ?? (roue ? roue[0] : hypot(...demi));
    Object.assign(c, { points: this.formes.get(cle), rayon, inertie: rayon * rayon * (roue ? 0.42 : 0.3), vie: vie * (0.85 + random() * 0.3), t: 0, calme: 0, dort: false, piece });
    piece.visible = true;
    return c;
  }

  /** Un souffle : tout ce qui est près part loin de ce point. */
  souffler(point, rayon, force) {
    for (const c of this.liste) {
      if (!c.piece) continue;
      n.copy(c.p).sub(point);
      const d = n.length();
      if (d > rayon) continue;
      const k = force * (1 - d / rayon);
      c.v.addScaledVector(n.divideScalar(max(0.2, d)), k).setY(max(c.v.y, k * 0.8));
      c.w.set((random() - 0.5) * k * 3, (random() - 0.5) * k * 3, (random() - 0.5) * k * 3);
      Object.assign(c, { dort: false, calme: 0 });
    }
  }

  avancer(dt) {
    let vivants = 0;
    for (const c of this.liste) if (c.piece) vivants += 1;
    this.vivants = vivants;
    if (!vivants) return;
    this.reste = min(0.06, this.reste + dt);
    const pas = Math.floor(this.reste / PAS);
    this.reste -= pas * PAS;
    for (const c of this.liste) {
      if (!c.piece) continue;
      c.t += dt;
      if (c.t > c.vie || c.p.y < -4) {
        c.piece.visible = false;
        c.piece = null;
        continue;
      }
      if (!c.dort) this.#bouger(c, pas);
      // Sur la fin, elle rapetisse et s'en va.
      const fin = min(1, (c.vie - c.t) / 0.4);
      c.piece.matrice.copy(m.compose(c.p, c.q, ECHELLE.copy(c.gonfle).multiplyScalar(max(0.001, fin))));
    }
  }

  #bouger(c, pas) {
    const { p, v, w } = c;
    const portee = c.rayon + 0.5;
    this.collisions.relever(p.x - portee, p.x + portee, p.z - portee, p.z + portee, this.boites);
    c.sol = -50;
    for (const b of this.boites) if (b.x1 > p.x && b.x0 < p.x && b.z1 > p.z && b.z0 < p.z && b.y1 <= p.y + 0.12 && b.y1 > c.sol) c.sol = b.y1;
    for (const g of this.gens) {
      const [dx, dz] = [p.x - g.x, p.z - g.z];
      const d = hypot(dx, dz);
      if (d >= COUSSIN || d < 0.01 || p.y > (g.y ?? 0) + 2.4) continue;
      const k = (COUSSIN - d) * 3.2;
      v.x += (dx / d) * k;
      v.z += (dz / d) * k;
    }
    for (let i = 0; i < pas; i += 1) this.#pas(c);
    const lent = v.lengthSq() < 0.05 && w.lengthSq() < 0.3 && p.y - c.sol < c.rayon + 0.05;
    c.calme = lent ? c.calme + pas * PAS : 0;
    c.dort = c.calme > 0.35;
  }

  #pas(c) {
    const { p, v, q, w, points, inertie } = c;
    v.y -= PESANTEUR * PAS;
    p.addScaledVector(v, PAS);
    const vite = w.length();
    if (vite > 1e-4) q.premultiply(tour.setFromAxisAngle(un.copy(w).divideScalar(vite), vite * PAS)).normalize();
    this.#murs(c);
    if (p.y - c.sol > c.rayon + 0.1) return;
    let creux = 0;
    for (const local of points) {
      r.copy(local).multiply(c.gonfle).applyQuaternion(q);
      const e = c.sol - (p.y + r.y);
      if (e <= 0) continue;
      creux = max(creux, e);
      // L'impulsion qui arrête ce coin, puis le frottement qui le retient.
      vp.crossVectors(w, r).add(v);
      if (vp.y < 0) {
        rn.set(-r.z, 0, r.x);
        const j = (-(1 + (vp.y < -0.7 ? REBOND : 0)) * vp.y) / (1 + rn.lengthSq() / inertie);
        if (-vp.y > c.choc) c.choc = -vp.y;
        v.y += j;
        w.addScaledVector(rn, j / inertie);
        const glisse = hypot(vp.x, vp.z);
        if (glisse > 0.01) {
          n.set(-vp.x / glisse, 0, -vp.z / glisse);
          const f = min(FROTTEMENT * j + 0.004, glisse / (1 + r.lengthSq() / inertie));
          v.addScaledVector(n, f);
          w.addScaledVector(rn.crossVectors(r, n), f / inertie);
        }
      }
    }
    if (!creux) return;
    p.y += creux * 0.6;
    w.multiplyScalar(0.985);
    v.x *= 0.995;
    v.z *= 0.995;
    if (c.choc > 1.6) {
      this.surChoc(p, c.choc);
      c.choc = 0;
    }
  }

  /** Contre un mur ou une carrosserie, son milieu ressort par le côté le plus proche. */
  #murs(c) {
    const { p, v } = c;
    const rayon = min(0.3, c.rayon * 0.5);
    for (const b of this.boites) {
      if (b.y1 <= p.y + 0.12 || b.y0 > p.y + 0.2) continue;
      const [gx, gz] = [min(p.x - b.x0, b.x1 - p.x) + rayon, min(p.z - b.z0, b.z1 - p.z) + rayon];
      if (gx <= 0 || gz <= 0) continue;
      const axe = gx < gz ? 'x' : 'z';
      const sens = p[axe] * 2 > b[`${axe}0`] + b[`${axe}1`] ? 1 : -1;
      p[axe] += sens * min(gx, gz);
      if (v[axe] * sens < 0) {
        if (abs(v[axe]) > 2) this.surChoc(p, abs(v[axe]));
        v[axe] *= -0.45;
      }
    }
  }
}

/** Place dans le monde d'un morceau, d'après la matrice de sa voiture et sa place dedans. */
export function placer(voiture, [x, y, z], position, rotation) {
  m.multiplyMatrices(voiture, locale.makeTranslation(x, y, z)).decompose(position, rotation, ECHELLE);
}
