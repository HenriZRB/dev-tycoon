import { BoxGeometry, TorusGeometry } from '../../../lib/three.js';
import { mixer, surface } from '../../surfaces.js';
import { fin } from '../commun.js';
import { brin, TAU } from './formes.js';
import { imprimesMarche } from './imprimes.js';

/** Ce qui fait un étal : la toile, les poteaux, les tréteaux, les cageots, les ardoises et les ampoules. */

/** Finesse de la lumière cuite sur les étals. */
export const MAILLE = 0.8;
export const BOIS = '#b98a55';
export const BOIS_CLAIR = '#d6b27c';

/**
 * On ne traverse pas, et on ne grimpe pas non plus : d'un cageot, on retomberait coincé contre l'étal. Le jour laissé à
 * hauteur des yeux permet de dégager un joueur dont la partie reprend au milieu du marché (voir Joueur.degager).
 */
export function bloquer(c, x, z, l, p) {
  c.mur(x, 0, z, l, 1.8, p);
  c.mur(x, 2, z, l, 1.2, p);
}

/** Tube fin dans une matière du décor. */
export const tige = (c, matiere, points, rayon, teinte, cotes = 5) => c.forme(matiere, brin(points, rayon, cotes), 0, 0, 0, { teinte, uvMonde: false });

/** Imprimé du marché, face vers le client. */
export const coller = (c, cle, taille, x, y, z, o = {}) => c.forme('imprimeMarche', imprimesMarche().plan(cle, taille), x, y, z, { uvMonde: false, ...o });

/**
 * Toile rayée tendue de « haut » (derrière, en z = de) à « bas » (devant, en z = a). Elle se creuse un peu entre ses barres,
 * et son lambrequin festonné pend tout autour. raies : nombre de bandes, de deux couleurs tour à tour.
 */
export function toile(c, { l, de, a, haut, bas, raies = 13, teintes, creux = 0.045, pend = 0.2 }) {
  const pas = l / raies;
  // Des rangs juste assez serrés pour que la maille de la lumière n'ait rien à recouper
  const n = Math.ceil((a - de) / 0.7);
  const rangs = Array.from({ length: n + 1 }, (_, i) => i / n);
  const y = (t) => mixer(haut, bas, t) - creux * Math.sin(Math.PI * Math.min(1, t * 2) * (t < 0.5 ? 1 : 0)) - creux * Math.sin(Math.PI * Math.max(0, t * 2 - 1));
  for (let i = 0; i < raies; i += 1) {
    const teinte = teintes[i % 2];
    const x0 = -l / 2 + pas * i;
    c.forme('voilage', surface((u, v, s) => s.set(x0 + u * pas, y(v), mixer(de, a, v)), 1, 1, { ferme: false, envers: true, rangs }), 0, 0, 0, { teinte, uvMonde: false });
    // Un feston par bande, devant et derrière
    for (const [z, h] of [[a, bas], [de, haut]]) c.forme('voilage', surface((u, v, s) => {
      const k = Math.sin(u * Math.PI);
      return s.set(x0 + u * pas, h - v * (pend * 0.62 + pend * 0.38 * k ** 0.6), z + (z === a ? 0.012 : -0.012) * v * (1 + 0.6 * Math.sin(i * 2.3)));
    }, z === a ? 6 : 3, 1, { ferme: false, envers: true, rangs: [0, 1] }), 0, 0, 0, { teinte, uvMonde: false });
  }
  // Les côtés, en plus grandes bandes
  const cotes = 6;
  for (const s of [-1, 1]) for (let i = 0; i < cotes; i += 1) {
    c.forme('voilage', surface((u, v, q) => {
      const t = (i + u) / cotes;
      return q.set(s * (l / 2 + 0.008 * v), y(t) - v * (pend * 0.6 + pend * 0.4 * Math.sin(u * Math.PI) ** 0.6), mixer(de, a, t));
    }, 4, 1, { ferme: false, rangs: [0, 1] }), 0, 0, 0, { teinte: teintes[i % 2], uvMonde: false });
  }
}

/** Charpente d'une tonnelle : quatre poteaux, leurs traverses et des goussets. */
export function charpente(c, { l, de, a, haut, bas, teinte = BOIS, e = 0.055, matiere = 'bois', gousset = true }) {
  const x = l / 2;
  for (const s of [-1, 1]) {
    for (const [z, h] of [[a, bas], [de, haut]]) {
      c.boite(matiere, s * x, 0, z, e, h, e, { teinte, ...fin });
      c.boite('metalSombre', s * x, 0, z, e + 0.05, 0.012, e + 0.05, { teinte: '#33383d', ...fin });
      c.mur(s * x, 0, z, e + 0.02, 2.2, e + 0.02);
      if (gousset) c.boite(matiere, s * (x - 0.135), h - 0.355, z, 0.035, 0.38, 0.03, { teinte, ...fin, rz: s * 0.78 });
    }
    // Rampants
    const long = Math.hypot(a - de, haut - bas);
    c.boite(matiere, s * x, (haut + bas) / 2 - e / 2, (a + de) / 2, e * 0.8, e * 0.8, long, { teinte, ...fin, rx: Math.atan2(haut - bas, a - de) });
  }
  for (const [z, h] of [[a, bas], [de, haut], [(a + de) / 2, (haut + bas) / 2]]) c.boite(matiere, 0, h - e * 0.75, z, l, e * 0.75, e * 0.7, { teinte, ...fin });
}

/** Guirlande d'ampoules entre deux points, qui pend un peu : la lumière de l'étal, la nuit. */
export function guirlande(c, de, a, n, { creux = 0.12, teinte = '#ffd59a', r = 0.028 } = {}) {
  const point = (t) => [0, 1, 2].map((k) => mixer(de[k], a[k], t) - (k === 1 ? creux * Math.sin(Math.PI * t) : 0));
  tige(c, 'mat', Array.from({ length: n + 1 }, (_, i) => point(i / n)), 0.005, '#22262a', 3);
  for (let i = 0; i < n; i += 1) {
    const [x, y, z] = point((i + 0.5) / n);
    c.cylindre('mat', x, y - 0.045, z, 0.013, 0.045, { teinte: '#22262a', segments: 4, ...fin });
    c.tour('enseigne', x, y - 0.1, z, [[0, 0], [r * 0.85, r * 0.5], [r, r * 1.2], [r * 0.4, r * 2]], { teinte, segments: 5 });
  }
}

/** Tréteau de bois : deux chevalets en A sous un plateau à hauteur h. p : profondeur. */
export function treteau(c, x, z, h, p, teinte = BOIS) {
  c.boite('bois', x, h - 0.06, z, 0.07, 0.06, p, { teinte, ...fin });
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    c.boite('bois', x + t * 0.09, 0, z + s * (p / 2 - 0.1), 0.04, h - 0.05, 0.05, { teinte, ...fin, rz: t * 0.2 });
  }
  for (const t of [-1, 1]) c.boite('bois', x + t * 0.13, h * 0.32, z, 0.025, 0.045, p - 0.12, { teinte, ...fin });
}

const planche = (c, matiere, x, y, z, l, h, p, teinte) => c.forme(matiere, new BoxGeometry(l, h, p), x, y + h / 2, z, { teinte });

/** Cageot ouvert, posé en y = 0 au milieu du repère. lit : couleur du fond, sous la marchandise, et sa hauteur. dos : son côté caché, à l'étal, est inutile. */
export function cageot(c, { l = 0.6, p = 0.42, h = 0.135, teinte = BOIS_CLAIR, lit = null, plein = 0.05, dos = true } = {}) {
  for (const s of [-1, 1]) {
    if (s > 0 || dos) for (const [y, haut] of [[0.012, 0.048], [h - 0.058, 0.05]]) planche(c, 'bois', 0, y, s * (p / 2 - 0.004), l, haut, 0.008, teinte);
    planche(c, 'bois', s * (l / 2 - 0.006), 0.012, 0, 0.012, h - 0.02, p - 0.016, teinte);
    for (const t of [-1, 1]) planche(c, 'bois', s * (l / 2 - 0.024), 0, t * (p / 2 - 0.02), 0.024, h + 0.012, 0.024, teinte);
  }
  planche(c, lit ? 'mat' : 'bois', 0, 0.006, 0, l - 0.02, lit ? plein : 0.008, p - 0.016, lit ?? teinte);
}

/** Ardoise dans son cadre de bois. taille : { l } ou { h }. Face vers le client, le bas en y. */
export function ardoise(c, cle, l, x, y, z, { rx = 0, ry = 0, teinte = '#8a5f36' } = {}) {
  const h = l / imprimesMarche().rect(cle).ratio;
  c.dansRepere({ x, y, z, rx, ry }, () => {
    planche(c, 'bois', 0, 0, 0, l + 0.026, h + 0.026, 0.012, teinte);
    coller(c, cle, { l }, 0, h / 2 + 0.013, 0.0066);
  });
}

/** Crochet en S pendu à une barre ; renvoie la hauteur de son bas. */
export function crochet(c, x, y, z, h = 0.09) {
  tige(c, 'metal', [[x, y - 0.012, z - 0.014], [x, y + 0.012, z - 0.004], [x, y + 0.006, z + 0.012], [x, y - h * 0.5, z], [x, y - h + 0.01, z - 0.008], [x, y - h, z + 0.004], [x, y - h + 0.02, z + 0.014]], 0.0028, '#c4c9ce', 4);
  return y - h;
}

/** Jupe de toile plissée qui cache les tréteaux, de y = h jusqu'au sol, entre deux points [x, z]. */
export function jupe(c, [xa, za], [xb, zb], h, teinte, { plis = 9, bas = 0.03, matiere = 'tissu' } = {}) {
  const long = Math.hypot(xb - xa, zb - za);
  const [dx, dz] = [(xb - xa) / long, (zb - za) / long];
  c.forme(matiere, surface((u, v, s) => {
    const d = u * long;
    const pli = 0.016 * Math.sin((d / long) * plis * TAU) * (0.25 + 0.75 * (1 - v));
    return s.set(xa + dx * d + dz * pli, mixer(bas + 0.012 * Math.sin(u * 23), h, v), za + dz * d - dx * pli);
  }, plis * 4, 1, { ferme: false, rangs: [0, 1] }), 0, 0, 0, { teinte });
}

/** Seau de zinc évasé, son jonc et son anse. L'eau est cachée par les fleurs. */
export function seau(c, x, z, { y = 0, r = 0.115, h = 0.26, teinte = '#b4bcc2' } = {}) {
  c.tour('metal', x, y, z, [[r * 0.72, 0], [r * 0.9, h * 0.55], [r * 0.87, h * 0.59], [r * 1.05, h - 0.004], [r * 0.95, h - 0.004]], { teinte, segments: 12 });
  tige(c, 'metalSombre', Array.from({ length: 6 }, (_, i) => {
    const a = (i / 5) * Math.PI;
    return [x + Math.cos(a) * r * 1.04, y + h - 0.02 - Math.sin(a) * h * 0.32, z + Math.sin(a) * r * 1.02];
  }), 0.0034, '#5b646b', 3);
}

/** Enseigne peinte, dressée sur le bord avant de la toile : on la lit du bout de la rue. */
export function fronton(c, cle, { l = 1.9, y, z, teinte }) {
  c.boite('peint', 0, y, z, l, 0.3, 0.03, { teinte, ...fin });
  c.boite('peint', 0, y + 0.3, z, l + 0.06, 0.03, 0.05, { teinte: '#f0e6d0', ...fin });
  c.boite('peint', 0, y - 0.02, z, l + 0.06, 0.025, 0.05, { teinte: '#f0e6d0', ...fin });
  for (const s of [-1, 1]) coller(c, `enseigne-${cle}`, { h: 0.2 }, 0, y + 0.152, z + s * 0.0162, { ry: s > 0 ? 0 : Math.PI });
}

/** Roue de charrette : jante cerclée de fer, moyeu, rayons. Dans le plan (x, y), l'essieu sur z. */
export function roue(c, x, y, z, r, teinte, rayons = 12) {
  c.forme('peint', new TorusGeometry(r - 0.022, 0.021, 4, 20), x, y, z, { teinte });
  c.forme('metalSombre', new TorusGeometry(r, 0.009, 3, 20), x, y, z, { teinte: '#2b2f34' });
  c.cylindre('peint', x, y - 0.06, z, 0.05, 0.12, { teinte, segments: 10, rx: Math.PI / 2, ...fin });
  c.cylindre('metalSombre', x, y - 0.072, z, 0.026, 0.144, { teinte: '#2b2f34', segments: 8, rx: Math.PI / 2, ...fin });
  for (let i = 0; i < rayons; i += 1) {
    const a = (i / rayons) * TAU + 0.13;
    tige(c, 'peint', [[x + Math.cos(a) * 0.04, y + Math.sin(a) * 0.04, z], [x + Math.cos(a) * (r - 0.03), y + Math.sin(a) * (r - 0.03), z]], [0.016, 0.0105], teinte, 3);
  }
}
