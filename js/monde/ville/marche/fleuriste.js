import { fin } from '../commun.js';
import { poserFleurs, poserGerbe, poserVase } from './bouquets.js';
import { ardoise, bloquer, charpente, fronton, guirlande, MAILLE, roue, seau, tige, toile } from './outils.js';
import { ETALS } from './plan.js';

/** La fleuriste : une charrette au milieu, où attendent les bouquets, et des seaux de zinc en gradins de chaque côté. */

const { l: L, de: DE, a: A, produits: EN_VENTE } = ETALS.fleuriste;
const [ROSE, CREME, VERT] = ['#cf6480', '#fbf2e6', '#2f6660'];
const PLATEAU = 0.86;

const ROUGE = ['#cf2237', '#e2304c'];
/** Seaux : [u, v, marche, fleurs, couleurs, réglages]. marche : 0 au sol, puis deux caisses. */
const SEAUX = [
  [-1.62, 0.72, 0, 'tulipe', ['#f5b423', '#ffd24a']], [-1.24, 0.74, 0, 'rose', ['#f0a3b5', '#f7c9d3'], { n: 10 }],
  [-1.66, 0.36, 1, 'pivoine', ['#e86a94', '#f29bb7'], { n: 9, k: 1.45 }], [-1.28, 0.37, 1, 'tulipe', ROUGE],
  [-1.62, 0.0, 2, 'tournesol', ['#ffc516'], { n: 6, h: 0.47 }], [-1.24, 0.0, 2, 'lavande', [''], { n: 24, r: 0.13, h: 0.5, col: 0.2, feuilles: 0, masse: { gorge: 0.1, haut: 0.32, clair: '#93ab7a' } }],
  [1.24, 0.74, 0, 'marguerite', ['#ffffff'], { n: 17, k: 1.6 }], [1.62, 0.72, 0, 'tulipe', ['#a86ac0', '#c99ad8']],
  [1.28, 0.37, 1, 'rose', ['#f7efe2', '#fbf6ee'], { n: 10 }], [1.66, 0.36, 1, 'tournesol', ['#ffc516'], { n: 6 }],
  [1.24, 0.0, 2, 'rose', ROUGE, { n: 10, h: 0.46 }], [1.62, 0.0, 2, 'tulipe', ['#f7f3ea', '#f08fb0'], { h: 0.46 }],
];
const HAUTEURS = [0, 0.3, 0.6];

function charrette(c) {
  const [l, p] = [1.72, 0.86];
  const [y, v] = [0.62, 0.12];
  c.boite('peint', 0, y, v, l, 0.045, p, { teinte: VERT, ...fin });
  for (const s of [-1, 1]) {
    // Ridelles de planches, filet crème
    for (let i = 0; i < 2; i += 1) c.boite('peint', 0, y + 0.045 + i * 0.1, v + s * (p / 2 - 0.012), l, 0.088, 0.022, { teinte: VERT, ...fin });
    c.boite('peint', 0, PLATEAU - 0.016, v + s * (p / 2 - 0.012), l + 0.04, 0.022, 0.04, { teinte: CREME, ...fin });
    c.boite('peint', s * (l / 2 - 0.012), y + 0.045, v, 0.022, 0.188, p, { teinte: VERT, ...fin });
    // Brancards d'un côté, béquilles de l'autre
    c.boite('bois', -l / 2 - 0.12, y - 0.01, v + s * 0.3, 0.5, 0.045, 0.045, { teinte: '#9a6b3c', ...fin });
    c.boite('bois', l / 2 - 0.1, 0, v + s * 0.32, 0.05, y, 0.05, { teinte: '#9a6b3c', ...fin });
  }
  // La roue de derrière ne se voit jamais : on s'en passe.
  roue(c, 0, 0.35, v + p / 2 + 0.05, 0.35, '#c25a3a', 12);
  c.cylindre('metalSombre', 0, 0.35 - (p + 0.2) / 2, v, 0.022, p + 0.2, { teinte: '#2b2f34', segments: 8, rx: Math.PI / 2, ...fin });
  c.boite('bois', 0, PLATEAU - 0.03, v, l - 0.05, 0.03, p - 0.05, { teinte: '#c99a62', ...fin });
}

function structure(c) {
  charpente(c, { l: L, de: DE, a: A, haut: 2.66, bas: 2.26, teinte: CREME, matiere: 'peint', e: 0.05 });
  toile(c, { l: L + 0.3, de: DE - 0.1, a: A + 0.42, haut: 2.75, bas: 2.19, raies: 13, teintes: [ROSE, CREME] });
  fronton(c, 'fleuriste', { y: 2.29, z: A + 0.3, teinte: '#7d2f45' });
  guirlande(c, [-L / 2, 2.1, A], [L / 2, 2.1, A], 7);
  charrette(c);
  // Gradins : des caisses de bois retournées
  for (const s of [-1, 1]) for (const [k, v] of [[1, 0.37], [2, 0.0]]) {
    c.boite('bois', s * 1.44, 0, v, 0.8, HAUTEURS[k], 0.36, { teinte: k === 1 ? '#c99f66' : '#b88a52', ...fin });
    for (const y of [0.34, 0.68]) c.boite('mat', s * 1.44, HAUTEURS[k] * y, v + 0.1805, 0.8, 0.012, 0.002, { teinte: '#6d4a28', ...fin });
  }
  for (const [u, v, marche] of SEAUX) seau(c, u, v, { y: HAUTEURS[marche] });
  for (const { deco, u, v } of EN_VENTE) {
    c.dansRepere({ x: u, y: PLATEAU, z: v }, () => poserVase(c, deco));
    ardoise(c, `prix-${deco}`, 0.21, u, PLATEAU - 0.12, 0.576, { rx: -0.08 });
  }
  // Le coin travail : papier, ruban, ciseaux
  c.boite('mat', 0.35, PLATEAU, -0.08, 0.5, 0.004, 0.36, { teinte: '#cfa56e', ry: 0.12, ...fin });
  for (const [i, t] of ['#b8485c', '#e2ab3f', '#5f8f7a'].entries()) c.cylindre('tissu', -0.55 + i * 0.11, PLATEAU, -0.16, 0.042, 0.05, { teinte: t, segments: 12, ...fin });
  for (const s of [-1, 1]) tige(c, 'metal', [[-0.18 + s * 0.02, PLATEAU + 0.006, -0.02], [-0.18, PLATEAU + 0.006, -0.1], [-0.18 - s * 0.018, PLATEAU + 0.006, -0.2]], [0.004, 0.005, 0.0015], '#c9ced2', 4);
  bloquer(c, 0, (A - 0.35) / 2, L, A + 0.35);
  bloquer(c, 0, (DE - 0.35) / 2, L, -DE - 0.35);
}

function marchandise(c) {
  for (const [i, [u, v, marche, genre, teintes, o]] of SEAUX.entries()) poserGerbe(c, u, HAUTEURS[marche], v, genre, teintes, i + 3, o);
  for (const { deco, u, v } of EN_VENTE) c.dansRepere({ x: u, y: PLATEAU, z: v }, () => poserFleurs(c, deco));
}

export function construireFleuriste(c) {
  c.dans('marche', MAILLE);
  structure(c);
  c.dans('fleuriste', 0);
  marchandise(c);
}
