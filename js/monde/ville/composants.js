import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute } from '../../lib/three.js';
import { plante } from '../appartement.js';
import { biseau } from '../pieces/atelier.js';
import { COMMERCES } from '../plan.js';
import { membre } from '../surfaces.js';
import { coller, DEMI, fin, hasard, LAITON, TAU } from './commun.js';

/**
 * composants.shop, la boutique de composants, à côté de la boulangerie. La façade regarde le nord (-z).
 * De la rue : le comptoir à gauche, la table de démonstration à droite, le mur de cartes graphiques au fond.
 * Ce qui se vend n'est pas ici : voir etalage.js. Ici, seulement ce qui ne bouge jamais.
 */

const K = COMMERCES.composants;
const Z = K.facade;
const NOIR = '#17191c';
const CHENE = '#b98d5e';
const BLANC = '#eceeee';
const ORANGE = '#e2583e';

/** Bloc aux arêtes cassées, posé sur y : quarante-quatre triangles seulement. */
function bloc(c, matiere, x, y, z, l, h, p, teinte, b = 0.004, o = {}) {
  return c.forme(matiere, biseau(l, h, p, b), x, y + h / 2, z, { teinte, silhouette: new BoxGeometry(l, h, p), ...o });
}

/* Devanture */

function facade(c) {
  const [xa, xb] = [-16.85, -4.75];
  const [cx, l] = [(xa + xb) / 2, xb - xa];
  const { porte } = K;
  const [p0, p1] = [porte.x - porte.l / 2 - 0.05, porte.x + porte.l / 2 + 0.05];
  // Piliers de béton lisse aux deux bouts, grandes vitres du sol au bandeau
  for (const x of [xa + 0.02, xb - 0.02]) c.boite('beton', x, 0, Z + 0.06, 0.34, 2.64, 0.26, { teinte: '#d9dbdc' });
  const vitrer = (a, b, parts) => {
    const m = (a + b) / 2;
    c.boite('beton', m, 0, Z + 0.06, b - a, 0.1, 0.18, { teinte: '#c4c7c9' });
    for (const y of [0.1, 2.55]) bloc(c, 'metalSombre', m, y, Z + 0.06, b - a, 0.055, 0.09, NOIR);
    for (let i = 0; i <= parts; i += 1) bloc(c, 'metalSombre', a + (i * (b - a)) / parts, 0.1, Z + 0.06, 0.045, 2.5, 0.09, NOIR);
    c.panneau('vitrine', m, 1.34, Z + 0.07, b - a, 2.42, { ry: Math.PI });
    c.mur(m, 0, Z + 0.06, b - a, 2.6, 0.12);
  };
  vitrer(xa + 0.2, p0, 3);
  vitrer(p1, xb - 0.2, 4);
  for (const x of [p0, p1]) c.boite('metalSombre', x, 0, Z + 0.06, 0.07, 2.62, 0.12, { teinte: NOIR });
  bloc(c, 'metalSombre', porte.x, porte.h, Z + 0.06, porte.l + 0.1, 0.05, 0.1, NOIR);
  c.panneau('vitrine', porte.x, (porte.h + 2.56) / 2 + 0.02, Z + 0.07, porte.l, 2.56 - porte.h - 0.06, { ry: Math.PI });
  c.boite('beton', porte.x, -0.03, Z + 0.1, porte.l + 0.2, 0.034, 0.5, { teinte: '#c9c4ba', solide: false });
  // Bandeau sombre, filet de lumière, lettres
  c.boite('metalSombre', cx, 2.61, Z + 0.02, l + 0.1, 0.47, 0.28, { teinte: '#1d2024' });
  for (let i = 1; i < 9; i += 1) c.boite('mat', xa + (l * i) / 9, 2.63, Z - 0.1212, 0.006, 0.43, 0.002, { ...fin, teinte: '#0b0c0e' });
  c.boite('enseigne', cx, 2.6, Z - 0.1, l, 0.012, 0.034, { ...fin, teinte: '#ffb48f' });
  coller(c, 'composants', { h: 0.43 }, porte.x, 2.85, Z - 0.1235, { matiere: 'enseigneVille' });
  // Casquette fine au-dessus du trottoir, avec ses spots
  bloc(c, 'metalSombre', cx, 3.08, Z - 0.42, l + 0.16, 0.055, 1.14, '#1d2024');
  for (let i = 0; i < 7; i += 1) {
    const x = xa + (l * (i + 0.5)) / 7;
    c.cylindre('metal', x, 3.074, Z - 0.58, 0.052, 0.008, { ...fin, teinte: '#c4c9ce', segments: 18 });
    c.cylindre('enseigne', x, 3.071, Z - 0.58, 0.038, 0.005, { ...fin, teinte: '#fff0dc', segments: 16 });
  }
  coller(c, 'horaires', { h: 0.2 }, p1 + 0.27, 1.5, Z + 0.062);
  // Deux grands bacs d'herbes hautes
  for (const x of [p0 - 0.55, p1 + 0.75]) {
    bloc(c, 'beton', x, 0, Z - 0.32, 0.78, 0.44, 0.36, '#b9bcbe', 0.01);
    c.mur(x, 0, Z - 0.32, 0.78, 0.6, 0.36);
    c.boite('mat', x, 0.43, Z - 0.32, 0.72, 0.02, 0.3, { ...fin, teinte: '#3b2b22' });
    herbes(c, x, 0.44, Z - 0.32, x < porte.x ? 17 : 29);
  }
}

/** Touffe de graminées : de longues feuilles qui retombent. */
function herbes(c, x, y, z, graine) {
  const r = hasard(graine);
  const [positions, normales, uv, couleurs, indices] = [[], [], [], [], []];
  const teinte = new Color();
  for (let i = 0; i < 110; i += 1) {
    const [px, pz, a] = [(r() - 0.5) * 0.66, (r() - 0.5) * 0.22, r() * TAU];
    const [h, penche, large] = [0.3 + r() * 0.34, 0.1 + r() * 0.24, 0.006 + r() * 0.004];
    const [ux, uz] = [Math.sin(a), Math.cos(a)];
    teinte.set(['#7d8f4e', '#93a35c', '#66793f', '#b3b577'][Math.floor(r() * 4)]);
    const base = positions.length / 3;
    for (let k = 0; k <= 4; k += 1) {
      const t = k / 4;
      const [d, haut, l] = [penche * t * t, h * (t - 0.22 * t * t), large * (1 - t * 0.85)];
      const ombre = 0.55 + 0.45 * t;
      for (const s of [-1, 1]) {
        positions.push(px + ux * d + uz * l * s, haut, pz + uz * d - ux * l * s);
        normales.push(ux * 0.5, 0.86, uz * 0.5);
        uv.push(0, 0);
        couleurs.push(teinte.r * ombre, teinte.g * ombre, teinte.b * ombre);
      }
      if (k) indices.push(base + k * 2 - 2, base + k * 2 - 1, base + k * 2, base + k * 2, base + k * 2 - 1, base + k * 2 + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  c.forme('feuille', g, x, y, z, { uvMonde: false, couleurs: true });
}

/* Volumes */

function murs(c) {
  const { x0, x1, z0, z1, h } = K;
  const [cx, cz, l, p] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  c.boite('betonPoli', cx, -0.16, cz - 0.08, l + 0.1, 0.16, p + 0.3, { teinte: '#e4e6e7' });
  c.boite('enduit', cx, h, cz, l + 0.2, 0.08, p + 0.3, { teinte: '#f1f3f3', solide: false });
  c.boite('enduit', cx, 0, z1 + 0.06, l + 0.3, h, 0.12, { teinte: '#e6e9e9' });
  c.boite('enduit', x0 - 0.05, 0, cz, 0.1, h, p, { teinte: '#e6e9e9' });
  c.boite('enduit', x1 + 0.05, 0, cz, 0.1, h, p, { teinte: '#33383d' });
  c.boite('enduit', cx, 2.6, z0 - 0.07, l, h - 2.6, 0.1, { teinte: '#e6e9e9', solide: false });
  // Pistes de laiton dans le sol, comme sur une carte mère : elles mènent aux rayons
  const piste = (points) => {
    for (let i = 1; i < points.length; i += 1) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const long = Math.hypot(bx - ax, bz - az);
      c.boite('metal', (ax + bx) / 2, -0.001, (az + bz) / 2, 0.022, 0.003, long + 0.02, { ...fin, teinte: LAITON, ry: Math.atan2(bx - ax, bz - az) });
    }
    const [x, z] = points.at(-1);
    c.cylindre('metal', x, -0.001, z, 0.06, 0.0034, { ...fin, teinte: LAITON, segments: 24 });
    c.cylindre('mat', x, -0.001, z, 0.026, 0.0038, { ...fin, teinte: '#2b2f33', segments: 18 });
  };
  piste([[-11.7, 7.7], [-11.7, 9.0], [-10.5, 10.2], [-10.5, 13.05]]);
  piste([[-11.5, 7.7], [-11.5, 8.35], [-9.95, 9.9], [-7.15, 9.9]]);
  piste([[-11.9, 7.7], [-11.9, 8.5], [-12.6, 9.2], [-15.75, 9.2]]);
  piste([[-10.3, 10.6], [-10.3, 12.2], [-9.7, 12.8], [-8.0, 12.8]]);
  // Nid d'abeille de lumière au plafond
  const r = 0.62;
  const cotes = new Map();
  for (const [q, s] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]) {
    const [hx, hz] = [-11.4 + r * 1.5 * q, 10.45 + r * Math.sqrt(3) * (s + q / 2)];
    for (let i = 0; i < 6; i += 1) {
      const [a, b] = [(i * TAU) / 6, ((i + 1) * TAU) / 6];
      const [ax, az, bx, bz] = [hx + Math.cos(a) * r, hz + Math.sin(a) * r, hx + Math.cos(b) * r, hz + Math.sin(b) * r];
      cotes.set(`${((ax + bx) / 2).toFixed(2)}/${((az + bz) / 2).toFixed(2)}`, [ax, az, bx, bz]);
    }
  }
  for (const [ax, az, bx, bz] of cotes.values()) {
    const pose = { ...fin, ry: Math.atan2(bx - ax, bz - az) };
    c.boite('metalSombre', (ax + bx) / 2, h - 0.034, (az + bz) / 2, 0.036, 0.03, r - 0.05, { ...pose, teinte: '#d9dcdd' });
    c.boite('lumineux', (ax + bx) / 2, h - 0.046, (az + bz) / 2, 0.024, 0.012, r - 0.06, { ...pose, teinte: '#f4f7ff', force: 24 });
  }
  // Rails de spots le long des rayons
  for (const [x, z, long, axe] of [[-11.3, 12.7, 9.6, 'x'], [-15.5, 10.8, 4.6, 'z'], [-7.55, 10.8, 3.4, 'z']]) {
    c.boite('metalSombre', x, h - 0.03, z, axe === 'x' ? long : 0.034, 0.03, axe === 'x' ? 0.034 : long, { ...fin, teinte: NOIR });
    const n = Math.round(long / 1.15);
    for (let i = 0; i < n; i += 1) {
      const d = ((i + 0.5) / n - 0.5) * long;
      const [sx, sz] = axe === 'x' ? [x + d, z] : [x, z + d];
      const vers = axe === 'x' ? [0, 0.1] : [x < -10 ? -0.1 : 0.1, 0];
      c.forme('metalSombre', membre([sx, h - 0.05, sz], [sx + vers[0], h - 0.19, sz + vers[1]], [0.036, 0.036], { cotes: 12, rangs: 1 }), 0, 0, 0, { teinte: NOIR });
      c.sphere('lumineux', sx + vers[0] * 1.04, h - 0.186, sz + vers[1] * 1.04, 0.027, { teinte: '#fff2df', force: 26, segments: 8 });
    }
  }
}

/* Rayons */

/**
 * Étagère d'acier avec sa réglette d'étiquettes. La réglette cache un ruban de lumière qui éclaire dessous.
 * axe 'x' : elle court le long de x et regarde -z. axe 'z' : le long de z, et regarde +x.
 */
function etagere(c, axe, [x, y, z], long, profondeur, { force = 6 } = {}) {
  if (axe === 'x') {
    bloc(c, 'metalSombre', x, y - 0.022, z, long, 0.022, profondeur, NOIR, 0.003);
    bloc(c, 'metalSombre', x, y - 0.092, z - profondeur / 2 - 0.003, long, 0.094, 0.006, NOIR, 0.0015);
    c.boite('lumineux', x, y - 0.036, z - profondeur / 2 + 0.02, long - 0.1, 0.008, 0.016, { ...fin, teinte: '#fff6ea', force });
  } else {
    bloc(c, 'metalSombre', x, y - 0.022, z, profondeur, 0.022, long, NOIR, 0.003);
    bloc(c, 'metalSombre', x + profondeur / 2 + 0.003, y - 0.092, z, 0.006, 0.094, long, NOIR, 0.0015);
    c.boite('lumineux', x + profondeur / 2 - 0.02, y - 0.036, z, 0.016, 0.008, long - 0.1, { ...fin, teinte: '#fff6ea', force });
  }
}

const cleDe = ({ piece, niveau, pack }) => (piece ? `prix-${piece}-${niveau}` : `prix-pack-${pack}`);

function murDuFond(c) {
  const { z1 } = K;
  const [a, b] = [-16.3, -6.2];
  const [cx, l] = [(a + b) / 2, b - a];
  // Meubles bas blancs, plateau de chêne
  bloc(c, 'laque', cx, 0.06, 13.87, l, 0.5, 0.42, BLANC, 0.006);
  c.boite('mat', cx, 0, 13.89, l - 0.04, 0.06, 0.36, { ...fin, teinte: '#2b2f33' });
  for (let i = 1; i < 11; i += 1) c.boite('mat', a + (l * i) / 11, 0.075, 13.6595, 0.006, 0.47, 0.002, { ...fin, teinte: '#9aa0a4' });
  bloc(c, 'bois', cx, 0.56, 13.86, l + 0.03, 0.035, 0.46, CHENE, 0.006);
  c.mur(cx, 0, 13.87, l, 2.4, 0.46);
  // Tasseaux de chêne sur un feutre sombre
  c.boite('tissu', cx, 0.595, z1 - 0.008, l, 1.85, 0.012, { ...fin, teinte: '#2a2e33' });
  const n = Math.round(l / 0.082);
  for (let i = 0; i < n; i += 1) c.boite('bois', a + (l * (i + 0.5)) / n, 0.595, z1 - 0.026, 0.034, 1.85, 0.026, { ...fin, teinte: ['#b98d5e', '#a97e52', '#c39a6b'][(i * 7) % 3] });
  etagere(c, 'x', [cx, 0.98, 13.9], l, 0.3);
  etagere(c, 'x', [cx, 1.62, 13.9], l, 0.3);
  // Corniche du haut, qui éclaire la rangée la plus haute
  bloc(c, 'bois', cx, 2.42, 13.9, l + 0.03, 0.05, 0.36, CHENE, 0.005);
  bloc(c, 'bois', cx, 2.35, 13.73, l + 0.03, 0.08, 0.02, CHENE, 0.004);
  c.boite('lumineux', cx, 2.405, 13.77, l - 0.1, 0.01, 0.02, { ...fin, teinte: '#fff6ea', force: 9 });
  for (const x of [a, -9.42, b]) bloc(c, 'metalSombre', x, 0.595, 13.9, 0.03, 1.83, 0.3, NOIR, 0.003);
}

function rayonnage(c) {
  const [z0, z1] = [8.27, 13.39];
  const [cz, long] = [(z0 + z1) / 2, z1 - z0];
  const x = -16.46;
  for (let i = 0; i <= 4; i += 1) for (const dx of [-0.235, 0.235]) bloc(c, 'metalSombre', x + dx, 0, z0 + (long * i) / 4, 0.03, 2.42, 0.03, NOIR, 0.003);
  for (const y of [0.36, 1.1, 1.54, 2.0]) etagere(c, 'z', [x, y, cz], long, 0.5, { force: y > 1.6 ? 9 : 6 });
  c.boite('laque', x, 0.02, cz, 0.46, 0.22, long - 0.04, { ...fin, teinte: BLANC });
  c.mur(x, 0, cz, 0.52, 2.3, long);
  // En haut, les cartons du stock
  [[8.62, 'cube'], [9.12, 'gx'], [9.62, 'gx'], [10.35, 'cube'], [11.0, 'cube'], [11.7, 'gx'], [12.15, 'gx'], [12.85, 'cube']].forEach(([z, quoi], i) => carton(c, x + 0.03, 2.0, z, quoi, i, DEMI));
}

/** Carton d'emballage, sa face imprimée vers « ry ». */
function carton(c, x, y, z, quoi, i, ry) {
  const [l, h, p] = quoi === 'cube' ? [0.5, 0.33, 0.36] : [0.4, 0.24, 0.3];
  const tourne = Math.abs(Math.sin(ry)) > 0.5;
  bloc(c, 'carton', x, y, z, tourne ? p : l, h, tourne ? l : p, quoi === 'cube' ? '#e8e4da' : '#24272b', 0.006, { ry: ((i % 3) - 1) * 0.04 });
  const d = p / 2 + 0.003;
  coller(c, `carton-${quoi}`, { l: l * 0.86 }, x + Math.sin(ry) * d, y + h * 0.5, z + Math.cos(ry) * d, { ry: ry + ((i % 3) - 1) * 0.04 });
}

function comptoir(c) {
  const [x, z0, z1] = [-6.3, 9.25, 12.45];
  const [cz, long] = [(z0 + z1) / 2, z1 - z0];
  const l = 0.66;
  c.boite('mat', x, 0, cz, l - 0.08, 0.08, long - 0.08, { ...fin, teinte: '#101214' });
  c.boite('lumineux', x - l / 2 + 0.045, 0.07, cz, 0.012, 0.01, long - 0.12, { ...fin, teinte: '#ffb48f', force: 5 });
  bloc(c, 'laque', x, 0.08, cz, l, 0.84, long, '#24282c', 0.006);
  const n = 38;
  for (let i = 0; i < n; i += 1) c.boite('bois', x - l / 2 - 0.012, 0.12, z0 + (long * (i + 0.5)) / n, 0.024, 0.74, 0.044, { ...fin, teinte: ['#b98d5e', '#a97e52', '#c39a6b'][(i * 5) % 3] });
  // Vitrine des processeurs et de la mémoire
  const [va, vb] = [z0, 11.62];
  const [vz, vl] = [(va + vb) / 2, vb - va];
  c.boite('tissu', x, 0.92, vz, l - 0.05, 0.028, vl - 0.05, { ...fin, teinte: '#30353b' });
  for (const [dx, dz, a, b] of [[-l / 2 + 0.012, 0, 0.024, vl], [l / 2 - 0.012, 0, 0.024, vl], [0, -vl / 2 + 0.012, l, 0.024], [0, vl / 2 - 0.012, l, 0.024]]) {
    bloc(c, 'metalSombre', x + dx, 0.92, vz + dz, a, 0.02, b, NOIR, 0.003);
    bloc(c, 'metalSombre', x + dx, 1.075, vz + dz, a, 0.018, b, NOIR, 0.003);
  }
  for (const dx of [-l / 2 + 0.012, l / 2 - 0.012]) for (const z of [va + 0.012, vb - 0.012]) bloc(c, 'metalSombre', x + dx, 0.93, z, 0.02, 0.15, 0.02, NOIR, 0.003);
  c.boite('lumineux', x + l / 2 - 0.035, 1.066, vz, 0.014, 0.008, vl - 0.1, { ...fin, teinte: '#fff6ea', force: 6 });
  c.boite('lumineux', x - l / 2 + 0.035, 1.066, vz, 0.014, 0.008, vl - 0.1, { ...fin, teinte: '#fff6ea', force: 4 });
  c.forme('vitrine', new BoxGeometry(l - 0.03, 0.008, vl - 0.03), x, 1.087, vz, { teinte: '#ffffff' });
  c.panneau('vitrine', x - l / 2 + 0.006, 1.0, vz, vl - 0.04, 0.14, { ry: DEMI });
  // Bout plein : caisse, lecteur de carte, reprise des pièces
  const [cb, cl] = [(vb + z1) / 2, z1 - vb];
  bloc(c, 'laque', x, 0.92, cb, l, 0.13, cl, '#24282c', 0.005);
  bloc(c, 'bois', x, 1.05, cb, l + 0.03, 0.042, cl + 0.01, CHENE, 0.006);
  const y = 1.092;
  c.boite('plastique', x + 0.1, y, cb + 0.24, 0.15, 0.012, 0.2, { ...fin, teinte: '#d3d7d9' });
  c.boite('plastique', x + 0.12, y + 0.01, cb + 0.24, 0.03, 0.14, 0.04, { ...fin, teinte: '#d3d7d9' });
  c.boite('plastique', x + 0.1, y + 0.1, cb + 0.24, 0.014, 0.2, 0.29, { ...fin, teinte: '#1a1d20', rz: 0.2 });
  c.boite('plastique', x - 0.18, y, cb + 0.22, 0.13, 0.02, 0.08, { ...fin, teinte: '#22262a' });
  c.boite('lumineux', x - 0.205, y + 0.0205, cb + 0.22, 0.05, 0.002, 0.06, { ...fin, teinte: '#bfe9ff', force: 0.9 });
  bloc(c, 'metalSombre', x - 0.2, y, cb - 0.12, 0.05, 0.012, 0.3, NOIR, 0.003);
  bloc(c, 'metalSombre', x - 0.2, y + 0.006, cb - 0.12, 0.008, 0.14, 0.29, NOIR, 0.002);
  coller(c, 'panneau-reprise', { l: 0.27 }, x - 0.2055, y + 0.0765, cb - 0.12, { ry: -DEMI });
  c.mur(x, 0, cz, l + 0.04, 1.12, long);
  // Portillons, pour que le vendeur reste chez lui
  for (const z of [z0 + 0.04, z1 - 0.04]) {
    bloc(c, 'bois', -5.42, 0.18, z, 1.02, 0.82, 0.035, CHENE, 0.006);
    c.mur(-5.42, 0, z, 1.1, 1.2, 0.08);
  }
  // Derrière lui : étagères de cartons, et le mot de la maison en néon
  for (const y2 of [1.42, 1.86]) {
    bloc(c, 'bois', -5.04, y2 - 0.03, 11.3, 0.32, 0.03, 4.6, CHENE, 0.005);
    c.boite('lumineux', -4.92, y2 - 0.04, 11.3, 0.014, 0.008, 4.4, { ...fin, teinte: '#ffe9d6', force: 4 });
  }
  [9.3, 9.76, 10.3, 10.86, 11.32, 11.86, 12.4, 12.86, 13.3].forEach((z, i) => carton(c, -5.04, 1.42, z, i % 4 === 2 ? 'cube' : 'gx', i, -DEMI));
  [9.35, 9.95, 10.5, 11.7, 12.2, 12.75, 13.25].forEach((z, i) => carton(c, -5.04, 1.86, z, i % 3 === 1 ? 'cube' : 'gx', i + 1, -DEMI));
  coller(c, 'neon-tf', { l: 2.7 }, -4.9, 2.55, 11.3, { ry: -DEMI, matiere: 'enseigneVille', teinte: '#ff9b78' });
}

/** Table de démonstration : le plateau, les pieds, claviers et souris. Les PC et les écrans viennent de etalage.js. */
function table(c) {
  const [x, z, l, p] = [-13.35, 10.75, 4.1, 0.82];
  bloc(c, 'bois', x, 0.735, z, l, 0.045, p, CHENE, 0.008);
  for (const s of [-1, 1]) {
    const px = x + s * (l / 2 - 0.35);
    for (const d of [-1, 1]) {
      c.forme('metalSombre', membre([px + s * 0.1, 0.01, z + d * (p / 2 - 0.07)], [px, 0.735, z + d * (p / 2 - 0.16)], [0.02, 0.02], { cotes: 8, rangs: 1 }), 0, 0, 0, { teinte: NOIR });
      c.cylindre('mat', px + s * 0.1, 0, z + d * (p / 2 - 0.07), 0.028, 0.014, { ...fin, teinte: '#0d0e10', segments: 14 });
    }
    bloc(c, 'metalSombre', px, 0.7, z, 0.05, 0.034, p - 0.2, NOIR);
  }
  bloc(c, 'metalSombre', x, 0.62, z + 0.22, l - 0.9, 0.07, 0.12, NOIR);
  c.mur(x, 0, z, l, 1.2, p);
  for (const { pack, x: px } of K.produits) {
    if (pack === undefined) continue;
    const ex = px - 0.62;
    // Clavier, tapis et souris devant chaque écran
    c.boite('tissu', ex, 0.7805, z - 0.2, 0.62, 0.003, 0.3, { ...fin, teinte: '#23272b' });
    bloc(c, 'plastique', ex + 0.09, 0.783, z - 0.21, 0.32, 0.018, 0.11, '#1b1e21', 0.004);
    for (let j = 0; j < 4; j += 1) c.boite('plastique', ex + 0.09, 0.8, z - 0.21 + (j - 1.5) * 0.024, 0.3, 0.007, 0.019, { ...fin, teinte: j === 1 ? '#d9dde0' : '#33383d' });
    c.forme('plastique', biseau(0.058, 0.03, 0.1, 0.012), ex - 0.19, 0.798, z - 0.2, { teinte: '#1b1e21' });
    // Pied et dos de l'écran
    bloc(c, 'metalSombre', ex, 0.78, z + 0.2, 0.26, 0.012, 0.19, NOIR);
    bloc(c, 'metalSombre', ex, 0.79, z + 0.24, 0.05, 0.24, 0.03, NOIR);
    bloc(c, 'plastique', ex, 0.93, z + 0.2, 0.64, 0.385, 0.026, '#16181b', 0.005);
    // Chevalet de prix
    c.forme('peint', biseau(0.24, 0.1, 0.004, 0.0012), px, 0.832, z - 0.345, { teinte: '#fbfbf9', rx: 0.22 });
    coller(c, `prix-pack-${pack}`, { l: 0.236 }, px, 0.832, z - 0.3482, { rx: -0.22 });
  }
}

/** Le socle de l'occasion du jour, et sa bannière. */
function occasion(c) {
  const { x, z } = K.produits.find((p) => p.occasion);
  c.tour('laque', x, 0, z, [[0.35, 0], [0.35, 0.03], [0.31, 0.05], [0.31, 0.9], [0.33, 0.92], [0.33, 0.95], [0, 0.95]], { teinte: ORANGE, segments: 40 });
  c.cylindre('mat', x, 0.95, z, 0.3, 0.004, { ...fin, teinte: '#17191c', segments: 36 });
  c.cylindre('lumineux', x, 0.031, z, 0.322, 0.01, { ...fin, teinte: '#ffb48f', force: 3, segments: 36 });
  c.mur(x, 0, z, 0.58, 1.0, 0.58);
  // Bannière pendue au plafond, lisible des deux côtés
  bloc(c, 'laque', x, 2.06, z, 0.92, 0.483, 0.02, ORANGE, 0.003);
  for (const s of [-1, 1]) {
    coller(c, 'banniere-occasion', { l: 0.92 }, x, 2.3015, z + s * 0.0125, { ry: s > 0 ? 0 : Math.PI, matiere: 'enseigneVille' });
    c.forme('metalSombre', membre([x + s * 0.4, 2.54, z], [x + s * 0.4, K.h, z], [0.003, 0.003], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: NOIR });
  }
}

function petitsPlus(c) {
  // Étiquettes de prix sur les réglettes et dans la vitrine
  for (const p of K.produits) {
    if (!p.piece) continue;
    if (Math.abs(p.cap) === DEMI && p.x < -10) coller(c, cleDe(p), { l: 0.21 }, p.x + 0.2572, p.sol - 0.044, p.z, { ry: DEMI });
    else if (p.x > -6.6) coller(c, cleDe(p), { l: 0.17 }, p.x - (p.piece === 'processeur' ? 0.135 : 0.115), 0.9496, p.z, { rx: -DEMI, ry: 0, rz: -DEMI });
    else coller(c, cleDe(p), { l: 0.225 }, p.x, p.sol - 0.045, 13.7432);
  }
  // Affiches encadrées près de la vitrine, plante, paillasson
  for (const [cle, z] of [['affiche-gx', 7.88], ['affiche-reprise', 8.58]]) {
    bloc(c, 'metalSombre', -4.892, 1.3, z, 0.024, 0.86, 0.61, NOIR, 0.003);
    coller(c, cle, { h: 0.82 }, -4.905, 1.73, z, { ry: -DEMI });
  }
  plante(c, -16.2, 0, 7.75, { taille: 1.7, graine: 83, feuilles: 18, pot: '#c9ccce' });
  c.boite('mat', K.porte.x, 0, K.z0 + 0.62, 1.3, 0.012, 0.75, { ...fin, teinte: '#24282b' });
  // Câbles qui tiennent la carte géante
  for (const dx of [-0.46, 0.46]) c.forme('metal', membre([-14.6 + dx, 2.28, 8.2], [-14.6 + dx, K.h, 8.2], [0.004, 0.004], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: '#aeb5bb' });
}

/** façade dans la zone courante, l'intérieur dans la sienne. */
export function construireComposants(c) {
  facade(c);
  const { zone, maille } = c;
  c.dans('composants', 0.55);
  murs(c);
  murDuFond(c);
  rayonnage(c);
  comptoir(c);
  table(c);
  occasion(c);
  petitsPlus(c);
  c.dans(zone, maille);
}
