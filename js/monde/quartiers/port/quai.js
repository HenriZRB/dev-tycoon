import { IcosahedronGeometry, SphereGeometry, TorusGeometry } from '../../../lib/three.js';
import { cloture } from '../../ville.js';
import { hasard } from '../../ville/batiments.js';
import { lampe } from '../eclairage.js';
import { tube } from '../outils.js';
import { QUAI, RAILS } from '../plan.js';
import { COMPAGNIES, coller } from './imprimes.js';

/** Le sol du port, son bord, ses clôtures, ses conteneurs, et la ville au loin. */

const { x0, x1, z0, z1, eau } = QUAI;
const CX = (x0 + x1) / 2;
const fin = { solide: false };
const JAUNE = '#e9b52c';
/** L'allée du fond commence là. */
const ALLEE = { z0: -40, z1: -24.5 };

function sols(c) {
  const bande = (m, de, a, y, teinte, gauche = x0, droite = x1) => c.boite(m, (gauche + droite) / 2, -0.4, (de + a) / 2, droite - gauche, 0.4 + y, a - de, { teinte, solide: false });
  // Un seul grand sol pour marcher, et par-dessus ce qu'on en voit
  c.mur(CX, -0.4, (z0 + z1) / 2, x1 - x0, 0.4, z1 - z0);
  bande('beton', 24.2, z1 - 0.5, 0, '#c9c4b9');
  bande('beton', 7.4, 16.2, 0, '#c2beb4');
  bande('bitume', 16.2, 24.2, -0.004, '#cfcdc9');
  bande('beton', ALLEE.z1, 7.4, -0.006, '#b7b3aa');
  bande('bitume', ALLEE.z0, ALLEE.z1, -0.004, '#d2d0cc');
  bande('beton', z0, ALLEE.z0, 0, '#bdb9b0');
  // Joints des dalles du quai
  for (let x = x0 + 6; x < x1; x += 6) for (const [de, a] of [[24.2, z1 - 0.5], [7.4, 16.2]]) c.boite('mat', x, -0.01, (de + a) / 2, 0.03, 0.0115, a - de, { ...fin, teinte: '#7d7a73' });
  // Les rails des portiques, noyés dans le sol
  for (const z of RAILS) {
    c.boite('mat', CX, -0.02, z, x1 - x0 - 8, 0.022, 0.34, { ...fin, teinte: '#4c4a46' });
    for (const d of [-0.05, 0.05]) c.boite('metal', CX, -0.02, z + d, x1 - x0 - 8, 0.026, 0.045, { ...fin, teinte: '#a7adb2' });
  }
  // Marquages : la voie des chariots, ses flèches, les places de conteneurs
  for (const z of [16.6, 23.8]) c.boite('mat', CX, 0, z, x1 - x0 - 6, 0.004, 0.14, { ...fin, teinte: JAUNE });
  for (let x = x0 + 9; x < x1 - 6; x += 9) c.boite('mat', x, 0, 20.2, 2.8, 0.004, 0.13, { ...fin, teinte: '#e9e6dc' });
  for (const [x, z] of [[368, 18.4], [421, 18.4], [396, 22], [446, 22]]) coller(c, 'fleches', { l: 2.6 }, x, 0.006, z, { rx: -Math.PI / 2, rz: z > 20 ? Math.PI : 0, teinte: '#e9e6dc' });
  for (let x = x0 + 14; x < x1 - 8; x += 9) c.boite('mat', x, 0, (ALLEE.z0 + ALLEE.z1) / 2, 2.8, 0.004, 0.13, { ...fin, teinte: '#e9e6dc' });
  // Flaques : la pluie de la nuit n'a pas fini de sécher
  for (const [x, z, l, p] of [[352, 21.6, 2.6, 1.1], [377.4, 19, 1.8, 0.8], [405, 21.2, 3.1, 1.3], [441, 18.2, 2.2, 1], [367.4, -8, 1.5, 2.4], [391, -30.4, 2.6, 1.2], [408, -35, 1.9, 0.9], [420.8, -2, 1.4, 2.8]]) {
    c.forme('laque', new SphereGeometry(1, 28, 4), x, -0.001, z, { sx: l / 2, sy: 0.004, sz: p / 2, teinte: '#3d434a' });
  }
}

/** Le bord : bordure rayée, bittes, pneus, échelles et bouées. Au-delà, l'eau. */
function bord(c) {
  const haut = 0.24;
  // Le mur du quai, jusque sous l'eau, et sa ligne d'algues
  c.boite('beton', CX + 0.25, eau - 1.6, z1 - 0.25, x1 - x0 + 0.5, 1.6 - eau - 0.002, 0.5, { ...fin, teinte: '#a29d92' });
  c.boite('beton', x1 - 0.25, eau - 1.6, (z0 + z1) / 2, 0.5, 1.6 - eau - 0.002, z1 - z0, { ...fin, teinte: '#a29d92' });
  c.boite('mat', CX + 0.25, eau - 0.3, z1 + 0.012, x1 - x0 + 0.5, 0.75, 0.02, { ...fin, teinte: '#3e5240' });
  c.boite('mat', x1 + 0.012, eau - 0.3, (z0 + z1) / 2, 0.02, 0.75, z1 - z0, { ...fin, teinte: '#3e5240' });
  for (let i = 0; i < Math.floor((x1 - x0) / 2); i += 1) c.boite('peint', x0 + 1 + i * 2, 0, z1 - 0.2, 1.995, haut, 0.36, { ...fin, teinte: i % 2 ? JAUNE : '#23262a' });
  for (let i = 0; i < Math.floor((z1 - z0) / 2); i += 1) c.boite('peint', x1 - 0.2, 0, z0 + 1 + i * 2, 0.36, haut, 1.995, { ...fin, teinte: i % 2 ? JAUNE : '#23262a' });
  // On ne tombe jamais : on se pose sur le bord, et l'on sait pourquoi.
  for (const mur of [[CX, z1 + 0.05, x1 - x0, 0.5], [x1 + 0.05, (z0 + z1) / 2, 0.5, z1 - z0]]) {
    c.mur(mur[0], -2, mur[1], mur[2], 42, mur[3]);
    c.collisions.at(-1).dit = 'L’eau est à onze degrés. Sans façon.';
  }
  const bitte = (x, z) => {
    c.tour('metalSombre', x, 0, z, [[0.3, 0], [0.3, 0.05], [0.19, 0.09], [0.16, 0.34], [0.27, 0.42], [0.27, 0.5], [0.18, 0.55], [0, 0.56]], { teinte: '#2f353b', segments: 16 });
    c.mur(x, 0, z, 0.44, 0.56, 0.44);
  };
  for (let x = x0 + 8; x < x1 - 4; x += 12.4) bitte(x, z1 - 1.1);
  for (let z = -48; z < z1 - 6; z += 15) bitte(x1 - 1.1, z);
  // Pneus pendus le long du mur
  for (let x = x0 + 5; x < x1; x += 6.2) {
    c.forme('mat', new TorusGeometry(0.42, 0.17, 7, 16), x, eau + 0.95, z1 + 0.16, { teinte: '#1c1d1f' });
    for (const d of [-0.12, 0.12]) c.boite('metalSombre', x + d, eau + 1.3, z1 + 0.05, 0.02, 0.42, 0.02, { ...fin, teinte: '#6b5a48' });
  }
  for (const x of [357, 402, 447]) for (const d of [-0.24, 0.24]) {
    c.boite('metalSombre', x + d, eau - 0.5, z1 + 0.08, 0.05, 2.6, 0.05, { ...fin, teinte: JAUNE });
    if (d > 0) for (let y = eau - 0.3; y < 0.6; y += 0.3) c.boite('metalSombre', x, y, z1 + 0.08, 0.5, 0.035, 0.035, { ...fin, teinte: JAUNE });
  }
  // Bouées de sauvetage sur leur poteau
  for (const x of [351, 381.5, 420.5, 452]) {
    c.boite('peint', x, 0, z1 - 1.9, 0.12, 1.75, 0.1, { teinte: '#e8e6df' });
    c.forme('laque', new TorusGeometry(0.27, 0.07, 8, 22), x, 1.36, z1 - 1.99, { teinte: '#e2512e' });
    for (let k = 0; k < 4; k += 1) c.boite('peint', x + Math.cos((k + 0.5) * Math.PI / 2) * 0.27, 1.36 + Math.sin((k + 0.5) * Math.PI / 2) * 0.27 - 0.06, z1 - 1.99, 0.12, 0.12, 0.155, { ...fin, teinte: '#f4f2ea', rz: (k + 0.5) * Math.PI / 2 });
  }
  const panneau = (cle, x, z, l, ry = 0) => {
    for (const d of [-l * 0.36, l * 0.36]) c.boite('metalSombre', x + d * Math.cos(ry), 0, z - d * Math.sin(ry), 0.06, 1.9, 0.06, { ...fin, teinte: '#5b646b' });
    c.boite('peint', x, 1.0, z, l + 0.04, l * 0.4545 + 0.04, 0.04, { ...fin, teinte: '#e8e6df', ry });
    coller(c, cle, { l }, x + Math.sin(ry) * 0.022, 1.02 + l * 0.2273, z + Math.cos(ry) * 0.022, { ry });
    c.mur(x, 0, z, Math.abs(Math.cos(ry)) * l + 0.1, 1.9, Math.abs(Math.sin(ry)) * l + 0.1);
  };
  panneau('eau', 362.4, z1 - 2, 1.5, Math.PI);
  panneau('goelands', 399, z1 - 2, 1.5, Math.PI);
}

/** Le portail de l'ouest, la guérite, les murs et la ville derrière. */
function enceinte(c) {
  // Au nord, un mur de béton surmonté d'une clôture
  c.boite('beton', CX, 0, z0 + 0.15, x1 - x0, 2.4, 0.3, { teinte: '#aaa69c' });
  c.boite('beton', CX, 2.4, z0 + 0.15, x1 - x0, 0.12, 0.46, { ...fin, teinte: '#c9c5bb' });
  for (let x = x0 + 3; x < x1; x += 6) c.boite('beton', x, 0, z0 + 0.36, 0.36, 2.4, 0.14, { ...fin, teinte: '#9d998f' });
  c.mur(CX, 0, z0, x1 - x0, 40, 0.4);
  // À l'ouest : grillage de part et d'autre du portail coulissant
  const [p0, p1] = [16.6, 23.8];
  cloture(c, x0, z0, x0, p0, 3);
  cloture(c, x0, p1, x0, z1, 3);
  for (const z of [p0, p1]) {
    c.boite('beton', x0, 0, z, 0.7, 3.5, 0.7, { teinte: '#c9c5bb' });
    c.boite('beton', x0, 3.5, z, 0.9, 0.16, 0.9, { ...fin, teinte: '#d8d4ca' });
    c.sphere('enseigne', x0, 3.86, z, 0.19, { teinte: '#ffe2b0', segments: 14 });
  }
  for (let z = p0 + 0.6; z < p1 - 0.3; z += 0.42) c.boite('metalSombre', x0, 0.12, z, 0.05, 2.5, 0.05, { ...fin, teinte: '#2f4a5c' });
  for (const y of [0.1, 1.35, 2.6]) c.boite('metalSombre', x0, y, (p0 + p1) / 2, 0.07, 0.08, p1 - p0 - 0.7, { ...fin, teinte: '#2f4a5c' });
  c.boite('peint', x0 + 0.02, 2.95, (p0 + p1) / 2, 0.1, 1.7, 4.5, { ...fin, teinte: '#e8e6df' });
  coller(c, 'port', { l: 4.3 }, x0 + 0.08, 3.8, (p0 + p1) / 2, { ry: Math.PI / 2 });
  c.mur(x0, 0, (z0 + z1) / 2, 0.3, 40, z1 - z0);
  c.collisions.at(-1).dit = 'Le portail est fermé. Pour rentrer, passe par le menu ou par une borne.';
  // La guérite et sa barrière
  c.boite('peint', x0 + 3.1, 0, p0 - 2.1, 2.2, 2.5, 2.2, { teinte: '#e8e6df' });
  c.boite('fenetres', x0 + 4.21, 1.1, p0 - 2.1, 0.03, 0.95, 1.7, { ...fin, teinte: '#ffca80' });
  c.boite('fenetres', x0 + 3.1, 1.1, p0 - 0.99, 1.7, 0.95, 0.03, { ...fin, teinte: '#ffca80' });
  c.boite('peint', x0 + 3.1, 2.5, p0 - 2.1, 2.7, 0.14, 2.7, { ...fin, teinte: '#2f4a5c' });
  c.boite('metalSombre', x0 + 3.4, 0, p0 + 0.5, 0.34, 1.05, 0.34, { teinte: JAUNE });
  for (let i = 0; i < 9; i += 1) c.boite('peint', x0 + 3.4, 0.98 + i * 0.1 * 0.62 + i * 0.52 * 0.6, p0 + 0.7 + i * 0.52 * 0.72, 0.09, 0.62, 0.1, { ...fin, teinte: i % 2 ? '#f4f2ea' : '#c8281e', rx: 0.93 });
  // La route qui part vers la ville
  c.boite('bitume', x0 - 30, -0.45, 20.2, 60, 0.4, 9, { ...fin, teinte: '#cfcdc9' });
}

/** Un conteneur : sa caisse nervurée, ses montants, ses longerons, et les barres de ses portes. loin : on s'en passe. */
export function conteneur(c, x, y, z, teinte, ry = 0, loin = false) {
  const [l, h, p] = [6.06, 2.59, 2.44];
  const o = { solide: false, teinte };
  const poser = (k) => {
    k.boite('bardage', 0, 0.06, 0, l - 0.1, h - 0.12, p - 0.08, o);
    for (const b of [-1, 1]) {
      for (const a of [-1, 1]) k.boite('metalSombre', a * (l / 2 - 0.08), 0, b * (p / 2 - 0.08), 0.17, h, 0.17, o);
      if (!loin) for (const dy of [0, h - 0.13]) k.boite('metalSombre', 0, dy, b * (p / 2 - 0.04), l, 0.13, 0.09, o);
    }
    if (!loin) for (const dz of [-0.85, -0.35, 0.35, 0.85]) k.boite('metal', l / 2 + 0.02, 0.15, dz, 0.035, h - 0.35, 0.035, { solide: false, teinte: '#c9ced1' });
  };
  c.dansRepere({ x, y, z, ry }, poser);
}

/** Les conteneurs, empilés un peu partout. Ce qui gêne le passage arrête aussi le joueur. */
function piles(c, masses) {
  const couleurs = ['#c4553a', '#2f6d8f', '#d9a441', '#5f8f6b', '#8a9096', '#7a4a6a', '#2f5a4c', '#b9bec2'];
  const r = hasard(77);
  const pile = (x, z, n, ry = 0, logo = null) => {
    for (let e = 0; e < n; e += 1) {
      const teinte = couleurs[Math.floor(r() * couleurs.length)];
      c.dans(z < -20 ? 'portNord' : z < 8 ? 'portHangars' : 'portQuai');
      conteneur(c, x, e * 2.59, z, teinte, ry, e > 1);
      if (e !== (logo ?? -1)) continue;
      const nom = COMPAGNIES[Math.floor(r() * COMPAGNIES.length)];
      for (const s of [-1, 1]) coller(c, nom, { h: 1.05 }, x + Math.sin(ry) * s * 1.175, e * 2.59 + 1.35, z + Math.cos(ry) * s * 1.175, { ry: ry + (s < 0 ? Math.PI : 0) });
    }
    c.mur(x, 0, z, 6.06, n * 2.59, 2.44, ry);
    const { x0: a, x1: b, z0: d, z1: f } = c.collisions.at(-1);
    masses.push({ x0: a, x1: b, y0: 0, y1: n * 2.59, z0: d, z1: f });
  };
  // Au bord du quai, à l'est de la porte
  pile(349, 27.4, 2, 0, 1);
  pile(355.4, 27.4, 3, 0, 1);
  pile(368, 27.5, 1, 0, 0);
  // Entre les hangars du quai
  pile(367, -12.6, 2, Math.PI / 2, 0);
  pile(390.5, -12.4, 3, Math.PI / 2, 1);
  pile(421, -15.8, 2, Math.PI / 2, 1);
  pile(456.6, 1, 2, Math.PI / 2, 0);
  pile(456.6, -5.4, 3, Math.PI / 2, 2);
  pile(456.4, -14, 1, Math.PI / 2, 0);
  // Dans l'allée du fond et derrière
  pile(436.6, -46, 2, Math.PI / 2, 1);
  pile(439.4, -46, 3, Math.PI / 2, 0);
  pile(445.8, -43.4, 2, 0, 1);
  pile(452.4, -43.4, 3, 0, 1);
  pile(449, -48, 2, 0, 0);
  pile(341.8, -44, 2, Math.PI / 2, 0);
  pile(406.4, -46, 1, Math.PI / 2, 0);
  pile(383, -52, 2, Math.PI / 2, 0);
  pile(362, -52.4, 1, Math.PI / 2, 0);
  c.dans('portQuai');
}

/** Petites choses qui traînent : palettes, fûts, cônes, cordages, casiers. */
function bricoles(c) {
  for (const [x, z] of [[366.6, 11.2], [390.8, 11], [420.6, 11.6], [455.4, 10.4], [383.4, -36.6], [408, -27]]) {
    c.tour('peint', x, 0, z, [[0.19, 0], [0.19, 0.03], [0.13, 0.035], [0.05, 0.56], [0.03, 0.57], [0, 0.57]], { teinte: '#e2612e', segments: 14 });
    c.cylindre('peint', x, 0.26, z, 0.098, 0.1, { ...fin, haut: 0.078, teinte: '#f4f2ea', segments: 14 });
  }
  // Rouleaux de cordage au pied des bittes
  for (const [x, z] of [[347.6, 27.9], [384.8, 27.6], [422.1, 27.8], [434.4, 27.9]]) for (let i = 0; i < 3; i += 1) c.forme('tissu', new TorusGeometry(0.34 - i * 0.05, 0.055, 6, 18), x, 0.055 + i * 0.085, z, { rx: Math.PI / 2, teinte: '#d2b98c' });
  // Casiers à crabes
  for (let i = 0; i < 5; i += 1) {
    const [x, y] = [443.6 + (i % 3) * 0.85 + (i > 2 ? 0.42 : 0), i > 2 ? 0.46 : 0];
    c.boite('grille', x, y, 28.2, 0.78, 0.44, 0.56, { ...fin, teinte: '#6f8f7d', uvEchelle: 0.1 });
    for (const a of [-0.38, 0.38]) for (const b of [-0.27, 0.27]) c.boite('bois', x + a, y, 28.2 + b, 0.04, 0.45, 0.04, { ...fin, teinte: '#a8824f' });
  }
  c.mur(444.5, 0, 28.2, 2.6, 0.9, 0.6);
  // Une remorque à plateau et son chargement de tuyaux
  c.boite('metalSombre', 428, 0.78, -28.4, 7.6, 0.18, 2.3, { teinte: '#c8442e' });
  c.mur(428, 0, -28.4, 7.6, 1.8, 2.3);
  for (const x of [425.4, 426.5, 430.6]) for (const z of [-29.3, -27.5]) c.cylindre('mat', x, 0.12, z, 0.42, 0.3, { ...fin, teinte: '#1b1c1e', rx: Math.PI / 2, segments: 20 });
  for (let i = 0; i < 7; i += 1) tube(c, 'metal', [424.6, 1.16 + (i > 3 ? 0.36 : 0), -29.1 + (i % 4) * 0.42 + (i > 3 ? 0.21 : 0)], [431.4, 1.16 + (i > 3 ? 0.36 : 0), -29.1 + (i % 4) * 0.42 + (i > 3 ? 0.21 : 0)], 0.19, { teinte: '#b9bfc4', segments: 12, ouvert: true });
}

/** Grands mâts d'éclairage : quatre projecteurs chacun. */
const MATS = [[346, 25.4], [378.6, 25.6], [407, 25.6], [451, 25.4], [362.4, -27], [391.6, -27], [421.4, -27], [448, -27], [406, -38.6]];
function eclairage(c, lampes) {
  for (const [x, z] of MATS) {
    c.cylindre('metalSombre', x, 0, z, 0.22, 0.6, { teinte: '#6f777d', segments: 14 });
    c.cylindre('metalSombre', x, 0.5, z, 0.12, 9.6, { ...fin, haut: 0.07, teinte: '#8a9197', segments: 10 });
    c.boite('metalSombre', x, 10, z, 2.1, 0.1, 0.1, { ...fin, teinte: '#6f777d' });
    for (const d of [-0.85, -0.3, 0.3, 0.85]) {
      c.boite('metalSombre', x + d, 9.76, z, 0.4, 0.2, 0.34, { ...fin, teinte: '#3b4147' });
      c.boite('enseigne', x + d, 9.735, z, 0.34, 0.03, 0.28, { ...fin, teinte: '#fff0d2' });
    }
    lampes.push(lampe(x, 9.7, z, 2, 0.4, { teinte: '#ffe3b4', force: 6 }));
  }
}

/** La ville derrière le port, au nord et à l'ouest. */
function lointain(c) {
  const r = hasard(909);
  c.boite('mat', x0 - 80, -0.8, -20, 160, 0.4, 260, { ...fin, teinte: '#62675f' });
  c.boite('mat', CX, -0.8, z0 - 80, 330, 0.4, 160, { ...fin, teinte: '#62675f' });
  for (let i = 0; i < 46; i += 1) {
    const a = Math.PI * (0.96 + (i / 45) * 0.88);
    const d = 118 + r() * 74;
    const [x, z] = [CX - 14 + Math.cos(a + Math.PI * 0) * d * 1.2, z0 + 24 + Math.sin(a) * d];
    if (x > x1 + 30) continue;
    const [l, p] = [10 + r() * 12, 10 + r() * 12];
    const h = 14 + r() ** 2 * 62;
    const matiere = h > 40 || r() < 0.3 ? 'tourBureaux' : 'tourLogements';
    const teinte = ['#a9b0bd', '#b9a896', '#c3c6cc', '#97a3b4', '#b58f7c'][Math.floor(r() * 5)];
    c.boite(matiere, x, -2, z, l, h, p, { ...fin, teinte, ry: Math.round(r() * 3) * 0.12 });
    if (h > 40) c.boite(matiere, x, h - 2, z, l * 0.68, 4 + r() * 7, p * 0.68, { ...fin, teinte });
  }
  // Deux grandes cheminées rayées
  for (const [x, z] of [[372, -146], [384, -152]]) for (let i = 0; i < 6; i += 1) c.cylindre('mat', x, i * 9, z, 3.4 - i * 0.3, 9, { ...fin, haut: 3.1 - i * 0.3, teinte: i % 2 ? '#c8442e' : '#e8e6df', segments: 14 });
}

/** Le phare, au bout de sa digue de rochers. */
export const PHARE = { x: 512, z: 66, y: 19.4 };
function digue(c) {
  const r = hasard(31);
  const { x, z } = PHARE;
  for (let i = 0; i < 74; i += 1) {
    const t = i / 73;
    const [px, pz] = [x1 + 6 + (x - x1 - 6) * t + (r() - 0.5) * 5, z0 + 92 + (z - z0 - 92) * t + (r() - 0.5) * 4];
    const s = 1.5 + r() * 1.7;
    c.forme('beton', new IcosahedronGeometry(1, 0), px, eau - 0.4 + r() * 0.9, pz, { rx: r() * 3, ry: r() * 3, sx: s, sy: s * 0.8, sz: s, teinte: ['#8d8a84', '#7b7872', '#9b978f'][i % 3] });
  }
  c.cylindre('beton', x, eau - 1, z, 6.4, 3.2, { ...fin, haut: 5.6, teinte: '#a8a49a', segments: 24 });
  for (let i = 0; i < 5; i += 1) c.cylindre('peint', x, 1.4 + i * 3.1, z, 2.5 - i * 0.22, 3.1, { ...fin, haut: 2.28 - i * 0.22, teinte: i % 2 ? '#f4f2ea' : '#c8342a', segments: 24 });
  c.cylindre('peint', x, 16.9, z, 2.1, 0.3, { ...fin, teinte: '#2b3036', segments: 24 });
  c.cylindre('enseigne', x, 17.2, z, 0.8, 2.2, { ...fin, teinte: '#fff0c8', segments: 16 });
  for (let k = 0; k < 10; k += 1) c.boite('metalSombre', x + Math.cos(k * 0.628) * 1.25, 17.2, z + Math.sin(k * 0.628) * 1.25, 0.07, 2.2, 0.07, { ...fin, teinte: '#2b3036' });
  c.cylindre('peint', x, 19.4, z, 1.6, 1.2, { ...fin, haut: 0.1, teinte: '#c8342a', segments: 20 });
}

/** lampes : à compléter, ce qui éclaire la nuit. masses : pareil, ce qui fait de l'ombre. */
export function construireQuai(c, { lampes, masses }) {
  c.dans('portQuai', 2.9);
  sols(c);
  bord(c);
  enceinte(c);
  piles(c, masses);
  bricoles(c);
  eclairage(c, lampes);
  c.dans('portLointain', 0);
  lointain(c);
  digue(c);
}
