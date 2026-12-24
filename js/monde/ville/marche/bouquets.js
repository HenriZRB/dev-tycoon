import { Fournee } from '../fournee.js';
import { fin } from '../commun.js';
import { bouquet, touffe } from './fleurs.js';
import { brin } from './formes.js';

/**
 * Les quatre bouquets qu'on achète, chacun dans son vase : à l'étal en version légère, chez soi en version fine.
 * « c » est un constructeur, celui de la ville ou celui d'un objet ; tout se pose sur y = 0, au milieu du repère.
 */

export const BOUQUETS = {
  tulipes: {
    fleurs: { genre: 'tulipe', teintes: ['#e8375a', '#f2789a', '#f7a9bd', '#fbe9e4'], n: 13, h: 0.35, r: 0.105, col: 0.19, serre: 0.028, tombe: 0.45, feuilles: 9, feuillage: { long: 0.15, large: 0.034 }, graine: 4, k: 1.06, masse: { gorge: 0.036 } },
    vase(c, s) {
      c.tour('laque', 0, 0, 0, [[0, 0], [0.044, 0], [0.05, 0.006], [0.066, 0.06], [0.064, 0.115], [0.044, 0.165], [0.042, 0.18], [0.051, 0.2], [0.047, 0.2], [0.038, 0.18], [0, 0.172]], { teinte: '#cfe0e6', segments: s });
      for (const [r, y] of [[0.0672, 0.07], [0.0662, 0.1]]) c.tour('laque', 0, y, 0, [[r, 0], [r + 0.0012, 0.002], [r, 0.005]], { teinte: '#3f6f8f', segments: s });
    },
  },
  roses: {
    fleurs: { genre: 'rose', teintes: ['#c81f38', '#d8324a', '#e8657a', '#f7d9cf'], n: 13, h: 0.375, r: 0.1, col: 0.215, serre: 0.024, tombe: 0.55, feuilles: 9, feuillage: { long: 0.085, large: 0.042 }, graine: 7, k: 1.12, garnir: 6, masse: { gorge: 0.044 } },
    vase(c, s) {
      c.tour('laque', 0, 0, 0, [[0, 0], [0.05, 0], [0.054, 0.006], [0.04, 0.05], [0.038, 0.1], [0.05, 0.175], [0.058, 0.22], [0.054, 0.22], [0.046, 0.18], [0, 0.17]], { teinte: '#f3ece0', segments: s });
      // Un ruban noué au col
      c.tour('laque', 0, 0.102, 0, [[0.0395, 0], [0.0412, 0.004], [0.0425, 0.014], [0.0412, 0.018]], { teinte: '#b8485c', segments: s });
      for (const d of [-1, 1]) c.forme('laque', brin([[0, 0.111, 0.041], [d * 0.022, 0.123, 0.047], [d * 0.03, 0.108, 0.047], [0, 0.11, 0.043], [d * 0.014, 0.07, 0.05]], [0.0035, 0.006, 0.005, 0.003, 0.0045], 4), 0, 0, 0, { teinte: '#b8485c', uvMonde: false });
    },
  },
  tournesols: {
    fleurs: { genre: 'tournesol', n: 7, h: 0.425, r: 0.125, col: 0.21, serre: 0.03, tombe: 0.5, feuilles: 8, feuillage: { long: 0.12, large: 0.075 }, graine: 5, k: 1.02, masse: { gorge: 0.044 } },
    vase(c, s) {
      // Pichet émaillé, au bord bleu
      c.tour('laque', 0, 0, 0, [[0, 0], [0.062, 0], [0.066, 0.006], [0.063, 0.09], [0.05, 0.155], [0.053, 0.195], [0.046, 0.195], [0, 0.15]], { teinte: '#f6f0de', segments: s });
      for (const [r, y] of [[0.0535, 0.191], [0.0665, 0.004]]) c.tour('laque', 0, y, 0, [[r - 0.004, 0], [r + 0.0012, 0.001], [r + 0.0012, 0.006], [r - 0.004, 0.008]], { teinte: '#2f5f8f', segments: s });
      c.forme('laque', brin([[0.05, 0.17, 0], [0.085, 0.172, 0], [0.103, 0.14, 0], [0.095, 0.095, 0], [0.063, 0.075, 0]], 0.0062, s > 20 ? 8 : 5), 0, 0, 0, { teinte: '#2f5f8f', uvMonde: false });
    },
  },
  lavande: {
    fleurs: { genre: 'lavande', n: 34, h: 0.345, r: 0.095, col: 0.105, serre: 0.05, feuilles: 0, graine: 2 },
    vase(c, s) {
      c.tour('mat', 0, 0, 0, [[0, 0], [0.05, 0], [0.062, 0.088], [0.069, 0.088], [0.071, 0.116], [0.063, 0.117], [0.058, 0.1], [0, 0.098]], { teinte: '#c8703f', segments: s });
      c.cylindre('mat', 0, 0.096, 0, 0.058, 0.004, { teinte: '#3a2a20', segments: s, ...fin });
    },
  },
};

export const poserVase = (c, nom, precis = false) => BOUQUETS[nom].vase(c, precis ? 36 : 11);

/** Les fleurs seules. precis : tiges, pétales et feuilles complets. */
export function poserFleurs(c, nom, precis = false) {
  const { fleurs } = BOUQUETS[nom];
  const n = precis ? fleurs.n : Math.ceil(fleurs.n * (nom === 'lavande' ? 0.62 : 0.85));
  c.forme('feuille', bouquet(new Fournee(), { ...fleurs, n, fin: precis, garnir: precis ? fleurs.garnir : 0 }).finir(), 0, 0, 0, { uvMonde: false, couleurs: true });
}

const SEAU = { n: 11, h: 0.43, r: 0.15, col: 0.23, serre: 0.07, tombe: 0.6, feuilles: 13, feuillage: { long: 0.16, large: 0.062 }, k: 1.4, masse: { gorge: 0.1, haut: 0.365 } };
/** Pose dans un seau une gerbe : que des têtes et des feuilles, les tiges se devinent. Pour l'ombre, la touffe suffit. */
export function poserGerbe(c, u, y, v, genre, teintes, graine, o = {}) {
  const reglages = { ...SEAU, ...o };
  c.forme('feuille', bouquet(new Fournee(), { genre, teintes, graine, ...reglages }).finir(), u, y, v, { uvMonde: false, couleurs: true, silhouette: touffe(reglages, reglages.masse, graine) });
}
