import { BoxGeometry, TorusGeometry } from '../../lib/three.js';
import { plante } from '../appartement.js';
import { biseau } from '../pieces/atelier.js';
import { COMMERCES } from '../plan.js';
import { empiler, membre } from '../surfaces.js';
import { buis, coller, DEMI, fin, hasard, LAITON, salle, TAU, tasse } from './commun.js';
import { imprimesVille } from './imprimes.js';

/**
 * Horizon Capital, les bureaux des investisseurs, juste à côté de l'immeuble du joueur.
 * La façade regarde le sud (+z). En entrant : le bureau de Claire à gauche, le salon à droite, l'écran au fond.
 */

const K = COMMERCES.horizon;
const Z = K.facade;
const NOIR = '#16191c';
const VERT = '#1f3b36';
const NOYER = '#7c5233';
const SABLE = '#d8c7ab';

/* Façade */

function facade(c) {
  const [x0, x1] = [-16.6, -6.8];
  const [cx, l] = [(x0 + x1) / 2, x1 - x0];
  const acier = { ...fin, teinte: NOIR, arrondi: 0.004 };
  const { porte } = K;
  const [p0, p1] = [porte.x - porte.l / 2 - 0.05, porte.x + porte.l / 2 + 0.05];
  // Piliers de marbre vert, bandeau sombre
  for (const x of [x0 + 0.26, x1 - 0.26]) {
    c.boite('marbre', x, 0, Z - 0.05, 0.52, 2.62, 0.22, { teinte: '#3f6a5e' });
    c.boite('metal', x, 0, Z + 0.062, 0.54, 0.1, 0.03, { ...fin, teinte: LAITON });
  }
  c.boite('laque', cx, 2.6, Z - 0.02, l + 0.04, 0.5, 0.28, { teinte: VERT });
  c.boite('metal', cx, 2.585, Z + 0.112, l + 0.04, 0.016, 0.02, { ...fin, teinte: LAITON });
  c.boite('metal', cx, 3.085, Z + 0.112, l + 0.04, 0.016, 0.02, { ...fin, teinte: LAITON });
  // Grandes vitres du sol au bandeau
  const vitrer = (a, b, parts) => {
    const m = (a + b) / 2;
    c.boite('metalSombre', m, 0, Z - 0.05, b - a, 0.11, 0.1, { teinte: NOIR, arrondi: 0.004 });
    c.boite('metalSombre', m, 2.53, Z - 0.05, b - a, 0.07, 0.08, acier);
    for (let i = 0; i <= parts; i += 1) c.boite('metalSombre', a + (i * (b - a)) / parts, 0.1, Z - 0.05, 0.042, 2.45, 0.08, acier);
    c.panneau('vitrine', m, 1.32, Z - 0.05, b - a, 2.42);
    c.mur(m, 0, Z - 0.05, b - a, 2.6, 0.1);
  };
  vitrer(x0 + 0.52, p0, 3);
  vitrer(p1, x1 - 0.52, 3);
  for (const x of [p0, p1]) c.boite('metalSombre', x, 0, Z - 0.05, 0.07, 2.6, 0.12, { teinte: NOIR });
  c.boite('metalSombre', porte.x, porte.h, Z - 0.05, porte.l + 0.1, 0.05, 0.1, acier);
  c.panneau('vitrine', porte.x, (porte.h + 2.56) / 2 + 0.02, Z - 0.05, porte.l, 2.56 - porte.h - 0.06);
  c.boite('beton', porte.x, -0.03, Z - 0.08, porte.l + 0.2, 0.034, 0.5, { teinte: '#c9c4ba', solide: false });
  // Marquise fine, avec son ruban de lumière
  c.boite('metalSombre', porte.x, 2.66, Z + 0.6, 4.3, 0.42, 1.14, { ...fin, teinte: NOIR, arrondi: 0.012 });
  c.boite('enseigne', porte.x, 2.652, Z + 0.98, 3.9, 0.012, 0.06, { ...fin, teinte: '#ffe2ae' });
  for (const y of [2.675, 3.055]) c.boite('metal', porte.x, y, Z + 1.172, 4.3, 0.01, 0.006, { ...fin, teinte: LAITON });
  coller(c, 'horizon', { l: 3.7 }, porte.x, 2.872, Z + 1.176, { ry: 0, matiere: 'enseigneVille' });
  for (const s of [-1, 1]) c.forme('metalSombre', membre([porte.x + s * 1.9, 3.06, Z + 1.0], [porte.x + s * 1.9, 3.75, Z + 0.02], [0.012, 0.012], { cotes: 6, rangs: 1 }), 0, 0, 0, { teinte: NOIR });
  // Boules de buis dans des bacs de laiton patiné
  for (const s of [-1, 1]) {
    const x = porte.x + s * 1.35;
    c.boite('metal', x, 0, Z + 0.36, 0.5, 0.5, 0.5, { teinte: '#8d7443', arrondi: 0.012 });
    c.boite('mat', x, 0.48, Z + 0.36, 0.45, 0.02, 0.45, { ...fin, teinte: '#3b2b22' });
    c.cylindre('mat', x, 0.49, Z + 0.36, 0.022, 0.4, { ...fin, teinte: '#6b4f36', segments: 8 });
    buis(c, x, 1.1, Z + 0.36, 0.31, s > 0 ? 5 : 11);
  }
}

/* Volumes */

function murs(c) {
  const { x0, x1, z0, z1, h } = K;
  const [cx, cz, l, p] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  salle(c, { ...K, plafond: '#f7f4ee', moulure: '#f2eee6' }, { matiere: 'parquet' });
  c.boite('enduit', cx, 0, z0 - 0.06, l + 0.2, h, 0.12, { teinte: '#e9e2d5' });
  c.boite('enduit', x0 - 0.05, 0, cz, 0.1, h, p, { teinte: '#33514b' });
  c.boite('enduit', x1 + 0.05, 0, cz, 0.1, h, p, { teinte: '#e9e2d5' });
  c.boite('enduit', cx, 2.58, z1 - 0.06, l, h - 2.58, 0.1, { teinte: '#e9e2d5', solide: false });
  const plinthe = { ...fin, teinte: '#f4f0e8', arrondi: 0.006 };
  c.boite('peint', cx, 0, z0 + 0.012, l, 0.11, 0.024, plinthe);
  c.boite('peint', x1 - 0.012, 0, cz, 0.024, 0.11, p, plinthe);
  // Mur de tasseaux derrière Claire, éclairé par le haut, avec le soleil de laiton
  const [a, b] = [-16.05, -11.35];
  c.boite('mat', (a + b) / 2, 0, z0 + 0.012, b - a, h - 0.16, 0.02, { ...fin, teinte: '#1c1916' });
  const n = 56;
  for (let i = 0; i < n; i += 1) c.boite('bois', a + ((i + 0.5) * (b - a)) / n, 0.0, z0 + 0.04, 0.05, h - 0.17, 0.04, { ...fin, teinte: i % 5 === 2 ? '#8a5d3b' : NOYER, arrondi: 0.004 });
  // La lumière descend le long du bois : une corniche la cache, et protège le plafond.
  c.boite('bois', (a + b) / 2, h - 0.17, z0 + 0.12, b - a + 0.06, 0.035, 0.24, { ...fin, teinte: NOYER, arrondi: 0.004 });
  c.boite('bois', (a + b) / 2, h - 0.23, z0 + 0.23, b - a + 0.06, 0.07, 0.02, { ...fin, teinte: NOYER, arrondi: 0.004 });
  c.boite('lumineux', (a + b) / 2, h - 0.179, z0 + 0.18, b - a - 0.1, 0.008, 0.02, { ...fin, teinte: '#ffe2b4', force: 11 });
  soleil(c, -13.7, 1.95, z0 + 0.075);
}

/** L'emblème : un soleil sur une ligne d'horizon, en laiton, avec un halo derrière. */
function soleil(c, x, y, z) {
  c.cylindre('lumineux', x, y - 0.006, z, 0.31, 0.012, { ...fin, teinte: '#ffcf87', force: 2.2, rx: DEMI, segments: 40 });
  c.cylindre('metal', x, y - 0.012, z + 0.03, 0.29, 0.024, { ...fin, teinte: LAITON, rx: DEMI, segments: 44 });
  for (let i = 0; i < 4; i += 1) c.boite('metal', x, y - 0.4 - i * 0.075, z + 0.02, 1.25 - i * 0.26, 0.026, 0.024, { ...fin, teinte: LAITON, arrondi: 0.004 });
}

/* Mobilier */

/** Fauteuil de bureau ou de salon en cuir, piètement métal. cap : où regarde celui qui s'y assoit. */
function fauteuil(c, x, z, cap, cuir, { haut = 0.46, bureau = false } = {}) {
  const [s, k] = [Math.sin(cap), Math.cos(cap)];
  const pose = (matiere, dx, y, dz, l, h, p, o = {}) => c.boite(matiere, x + dx * k + dz * s, y, z - dx * s + dz * k, l, h, p, { ...fin, ry: cap, ...o });
  const doux = { teinte: cuir, arrondi: 0.05, segments: 4 };
  pose('tissu', 0, haut - 0.13, 0.02, 0.56, 0.14, 0.54, doux);
  pose('tissu', 0, haut - 0.02, -0.25, 0.54, bureau ? 0.66 : 0.5, 0.12, { ...doux, rx: 0 });
  for (const d of [-0.31, 0.31]) pose('tissu', d, haut - 0.1, 0, 0.075, 0.27, 0.5, { ...doux, arrondi: 0.034 });
  if (bureau) {
    c.cylindre('metal', x, 0.08, z, 0.028, haut - 0.2, { ...fin, teinte: '#c9ced2', segments: 14 });
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + cap;
      c.forme('metal', membre([x, 0.1, z], [x + Math.sin(a) * 0.29, 0.065, z + Math.cos(a) * 0.29], [0.02, 0.013], { cotes: 7, rangs: 1 }), 0, 0, 0, { teinte: '#c9ced2' });
      c.sphere('plastique', x + Math.sin(a) * 0.29, 0.03, z + Math.cos(a) * 0.29, 0.03, { teinte: '#1e2124', segments: 9 });
    }
  } else for (const [dx, dz] of [[-0.24, -0.22], [0.24, -0.22], [-0.24, 0.22], [0.24, 0.22]]) {
    c.forme('metal', membre([x + (dx * 1.08) * k + (dz * 1.08) * s, 0.006, z - (dx * 1.08) * s + (dz * 1.08) * k], [x + dx * k + dz * s, haut - 0.12, z - dx * s + dz * k], [0.009, 0.013], { cotes: 7, rangs: 1 }), 0, 0, 0, { teinte: LAITON });
  }
  c.mur(x, 0, z, 0.62, 0.8, 0.6);
}

function bureau(c) {
  const [x, z] = [-13.7, -11.95];
  const h = 0.75;
  c.boite('bois', x, h - 0.045, z, 2.1, 0.045, 0.9, { ...fin, teinte: NOYER, arrondi: 0.012 });
  c.boite('mat', x, h, z + 0.02, 0.95, 0.004, 0.6, { ...fin, teinte: '#22322f' });
  for (const s of [-1, 1]) {
    c.boite('bois', x + s * 0.93, 0, z, 0.05, h - 0.045, 0.78, { ...fin, teinte: NOYER, arrondi: 0.006 });
    c.boite('metal', x + s * 0.93, 0, z, 0.056, 0.02, 0.8, { ...fin, teinte: LAITON });
  }
  c.boite('bois', x, 0.22, z + 0.3, 1.82, 0.44, 0.03, { ...fin, teinte: '#6d4629' });
  c.mur(x, 0, z, 2.1, h, 0.9);
  // Portable, lampe, dossiers, tasse, cadre
  c.boite('metal', x - 0.1, h + 0.004, z - 0.02, 0.33, 0.014, 0.23, { ...fin, teinte: '#c9cdd1', arrondi: 0.005 });
  c.boite('metal', x - 0.1, h + 0.015, z + 0.13, 0.33, 0.21, 0.009, { ...fin, teinte: '#c9cdd1', arrondi: 0.004, rx: 0.34 });
  c.boite('peint', x + 0.42, h, z + 0.05, 0.23, 0.012, 0.31, { ...fin, teinte: '#f7f3ea', ry: 0.14 });
  c.boite('peint', x + 0.43, h + 0.012, z + 0.04, 0.23, 0.01, 0.31, { ...fin, teinte: '#e8c98a', ry: -0.08 });
  c.forme('metal', membre([x + 0.33, h + 0.02, z + 0.1], [x + 0.46, h + 0.035, z + 0.02], [0.005, 0.005], { cotes: 7, rangs: 1 }), 0, 0, 0, { teinte: LAITON });
  tasse(c, x + 0.68, h, z - 0.12, '#33514b');
  lampeBureau(c, x - 0.78, h, z + 0.05);
  // Les deux fauteuils des visiteurs
  for (const dx of [-0.52, 0.52]) fauteuil(c, x + dx, z + 1.22, Math.PI, '#b98a55');
  fauteuil(c, x, z - 0.82, 0, '#2b2f33', { bureau: true, haut: 0.5 });
}

function lampeBureau(c, x, y, z) {
  c.cylindre('metal', x, y, z, 0.075, 0.016, { ...fin, teinte: LAITON, segments: 24 });
  c.cylindre('metal', x, y + 0.016, z, 0.009, 0.32, { ...fin, teinte: LAITON, segments: 10 });
  // Abat-jour de verre vert, à l'ancienne
  c.forme('laque', empiler([[0, 0.14, 0.075], [0.03, 0.142, 0.077], [0.075, 0.1, 0.045], [0.088, 0.05, 0.02]], { cotes: 26, rangs: 7, n: 2.4, bas: false }), x, y + 0.29, z, { teinte: '#1f6b52' });
  c.boite('lumineux', x, y + 0.3, z, 0.2, 0.02, 0.05, { ...fin, teinte: '#ffe4b0', force: 9, arrondi: 0.008 });
  c.sphere('metal', x, y + 0.385, z, 0.012, { teinte: LAITON, segments: 10 });
}

function salon(c) {
  const { x1 } = K;
  const [tx, tz] = [-9.25, -11.35];
  // Tapis rond à anneaux
  [[1.42, '#c9b48f'], [1.3, '#33514b'], [1.18, '#d8c7ab'], [0.62, '#b9683f'], [0.54, '#d8c7ab']].forEach(([r, teinte], i) => c.cylindre('tissu', tx, 0.0, tz, r, 0.008 + i * 0.0016, { ...fin, teinte, segments: 56 }));
  // Canapé le long du mur de l'est
  const sx = x1 - 0.52;
  const vert = { teinte: '#2f6257', arrondi: 0.06, segments: 4, solide: false };
  c.boite('bois', sx, 0.06, tz, 0.86, 0.1, 2.36, { ...fin, teinte: '#5d3f28', arrondi: 0.01 });
  for (const s of [-1, 1]) for (const dx of [-0.34, 0.34]) c.cylindre('metal', sx + dx, 0, tz + s * 1.06, 0.016, 0.07, { ...fin, teinte: LAITON, segments: 10 });
  for (const s of [-1, 1]) c.boite('tissu', sx - 0.06, 0.16, tz + s * 0.545, 0.74, 0.27, 1.08, vert);
  c.boite('tissu', sx + 0.31, 0.16, tz, 0.24, 0.68, 2.36, vert);
  for (const s of [-1, 1]) c.boite('tissu', sx, 0.16, tz + s * 1.13, 0.86, 0.46, 0.18, vert);
  c.boite('tissu', sx + 0.1, 0.44, tz + 0.82, 0.14, 0.36, 0.4, { ...fin, teinte: '#e2ab3f', arrondi: 0.06, segments: 4, rz: -0.24, ry: 0.2 });
  c.boite('tissu', sx + 0.1, 0.44, tz - 0.86, 0.14, 0.36, 0.4, { ...fin, teinte: '#d8c7ab', arrondi: 0.06, segments: 4, rz: -0.24, ry: -0.15 });
  c.mur(sx + 0.05, 0, tz, 0.86, 0.84, 2.36);
  // Table basse : deux disques de marbre qui se chevauchent
  for (const [dx, dz, r, h] of [[-0.12, 0.2, 0.42, 0.33], [0.22, -0.36, 0.3, 0.42]]) {
    c.cylindre('marbre', tx + dx, h, tz + dz, r, 0.026, { ...fin, teinte: '#ffffff', segments: 44 });
    c.forme('metal', new TorusGeometry(r, 0.008, 7, 48), tx + dx, h + 0.013, tz + dz, { rx: DEMI, teinte: LAITON });
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * TAU + 0.4;
      c.cylindre('metal', tx + dx + Math.sin(a) * r * 0.72, 0, tz + dz + Math.cos(a) * r * 0.72, 0.009, h, { ...fin, teinte: LAITON, segments: 9 });
    }
  }
  c.mur(tx, 0, tz, 0.86, 0.44, 0.9);
  tasse(c, tx - 0.22, 0.356, tz + 0.34);
  // Livres et petite plante sur la table
  c.boite('peint', tx + 0.02, 0.356, tz + 0.14, 0.24, 0.028, 0.18, { ...fin, teinte: '#b9683f', ry: 0.4 });
  c.boite('peint', tx + 0.02, 0.384, tz + 0.14, 0.21, 0.024, 0.16, { ...fin, teinte: '#f4efe4', ry: 0.12 });
  plante(c, tx + 0.24, 0.446, tz - 0.36, { taille: 0.55, graine: 61, feuilles: 10, pot: '#33514b' });
  fauteuil(c, tx - 1.05, tz - 0.55, 1.15, '#c9853f', { haut: 0.42 });
}

/** Console sous l'écran, trophées et livres. */
function console_(c) {
  const [x, z] = [-9.2, K.z0 + 0.24];
  c.boite('bois', x, 0.24, z, 2.9, 0.42, 0.42, { ...fin, teinte: NOYER, arrondi: 0.01 });
  for (let i = 0; i < 4; i += 1) c.boite('bois', x - 1.09 + i * 0.727, 0.27, z + 0.212, 0.7, 0.36, 0.012, { ...fin, teinte: '#8a5d3b', arrondi: 0.004 });
  for (const dx of [-1.3, 1.3]) for (const dz of [-0.15, 0.15]) c.cylindre('metal', x + dx, 0, z + dz, 0.013, 0.24, { ...fin, teinte: LAITON, segments: 9 });
  c.mur(x, 0, z, 2.9, 0.7, 0.42);
  c.tour('metal', x - 1.18, 0.66, z, [[0.06, 0], [0.06, 0.012], [0.014, 0.03], [0.012, 0.08], [0.05, 0.12], [0.068, 0.2], [0.064, 0.205], [0.04, 0.125], [0, 0.11]], { teinte: LAITON, segments: 26 });
  c.sphere('laque', x - 0.92, 0.74, z + 0.02, 0.08, { teinte: '#33514b', segments: 20 });
  c.sphere('metal', x + 0.98, 0.7, z, 0.04, { teinte: LAITON, segments: 16 });
  for (let i = 0; i < 6; i += 1) c.boite('peint', x + 1.1 + i * 0.042, 0.66, z, 0.036, 0.2 + (i % 3) * 0.025, 0.15, { ...fin, teinte: ['#b9683f', '#33514b', '#e2ab3f', '#f4efe4', '#26344a', '#8a5a7c'][i], arrondi: 0.003 });
  // Cadre de l'écran ; son image est vivante, elle est posée par le jeu
  c.boite('plastique', x, 1.06, K.z0 + 0.03, 2.66, 1.52, 0.05, { ...fin, teinte: '#111417', arrondi: 0.012 });
}

/** Bibliothèque sur toute la longueur du mur de l'ouest. */
function bibliotheque(c) {
  const { x0 } = K;
  const [z0, z1] = [-13.9, -10.1];
  const [cz, p] = [(z0 + z1) / 2, z1 - z0];
  const x = x0 + 0.17;
  const r = hasard(431);
  for (const z of [z0, z0 + p / 3, z0 + (2 * p) / 3, z1]) c.boite('bois', x, 0, z, 0.32, 2.5, 0.036, { ...fin, teinte: NOYER, arrondi: 0.004 });
  const niveaux = [0.06, 0.52, 0.94, 1.36, 1.78, 2.2];
  for (const y of niveaux) c.boite('bois', x, y, cz, 0.32, 0.028, p, { ...fin, teinte: NOYER, arrondi: 0.004 });
  c.boite('bois', x, 2.47, cz, 0.34, 0.035, p + 0.05, { ...fin, teinte: NOYER, arrondi: 0.004 });
  c.mur(x, 0, cz, 0.34, 2.5, p);
  const dos = ['#7a3b2c', '#26423c', '#c99a45', '#e9dfca', '#2b3a55', '#5b4a6b', '#a85a3a', '#4a5a4a', '#d4c4a6', '#1f2a33'];
  niveaux.forEach((y, n) => {
    if (n) c.boite('lumineux', x + 0.13, y - 0.008, cz, 0.008, 0.006, p - 0.08, { ...fin, teinte: '#ffe2b4', force: 6 });
    for (let k = 0; k < 3; k += 1) {
      const [a, b] = [z0 + (k * p) / 3 + 0.04, z0 + ((k + 1) * p) / 3 - 0.04];
      let z = a;
      const vide = (n * 3 + k) % 4 === 1;
      while (z < (vide ? a + (b - a) * 0.5 : b - 0.05)) {
        const [e, h] = [0.02 + r() * 0.032, 0.22 + r() * 0.13];
        const large = 0.19 + r() * 0.05;
        c.forme('peint', biseau(large, h, e, 0.0024), x - 0.01, y + 0.028 + h / 2, z + e / 2, { teinte: dos[Math.floor(r() * dos.length)], silhouette: new BoxGeometry(large, h, e) });
        z += e + 0.002;
      }
      if (!vide) continue;
      const m = a + (b - a) * 0.75;
      if ((n + k) % 3 === 0) plante(c, x, y + 0.028, m, { taille: 0.5, graine: 70 + n, feuilles: 9, pot: '#d8c7ab' });
      else if ((n + k) % 3 === 1) c.tour('peint', x, y + 0.028, m, [[0, 0], [0.06, 0], [0.085, 0.07], [0.05, 0.16], [0.022, 0.2], [0.032, 0.25], [0.028, 0.25], [0, 0.2]], { teinte: '#b9683f', segments: 24 });
      else {
        c.cylindre('metal', x, y + 0.028, m, 0.05, 0.014, { ...fin, teinte: LAITON, segments: 20 });
        c.sphere('laque', x, y + 0.16, m, 0.085, { teinte: '#2f6d8f', segments: 22 });
        c.forme('metal', new TorusGeometry(0.1, 0.005, 6, 32), x, y + 0.16, m, { ry: 0.5, teinte: LAITON });
      }
    }
  });
}

function table_haute(c) {
  // Mange-debout près de la vitre, où Viktor prend son café
  const [x, z] = [-15.35, -8.3];
  c.tour('metalSombre', x, 0, z, [[0.25, 0], [0.25, 0.014], [0.05, 0.04], [0.026, 0.09], [0.026, 1.04], [0.08, 1.07]], { teinte: NOIR, segments: 26 });
  c.cylindre('bois', x, 1.07, z, 0.34, 0.034, { ...fin, teinte: NOYER, segments: 40 });
  c.mur(x, 0, z, 0.5, 1.1, 0.5);
  tasse(c, x + 0.12, 1.104, z + 0.05);
  c.boite('peint', x - 0.13, 1.104, z - 0.03, 0.2, 0.008, 0.27, { ...fin, teinte: '#f4efe4', ry: 0.5 });
}

/** Un anneau de lumière suspendu à trois fils. */
function anneau(c, x, y, z, r) {
  c.forme('metal', new TorusGeometry(r, 0.018, 8, 64), x, y + 0.012, z, { rx: DEMI, teinte: LAITON });
  c.forme('lumineux', new TorusGeometry(r, 0.0165, 6, 64), x, y - 0.006, z, { rx: DEMI, teinte: '#ffe9c8', force: 7 });
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.5;
    c.forme('metalSombre', membre([x + Math.sin(a) * r, y + 0.02, z + Math.cos(a) * r], [x, K.h - 0.03, z], [0.0028, 0.0028], { cotes: 4, rangs: 1 }), 0, 0, 0, { teinte: NOIR });
  }
  c.cylindre('metal', x, K.h - 0.03, z, 0.07, 0.03, { ...fin, teinte: LAITON, segments: 24 });
}

function tableaux(c) {
  // Deux grandes toiles au-dessus du canapé : des collines et une mer, en aplats
  const x = K.x1 - 0.022;
  for (const [cle, z] of [['toile-collines', -12.1], ['toile-mer', -10.6]]) {
    c.boite('bois', x, 1.18, z, 0.036, 1.16, 1.16, { ...fin, teinte: '#caa574', arrondi: 0.004 });
    c.forme('imprimeVille', imprimesVille().plan(cle, { l: 1.1 }), x - 0.0195, 1.76, z, { ry: -DEMI, uvMonde: false });
  }
}

function interieur(c) {
  bureau(c);
  salon(c);
  console_(c);
  bibliotheque(c);
  table_haute(c);
  tableaux(c);
  anneau(c, -13.7, 2.1, -11.7, 0.62);
  anneau(c, -9.25, 2.0, -11.35, 0.52);
  anneau(c, -9.25, 2.24, -11.35, 0.32);
  for (const x of [-15.2, -13.1, -11.0, -8.9]) for (const z of [-8.5, -10.1]) {
    c.cylindre('peint', x, K.h - 0.006, z, 0.058, 0.007, { ...fin, teinte: '#f7f4ee', segments: 22 });
    c.cylindre('lumineux', x, K.h - 0.01, z, 0.044, 0.005, { ...fin, teinte: '#fff0d6', force: 34, segments: 18 });
  }
  // Grandes plantes, paillasson, porte-parapluies
  plante(c, -7.6, 0, -13.55, { taille: 2.1, graine: 17, feuilles: 20, pot: SABLE });
  plante(c, -7.6, 0, -7.95, { taille: 1.8, graine: 29, feuilles: 18, pot: '#33514b' });
  plante(c, -15.95, 0, -9.55, { taille: 1.5, graine: 41, feuilles: 16, pot: SABLE });
  c.boite('mat', K.porte.x, 0, K.z1 - 0.72, 1.2, 0.014, 0.7, { ...fin, teinte: '#2b2f2e' });
}

/** façade dans la zone courante, l'intérieur dans la sienne. */
export function construireHorizon(c) {
  facade(c);
  const { zone, maille } = c;
  c.dans('horizon', 0.55);
  murs(c);
  interieur(c);
  c.dans(zone, maille);
}
