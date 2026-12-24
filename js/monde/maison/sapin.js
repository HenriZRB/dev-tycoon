import { BufferGeometry, Color, ConeGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, SphereGeometry, Vector2 } from '../../lib/three.js';
import { atelier, biseau, finir } from '../pieces/atelier.js';
import { DEMI, hasard, lueur, TAU } from './outils.js';

/** Le sapin de Noël : le grand de la place (voir ville/noel.js) et le petit, à poser chez soi. */

const VERTS = ['#2b4a2c', '#365a34', '#44693c', '#2f5038'];
const BOULES = ['#c4312c', '#d9a93a', '#e9e4da', '#2f6f9c', '#c4312c', '#d9a93a'];

/**
 * Tronc, branches et boules, posés en (0, 0, 0). etages, branches (en bas) et touffes (de rameaux) règlent la finesse, ampleur la taille des rameaux.
 * Renvoie où accrocher les ampoules : une spirale au bord des branches.
 */
export function sapin(c, { hauteur, rayon, etages, branches, touffes, boules, graine = 7, pied = 0.1, ampleur = 1 }) {
  const r = hasard(graine);
  const bas = hauteur * pied;
  const cime = hauteur - bas;
  const large = (t) => rayon * (1 - t) ** 0.86 + 0.02 * rayon;
  c.cylindre('bois', 0, 0, 0, rayon * 0.075, hauteur * 0.9, { haut: rayon * 0.02, teinte: '#6b4a30', solide: false, segments: 10 });
  c.forme('feuille', new ConeGeometry(rayon * 0.46, cime * 0.9, 14, 12, true), 0, bas + cime * 0.45, 0, { teinte: '#1d3320', uvMonde: false });
  const [positions, normales, couleurs, uv, indices] = [[], [], [], [], []];
  const teinte = new Color();
  /** Un rameau : une carte peinte d'aiguilles, un peu penchée d'un côté ou de l'autre. */
  const rameau = (x, y, z, dx, dy, dz, l, clair) => {
    const h = Math.hypot(dx, dz) || 1;
    const [cx, cz] = [-dz / h, dx / h];
    const w = l * 0.34;
    const roulis = (r() - 0.5) * 0.8;
    const base = positions.length / 3;
    for (const [a, b] of [[0, -1], [1, -1], [1, 1], [0, 1]]) {
      positions.push(x + dx * l * a + cx * w * b, y + dy * l * a + roulis * w * b, z + dz * l * a + cz * w * b);
      normales.push(cx * b * 0.3 + (dx / h) * 0.4, 0.8, cz * b * 0.3 + (dz / h) * 0.4);
      const v = clair * (0.62 + 0.5 * a);
      couleurs.push(teinte.r * v, teinte.g * v, teinte.b * v);
      uv.push(a, b * 0.5 + 0.5);
    }
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  };
  for (let i = 0; i < etages; i += 1) {
    const t = (i + 0.35) / etages;
    const n = Math.max(5, Math.round(branches * (1 - t) ** 0.7));
    const R = large(t);
    for (let j = 0; j < n; j += 1) {
      const a = (j / n) * TAU + i * 2.4 + (r() - 0.5) * 0.25;
      const y0 = bas + cime * t + (r() - 0.5) * (cime / etages) * 0.5;
      const long = R * (0.9 + r() * 0.2);
      const [ca, sa] = [Math.cos(a), Math.sin(a)];
      teinte.set(VERTS[Math.floor(r() * VERTS.length)]);
      const k = Math.max(2, Math.round(touffes * (0.35 + 0.65 * (1 - t))));
      for (let m = 0; m < k; m += 1) {
        const s = 0.18 + (0.82 * (m + 0.5)) / k;
        const [x, y, z] = [ca * long * s, y0 - long * 0.3 * s ** 1.25, sa * long * s];
        const l = (0.27 + 0.16 * (1 - s)) * rayon * (0.5 + 0.5 * (1 - t)) * ampleur;
        for (const c1 of m === k - 1 ? [-0.6, 0, 0.6] : [-0.8, 0.8]) rameau(x, y, z, Math.cos(a + c1), -0.26 + r() * 0.2, Math.sin(a + c1), l, 0.9 + 0.62 * s + r() * 0.2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  c.forme('aiguilles', g, 0, 0, 0, { uvMonde: false, couleurs: true });

  const bord = (t, a, marge = 1) => {
    const R = large(t) * marge;
    return [Math.cos(a) * R, bas + cime * t - R * 0.29, Math.sin(a) * R];
  };
  for (let i = 0; i < boules; i += 1) {
    const t = ((i + 0.5) / boules) ** 1.25 * 0.86;
    const [x, y, z] = bord(t, i * 2.39996, 0.94);
    const d = rayon * (0.05 + 0.02 * r()) * (1 - t * 0.35);
    c.forme('laque', new SphereGeometry(d, 12, 8), x, y - d * 1.15, z, { teinte: BOULES[i % BOULES.length] });
    c.forme('metal', biseau(d * 0.5, d * 0.32, d * 0.5, d * 0.08), x, y - d * 0.1, z, { teinte: '#d8b56a' });
  }
  // L'étoile
  const etoile = new Shape(Array.from({ length: 10 }, (_, i) => {
    const [a, d] = [(i / 10) * TAU + Math.PI / 2, (i % 2 ? 0.42 : 1) * rayon * 0.17];
    return new Vector2(Math.cos(a) * d, Math.sin(a) * d);
  }));
  // Deux étoiles croisées : on la reconnaît de tous les côtés.
  const e = rayon * 0.022;
  for (const ry of [0, DEMI]) {
    const forme = new ExtrudeGeometry(etoile, { depth: e, bevelEnabled: true, bevelSize: e * 0.6, bevelThickness: e, bevelSegments: 1 });
    c.forme('lumineux', forme.translate(0, 0, -e / 2), 0, hauteur + rayon * 0.05, 0, { teinte: ry ? '#ffcb58' : '#ffdc84', uvMonde: false, ry });
  }
  return (n, tours) => Array.from({ length: n }, (_, i) => bord(((i + 0.5) / n) ** 1.2 * 0.92, (i / n) * TAU * tours + 0.6, 1.0));
}

/** Celui qu'on pose chez soi, dans son pot. */
export function petitSapin() {
  const c = atelier();
  c.tour('peint', 0, 0, 0, [[0, 0], [0.15, 0], [0.19, 0.2], [0.2, 0.22], [0.2, 0.245], [0.175, 0.245], [0.17, 0.21], [0, 0.21]], { teinte: '#b5362f', segments: 26 });
  c.tour('mat', 0, 0.2, 0, [[0.172, 0], [0.1, 0.03], [0, 0.035]].reverse(), { teinte: '#4a3527', segments: 20 });
  c.tour('metal', 0, 0.13, 0, [[0.176, 0], [0.181, 0.012], [0.18, 0.024]], { teinte: '#d8b56a', segments: 26 });
  const lampes = sapin(c, { hauteur: 1.22, rayon: 0.4, etages: 16, branches: 17, touffes: 5, boules: 22, pied: 0.2, ampleur: 1.2 })(44, 6.5);
  const teintes = ['#ffd9a0', '#ff6a5a', '#ffd9a0', '#6ab8ff', '#ffd9a0', '#7be07a'];
  lampes.forEach(([x, y, z], i) => c.forme('lumineux', new SphereGeometry(0.0085, 6, 5), x, y, z, { teinte: teintes[i % teintes.length], uvMonde: false }));
  lueur(c, 0, 0.006, 0, 1.6, 1.6, '#ffc27a', 0.3, { rx: -DEMI });
  return finir(c);
}
