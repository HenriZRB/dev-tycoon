import { TorusGeometry } from '../../../lib/three.js';
import { avecFinesse } from '../../surfaces.js';
import { fin, hasard } from '../commun.js';
import { cornet, mouchoir } from './crepes.js';
import { fraise } from './fruits.js';
import { imprimesMarche } from './imprimes.js';
import { ardoise, bloquer, charpente, coller, fronton, guirlande, MAILLE, roue, tige, toile } from './outils.js';
import { TAU } from './formes.js';
import { ETALS } from './plan.js';

/** Le crêpier : une carriole bleue, deux plaques de fonte, et tout ce qu'il faut pour garnir. */

const { l: L, de: DE, a: A, produits: EN_VENTE } = ETALS.crepier;
const [BLEU, NUIT, CREME] = ['#2c5f94', '#1d3f63', '#fbf4e4'];
const H = 0.96;
/** Les deux plaques, et ce qui cuit dessus. */
const PLAQUES = [{ u: -0.78, v: -0.02 }, { u: 0.86, v: -0.04 }];

function carriole(c) {
  const [l, p, y] = [2.3, 0.84, 0.3];
  c.boite('peint', 0, y, 0, l, H - y - 0.03, p, { teinte: BLEU, ...fin });
  for (const s of [-1, 1]) {
    c.boite('peint', 0, H - 0.09, s * (p / 2 + 0.006), l + 0.02, 0.05, 0.02, { teinte: CREME, ...fin });
    c.boite('peint', 0, y, s * (p / 2 + 0.006), l + 0.02, 0.035, 0.02, { teinte: CREME, ...fin });
    // Panneaux moulurés
    for (const [u, large] of s > 0 ? [[-0.95, 0.3], [-0.3, 0.52], [0.3, 0.52], [0.95, 0.3]] : []) {
      c.boite('peint', u, y + 0.08, s * (p / 2 + 0.004), large, 0.42, 0.014, { teinte: NUIT, ...fin });
      c.boite('peint', u, y + 0.115, s * (p / 2 + 0.01), large - 0.08, 0.35, 0.012, { teinte: BLEU, ...fin });
    }
    c.boite('bois', s * (l / 2 + 0.16), 0.62, 0, 0.4, 0.04, 0.045, { teinte: '#9a6b3c', ...fin });
  }
  for (const u of [-0.63, 0.63]) roue(c, u, 0.33, p / 2 + 0.07, 0.33, CREME, 10);
  // Plan de travail en inox, rebord derrière
  c.boite('metal', 0, H - 0.03, 0, l + 0.1, 0.03, p + 0.1, { teinte: '#cfd4d8', ...fin });
  c.boite('metal', 0, H, -p / 2 - 0.035, l + 0.1, 0.05, 0.012, { teinte: '#cfd4d8', ...fin });
}

function plaque(c, { u, v }, crepe) {
  c.cylindre('metal', u, H, v, 0.235, 0.075, { teinte: '#b9c0c5', segments: 22, ...fin });
  c.tour('metalSombre', u, H + 0.075, v, [[0.225, 0], [0.23, 0.004], [0.23, 0.024], [0.222, 0.029], [0, 0.029]], { teinte: '#1c1e21', segments: 24 });
  for (const d of [-0.05, 0.05]) c.cylindre('plastique', u + d, H + 0.025, v + 0.23, 0.014, 0.02, { teinte: '#17181a', segments: 10, rx: Math.PI / 2, ...fin });
  c.sphere('enseigne', u, H + 0.038, v + 0.236, 0.005, { teinte: '#ff6a3a', segments: 5 });
  if (crepe) c.forme('imprimeMarche', imprimesMarche().disque(crepe, 0.198, 30), u, H + 0.1056, v, { rx: -Math.PI / 2, uvMonde: false });
}

/** Pot de confiture, sa collerette et son étiquette vers le client. */
function pot(c, u, v, parfum, y = H) {
  const teinte = { fraise: '#8f1420', abricot: '#c96a17', mure: '#2c1129' }[parfum];
  c.tour('laque', u, y, v, [[0, 0], [0.036, 0], [0.039, 0.008], [0.039, 0.07], [0.032, 0.083], [0, 0.083]], { teinte, segments: 10 });
  c.tour('tissu', u, y + 0.08, v, [[0.046, -0.006], [0.037, 0.004], [0.035, 0.014], [0, 0.016]], { teinte: { fraise: '#c9403a', abricot: '#e2ab3f', mure: '#5a4a86' }[parfum], segments: 10 });
  coller(c, `confiture-${parfum}`, { l: 0.052 }, u, y + 0.038, v + 0.0396);
}

function garnitures(c) {
  // Râteau en bois et spatule, saladier de pâte et sa louche
  tige(c, 'bois', [[-0.5, H + 0.012, 0.1], [-0.42, H + 0.02, 0.33]], 0.0075, '#c99a62', 6);
  tige(c, 'bois', [[-0.59, H + 0.012, 0.075], [-0.41, H + 0.012, 0.125]], 0.0075, '#c99a62', 6);
  c.boite('bois', -1.06, H + 0.004, 0.27, 0.3, 0.005, 0.03, { teinte: '#d3a56c', ry: 0.3, ...fin });
  c.tour('metal', -0.28, H, -0.2, [[0, 0], [0.06, 0], [0.115, 0.05], [0.13, 0.11], [0.136, 0.112], [0.124, 0.114], [0.11, 0.09]], { teinte: '#d6dadd', segments: 16 });
  c.cylindre('laque', -0.28, H + 0.09, -0.2, 0.114, 0.004, { teinte: '#f3dfae', segments: 16, ...fin });
  tige(c, 'metal', [[-0.26, H + 0.09, -0.2], [-0.14, H + 0.2, -0.26], [-0.08, H + 0.26, -0.28]], 0.005, '#c4c9ce', 5);
  // Pâte à tartiner, sucrier de métal, citrons pressés d'avance
  c.tour('laque', 0.1, H, -0.24, [[0, 0], [0.048, 0], [0.052, 0.01], [0.052, 0.1], [0.044, 0.112]], { teinte: '#3a1c10', segments: 12 });
  c.cylindre('plastique', 0.1, H + 0.112, -0.24, 0.047, 0.022, { teinte: '#f2ede2', segments: 12, ...fin });
  c.tour('metal', 0.27, H, -0.2, [[0, 0], [0.032, 0], [0.034, 0.08], [0.03, 0.095], [0.012, 0.112], [0, 0.114]], { teinte: '#d6dadd', segments: 12 });
  for (const [i, parfum] of ['abricot', 'fraise', 'mure', 'fraise'].entries()) pot(c, 0.62 + (i % 2) * 0.09 + (i > 1 ? 0.045 : 0), 0.3 - (i > 1 ? 0.085 : 0), parfum);
  // Le porte-cornets en fil de fer
  const [u0, u1] = [EN_VENTE[0].u - 0.13, EN_VENTE.at(-1).u + 0.13];
  for (const y of [H + 0.012, H + 0.1]) for (const v of [0.27, 0.37]) tige(c, 'metal', [[u0, y, v], [u1, y, v]], 0.004, '#c4c9ce', 4);
  for (const u of [u0, u1]) for (const v of [0.27, 0.37]) tige(c, 'metal', [[u, H, v], [u, H + 0.1, v]], 0.004, '#c4c9ce', 4);
  for (const { repas, u } of EN_VENTE) ardoise(c, `prix-${repas}`, 0.2, u, H - 0.11, 0.478, { rx: -0.08 });
  c.tour('laque', 1.02, H, 0.28, [[0, 0], [0.055, 0], [0.092, 0.03], [0.104, 0.068], [0.099, 0.068], [0.085, 0.034], [0, 0.03]], { teinte: '#f4ecda', segments: 14 });
  // Assiette de crêpes pliées
  c.tour('peint', 0.42, H, -0.12, [[0, 0.002], [0.07, 0.002], [0.125, 0.014], [0.123, 0.018], [0.07, 0.007], [0, 0.007]], { teinte: '#f7f4ec', segments: 22 });
}

/** Tonneau où poser son assiette, et chevalet du menu. */
function autour(c) {
  const [u, v] = [2.05, 1.0];
  c.tour('bois', u, 0, v, [[0.24, 0], [0.285, 0.22], [0.305, 0.46], [0.285, 0.7], [0.245, 0.92], [0, 0.92]], { teinte: '#a8713f', segments: 18 });
  for (const [y, r] of [[0.12, 0.27], [0.32, 0.302], [0.78, 0.277]]) c.forme('metalSombre', new TorusGeometry(r, 0.009, 3, 16), u, y, v, { rx: Math.PI / 2, teinte: '#33383d', sz: 2.4 });
  c.cylindre('peint', u - 0.04, 0.922, v + 0.03, 0.115, 0.01, { teinte: '#f7f4ec', segments: 20, ...fin });
  bloquer(c, u, v, 0.56, 0.56);
  const [mu, mv] = [-1.75, 0.55];
  for (const s of [-1, 1]) {
    tige(c, 'bois', [[mu + s * 0.27, 0.01, mv + 0.17], [mu + s * 0.22, 1.12, mv - 0.02]], 0.014, '#9a6b3c', 5);
    tige(c, 'bois', [[mu + s * 0.27, 0.01, mv - 0.28], [mu + s * 0.22, 1.12, mv - 0.04]], 0.014, '#9a6b3c', 5);
  }
  ardoise(c, 'menu-crepes', 0.6, mu, 0.5, mv + 0.1, { rx: -0.168, teinte: '#9a6b3c' });
  bloquer(c, mu, mv - 0.05, 0.62, 0.46);
}

function structure(c) {
  charpente(c, { l: L, de: DE, a: A, haut: 2.62, bas: 2.28, teinte: CREME, matiere: 'peint', e: 0.05 });
  toile(c, { l: L + 0.3, de: DE - 0.1, a: A + 0.5, haut: 2.71, bas: 2.2, raies: 9, teintes: [BLEU, CREME] });
  fronton(c, 'crepier', { l: 1.35, y: 2.3, z: A + 0.38, teinte: NUIT });
  guirlande(c, [-L / 2, 2.11, A], [L / 2, 2.11, A], 5);
  carriole(c);
  plaque(c, PLAQUES[0], 'crepe-claire');
  plaque(c, PLAQUES[1], 'crepe-doree');
  garnitures(c);
  autour(c);
  bloquer(c, 0, 0, L, 0.92);
  bloquer(c, 0, (DE - 0.46) / 2, L, -DE - 0.46);
}

const poserGourmand = (c, g, x, y, z, o = {}) => c.forme('gourmand', g, x, y, z, { uvMonde: false, couleurs: true, ...o });

function marchandise(c) {
  // Les trois crêpes à vendre, debout dans leur porte-cornets
  for (const { repas, u } of EN_VENTE) poserGourmand(c, cornet(repas.slice(5).toLowerCase(), 0, false), u, H + 0.115, 0.32, { rx: 0, ry: -Math.PI / 2 - 0.12, rz: -Math.PI / 2 + 0.16, sx: 1.06, sy: 1.06, sz: 1.06 });
  const pliee = [0, 1].map((k) => avecFinesse(0.5, () => mouchoir({ graine: k * 3 })));
  for (let i = 0; i < 3; i += 1) poserGourmand(c, pliee[i % 2], 0.37, H + 0.008 + i * 0.013, -0.17, { ry: 0.15 * Math.sin(i * 2.1), sx: 0.92, sz: 0.92 });
  // Une crêpe se garnit sur la seconde plaque : fraises coupées, chantilly
  const r = hasard(8);
  const petite = fraise({ graine: 1, k: 1.05 }).finir();
  for (let i = 0; i < 8; i += 1) {
    const [a, d] = [i * 2.4, 0.03 + Math.sqrt(i / 8) * 0.1];
    poserGourmand(c, petite, PLAQUES[1].u + Math.sin(a) * d, H + 0.122, PLAQUES[1].v + Math.cos(a) * d, { rx: 1.35 + r() * 0.3, ry: a });
  }
  // Saladier de fraises
  for (let i = 0; i < 12; i += 1) {
    const [a, d] = [i * 2.39996, Math.sqrt((i + 0.4) / 12) * 0.076];
    c.forme('gourmand', petite, 1.02 + Math.sin(a) * d, H + 0.074 + (0.08 - d) * 0.35, 0.28 + Math.cos(a) * d, { uvMonde: false, couleurs: true, rx: 1.2 + r(), ry: r() * TAU });
  }
}

export function construireCrepier(c) {
  c.dans('marche', MAILLE);
  structure(c);
  c.dans('crepier', 0);
  marchandise(c);
}
