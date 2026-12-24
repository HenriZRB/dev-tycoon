import { BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from '../../../lib/three.js';
import { entre, lisse, mixer } from '../../surfaces.js';

/**
 * Forme d'une voiture à partir de quelques mesures : une ceinture qui fait le tour de la caisse,
 * un pont (capot et coffre), puis la serre (pare-brise, vitres et toit).
 * Repère : x vers l'avant, y en haut à partir de la route, z à droite. Unités en mètres.
 */

/** Courbe douce et sans rebond passant par [[x, y], …], x croissant. */
export function courbeDe(points) {
  const n = points.length;
  const pentes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const m = points.map((_, i) => {
    if (i === 0) return pentes[0];
    if (i === n - 1) return pentes[n - 2];
    const [a, b] = [pentes[i - 1], pentes[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i += 1;
    const h = points[i + 1][0] - points[i][0];
    const t = (x - points[i][0]) / h;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * points[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

const puissance = (v, p) => Math.sign(v) * Math.abs(v) ** p;

/** Rectangle très arrondi vu de dessus. phi : 0 devant, PI/2 au milieu du flanc droit, PI derrière. */
class Contour {
  constructor({ avant, arriere, large, coinsAvant, coinsArriere }) {
    this.xm = (avant + arriere) / 2;
    this.l = (avant - arriere) / 2;
    this.w = large;
    this.av = coinsAvant;
    this.ar = coinsArriere;
  }

  lire(phi, s = {}) {
    const c = Math.cos(phi);
    const sn = Math.sin(phi);
    const [p, q] = c >= 0 ? this.av : this.ar;
    const u = puissance(Math.abs(c) < 1e-9 ? 0 : c, 2 / p);
    const v = Math.max(0, sn) ** (2 / q);
    s.x = this.xm + this.l * u;
    s.z = this.w * v;
    const gx = (p / this.l) * puissance(u, p - 1);
    const gz = (q / this.w) * v ** (q - 1);
    const long = Math.hypot(gx, gz);
    s.nx = gx / long;
    s.nz = gz / long;
    return s;
  }

  phiDeX(x) {
    const u = Math.max(-1, Math.min(1, (x - this.xm) / this.l));
    const [p] = u >= 0 ? this.av : this.ar;
    return Math.acos(puissance(u, p / 2));
  }

  phiDeZ(z, avant) {
    const [, q] = avant ? this.av : this.ar;
    const a = Math.asin(Math.min(1, Math.max(0, z / this.w)) ** (q / 2));
    return avant ? a : Math.PI - a;
  }

  /** Demi-largeur à cette abscisse, 0 en dehors. */
  largeur(x) {
    const u = (x - this.xm) / this.l;
    if (Math.abs(u) >= 1) return 0;
    const [p, q] = u >= 0 ? this.av : this.ar;
    return this.w * (1 - Math.abs(u) ** p) ** (1 / q);
  }
}

const suite = (de, a, n, avecFin = true) => Array.from({ length: n + (avecFin ? 1 : 0) }, (_, i) => mixer(de, a, i / n));

/** Accumule des points, puis donne une géométrie. Chaque nappe peut être doublée de l'autre côté de la voiture. */
export class Maille {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.i = [];
  }

  /**
   * Nappe donnée par f(u, v, point, normale), sur les valeurs us et vs. miroir : aussi l'autre côté.
   * garde(i, j) : quelles cases garder. L'endroit est du côté de la normale.
   */
  nappe(f, us, vs, { miroir = true, garde = null } = {}) {
    const [p, n] = [new Vector3(), new Vector3()];
    const base = this.p.length / 3;
    const l = us.length;
    for (const v of vs) {
      for (const u of us) {
        f(u, v, p, n);
        this.p.push(p.x, p.y, p.z);
        this.n.push(n.x, n.y, n.z);
        this.uv.push(0, 0);
      }
    }
    const total = l * vs.length;
    if (miroir) {
      for (let k = 0; k < total; k += 1) {
        const d = (base + k) * 3;
        this.p.push(this.p[d], this.p[d + 1], -this.p[d + 2]);
        this.n.push(this.n[d], this.n[d + 1], -this.n[d + 2]);
        this.uv.push(0, 0);
      }
    }
    for (let j = 0; j < vs.length - 1; j += 1) {
      for (let i = 0; i < l - 1; i += 1) {
        if (garde && !garde(i, j)) continue;
        const a = base + j * l + i;
        this.#quad(a, a + 1, a + l + 1, a + l);
        if (miroir) this.#quad(a + total, a + total + 1, a + total + l + 1, a + total + l);
      }
    }
    return this;
  }

  /** Deux triangles, tournés du côté des normales. Les triangles sans surface sont oubliés. */
  #quad(a, b, c, d) {
    this.#triangle(a, b, c);
    this.#triangle(a, c, d);
  }

  #triangle(a, b, c) {
    const { p, n } = this;
    const lire = (t, k) => [t[k * 3], t[k * 3 + 1], t[k * 3 + 2]];
    const [pa, pb, pc] = [lire(p, a), lire(p, b), lire(p, c)];
    const u = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const v = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (x[0] * x[0] + x[1] * x[1] + x[2] * x[2] < 1e-14) return;
    let s = 0;
    for (const k of [a, b, c]) for (let j = 0; j < 3; j += 1) s += x[j] * n[k * 3 + j];
    if (s >= 0) this.i.push(a, b, c);
    else this.i.push(a, c, b);
  }

  geometrie() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    return g;
  }
}

/** Normale d'une nappe par différences, orientée vers « dehors ». Une nappe peut en appeler une autre : à chaque niveau ses vecteurs. */
const reserve = [];
let niveau = 0;
export function normaleDe(f, u, v, [u0, u1], [v0, v1], sortie, eu = 2e-3, ev = 2e-3) {
  const [d0, d1, d2, d3] = reserve[niveau] ??= [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  niveau += 1;
  f(Math.max(u0, u - eu), v, d0);
  f(Math.min(u1, u + eu), v, d1);
  f(u, Math.max(v0, v - ev), d2);
  f(u, Math.min(v1, v + ev), d3);
  niveau -= 1;
  return sortie.copy(d3.sub(d2)).cross(d1.sub(d0)).normalize();
}

const [ax, ay, ciel] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0)];

/**
 * Amène une forme dont la face regarde +z (le haut vers +y) sur un repère { p, n } de la caisse.
 * miroir : de l'autre côté de la voiture.
 */
export function fixer(geometrie, { p, n }, miroir = false) {
  const g = geometrie.clone();
  ax.crossVectors(ciel, n).normalize();
  ay.crossVectors(n, ax);
  g.applyMatrix4(new Matrix4().makeBasis(ax, ay, n).setPosition(p));
  if (!miroir) return g;
  const { position, normal } = g.attributes;
  for (let i = 0; i < position.count; i += 1) {
    position.setZ(i, -position.getZ(i));
    normal.setZ(i, -normal.getZ(i));
  }
  const { array } = g.index;
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
  return g;
}

const cp = {};

export class Carrosserie {
  constructor(m) {
    this.m = m;
    const { long: [av, ar] } = m;
    this.plan = new Contour({ avant: av, arriere: -ar, large: m.large, coinsAvant: m.coins.avant, coinsArriere: m.coins.arriere });
    this.haut = courbeDe(m.haut);
    this.nez = courbeDe(m.nez);
    this.cul = courbeDe(m.cul);
    this.ligne = courbeDe(m.pli);
    this.flancBas = courbeDe(m.flanc[0]);
    this.flancHaut = courbeDe(m.flanc[1]);
    const s = m.serre;
    this.bas = new Contour({ avant: s.avant, arriere: s.arriere, large: s.large, coinsAvant: s.coinsAvant, coinsArriere: s.coinsArriere });
    this.toit = new Contour({ avant: s.toit.avant, arriere: s.toit.arriere, large: s.toit.large, coinsAvant: s.toit.coinsAvant ?? s.coinsAvant, coinsArriere: s.toit.coinsArriere ?? s.coinsArriere });
    this.toitHaut = courbeDe(s.toit.haut);
  }

  /** Hauteur du pli de caisse à cette abscisse. */
  pli(x) {
    return Math.min(this.ligne(x), this.haut(x) - 0.02);
  }

  /** Point de la ceinture. dessus : au-dessus du pli de caisse (l'arête y est franche). */
  point(phi, y, sortie, dessus = null) {
    const { m } = this;
    const b = this.plan.lire(phi, cp);
    const pli = this.pli(b.x);
    const av = lisse(entre(b.nx, 0.3, 0.9));
    const ar = lisse(entre(-b.nx, 0.3, 0.9));
    const f = dessus ?? y > pli ? this.flancHaut((y - pli) / (this.haut(b.x) - pli)) : this.flancBas((y - m.sol) / (pli - m.sol));
    let d = av * this.nez(y) + ar * this.cul(y) + (1 - av - ar) * f;
    // Les ailes gonflent un peu au bord des roues.
    if (b.nz > 0.5) {
      for (const xr of m.roues.x) {
        const e = Math.hypot(b.x - xr, y - m.roues.r) - m.roues.arche;
        d += m.roues.gonfle * Math.exp(-((e / 0.07) ** 2)) * (1 - av - ar);
      }
    }
    return sortie.set(b.x + b.nx * d, y, b.z + b.nz * d);
  }

  normale(phi, y, sortie, dessus = null) {
    const e = 3e-3;
    const pli = this.pli(this.plan.lire(phi, cp).x);
    const [y0, y1] = dessus === null ? [-9, 9] : dessus ? [pli, 9] : [-9, pli];
    return normaleDe((u, v, s) => this.point(u, v, s, dessus), phi, y, [0, Math.PI], [y0, y1], sortie, 2e-3, e);
  }

  /** Bas de caisse à cette abscisse, passages de roue compris. */
  dessous(x) {
    const { roues, sol } = this.m;
    for (const xr of roues.x) if (Math.abs(x - xr) < roues.arche - 1e-6) return Math.max(sol, roues.r + Math.sqrt(roues.arche ** 2 - (x - xr) ** 2));
    return sol;
  }

  /** Colonnes de la ceinture : { phi, x, bas }. n : finesse, de 0 (loin) à 2 (près). */
  colonnes(n) {
    const { roues } = this.m;
    const { plan } = this;
    const liste = [];
    const sol = this.m.sol;
    const [f, r] = roues.x;
    const R = roues.arche;
    const phi = (p, bas = sol) => liste.push({ phi: p, bas });
    const [face, arche, porte, dos] = [[5, 6, 2, 4], [9, 9, 4, 7], [15, 14, 6, 11]][n];
    const debut = plan.phiDeX(f + R);
    suite(0, debut, face).forEach((p) => phi(p));
    const roue = (xr) => suite(0, Math.PI, arche).forEach((t) => phi(plan.phiDeX(xr + R * Math.cos(t)), roues.r + R * Math.sin(t)));
    roue(f);
    suite(f - R, r + R, porte).forEach((x) => phi(plan.phiDeX(x)));
    roue(r);
    suite(plan.phiDeX(r - R), Math.PI, dos).forEach((p) => phi(p));
    return liste;
  }

  /** Hauteur du pont (capot, coffre) en ce point. */
  pont(x, z) {
    const { pont, long: [av, ar] } = this.m;
    const bord = Math.max(0.05, this.plan.largeur(Math.max(-ar + 0.001, Math.min(av - 0.001, x))) - 0.05);
    const k = Math.min(1, Math.abs(z) / bord);
    const devant = lisse(entre(av - x, 0.04, 0.75));
    const derriere = lisse(entre(x + ar, 0.02, 0.4));
    const nervure = pont.nervure ? pont.nervure * Math.exp(-(((Math.abs(z) - pont.nervureZ * bord) / 0.045) ** 2)) * lisse(entre(av - x, 0.2, 0.6)) * (x > 0 ? 1 : 0) : 0;
    return this.haut(x) + (x > 0 ? pont.avant : pont.arriere) * (1 - k ** 2.3) * Math.min(devant, derriere) + nervure;
  }

  /** Point de la serre : phi autour, t de 0 (ceinture) à 1 (bord du toit). */
  vitrage(phi, t, sortie) {
    const { serre } = this.m;
    const b = this.bas.lire(phi, {});
    const h = this.toit.lire(phi, {});
    const flanc = Math.abs(Math.sin(phi)) ** 3;
    const k = t ** mixer(serre.courbeBrise ?? 1.1, serre.courbeFlanc ?? 1.45, flanc);
    const y0 = this.pont(b.x, b.z) - 0.02;
    return sortie.set(mixer(b.x, h.x, k), mixer(y0, this.toitHaut(h.x), t), mixer(b.z, h.z, k));
  }

  normaleVitrage(phi, t, sortie) {
    return normaleDe((u, v, s) => this.vitrage(u, v, s), phi, t, [0, Math.PI], [0, 1], sortie, 4e-3, 4e-3);
  }

  /** Hauteur du toit en ce point. */
  dessusToit(x, z, bord) {
    const { toit } = this.m.serre;
    const k = Math.min(1, Math.abs(z) / Math.max(0.02, bord));
    const fin = Math.min(lisse(entre(toit.avant - x, 0, 0.35)), lisse(entre(x - toit.arriere, 0, 0.35)));
    return this.toitHaut(x) + toit.bombe * (1 - k ** 2.6) * fin;
  }

  /* Nappes */

  /** La tôle de la ceinture, du bas de caisse au bord du pont. */
  ceinture(n) {
    const g = new Maille();
    const cols = this.colonnes(n);
    const rang = cols.map((_, i) => i);
    const rangsBas = [[0, 0.5, 1], [0, 0.12, 0.45, 0.8, 1], [0, 0.06, 0.18, 0.4, 0.64, 0.86, 1]][n];
    const rangsHaut = [[0, 1], [0, 0.4, 1], [0, 0.14, 0.55, 1]][n];
    g.nappe((i, t, p, q) => {
      const { phi, bas } = cols[i];
      const y = mixer(bas, Math.max(bas, this.pli(this.plan.lire(phi, cp).x)), t);
      this.normale(phi, y, q, false);
      this.point(phi, y, p, false);
    }, rang, rangsBas);
    g.nappe((i, t, p, q) => {
      const { phi } = cols[i];
      const { x } = this.plan.lire(phi, cp);
      const y = mixer(this.pli(x), this.haut(x), t);
      this.normale(phi, y, q, true);
      this.point(phi, y, p, true);
    }, rang, rangsHaut);
    return g.geometrie();
  }

  /** Capot, coffre, et l'épaule qui porte les vitres. */
  dessus(n) {
    const g = new Maille();
    const cols = this.colonnes(n);
    const rangs = [[0, 0.5, 1], [0, 0.2, 0.6, 1], [0, 0.08, 0.2, 0.34, 0.42, 0.5, 0.75, 1]][n];
    const lire = (i, t, p) => {
      this.point(cols[i].phi, this.haut(this.plan.lire(cols[i].phi, cp).x), p, true);
      const dedans = Math.max(0, this.bas.largeur(p.x) - 0.035);
      const z = mixer(p.z, Math.min(p.z, dedans), t);
      // Au bord, on rejoint exactement la ceinture.
      return p.set(p.x, this.pont(p.x, z) + (p.y - this.pont(p.x, p.z)) * (1 - t) ** 3, z);
    };
    g.nappe((i, t, p, q) => {
      lire(i, t, p);
      const e = 0.012;
      q.set((this.pont(p.x - e, p.z) - this.pont(p.x + e, p.z)) / (2 * e), 1, (this.pont(p.x, p.z - e) - this.pont(p.x, p.z + e)) / (2 * e)).normalize();
    }, cols.map((_, i) => i), rangs);
    return g.geometrie();
  }

  /** Bord intérieur des ailes, sur quelques centimètres. */
  ourlets(n) {
    const g = new Maille();
    const { roues } = this.m;
    for (const xr of roues.x) {
      g.nappe((t, v, p, q) => {
        const phi = this.plan.phiDeX(xr + roues.arche * Math.cos(t));
        this.point(phi, roues.r + roues.arche * Math.sin(t), p, false);
        p.z -= v * 0.07;
        q.set(-Math.cos(t), -Math.sin(t), 0);
      }, suite(0, Math.PI, [9, 9, 16][n]), [0, 1]);
    }
    return g.geometrie();
  }

  /** Doublure sombre des passages de roue. */
  doublures(n) {
    const g = new Maille();
    const { roues } = this.m;
    const R = roues.arche + 0.014;
    for (const xr of roues.x) {
      const z0 = roues.voie + roues.large / 2 - 0.01;
      const z1 = z0 - 0.34;
      g.nappe((t, z, p, q) => {
        p.set(xr + R * Math.cos(t), roues.r + R * Math.sin(t), z);
        q.set(-Math.cos(t), -Math.sin(t), 0);
      }, suite(-0.35, Math.PI + 0.35, [8, 10, 16][n]), [z0, z1]);
      g.nappe((t, k, p, q) => {
        p.set(xr + R * Math.cos(t) * k, roues.r + R * Math.sin(t) * k, z1);
        q.set(0, 0, 1);
      }, suite(-0.35, Math.PI + 0.35, 8), [0, 1]);
    }
    return g.geometrie();
  }

  /** Élargisseurs en plastique autour des roues. */
  elargisseurs(n, large) {
    const g = new Maille();
    const { roues, sol } = this.m;
    for (const xr of roues.x) {
      const lire = (t, v, p) => {
        const r = roues.arche - 0.004 + large * v;
        const phi = this.plan.phiDeX(xr + r * Math.cos(t));
        const y = Math.max(sol, roues.r + r * Math.sin(t));
        const q = new Vector3();
        this.normale(phi, y, q);
        return this.point(phi, y, p).addScaledVector(q, 0.001 + 0.013 * (1 - (2 * v - 1) ** 6));
      };
      g.nappe((t, v, p, q) => {
        normaleDe(lire, t, v, [-0.4, Math.PI + 0.4], [0, 1], q, 0.03, 0.08);
        if (q.z < 0) q.negate();
        lire(t, v, p);
      }, suite(-0.32, Math.PI + 0.32, [8, 12, 22][n]), [[0, 1], [0, 0.5, 1], [0, 0.12, 0.5, 0.88, 1]][n]);
    }
    return g.geometrie();
  }

  /** Toit, d'un bord à l'autre. */
  toiture(n) {
    const g = new Maille();
    const phis = suite(0, Math.PI, [10, 18, 34][n]);
    const rangs = [[0, 0.5, 1], [0, 0.25, 1], [0, 0.06, 0.16, 0.34, 0.65, 1]][n];
    g.nappe((phi, t, p, q) => {
      const h = this.toit.lire(phi, {});
      const z = h.z * (1 - t);
      const e = 0.01;
      const lire = (x, zz) => this.dessusToit(x, zz, Math.max(h.z, 0.02));
      p.set(h.x, lire(h.x, z), z);
      q.set((lire(h.x - e, z) - lire(h.x + e, z)) / (2 * e), 1, h.z > 0.05 ? (lire(h.x, Math.max(0, z - e)) - lire(h.x, z + e)) / (2 * e) : 0).normalize();
    }, phis, rangs);
    return g.geometrie();
  }

  /** Du bas de caisse au milieu du toit, en quatre bandes : de quoi projeter une ombre. */
  silhouette() {
    const { sol } = this.m;
    return new Maille().nappe((phi, rang, p, q) => {
      if (rang < 2) this.point(phi, rang ? this.haut(this.plan.lire(phi, cp).x) : sol, p, Boolean(rang));
      else this.vitrage(phi, Math.min(1, rang - 2), p);
      if (rang === 4) p.z = 0;
      q.set(0, 1, 0);
    }, suite(0, Math.PI, 14), [0, 1, 2, 3, 4]).geometrie();
  }

  /**
   * La serre, triée par matière. decoupe : [{ de, a, quoi }] le long de phi ; une case « vitre » n'est du verre
   * qu'entre les hauteurs t données, avec un joint noir autour. Renvoie { verre, joint, tole }.
   */
  serre(n) {
    const { vitres, hauteurs: [t0, t1] } = this.m.serre;
    const sorties = { verre: new Maille(), joint: new Maille(), tole: new Maille() };
    const pas = [0.5, 0.3, 0.17][n];
    const e = 0.022;
    // Les mêmes hauteurs partout : aucun jour entre deux morceaux.
    const milieux = [[], [0.5], [0.3, 0.6]][n];
    const rangs = [0, t0, ...milieux, t1, t1 + 0.03, 1];
    const entreT = (a, b) => rangs.filter((t) => t >= a - 1e-6 && t <= b + 1e-6);
    let debut = 0;
    const tole = (de, a) => {
      if (a - de < 1e-9) return;
      this.#pan(sorties.tole, suite(de, a, Math.max(1, Math.ceil((a - de) / pas))), rangs);
    };
    for (const { de, a, montant = false } of vitres) {
      const [d, f] = [this.#phiVitre(de), this.#phiVitre(a)];
      tole(debut, d);
      debut = f;
      if (montant) {
        this.#pan(sorties.joint, suite(d, f, 1), entreT(0, t1 + 0.03));
        this.#pan(sorties.tole, suite(d, f, 1), entreT(t1 + 0.03, 1));
        continue;
      }
      const bord = Math.min(e, (f - d) * 0.2);
      const us = suite(d + (d > 0 ? bord : 0), f - (f < Math.PI ? bord : 0), Math.max(2, Math.ceil((f - d) / pas)));
      const vs = entreT(t0, t1);
      const tous = [...(d > 0 ? [d] : []), ...us, ...(f < Math.PI ? [f] : [])];
      this.#pan(sorties.verre, us, vs);
      this.#pan(sorties.joint, tous, [0, t0]);
      this.#pan(sorties.joint, tous, [t1, t1 + 0.03]);
      this.#pan(sorties.tole, tous, [t1 + 0.03, 1]);
      if (d > 0) this.#pan(sorties.joint, [d, d + bord], vs);
      if (f < Math.PI) this.#pan(sorties.joint, [f - bord, f], vs);
    }
    tole(debut, Math.PI);
    return Object.fromEntries(Object.entries(sorties).map(([k, g]) => [k, g.geometrie()]));
  }

  /** Une vitre se repère par l'abscisse de sa base, ou par « avant » et « arriere » au milieu. */
  #phiVitre(x) {
    return x === 'avant' ? 0 : x === 'arriere' ? Math.PI : Array.isArray(x) ? this.bas.phiDeZ(x[0], x[1] === 'avant') : this.bas.phiDeX(x);
  }

  #pan(g, us, vs) {
    g.nappe((phi, t, p, q) => {
      this.normaleVitrage(phi, t, q);
      this.vitrage(phi, t, p);
    }, us, vs);
  }

  /* Pièces rapportées, collées sur la forme */

  /**
   * Bande bombée posée sur la ceinture, de phi0 à phi1, entre deux courbes de hauteur [y, …] régulières.
   * ecart : épaisseur au milieu. Elle suit la caisse, même dans les coins. centre : elle part du milieu de la
   * voiture et rejoint son reflet sans bord.
   */
  bande(phi0, phi1, yBas, yHaut, { ecart = 0.006, pose = 0.002, nu = 8, nv = 3, miroir = true, coins = 0.25, centre = false } = {}) {
    const g = new Maille();
    const bas = courbeDe(yBas.map((y, i) => [i / (yBas.length - 1), y]));
    const haut = courbeDe(yHaut.map((y, i) => [i / (yHaut.length - 1), y]));
    const lire = (u, v, p) => {
      const phi = mixer(phi0, phi1, u);
      // Les bouts s'arrondissent.
      const b = centre ? (phi0 < phi1 ? 1 - u : u) : Math.min(u, 1 - u);
      const r = coins > 0 && b < coins ? Math.sqrt(1 - (1 - b / coins) ** 2) : 1;
      const [y0, y1] = [bas(u), haut(u)];
      const y = mixer(mixer((y0 + y1) / 2, y0, r), mixer((y0 + y1) / 2, y1, r), v);
      const n = new Vector3();
      this.normale(phi, y, n);
      this.point(phi, y, p);
      return p.addScaledVector(n, pose + ecart * (1 - Math.abs(2 * v - 1) ** 4) * (1 - (centre ? 1 - b : Math.abs(2 * u - 1)) ** 6));
    };
    const us = suite(0, 1, nu).map((u) => (coins > 0 ? 0.5 - Math.cos(u * Math.PI) / 2 : u));
    g.nappe((u, v, p, q) => {
      normaleDe(lire, u, v, [0, 1], [0, 1], q, 0.02, 0.05);
      // Là où la bande se pince en pointe, elle prend la normale de la caisse. Sans normale, tous les reflets du jeu noircissent.
      if (q.lengthSq() < 0.5) this.normale(mixer(phi0, phi1, u), (bas(u) + haut(u)) / 2, q);
      lire(u, v, p);
      // Sens de la caisse : la bande regarde dehors.
      const b = this.plan.lire(mixer(phi0, phi1, u), {});
      if (q.x * b.nx + q.z * b.nz < 0) q.negate();
    }, us, suite(0, 1, nv), { miroir });
    return g.geometrie();
  }

  /** Trait fin le long de points [x, y] du flanc : joints de portes, moulures. tour : les points sont [phi, y]. */
  trait(points, large, { pas = 0.05, pose = 0.0034, miroir = true, tour = false } = {}) {
    const g = new Maille();
    const suivi = [];
    points.forEach(([x, y], i) => {
      if (!i) {
        suivi.push([x, y]);
        return;
      }
      const [px, py] = points[i - 1];
      const n = Math.max(1, Math.ceil(Math.hypot((x - px) * (tour ? 1.4 : 1), y - py) / pas));
      for (let k = 1; k <= n; k += 1) suivi.push([mixer(px, x, k / n), mixer(py, y, k / n)]);
    });
    g.nappe((i, v, p, q) => {
      const [x, y] = suivi[i];
      const [a, b] = [suivi[Math.max(0, i - 1)], suivi[Math.min(suivi.length - 1, i + 1)]];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [tx, ty] = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      const [ex, ey] = [x - ty * v * large * (tour ? 0.8 : 1), y + tx * v * large];
      const phi = tour ? ex : this.plan.phiDeX(ex);
      this.normale(phi, ey, q);
      this.point(phi, ey, p).addScaledVector(q, pose);
    }, suivi.map((_, i) => i), [-0.5, 0.5], { miroir });
    return g.geometrie();
  }

  /** Trait fin sur la serre, le long de points [phi, t]. */
  traitVitre(points, large, { pose = 0.0014, miroir = true, pas = 0.12 } = {}) {
    const g = new Maille();
    const suivi = [];
    points.forEach(([phi, t], i) => {
      const [a, b] = points[i - 1] ?? [phi, t];
      const m = i ? Math.max(1, Math.ceil(Math.hypot(phi - a, t - b) / pas)) : 1;
      for (let k = i ? 1 : 0; k <= (i ? m : 0); k += 1) suivi.push([mixer(a, phi, k / m), mixer(b, t, k / m)]);
    });
    const centres = suivi.map(([phi, t]) => this.repereVitre(phi, t, pose));
    g.nappe((i, v, p, q) => {
      const { p: o, n } = centres[i];
      const [a, b] = [centres[Math.max(0, i - 1)].p, centres[Math.min(suivi.length - 1, i + 1)].p];
      const cote = new Vector3().subVectors(b, a).cross(n).normalize();
      p.copy(o).addScaledVector(cote, v * large);
      q.copy(n);
    }, suivi.map((_, i) => i), [-0.5, 0.5], { miroir });
    return g.geometrie();
  }

  /** Point de la ceinture et sa normale, pour y fixer un objet. */
  repere(phi, y, ecart = 0) {
    const n = this.normale(phi, y, new Vector3());
    return { p: this.point(phi, y, new Vector3()).addScaledVector(n, ecart), n };
  }

  /** Pareil sur la serre. */
  repereVitre(phi, t, ecart = 0) {
    const n = this.normaleVitrage(phi, t, new Vector3());
    return { p: this.vitrage(phi, t, new Vector3()).addScaledVector(n, ecart), n };
  }

  /** Paroi intérieure de l'habitacle, de la ceinture au plancher. */
  cuve(n, plancher) {
    const g = new Maille();
    g.nappe((phi, t, p, q) => {
      const b = this.bas.lire(phi, {});
      p.set(b.x - b.nx * 0.03, mixer(this.pont(b.x, b.z) + 0.005, plancher, t), b.z - b.nz * 0.03);
      q.set(-b.nx, 0.15, -b.nz).normalize();
    }, suite(0, Math.PI, [8, 12, 24][n]), [0, 1]);
    g.nappe((phi, t, p, q) => {
      const b = this.bas.lire(phi, {});
      p.set(b.x - b.nx * 0.03, plancher, (b.z - b.nz * 0.03) * (1 - t));
      q.set(0, 1, 0);
    }, suite(0, Math.PI, [8, 12, 24][n]), [0, 1]);
    return g.geometrie();
  }
}
