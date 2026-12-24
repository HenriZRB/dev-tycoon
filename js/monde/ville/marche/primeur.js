import { fin, hasard, LAITON } from '../commun.js';
import { main } from './bananes.js';
import { TAU } from './formes.js';
import { barquette, citron, orange, pomme } from './fruits.js';
import { aubergine, bulbe, carottes, courgette, pasteque, poireau, poivron, potiron, radis, salade, tomate } from './legumes.js';
import { ardoise, bloquer, BOIS, BOIS_CLAIR, cageot, charpente, crochet, fronton, guirlande, jupe, MAILLE, tige, toile, treteau } from './outils.js';
import { ETALS } from './plan.js';

/** Le primeur : deux rangs de cageots penchés vers le client, une tablette derrière pour la balance et les pastèques. */

const { l: L, de: DE, a: A } = ETALS.primeur;
const VERT = '#2c6b48';
const CREME = '#f7f0df';
/** Les deux rangs : milieu du cageot, pente. */
const RANGS = [{ v: 0.7, y: 0.49, rx: 0.34 }, { v: 0.24, y: 0.78, rx: 0.3 }];
const PAS = 0.64;
const COLONNES = [-1.6, -0.96, -0.32, 0.32, 0.96, 1.6];

const reserve = new Map();
/** Trois exemplaires de chaque : assez pour que deux voisins ne se ressemblent pas. */
function varier(nom, faire, i, n = 3) {
  const cle = `${nom}/${i % n}`;
  if (!reserve.has(cle)) {
    const g = faire({ graine: i % n });
    reserve.set(cle, g.isBufferGeometry ? { plein: g } : g);
  }
  return reserve.get(cle);
}
const mettre = (c, { plein, vert }, x, y, z, o = {}) => {
  if (plein) c.forme('gourmand', plein, x, y, z, { uvMonde: false, couleurs: true, ...o });
  if (vert) c.forme('feuille', vert, x, y, z, { uvMonde: false, couleurs: true, ...o });
};

/** Couche en quinconce sur le lit du cageot, puis quelques fruits par-dessus. */
function couche(c, nom, faire, { nx, nz, y = 0.06, dessus = 0, haut = 0.05, k = 1, tourne = null, penche = 0.25, graine = 1, n = 3 }) {
  const r = hasard(graine * 53 + 17);
  const [px, pz] = [0.565 / nx, 0.385 / nz];
  for (let j = 0; j < nz; j += 1) for (let i = 0; i < nx; i += 1) {
    const x = (i + 0.5 - nx / 2) * px + (j % 2 ? 0.14 : -0.14) * px + (r() - 0.5) * 0.01;
    mettre(c, varier(nom, faire, i + j * 2, n), x, y + (r() - 0.5) * 0.008, (j + 0.5 - nz / 2) * pz + (r() - 0.5) * 0.01, { ry: tourne === null ? r() * TAU : tourne + (r() - 0.5) * 0.3, rx: (r() - 0.5) * penche * 2, rz: (r() - 0.5) * penche * 2, sx: k, sy: k, sz: k });
  }
  for (let i = 0; i < dessus; i += 1) mettre(c, varier(nom, faire, i + 1, n), (i - (dessus - 1) / 2) * px * 1.15 + (r() - 0.5) * 0.03, y + haut, (r() - 0.5) * 0.12 - 0.05, { ry: tourne === null ? r() * TAU : tourne, rx: (r() - 0.5) * penche * 2, rz: (r() - 0.5) * penche * 2, sx: k, sy: k, sz: k });
}

/** Une rangée de bottes ou de mains de bananes, côte à côte dans le cageot. */
const rangee = (c, nom, faire, n, { y = 0.07, z = 0, k = 1, long = k, pas = 0.56 / n } = {}) => {
  for (let i = 0; i < n; i += 1) mettre(c, varier(nom, faire, i), (i - (n - 1) / 2) * pas, y + (i % 2) * 0.01, z, { ry: 0.07 * Math.sin(i * 2.3 + n), sx: k, sy: k, sz: long });
};

/** Ce qu'il y a dans chaque cageot : rang de devant, puis de derrière. lit : la couleur au fond, qu'on voit aussi de loin. */
const CAGEOTS = [
  [
    { cle: 'oranges', lit: '#8a3d06', remplir: (c) => couche(c, 'orange', orange, { nx: 5, nz: 4, dessus: 3, haut: 0.056, graine: 1, k: 1.2 }) },
    { cle: 'tomates', lit: '#650d08', remplir: (c) => couche(c, 'tomate', tomate, { nx: 5, nz: 4, dessus: 3, haut: 0.048, graine: 2, penche: 0.2, k: 1.2 }) },
    { prix: 'pomme', lit: '#560b10', remplir: (c) => couche(c, 'pomme', pomme, { nx: 5, nz: 4, dessus: 4, haut: 0.054, graine: 3, penche: 0.35, k: 1.18 }) },
    { prix: 'banane', lit: '#8a6812', remplir: (c) => { rangee(c, 'main', main, 3, { z: -0.07, y: 0.085, k: 1.12 }); rangee(c, 'main', main, 3, { z: 0.085, y: 0.07, k: 1.12 }); } },
    { prix: 'fraises', lit: '#5a3a1e', remplir: (c) => { for (let i = 0; i < 6; i += 1) mettre(c, varier('barquette', barquette, i), ((i % 3) - 1) * 0.186, 0.082, (Math.floor(i / 3) - 0.5) * 0.19, { ry: 0.04 * Math.sin(i * 3), sx: 1.25, sy: 1.25, sz: 1.6 }); } },
    { cle: 'citrons', lit: '#8f7410', remplir: (c) => couche(c, 'citron', citron, { nx: 5, nz: 4, dessus: 4, haut: 0.05, graine: 5, penche: 0.15, k: 1.36 }) },
  ],
  [
    { cle: 'poivrons', lit: '#4a1a0c', remplir: (c) => couche(c, 'poivron', ({ graine }) => poivron({ graine, ton: ['rouge', 'jaune', 'vert'][graine] }), { nx: 4, nz: 3, dessus: 2, haut: 0.06, graine: 6, penche: 0.5, k: 1.28 }) },
    { cle: 'carottes', lit: '#4a3318', remplir: (c) => rangee(c, 'carottes', carottes, 3, { z: 0.05, k: 1.22 }) },
    { cle: 'salades', lit: '#2f4a1a', remplir: (c) => { for (const [i, [x, z]] of [[-0.15, 0.08], [0.15, 0.085], [-0.14, -0.1], [0.15, -0.1]].entries()) mettre(c, varier(`salade${(i + (i >> 1)) % 2}`, (o) => salade({ ...o, rouge: (i + (i >> 1)) % 2 === 1 }), i, 1), x, 0.066 + (i > 1 ? 0.012 : 0), z, { ry: i * 1.3, sx: 0.98, sy: 1.05, sz: 0.86 }); } },
    { cle: 'radis', lit: '#3c5c22', remplir: (c) => rangee(c, 'radis', radis, 4, { z: 0.075, k: 1.45, long: 2 }) },
    { cle: 'courgettes', lit: '#223a1a', remplir: (c) => {
      for (let i = 0; i < 6; i += 1) mettre(c, varier('courgette', courgette, i), -0.24 + i * 0.05, 0.07 + (i % 2) * 0.012, 0.02 * Math.sin(i * 2), { ry: 0.06 * Math.sin(i * 3), sx: 1.15, sy: 1.15, sz: 1.5 });
      for (let i = 0; i < 3; i += 1) mettre(c, varier('aubergine', aubergine, i), 0.088 + i * 0.083, 0.066, 0.01, { ry: 0.08 * Math.sin(i * 2), sx: 1.05, sy: 1.05, sz: 1.35 });
    } },
    { cle: 'poireaux', lit: '#33471f', remplir: (c) => { for (let i = 0; i < 9; i += 1) mettre(c, varier('poireau', poireau, i), (i - 4) * 0.06, 0.066 + (i % 2) * 0.018, -0.06, { ry: 0.04 * Math.sin(i * 2.9), sx: 1.25, sy: 1.25 }); } },
  ],
];

function chaqueCageot(c, faire) {
  RANGS.forEach(({ v, y, rx }, rang) => COLONNES.forEach((u, i) => c.dansRepere({ x: u, y, z: v, rx }, () => faire(CAGEOTS[rang][i], rang))));
}

/** Balance Roberval : deux plateaux de laiton sur leur socle rouge, et ses poids. */
function balance(c, x, y, z) {
  const rouge = '#a8281e';
  c.boite('laque', x, y, z, 0.34, 0.05, 0.13, { teinte: rouge, ...fin });
  c.boite('laque', x, y + 0.05, z, 0.1, 0.045, 0.09, { teinte: rouge, ...fin });
  c.boite('laque', x, y + 0.088, z, 0.4, 0.02, 0.028, { teinte: rouge, ...fin, rz: 0.035 });
  tige(c, 'metal', [[x, y + 0.09, z + 0.03], [x, y + 0.17, z + 0.03]], [0.006, 0.002], LAITON, 4);
  for (const s of [-1, 1]) {
    c.cylindre('metalSombre', x + s * 0.17, y + 0.1 + s * 0.006, z, 0.012, 0.03, { teinte: '#2b2f34', segments: 8, ...fin });
    c.tour('metal', x + s * 0.17, y + 0.128 + s * 0.006, z, s > 0 ? [[0, 0], [0.09, 0], [0.098, 0.008], [0.09, 0.004], [0, 0.004]] : [[0, 0], [0.05, 0.002], [0.105, 0.03], [0.108, 0.036], [0.05, 0.007], [0, 0.006]], { teinte: LAITON, segments: 14 });
  }
  for (const [dx, r] of [[0.235, 0.02], [0.27, 0.016], [0.298, 0.0125], [0.32, 0.01]]) c.tour('metal', x + dx, y, z + 0.05, [[r, 0], [r, r * 1.7], [r * 0.35, r * 2], [r * 0.6, r * 2.6], [0, r * 2.9]], { teinte: LAITON, segments: 7 });
}

function structure(c) {
  charpente(c, { l: L, de: DE, a: A, haut: 2.72, bas: 2.3 });
  toile(c, { l: L + 0.3, de: DE - 0.1, a: A + 0.42, haut: 2.81, bas: 2.23, raies: 14, teintes: [VERT, CREME] });
  fronton(c, 'primeur', { y: 2.33, z: A + 0.3, teinte: '#1f4a33' });
  guirlande(c, [-L / 2, 2.13, A], [L / 2, 2.13, A], 7);
  // Tréteaux, plateaux en pente sous chaque rang, et la jupe devant
  for (const u of [-1.7, 0, 1.7]) treteau(c, u, 0.2, 0.62, 1.1);
  for (const { v, y, rx } of RANGS) c.dansRepere({ y: y - 0.022, z: v, rx }, () => {
    c.boite('bois', 0, 0, 0, L - 0.1, 0.02, 0.43, { teinte: BOIS, ...fin });
    c.boite('bois', 0, -0.03, 0.222, L - 0.1, 0.05, 0.018, { teinte: BOIS, ...fin });
  });
  c.boite('bois', 0, 0.955, -0.2, L - 0.1, 0.028, 0.46, { teinte: BOIS, ...fin });
  const h = 0.41;
  jupe(c, [-L / 2 + 0.06, A - 0.07], [L / 2 - 0.06, A - 0.07], h, VERT, { plis: 26 });
  for (const s of [-1, 1]) jupe(c, s > 0 ? [s * (L / 2 - 0.06), A - 0.07] : [s * (L / 2 - 0.06), -0.4], s > 0 ? [s * (L / 2 - 0.06), -0.4] : [s * (L / 2 - 0.06), A - 0.07], h, VERT, { plis: 8 });
  for (const s of [-1, 1]) c.boite('tissu', s * (L / 2 - 0.05), h, -0.1, 0.012, 0.52, 0.62, { teinte: VERT, ...fin });
  chaqueCageot(c, ({ cle, prix, lit }) => {
    cageot(c, { l: PAS - 0.035, lit, plein: 0.075, dos: false });
    if (prix) ardoise(c, `prix-${prix}`, 0.2, 0, 0.012, 0.222);
    else ardoise(c, `nom-${cle}`, 0.16, 0, 0.03, 0.222);
  });
  // Derrière : la balance, la caisse, des sacs de papier, et une cagette vide par terre
  balance(c, 1.42, 0.983, -0.2);
  c.boite('metal', 0.78, 0.983, -0.24, 0.3, 0.1, 0.22, { teinte: '#4c6b5c', ...fin });
  c.boite('metal', 0.78, 1.083, -0.24, 0.1, 0.012, 0.03, { teinte: '#d6dadd', ...fin });
  for (let i = 0; i < 6; i += 1) c.boite('mat', -0.42, 0.983 + i * 0.006, -0.2, 0.2, 0.005, 0.3, { teinte: i % 2 ? '#c99d68' : '#d6ad78', ry: 0.05 * Math.sin(i * 2), ...fin });
  // Par terre, au bout : cageots empilés et potirons
  for (const [k, dy] of [0, 0.15, 0.3].entries()) c.dansRepere({ x: L / 2 + 0.42, y: dy, z: 0.42, ry: 0.08 * Math.sin(k * 2 + 1) }, () => cageot(c, { teinte: k % 2 ? '#c99f66' : BOIS_CLAIR }));
  c.dansRepere({ x: -L / 2 - 0.45, z: 0.42, ry: 0.06 }, () => cageot(c, { l: 0.66, p: 0.5, h: 0.16 }));
  bloquer(c, L / 2 + 0.42, 0.42, 0.62, 0.46);
  bloquer(c, -L / 2 - 0.45, 0.42, 0.68, 0.52);
  for (const u of [-1.62, -1.36, 1.62]) crochet(c, u, 2.24, A);
  // Rien ne passe à travers l'étal ni derrière, où travaille le marchand.
  bloquer(c, 0, (A - 0.38) / 2, L, A + 0.38);
  bloquer(c, 0, (DE - 0.38) / 2, L, -DE - 0.38);
}

/** Tresse pendue au crochet : ail ou oignons, le long d'une corde. */
function tresse(c, u, haut, v, oignon) {
  for (let i = 0; i < 8; i += 1) {
    const a = i * 2.1;
    mettre(c, varier(`bulbe${oignon}`, (o) => bulbe({ ...o, oignon }), i, 2), u + Math.sin(a) * 0.03, haut - 0.09 - i * 0.034, v + Math.cos(a) * 0.026, { rz: -Math.sin(a) * 0.9, rx: Math.cos(a) * 0.9 });
  }
}

function marchandise(c) {
  chaqueCageot(c, ({ remplir }) => remplir(c));
  const y = 0.983;
  mettre(c, pasteque(), -1.62, y - 0.01, -0.24);
  mettre(c, pasteque({ coupee: true }), -1.2, y + 0.02, -0.14, { rx: 0.42, ry: 0.15 });
  mettre(c, potiron({ r: 0.2 }), -L / 2 - 0.5, 0.1, 0.42);
  mettre(c, potiron({ r: 0.13, ton: '#c9502a', graine: 2 }), -L / 2 - 0.24, 0.12, 0.52, { ry: 1 });
  tresse(c, -1.62, 2.15, A, false);
  tresse(c, 1.62, 2.15, A, true);
  c.forme('gourmand', varier('main', main, 1).plein, -1.36, 1.98, A, { uvMonde: false, couleurs: true, rx: 1.9, ry: 0.3 });
}

export function construirePrimeur(c) {
  c.dans('marche', MAILLE);
  structure(c);
  c.dans('primeur', 0);
  marchandise(c);
}
