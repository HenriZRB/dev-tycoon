import { Color } from '../../../lib/three.js';
import { avecFinesse, boule, entre, mixer, surface } from '../../surfaces.js';
import { bruit, Fournee, melange } from '../fournee.js';
import { fraise } from './fruits.js';
import { brin, dresser, poser, TAU } from './formes.js';

/**
 * Crêpes pliées en éventail dans leur papier. Couchée, la pointe vers +x, l'ouverture (qu'on mord) vers -x.
 * Un point se repère par a, d'un pli (-1) à l'autre (1), et t, de la pointe (0) au bord (1).
 */

const c2 = new Color();
const [POINTE, RAYON, DEMI] = [0.09, 0.168, 0.5];

/** Couleur d'une crêpe : dorée, avec sa dentelle brune. bord : 0 au milieu, 1 au bord. */
function dorer(x, z, bord, graine = 0) {
  const taches = 0.6 * bruit(x * 150 + graine, 3, z * 150) + 0.4 * bruit(x * 330, graine, z * 330 + 2);
  const c = melange('#fbdc90', '#e8ab55', 0.25 + 0.5 * bruit(x * 40, 1 + graine, z * 40));
  c.lerp(c2.set('#a85f22'), 0.85 * entre(taches, 0.56, 0.76));
  return c.lerp(c2.set('#8f4c1a'), 0.6 * entre(bord, 0.93, 1));
}

/** Demi-épaisseur du pliage à cet endroit. */
const demi = (a, t) => (0.0035 + 0.0075 * Math.sqrt(Math.max(0, 1 - a * a))) * (0.45 + 0.65 * t);
const en = (a, t, y) => [POINTE - Math.cos(a * DEMI) * RAYON * t, y + 0.0125, Math.sin(a * DEMI) * RAYON * t];
const onde = (a, t, k) => 0.0021 * Math.sin(a * 9 + k * 2.1) * t ** 5;
const dessus = (a, t, h = 0) => en(a, t, demi(a, t) + h);

/** Où s'arrête la crêpe : un bord ondulé, puis trois coups de dents en travers. */
const RESTES = [1, 0.79, 0.55, 0.32];
function bordDe(a, k, bouchees) {
  if (!bouchees) return 1 + 0.022 * Math.sin(a * 5 + k * 2.4) + 0.012 * Math.sin(a * 13 + k * 5);
  const dent = ((((a + 1) * 1.5) % 1) - 0.5) * 2;
  return RESTES[bouchees] - 0.07 * (1 - dent * dent) + 0.006 * Math.sin(k * 3 + a * 17);
}

const FOURRAGES = { sucre: '#f7dd8a', chocolat: '#3b1b0e', fraises: '#d3303a' };

function pliage(f, garniture, bouchees) {
  const couches = 5;
  for (let k = 0; k <= couches; k += 1) {
    const h = (k / couches) * 2 - 1;
    const dehors = Math.abs(h) === 1;
    const de = Math.max(0.02, RESTES[bouchees] - 0.24);
    for (const sens of [-1, 1]) {
      // Le dessus et le dessous se voient en entier, les couches du milieu seulement au bord.
      const entiere = h === sens;
      f.ajouter(surface((u, v, s) => {
        const a = (u - 0.5) * 2;
        const bord = bordDe(a, k, bouchees);
        const t = mixer(entiere ? 0.02 : Math.min(de, bord - 0.05), dehors ? bord : bord * (0.985 - 0.02 * (k % 2)), v);
        return s.set(...en(a, t, h * demi(a, t) + onde(a, t, k) + sens * 0.0005));
      }, entiere ? 40 : 26, entiere ? 26 : 4, { ferme: false, envers: sens > 0 }), (p, n, u, v) => {
        const c = dorer(p.x, p.z, bouchees ? 0 : v, k * 7);
        return entiere ? c : c.lerp(c2.set('#8a4c20'), 0.5 * (1 - v)).multiplyScalar(0.82 + 0.18 * v);
      });
    }
  }
  // Les deux plis, bien ronds, puis la tranche où l'on voit la garniture entre les couches
  for (const cote of [-1, 1]) f.ajouter(surface((u, v, s) => {
    const t = mixer(0.02, bordDe(cote * 0.999, 0, bouchees), v);
    const b = (u - 0.5) * Math.PI;
    const [x, y, z] = en(cote, t, Math.sin(b) * demi(cote, t));
    return s.set(x, y, z + cote * Math.cos(b) * demi(cote, t) * 0.8);
  }, 6, 18, { ferme: false, envers: cote < 0 }), (p, n, u, v) => dorer(p.x, p.z, v, 4).multiplyScalar(0.94));
  const fourrage = new Color(FOURRAGES[garniture]);
  f.ajouter(surface((u, v, s) => {
    const a = (u - 0.5) * 1.99;
    const t = bordDe(a, 2, bouchees) - 0.016;
    return s.set(...en(a, t, mixer(-1, 1, v) * demi(a, t)));
  }, 40, 15, { ferme: false, envers: true }), (p, n, u, v) => {
    const c = melange('#f6d48c', '#d99c4a', bruit(p.z * 300, v * 9, 1));
    return c.lerp(fourrage, entre(Math.sin(v * 31), -0.1, 0.3));
  });
}

const GARNITURES = {
  /** Beurre fondu et gros grains de sucre. */
  sucre(f, reste, fin) {
    for (const [a, t, r] of [[-0.25, 0.86, 0.017], [0.35, 0.7, 0.013]]) if (t < reste - 0.1) f.ajouter(boule(0, 0, 0, r, 0.0016, r * 0.8, { cotes: fin ? 16 : 7, rangs: fin ? 5 : 3 }), '#ffe27a', poser(...dessus(a, t, 0.0004)));
    for (let i = 0; i < (fin ? 90 : 26); i += 1) {
      const a = 0.92 * Math.sin(i * 12.9898);
      const t = 0.45 + 0.54 * Math.sqrt(Math.abs(Math.sin(i * 78.233)));
      if (t < reste - 0.08) f.ajouter(boule(0, 0, 0, 0.0013, 0.0011, 0.0013, { cotes: 5, rangs: 2 }), '#ffffff', poser(...dessus(a, t, 0.0008), { ry: i, k: fin ? 1 : 1.6 }));
    }
  },
  /** Il déborde entre les couches, et zigzague sur le dessus. */
  chocolat(f, reste, fin) {
    const coulis = '#3b1b0e';
    const file = (nombre, point, rayon) => {
      const n = fin ? nombre : Math.round(nombre * 0.5);
      f.ajouter(brin(Array.from({ length: n }, (_, i) => point(i / (n - 1), i)), Array.from({ length: n }, (_, i) => rayon(i)), fin ? 6 : 3), coulis);
    };
    if (reste === 1) for (const h of [-0.45, 0.15, 0.7]) file(30, (v, i) => {
      const a = v * 1.7 - 0.85;
      return en(a, 0.985 + 0.014 * Math.sin(i * 1.7 + h * 9), h * demi(a, 1) + onde(a, 1, h * 5) - 0.0012 * Math.abs(Math.sin(i * 0.9)));
    }, (i) => 0.0024 + 0.0014 * Math.sin(i * 1.3 + h * 4));
    const haut = Math.min(0.97, reste - 0.09);
    if (haut > 0.5) file(54, (v) => dessus(0.72 * Math.sin(v * 21) * (1 - 0.3 * v), haut - v * (haut - 0.55), 0.0012), (i) => 0.0019 + 0.0006 * Math.sin(i * 0.8));
  },
  /** Chantilly en volutes, et de belles fraises qui dépassent. */
  fraises(f, reste, fin) {
    for (const [a, t, r] of [[-0.42, 0.98, 0.0165], [0.38, 0.99, 0.0175], [0, 0.9, 0.0155], [0.1, 0.66, 0.012]]) if (t <= reste - (reste < 1 ? 0.08 : 0)) f.ajouter(surface((u, v, s) => {
      const b = u * TAU + v * 5;
      const q = r * Math.cos(v * Math.PI * 0.5) ** 0.7 * (1 + 0.13 * Math.cos(u * TAU * 6));
      return s.set(Math.sin(b) * q, v * r * 1.35, Math.cos(b) * q);
    }, fin ? 30 : 9, fin ? 11 : 4), (p, n) => melange('#efe6da', '#ffffff', 0.5 + 0.5 * n.y), poser(...dessus(a, t, -0.003), { rz: 0.5 }));
    for (const [i, [a, t, tourne]] of [[-0.68, 0.93, 0.3], [-0.12, 1.0, 1.4], [0.24, 0.86, 2.2], [0.7, 0.94, 0.9], [-0.35, 0.66, 0.4]].entries()) {
      if (t > reste - (reste < 1 ? 0.08 : 0)) continue;
      const [x, y, z] = dessus(a, t, 0.0035);
      fraise({ fin, graine: i, k: fin ? 0.92 : 1 }, f, dresser(x - 0.012, y + 0.011, z, [0.75, 0.55, 0.35 * Math.sin(tourne * 3)], tourne));
    }
  },
};

/** Papier rayé qui tient la crêpe. haut : jusqu'où il monte ; on le baisse en mangeant. */
function papier(f, haut) {
  const rouge = new Color('#dc3d2c');
  for (const sens of [-1, 1]) for (const dedans of [false, true]) f.ajouter(surface((u, v, s) => {
    const a = (u - 0.5) * 2;
    const bord = haut * (1 + 0.07 * a * sens + 0.012 * Math.sin(a * 7));
    const w = dedans ? mixer(0.72, 1, v) : v;
    const [x, y, z] = en(a * 1.02, w * bord, sens * (demi(a, w * bord) + 0.0016 + 0.0022 * w * w - (dedans ? 0.0006 : 0)));
    return s.set(x + 0.004 * (1 - w), y, z * 1.03);
  }, dedans ? 14 : 56, dedans ? 2 : 5, { ferme: false, envers: sens > 0 !== dedans }), (p, n, u, v) => {
    if (dedans) return melange('#ece5d6', '#d9d0be', 0.5);
    return melange('#fdfaf3', '#f1ebde', bruit(p.x * 90, 1, p.z * 70)).lerp(rouge, 0.95 * entre(Math.sin(u * TAU * 7), 0.05, 0.35));
  });
}

/** Une crêpe dans son cornet, croquée « bouchees » fois. garniture : 'sucre', 'chocolat' ou 'fraises'. fin : celle qu'on tient. */
export function cornet(garniture, bouchees = 0, fin = true) {
  const f = new Fournee();
  avecFinesse(fin ? 1 : 0.3, () => {
    pliage(f, garniture, bouchees);
    papier(f, [0.64, 0.6, 0.42, 0.22][bouchees]);
  });
  GARNITURES[garniture](f, RESTES[bouchees], fin);
  return f.finir();
}

/** Crêpe pliée en quatre, sans papier, pour les assiettes et les piles. */
export function mouchoir({ r = 0.16, graine = 0 } = {}) {
  const f = new Fournee();
  for (let k = 0; k < 3; k += 1) f.ajouter(surface((u, v, s) => {
    const a = u * Math.PI * 0.5;
    const q = r * (1 - 0.03 * k) * v * (1 + 0.02 * Math.sin(a * 9 + k + graine));
    return s.set(Math.sin(a) * q, 0.004 + k * 0.0042 + 0.003 * Math.sin(v * 2.6) + 0.0018 * Math.sin(a * 11 + k * 2) * v ** 4, Math.cos(a) * q);
  }, 12, 6, { ferme: false, envers: true }), (p, n, u, v) => dorer(p.x, p.z, v, graine + k).multiplyScalar(0.8 + 0.1 * k));
  return f.finir();
}
