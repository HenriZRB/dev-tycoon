import { TorusGeometry, Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { plante } from '../appartement.js';
import { COMMERCES } from '../plan.js';
import { empiler, membre, surface } from '../surfaces.js';
import { gourmandise, PARFUMS } from './gourmandises.js';
import { imprimesVille } from './imprimes.js';

/**
 * La boulangerie d'en face : devanture vitrée, magasin où l'on entre, et fournil visible de la rue.
 * La façade regarde le nord (-z) : de la rue, le magasin est à gauche et le fournil à droite.
 */

const K = COMMERCES.boulangerie;
const DEMI = Math.PI / 2;
const TAU = Math.PI * 2;
/** Le fournil, à côté du magasin. */
const FOUR = { x0: -3.95, x1: 1.6, z0: K.z0, z1: K.z1 };
const Z = K.facade;
const BLEU = '#24505a';
const LAITON = '#d9ab58';
const BOIS = '#b07a45';
const CREME = '#f3ead9';
const fin = { solide: false };

const hasard = (graine) => {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
};

/** Pose une gourmandise dans le décor. Il y en a des centaines : chacune est plus simple que celle qu'on prend en main. */
const poser = (c, nom, x, y, z, { finesse = 0.32, ...o } = {}) => c.forme('gourmand', gourmandise(nom, finesse), x, y, z, { uvMonde: false, couleurs: true, ...o });

/** Étiquette imprimée, face vers la rue par défaut. */
const coller = (c, cle, taille, x, y, z, o = {}) => c.forme(o.matiere ?? 'imprimeVille', imprimesVille().plan(cle, taille), x, y, z, { ry: Math.PI, uvMonde: false, ...o });

/** Petite carte de prix sur son socle. */
function prix(c, repas, x, y, z) {
  c.boite('laque', x, y, z + 0.006, 0.09, 0.008, 0.022, { ...fin, teinte: '#2a2420' });
  c.boite('peint', x, y + 0.006, z + 0.008, 0.116, 0.062, 0.003, { ...fin, teinte: '#fffdf6', rx: 0.16 });
  coller(c, `prix-${repas}`, { l: 0.114 }, x, y + 0.037, z + 0.0035, { rx: -0.16 });
}

/* Devanture */

/** Cadre vitré entre x0 et x1, y0 et y1, coupé en « parts » par de fins montants. */
function baie(c, x0, x1, y0, y1, parts, { traverse = 0 } = {}) {
  const bois = { ...fin, teinte: BLEU, arrondi: 0.008 };
  const [l, h, cx] = [x1 - x0, y1 - y0, (x0 + x1) / 2];
  for (const y of [y0, y1 - 0.06]) c.boite('laque', cx, y, Z + 0.06, l, 0.06, 0.12, bois);
  for (let i = 0; i <= parts; i += 1) c.boite('laque', x0 + 0.03 + (i * (l - 0.06)) / parts, y0, Z + 0.06, i % parts ? 0.045 : 0.06, h, 0.12, bois);
  if (traverse) c.boite('laque', cx, traverse, Z + 0.06, l, 0.04, 0.09, bois);
  c.panneau('vitrine', cx, (y0 + y1) / 2, Z + 0.07, l - 0.06, h - 0.06, { ry: Math.PI });
  c.mur(cx, y0, Z + 0.06, l, h, 0.12);
}

function devanture(c) {
  const { porte } = K;
  const [xa, xb] = [-3.95, 8.95];
  const cx = (xa + xb) / 2;
  const l = xb - xa;
  const bois = { teinte: BLEU, arrondi: 0.01, solide: false };
  // Soubassement en panneaux moulurés, montants, bandeau
  const [p0, p1] = [porte.x - porte.l / 2 - 0.09, porte.x + porte.l / 2 + 0.09];
  const baies = [[p1, 8.75, 2], [2.02, p0, 3], [-3.75, 1.42, 4]];
  for (const [a, b, parts] of baies) {
    const m = (a + b) / 2;
    c.boite('laque', m, 0, Z + 0.06, b - a, 0.52, 0.16, { teinte: BLEU });
    c.boite('laque', m, 0, Z - 0.03, b - a, 0.1, 0.03, { ...bois, teinte: '#1a3a42' });
    const n = parts;
    const pas = (b - a) / n;
    for (let i = 0; i < n; i += 1) {
      c.boite('laque', a + pas * (i + 0.5), 0.15, Z - 0.024, pas - 0.14, 0.3, 0.012, { ...bois, teinte: '#2d606b' });
      c.boite('laque', a + pas * (i + 0.5), 0.195, Z - 0.032, pas - 0.23, 0.21, 0.012, bois);
    }
    baie(c, a, b, 0.52, 2.36, parts);
  }
  for (const x of [xa - 0.1, 8.86, 1.72]) {
    const large = x === 1.72 ? 0.6 : 0.24;
    c.boite('laque', x, 0, Z + 0.05, large, 2.44, 0.2, { teinte: BLEU, arrondi: 0.01 });
    c.boite('laque', x, 0, Z - 0.05, large + 0.05, 0.16, 0.06, { ...bois, teinte: '#1a3a42' });
    c.boite('laque', x, 0.4, Z - 0.056, large - 0.1, 1.75, 0.014, { ...bois, teinte: '#2d606b' });
    c.boite('laque', x, 2.28, Z - 0.05, large + 0.05, 0.1, 0.06, bois);
  }
  // Huisserie de la porte, imposte vitrée, seuil de pierre
  for (const x of [p0 + 0.045, p1 - 0.045]) c.boite('laque', x, 0, Z + 0.06, 0.09, 2.44, 0.14, { teinte: BLEU, arrondi: 0.008 });
  c.boite('laque', porte.x, porte.h, Z + 0.06, porte.l + 0.1, 0.06, 0.12, bois);
  c.panneau('vitrine', porte.x, porte.h + 0.14, Z + 0.07, porte.l, 0.18, { ry: Math.PI });
  c.boite('beton', porte.x, -0.03, Z + 0.1, porte.l + 0.16, 0.034, 0.5, { teinte: '#d8d1c4', solide: false });
  // Bandeau et corniche, avec les lettres
  c.boite('laque', cx, 2.42, Z + 0.02, l + 0.44, 0.58, 0.26, { teinte: BLEU });
  c.boite('laque', cx, 2.98, Z - 0.02, l + 0.52, 0.09, 0.38, { ...bois, teinte: '#1a3a42' });
  for (const y of [2.47, 2.92]) c.boite('metal', cx, y, Z - 0.112, l + 0.3, 0.012, 0.008, { ...fin, teinte: LAITON });
  coller(c, 'boulangerie', { h: 0.36 }, 5.2, 2.705, Z - 0.1135, { matiere: 'enseigneVille' });
  coller(c, 'boulangerie', { h: 0.3 }, -1.2, 2.705, Z - 0.1135, { matiere: 'enseigneVille' });
  // Appliques au-dessus du bandeau
  for (const x of [-3, -1.2, 0.6, 3.1, 5.2, 7.3]) {
    c.forme('metal', membre([x, 3.02, Z - 0.12], [x, 3.06, Z - 0.42], [0.009, 0.009], { cotes: 6, rangs: 3 }), 0, 0, 0, { teinte: LAITON });
    c.tour('metal', x, 2.97, Z - 0.44, [[0.075, 0], [0.066, 0.045], [0.03, 0.085], [0.012, 0.1]], { teinte: LAITON, rx: -0.35, segments: 18 });
    c.sphere('enseigne', x, 2.985, Z - 0.44, 0.03, { teinte: '#ffe2ae', segments: 10 });
  }
  // Store rayé, avec son lambrequin en festons
  const bandes = 30;
  const [s0, s1] = [xa - 0.16, xb + 0.16];
  const pas = (s1 - s0) / bandes;
  for (let i = 0; i < bandes; i += 1) {
    const x = s0 + pas * (i + 0.5);
    const teinte = i % 2 ? '#f6efe0' : '#e2ab3f';
    c.boite('tissu', x, 2.26, Z - 0.6, pas, 0.012, 1.06, { ...fin, teinte, rx: -0.3 });
    c.forme('tissu', surface((u, v, s) => {
      const t = (u - 0.5) * 2;
      return s.set(x + t * pas * 0.5, 2.11 - v * (0.13 + 0.05 * Math.sqrt(1 - t * t)), Z - 1.105 - 0.006 * Math.sin(v * 3));
    }, 8, 1, { ferme: false }), 0, 0, 0, { teinte });
  }
  c.cylindre('metalSombre', s0 + (s1 - s0) / 2, 2.105, Z - 1.1, 0.014, s1 - s0, { ...fin, teinte: '#23272b', rz: DEMI, segments: 8 });
  for (const x of [s0 + 0.05, 1.7, s1 - 0.05]) c.forme('metalSombre', membre([x, 2.22, Z - 0.1], [x, 2.1, Z - 1.09], [0.011, 0.011], { cotes: 6, rangs: 1 }), 0, 0, 0, { teinte: '#23272b' });
  // Enseigne ronde en drapeau
  c.forme('metalSombre', membre([9.02, 3.42, Z - 0.02], [9.02, 3.42, Z - 0.95], [0.014, 0.014], { cotes: 7, rangs: 1 }), 0, 0, 0, { teinte: '#23272b' });
  c.forme('metalSombre', new TorusGeometry(0.33, 0.017, 8, 36), 9.02, 3.02, Z - 0.6, { ry: DEMI, teinte: LAITON });
  for (const s of [-1, 1]) coller(c, 'maison-martin', { h: 0.62 }, 9.02 + s * 0.008, 3.02, Z - 0.6, { ry: s * DEMI });
  c.cylindre('laque', 9.02, 3.02, Z - 0.6, 0.305, 0.012, { ...fin, teinte: '#22313a', rz: DEMI, segments: 36 });
  // Sur le trottoir : bacs de lavande et panneau
  for (const x of [p0 - 0.24, p1 + 0.24]) {
    c.boite('laque', x, 0, Z - 0.3, 0.36, 0.4, 0.36, { teinte: '#1a3a42', arrondi: 0.012 });
    c.boite('mat', x, 0.385, Z - 0.3, 0.31, 0.02, 0.31, { ...fin, teinte: '#3b2b22' });
    lavande(c, x, 0.39, Z - 0.3, x > 5 ? 11 : 23);
  }
}

function lavande(c, x, y, z, graine) {
  const r = hasard(graine);
  for (let i = 0; i < 34; i += 1) {
    const [a, d] = [r() * TAU, Math.sqrt(r()) * 0.13];
    const [px, pz] = [x + Math.sin(a) * d, z + Math.cos(a) * d];
    const [tx, tz, h] = [px + Math.sin(a) * d * 0.7, pz + Math.cos(a) * d * 0.7, 0.24 + r() * 0.14];
    c.forme('mat', membre([px, y, pz], [tx, y + h, tz], [0.0035, 0.0025], { cotes: 4, rangs: 1 }), 0, 0, 0, { teinte: '#6f8a5c' });
    c.forme('mat', membre([px + (tx - px) * 0.7, y + h * 0.7, pz + (tz - pz) * 0.7], [tx, y + h + 0.01, tz], [0.009, 0.011, 0.005], { cotes: 5, rangs: 2 }), 0, 0, 0, { teinte: r() < 0.5 ? '#8b74b8' : '#7560a6' });
  }
}

/* Volumes */

function salle(c, { x0, x1, z0, z1 }, sol) {
  const [cx, cz, l, p] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  c.boite(sol.matiere, cx, -0.16, cz - 0.08, l + 0.1, 0.16, p + 0.3, { teinte: sol.teinte });
  c.boite('enduit', cx, K.h, cz, l + 0.2, 0.08, p + 0.3, { teinte: '#faf5ea', solide: false });
  // Moulure tout autour du plafond
  const moulure = { ...fin, teinte: '#f6efe0', arrondi: 0.012 };
  for (const [z, s] of [[z0, 1], [z1, -1]]) {
    c.boite('peint', cx, K.h - 0.07, z + s * 0.03, l, 0.07, 0.06, moulure);
    c.boite('peint', cx, K.h - 0.035, z + s * 0.07, l, 0.035, 0.05, moulure);
  }
  for (const [x, s] of [[x0, 1], [x1, -1]]) {
    c.boite('peint', x + s * 0.03, K.h - 0.07, cz, 0.06, 0.07, p, moulure);
    c.boite('peint', x + s * 0.07, K.h - 0.035, cz, 0.05, 0.035, p, moulure);
  }
}

function murs(c) {
  const { x0, x1, z0, z1, h } = K;
  salle(c, K, { matiere: 'carreaux', teinte: '#ffffff' });
  salle(c, FOUR, { matiere: 'betonPoli', teinte: '#dcd6ca' });
  // Mur du fond, d'un bout à l'autre, en faïence
  c.boite('faience', (FOUR.x0 + x1) / 2, 0, z1 + 0.06, x1 - FOUR.x0 + 0.3, h, 0.12, { teinte: '#fffdf8' });
  // Côté est : faïence, baguette de bois, enduit doré
  c.boite('faience', x1 + 0.05, 0, (z0 + z1) / 2, 0.1, 1.2, z1 - z0, { teinte: '#fffdf8' });
  c.boite('bois', x1 - 0.012, 1.2, (z0 + z1) / 2, 0.036, 0.05, z1 - z0, { ...fin, teinte: BOIS, arrondi: 0.006 });
  c.boite('enduit', x1 + 0.05, 1.2, (z0 + z1) / 2, 0.1, h - 1.2, z1 - z0, { teinte: '#ecc98c' });
  c.boite('faience', FOUR.x0 - 0.05, 0, (z0 + z1) / 2, 0.1, h, z1 - z0, { teinte: '#fffdf8' });
  // Intérieur de la devanture, au-dessus et en dessous des vitres
  c.boite('enduit', (FOUR.x0 + x1) / 2, 2.4, z0 - 0.07, x1 - FOUR.x0, h - 2.4, 0.1, { teinte: CREME, solide: false });
  // Cloison du fournil : muret, puis grandes vitres dans un cadre d'acier
  const cx = (x0 + FOUR.x1) / 2;
  const [a, b] = [z0, 12.35];
  c.boite('faience', cx, 0, (a + b) / 2, 0.12, 0.98, b - a, { teinte: '#fffdf8' });
  c.boite('bois', cx, 0.98, (a + b) / 2, 0.17, 0.035, b - a, { ...fin, teinte: BOIS, arrondi: 0.006 });
  const acier = { ...fin, teinte: '#1f2428', arrondi: 0.004 };
  const n = 5;
  for (let i = 0; i <= n; i += 1) c.boite('metalSombre', cx, 1.01, a + 0.025 + (i * (b - a - 0.05)) / n, 0.05, h - 1.01, 0.045, acier);
  for (const y of [1.01, 2.2, h - 0.05]) c.boite('metalSombre', cx, y, (a + b) / 2, 0.05, 0.04, b - a, acier);
  c.panneau('vitrine', cx, (1.01 + h) / 2, (a + b) / 2, b - a, h - 1.05, { ry: DEMI });
  c.mur(cx, 0, (a + b) / 2, 0.12, h, b - a);
  // Passage derrière le comptoir
  c.boite('enduit', cx, 2.2, (b + z1) / 2, 0.12, h - 2.2, z1 - b, { teinte: CREME, solide: false });
  c.boite('faience', cx, 0, (13.35 + z1) / 2, 0.12, 2.2, z1 - 13.35, { teinte: '#fffdf8' });
  c.mur(cx, 0, (b + 13.35) / 2, 0.12, h, 13.35 - b);
}

/* Le magasin */

function suspension(c, x, y, z, haut = K.h) {
  c.cylindre('metalSombre', x, y + 0.15, z, 0.0035, haut - y - 0.15, { ...fin, teinte: '#1d1f22', segments: 5 });
  c.cylindre('metal', x, haut - 0.022, z, 0.045, 0.022, { ...fin, teinte: LAITON, segments: 20 });
  c.tour('metal', x, y, z, [[0.128, 0], [0.13, 0.006], [0.12, 0.05], [0.085, 0.095], [0.04, 0.12], [0.022, 0.16], [0, 0.162]], { teinte: LAITON, segments: 28 });
  c.tour('peint', x, y + 0.001, z, [[0, 0.1], [0.05, 0.09], [0.1, 0.055], [0.123, 0.003]], { teinte: '#fff4dc', segments: 24 });
  c.sphere('lumineux', x, y + 0.045, z, 0.034, { teinte: '#ffe6b8', force: 22, segments: 12 });
}

/** Plateau de présentation en métal, avec son papier. */
function plateau(c, x, y, z, l, p) {
  c.boite('metal', x, y, z, l, 0.008, p, { ...fin, teinte: '#d6dadd', arrondi: 0.003 });
  for (const s of [-1, 1]) {
    c.boite('metal', x, y, z + s * (p / 2), l, 0.02, 0.006, { ...fin, teinte: '#d6dadd' });
    c.boite('metal', x + s * (l / 2), y, z, 0.006, 0.02, p, { ...fin, teinte: '#d6dadd' });
  }
  c.boite('peint', x, y + 0.008, z, l - 0.03, 0.0015, p - 0.03, { ...fin, teinte: '#fbf7ee' });
}

function vitrineGourmande(c) {
  const [x0, x1, z0, z1] = [2.3, 5.1, 11.14, 11.86];
  const [cx, cz, l, p] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  // Meuble : panneaux moulurés, filets de laiton
  c.boite('laque', cx, 0.08, cz, l, 0.46, p, { teinte: BLEU, arrondi: 0.012 });
  c.boite('laque', cx, 0, cz + 0.02, l - 0.06, 0.08, p - 0.06, { ...fin, teinte: '#1a3a42' });
  for (let i = 0; i < 5; i += 1) {
    const x = x0 + (l / 5) * (i + 0.5);
    c.boite('laque', x, 0.15, z0 - 0.004, l / 5 - 0.08, 0.32, 0.014, { ...fin, teinte: '#2d606b', arrondi: 0.005 });
    c.boite('laque', x, 0.19, z0 - 0.012, l / 5 - 0.16, 0.24, 0.012, { ...fin, teinte: BLEU, arrondi: 0.005 });
  }
  c.boite('metal', cx, 0.53, cz, l + 0.012, 0.018, p + 0.012, { ...fin, teinte: LAITON, arrondi: 0.004 });
  // Deux niveaux de marbre et de verre
  c.boite('marbre', cx, 0.548, cz, l - 0.02, 0.022, p - 0.02, { ...fin, teinte: '#ffffff' });
  c.boite('vitrine', cx, 0.905, cz + 0.05, l - 0.04, 0.01, p - 0.18, { ...fin, teinte: '#ffffff' });
  for (const x of [x0 + 0.02, x1 - 0.02]) c.boite('metal', x, 0.548, cz + 0.05, 0.016, 0.37, p - 0.16, { ...fin, teinte: LAITON });
  // Verre bombé devant, côtés, dessus de marbre
  const [bas, haut] = [0.548, 1.27];
  c.forme('vitrine', surface((u, v, s) => {
    const t = v * 1.0;
    return s.set(x0 + u * l, bas + t * (haut - bas), z0 + 0.012 + 0.16 * Math.max(0, t - 0.42) ** 1.9);
  }, 1, 10, { ferme: false, envers: true }), 0, 0, 0, { uvMonde: false });
  for (const x of [x0 + 0.004, x1 - 0.004]) c.panneau('vitrine', x, (bas + haut) / 2, cz + 0.02, p - 0.04, haut - bas, { ry: DEMI });
  c.boite('marbre', cx, haut, cz + 0.06, l + 0.02, 0.032, p - 0.08, { ...fin, teinte: '#ffffff', arrondi: 0.006 });
  c.boite('metal', cx, haut - 0.012, z0 + 0.1, l, 0.012, 0.012, { ...fin, teinte: LAITON });
  // Lumière des deux étagères
  for (const [y, z] of [[haut - 0.012, z0 + 0.13], [0.898, z0 + 0.17]]) c.boite('lumineux', cx, y, z, l - 0.1, 0.007, 0.014, { ...fin, teinte: '#fff0d2', force: 7 });
  c.mur(cx, 0, cz, l, 1.3, p);

  const r = hasard(7);
  const rangee = (nom, x, y, l0, p0, colonnes, rangs, tourne = 0) => {
    plateau(c, x, y, cz + 0.02, l0 + 0.08, p0 + 0.08);
    for (let i = 0; i < colonnes; i += 1) for (let k = 0; k < rangs; k += 1) {
      const px = x + ((i + 0.5) / colonnes - 0.5) * l0;
      const pz = cz + 0.02 + ((k + 0.5) / rangs - 0.5) * p0;
      const quoi = nom === 'macaron' ? `macaron-${Object.keys(PARFUMS)[i % 5]}` : nom;
      poser(c, quoi, px, y + 0.0095, pz, { ry: tourne + (r() - 0.5) * 0.16, finesse: nom === 'macaron' ? 0.32 : 0.46 });
    }
  };
  const [B, H] = [0.572, 0.916];
  rangee('croissant', 2.78, H, 0.74, 0.44, 5, 3, DEMI);
  rangee('painChocolat', 3.7, H, 0.72, 0.44, 5, 3, 0);
  rangee('cookie', 4.62, H, 0.72, 0.44, 6, 4, 0);
  rangee('eclair', 2.78, B, 0.74, 0.44, 8, 3, DEMI);
  rangee('tartelette', 3.7, B, 0.72, 0.44, 7, 4, 0);
  rangee('macaron', 4.62, B, 0.72, 0.44, 10, 6, 0);
  // Deuxième couche en quinconce : les plateaux débordent
  for (let i = 0; i < 4; i += 1) for (let k = 0; k < 2; k += 1) {
    poser(c, 'croissant', 2.78 + (i - 1.5) * 0.148, H + 0.043, cz + 0.02 + (k - 0.5) * 0.15, { ry: DEMI + (r() - 0.5) * 0.3, finesse: 0.46 });
    poser(c, 'painChocolat', 3.7 + (i - 1.5) * 0.146, H + 0.05, cz + 0.02 + (k - 0.5) * 0.15, { ry: (r() - 0.5) * 0.12, finesse: 0.46 });
  }
  for (const [repas, x, y] of [['croissant', 2.78, H], ['painChocolat', 3.7, H], ['cookie', 4.62, H], ['eclair', 2.78, B], ['tartelette', 3.7, B], ['macaron', 4.62, B]]) prix(c, repas, x, y - 0.002, y === H ? 11.31 : 11.19);
  // Sur le dessus : cloche à gâteau, bouquet, corbeille
  gateau(c, 2.75, haut + 0.032, cz + 0.08);
  corbeille(c, 4.55, haut + 0.032, cz + 0.08, 0.15, 0.09);
  for (let i = 0; i < 9; i += 1) poser(c, 'croissant', 4.55 + Math.sin(i * 2.4) * 0.075, haut + 0.1 + (i > 5 ? 0.045 : 0), cz + 0.08 + Math.cos(i * 2.4) * 0.075, { ry: i * 1.9, rz: 0.12 * Math.sin(i) });
}

/** Fraisier sous sa cloche de verre. */
function gateau(c, x, y, z) {
  c.tour('peint', x, y, z, [[0.09, 0], [0.09, 0.006], [0.025, 0.018], [0.02, 0.075], [0.04, 0.09], [0.155, 0.098], [0.16, 0.106], [0, 0.106]], { teinte: '#f7f4ec', segments: 32 });
  const s = y + 0.106;
  c.cylindre('mat', x, s, z, 0.115, 0.022, { ...fin, teinte: '#e9c27c', segments: 36 });
  c.cylindre('mat', x, s + 0.022, z, 0.114, 0.045, { ...fin, teinte: '#fff6e2', segments: 36 });
  for (let i = 0; i < 18; i += 1) c.sphere('laque', x + Math.sin((i / 18) * TAU) * 0.106, s + 0.043, z + Math.cos((i / 18) * TAU) * 0.106, 0.017, { teinte: '#cf1f27', segments: 9 });
  c.cylindre('mat', x, s + 0.067, z, 0.115, 0.018, { ...fin, teinte: '#e9c27c', segments: 36 });
  c.cylindre('laque', x, s + 0.085, z, 0.116, 0.008, { ...fin, teinte: '#d9626b', segments: 36 });
  for (let i = 0; i < 7; i += 1) c.sphere('laque', x + (i ? Math.sin((i / 6) * TAU) * 0.05 : 0), s + 0.103, z + (i ? Math.cos((i / 6) * TAU) * 0.05 : 0), 0.0165, { teinte: '#cf1f27', segments: 10 });
  c.tour('vitrine', x, y + 0.104, z, [[0.145, 0], [0.145, 0.1], [0.125, 0.17], [0.07, 0.208], [0.012, 0.216]], { teinte: '#ffffff', segments: 32 });
  c.sphere('laque', x, y + 0.332, z, 0.013, { teinte: LAITON, segments: 12 });
}

/** Corbeille en osier : r en bas, évasée, bord roulé. */
function corbeille(c, x, y, z, r, h, { anses = false } = {}) {
  c.tour('osier', x, y, z, [[0, 0], [r * 0.82, 0], [r * 0.9, h * 0.4], [r, h], [r * 0.95, h], [r * 0.84, h * 0.36], [r * 0.76, 0.012], [0, 0.012]], { teinte: '#c99a5e', segments: 26 });
  c.forme('osier', new TorusGeometry(r * 0.98, 0.0105, 7, 30), x, y + h, z, { rx: DEMI, teinte: '#b9884d' });
  if (anses) for (const s of [-1, 1]) c.forme('osier', new TorusGeometry(0.055, 0.011, 6, 14, Math.PI), x + s * r * 0.98, y + h * 0.86, z, { ry: DEMI, teinte: '#b9884d' });
}

function caisse(c) {
  const [x0, x1, cz, p] = [5.1, 8.05, 11.52, 0.68];
  const [cx, l] = [(x0 + x1) / 2, x1 - x0];
  c.boite('laque', cx, 0.08, cz, l, 0.88, p, { teinte: BLEU, arrondi: 0.012 });
  c.boite('laque', cx, 0, cz + 0.02, l - 0.06, 0.08, p - 0.06, { ...fin, teinte: '#1a3a42' });
  for (let i = 0; i < 5; i += 1) {
    const x = x0 + (l / 5) * (i + 0.5);
    c.boite('laque', x, 0.15, cz - p / 2 - 0.004, l / 5 - 0.08, 0.72, 0.014, { ...fin, teinte: '#2d606b', arrondi: 0.005 });
    c.boite('laque', x, 0.2, cz - p / 2 - 0.012, l / 5 - 0.17, 0.62, 0.012, { ...fin, teinte: BLEU, arrondi: 0.005 });
  }
  c.boite('metal', cx, 0.95, cz, l + 0.012, 0.014, p + 0.012, { ...fin, teinte: LAITON, arrondi: 0.004 });
  c.boite('marbre', cx, 0.964, cz, l + 0.04, 0.036, p + 0.06, { ...fin, teinte: '#ffffff', arrondi: 0.008 });
  c.mur(cx, 0, cz, l, 1.0, p);
  const y = 1.0;
  // Caisse enregistreuse, lecteur de carte, pourboires, sonnette, sachets
  c.boite('plastique', 6.42, y, cz + 0.1, 0.36, 0.09, 0.32, { ...fin, teinte: '#24292e', arrondi: 0.012 });
  c.boite('plastique', 6.42, y + 0.09, cz + 0.12, 0.05, 0.1, 0.05, { ...fin, teinte: '#24292e' });
  c.boite('plastique', 6.42, y + 0.16, cz + 0.1, 0.34, 0.22, 0.022, { ...fin, teinte: '#24292e', arrondi: 0.008, rx: -0.2 });
  coller(c, 'caisse', { l: 0.2 }, 6.42, y + 0.275, cz + 0.076, { rx: 0.2 });
  c.boite('plastique', 5.98, y, cz - 0.14, 0.085, 0.022, 0.16, { ...fin, teinte: '#2b3035', arrondi: 0.008 });
  for (let i = 0; i < 9; i += 1) c.boite('plastique', 5.96 + (i % 3) * 0.02, y + 0.021, cz - 0.12 + Math.floor(i / 3) * 0.018, 0.014, 0.004, 0.012, { ...fin, teinte: '#e8e4da' });
  c.boite('lumineux', 5.98, y + 0.0212, cz - 0.185, 0.06, 0.002, 0.035, { ...fin, teinte: '#bfe9ff', force: 0.9 });
  c.tour('vitrine', 5.5, y, cz - 0.05, [[0.05, 0], [0.055, 0.01], [0.055, 0.11], [0.045, 0.125], [0.047, 0.13]], { teinte: '#ffffff', segments: 22 });
  for (let i = 0; i < 12; i += 1) c.cylindre('metal', 5.5 + Math.sin(i * 2.4) * 0.028, y + 0.004 + i * 0.0032, cz - 0.05 + Math.cos(i * 2.4) * 0.028, 0.0125, 0.0024, { ...fin, teinte: i % 3 ? '#d9ab58' : '#d5d9dc', segments: 14 });
  c.tour('metal', 5.74, y, cz - 0.2, [[0.04, 0], [0.04, 0.006], [0.036, 0.018], [0.02, 0.032], [0.004, 0.036], [0.004, 0.046], [0, 0.046]], { teinte: LAITON, segments: 22 });
  for (let i = 0; i < 5; i += 1) c.boite('mat', 5.3, y + 0.002 + i * 0.004, cz + 0.12 + i * 0.004, 0.16, 0.003, 0.3, { ...fin, teinte: '#d9b98a', ry: 0.04 * i });

  // Présentoir en bois incliné, avec les miches
  const [mx, ml] = [7.35, 1.16];
  c.boite('bois', mx, y, cz + 0.2, ml, 0.3, 0.035, { ...fin, teinte: BOIS, arrondi: 0.005 });
  for (const s of [-1, 1]) c.boite('bois', mx + s * (ml / 2 - 0.015), y, cz, 0.03, 0.17, 0.46, { ...fin, teinte: BOIS, arrondi: 0.005 });
  c.boite('bois', mx, y + 0.075, cz, ml - 0.03, 0.022, 0.5, { ...fin, teinte: BOIS, rx: -0.36 });
  c.boite('bois', mx, y + 0.01, cz - 0.235, ml - 0.03, 0.05, 0.022, { ...fin, teinte: BOIS, arrondi: 0.004 });
  for (let i = 0; i < 4; i += 1) for (let k = 0; k < 2; k += 1) poser(c, 'campagne', mx + (i - 1.5) * 0.27, y + 0.052 + k * 0.088, cz - 0.115 + k * 0.23, { rx: -0.36, ry: i * 0.7 + k, finesse: 0.62 });
  prix(c, 'campagne', mx, y + 0.058, cz - 0.232);

  // Grande corbeille de baguettes, debout, au bout du comptoir
  const [bx, bz] = [8.42, 10.62];
  corbeille(c, bx, 0, bz, 0.25, 0.5, { anses: true });
  c.mur(bx, 0, bz, 0.42, 0.7, 0.42);
  const r = hasard(51);
  for (let i = 0; i < 17; i += 1) {
    const d = Math.sqrt((i + 0.5) / 17) * 0.19;
    const a = i * 2.39996;
    const penche = (d / 0.19) * 0.2;
    const [px, pz] = [bx + Math.sin(a) * d, bz + Math.cos(a) * d];
    poser(c, 'baguette', px, 0.42 + r() * 0.07, pz, { finesse: 0.55, ...inclinee(a, penche) });
  }
  c.boite('bois', bx, 0.52, bz - 0.262, 0.15, 0.085, 0.012, { ...fin, teinte: '#2a2420' });
  coller(c, 'prix-baguette', { l: 0.135 }, bx, 0.5625, bz - 0.2695);
}

/** Rotation d'une baguette debout, penchée dans la direction a, ses coups de lame vers l'extérieur. */
function inclinee(a, penche) {
  const axe = new Vector3(Math.sin(a) * Math.sin(penche), Math.cos(penche), Math.cos(a) * Math.sin(penche));
  return { rx: 0, ry: Math.atan2(-axe.z, axe.x) + Math.PI, rz: Math.PI - Math.asin(Math.min(1, axe.y)) };
}

function etageres(c) {
  const [x0, x1, z] = [2.2, 8.7, K.z1];
  const l = x1 - x0;
  const cx = (x0 + x1) / 2;
  for (const x of [x0, x0 + l / 3, x0 + (2 * l) / 3, x1]) c.boite('bois', x, 0, z - 0.2, 0.045, 2.0, 0.4, { ...fin, teinte: BOIS, arrondi: 0.006 });
  c.boite('bois', cx, 1.98, z - 0.2, l + 0.08, 0.04, 0.42, { ...fin, teinte: BOIS, arrondi: 0.006 });
  c.boite('peint', cx, 0, z - 0.21, l - 0.02, 0.82, 0.38, { teinte: BLEU, arrondi: 0.006 });
  for (let i = 0; i < 9; i += 1) {
    const x = x0 + (l / 9) * (i + 0.5);
    c.boite('laque', x, 0.06, z - 0.405, l / 9 - 0.03, 0.72, 0.016, { ...fin, teinte: '#2d606b', arrondi: 0.005 });
    c.sphere('metal', x + (i % 2 ? -1 : 1) * (l / 18 - 0.06), 0.44, z - 0.425, 0.0125, { teinte: LAITON, segments: 10 });
  }
  c.boite('marbre', cx, 0.82, z - 0.21, l + 0.03, 0.03, 0.44, { ...fin, teinte: '#ffffff' });
  c.mur(cx, 0, z - 0.2, l, 2.0, 0.42);
  const r = hasard(91);
  const pente = -0.3;
  for (const y of [1.16, 1.56]) {
    c.boite('bois', cx, y, z - 0.2, l - 0.02, 0.022, 0.42, { ...fin, teinte: BOIS, rx: pente });
    c.boite('bois', cx, y - 0.055, z - 0.405, l - 0.02, 0.045, 0.018, { ...fin, teinte: BOIS, arrondi: 0.004 });
  }
  // Rubans de lumière sous chaque planche
  for (const [y, dz] of [[1.09, 0.355], [1.49, 0.355], [1.972, 0.34]]) c.boite('lumineux', cx, y, z - dz, l - 0.12, 0.006, 0.014, { ...fin, teinte: '#ffe7c0', force: 9 });
  // Travée de gauche : baguettes couchées, milieu : miches, droite : un peu de tout
  const travee = (i) => x0 + (l / 3) * (i + 0.5);
  for (const [y, n] of [[1.2, 0], [1.6, 1]]) {
    // Baguettes couchées, bien rangées, sur deux couches
    for (let k = 0; k < 3; k += 1) for (let q = 0; q < 7; q += 1) {
      const dz = q < 4 ? -0.14 + q * 0.088 : -0.1 + (q - 4) * 0.088;
      poser(c, 'baguette', travee(2) + (k - 1) * 0.665 + (r() - 0.5) * 0.03, y - 0.026 + dz * 0.3 + (q < 4 ? 0 : 0.05), z - 0.2 + dz, { rx: pente, ry: (r() - 0.5) * 0.04 });
    }
    for (let k = 0; k < 7; k += 1) poser(c, 'campagne', travee(1) + ((k + 0.5) / 7 - 0.5) * 1.9, y - 0.025, z - 0.2, { rx: pente, ry: k * 1.3 + n });
    corbeille(c, travee(0) - 0.62, y - 0.06, z - 0.22, 0.17, 0.12);
    corbeille(c, travee(0) - 0.18, y - 0.06, z - 0.22, 0.17, 0.12);
    corbeille(c, travee(0) + 0.27, y - 0.06, z - 0.22, 0.17, 0.12);
    corbeille(c, travee(0) + 0.72, y - 0.06, z - 0.22, 0.17, 0.12);
    [-0.62, -0.18, 0.27, 0.72].forEach((dx, q) => {
      for (let k = 0; k < 6; k += 1) poser(c, ['croissant', 'painChocolat', 'cookie', 'croissant'][(q + n * 2) % 4], travee(0) + dx + Math.sin(k * 2.4) * 0.075, y + 0.035 + (k > 3 ? 0.04 : 0), z - 0.22 + Math.cos(k * 2.4) * 0.07, { ry: k * 1.7, rx: 0.1 });
    });
  }
  // Sur le plan de marbre : trancheuse, bocaux, sachets
  c.boite('metal', 7.9, 0.85, z - 0.24, 0.46, 0.34, 0.3, { ...fin, teinte: '#d3d8db', arrondi: 0.02 });
  for (let i = 0; i < 18; i += 1) c.boite('metal', 7.72 + i * 0.021, 0.9, z - 0.395, 0.004, 0.22, 0.02, { ...fin, teinte: '#aeb5ba' });
  for (let i = 0; i < 6; i += 1) bocal(c, 5.0 + i * 0.16, 0.85, z - 0.2, ['fraise', 'abricot', 'miel', 'mure'][i % 4]);
  // L'ardoise au-dessus
  c.boite('bois', 5.45, 2.1, z - 0.012, 2.62, 0.9, 0.024, { ...fin, teinte: '#8a5f36', arrondi: 0.004 });
  coller(c, 'ardoise', { l: 2.52 }, 5.45, 2.55, z - 0.026);
  coller(c, 'maison-martin', { h: 0.66 }, 7.75, 2.52, z - 0.004);
  coller(c, 'maison-martin', { h: 0.66 }, 3.15, 2.52, z - 0.004);
}

function bocal(c, x, y, z, parfum, k = 1) {
  const teinte = { fraise: '#a3141f', abricot: '#d9791f', miel: '#d18e1a', mure: '#35152f' }[parfum];
  c.tour('laque', x, y, z, [[0, 0], [0.036 * k, 0], [0.039 * k, 0.008], [0.039 * k, 0.07 * k], [0.031 * k, 0.084 * k], [0, 0.084 * k]], { teinte, segments: 18 });
  c.cylindre('peint', x, y + 0.084 * k, z, 0.034 * k, 0.016, { ...fin, teinte: '#e9dfc8', segments: 18 });
  c.forme('imprimeVille', imprimesVille().tube(`pot-${parfum}`, 0.0398 * k, 0.042 * k, { segments: 14, part: 0.46 }), x, y + 0.038 * k, z, { ry: Math.PI, uvMonde: false });
}

function coinTable(c) {
  // Banquette et guéridon contre le mur de l'est
  const { x1 } = K;
  c.boite('bois', x1 - 0.22, 0, 8.86, 0.42, 0.4, 1.7, { teinte: '#8a5f36', arrondi: 0.01 });
  c.boite('tissu', x1 - 0.22, 0.4, 8.86, 0.42, 0.08, 1.66, { ...fin, teinte: '#2f6470', arrondi: 0.03, segments: 3 });
  c.boite('tissu', x1 - 0.045, 0.52, 8.86, 0.09, 0.42, 1.66, { ...fin, teinte: '#2f6470', arrondi: 0.035, segments: 3 });
  for (const [z, t] of [[8.3, '#e2ab3f'], [9.4, '#c9553a']]) c.boite('tissu', x1 - 0.14, 0.5, z, 0.12, 0.34, 0.36, { ...fin, teinte: t, arrondi: 0.055, segments: 3, rz: -0.18 });
  gueridon(c, 8.02, 8.86);
  chaise(c, 7.34, 8.86, DEMI, '#c9553a');
  // Sur la table : café, croissant entamé
  tasse(c, 8.12, 0.745, 8.72);
  c.cylindre('peint', 7.94, 0.745, 8.99, 0.075, 0.008, { ...fin, teinte: '#f7f4ec', segments: 24 });
  poser(c, 'croissant', 7.94, 0.753, 8.99, { ry: 0.8, finesse: 0.62 });
  // Étagère à confitures et affiche
  for (const y of [1.55, 1.95]) {
    c.boite('bois', x1 - 0.1, y, 10.5, 0.2, 0.026, 1.0, { ...fin, teinte: BOIS, arrondi: 0.005 });
    for (const z of [10.14, 10.86]) c.boite('metal', x1 - 0.06, y - 0.1, z, 0.1, 0.1, 0.012, { ...fin, teinte: LAITON, arrondi: 0.004 });
    for (let i = 0; i < 9; i += 1) bocalFace(c, x1 - 0.1, y + 0.026, 10.08 + i * 0.105, ['fraise', 'abricot', 'miel', 'mure'][(i + (y > 1.6 ? 1 : 0)) % 4]);
  }
  c.boite('bois', x1 - 0.008, 1.42, 8.86, 0.02, 1.02, 0.75, { ...fin, teinte: '#2a2420' });
  c.forme('imprimeVille', imprimesVille().plan('affiche-pain', { l: 0.69 }), x1 - 0.02, 1.93, 8.86, { ry: -DEMI, uvMonde: false });
}

function bocalFace(c, x, y, z, parfum) {
  const teinte = { fraise: '#a3141f', abricot: '#d9791f', miel: '#d18e1a', mure: '#35152f' }[parfum];
  c.tour('laque', x, y, z, [[0, 0], [0.036, 0], [0.039, 0.008], [0.039, 0.07], [0.031, 0.084], [0, 0.084]], { teinte, segments: 14 });
  c.cylindre('peint', x, y + 0.084, z, 0.034, 0.016, { ...fin, teinte: '#e9dfc8', segments: 14 });
  c.forme('imprimeVille', imprimesVille().tube(`pot-${parfum}`, 0.0398, 0.042, { segments: 12, part: 0.46 }), x, y + 0.038, z, { ry: -DEMI, uvMonde: false });
}

export function gueridon(c, x, z, h = 0.72) {
  c.tour('metalSombre', x, 0, z, [[0.21, 0], [0.21, 0.012], [0.06, 0.05], [0.028, 0.09], [0.026, h - 0.06], [0.07, h - 0.02], [0.07, h]], { teinte: '#1f2327', segments: 24 });
  c.cylindre('marbre', x, h, z, 0.31, 0.025, { ...fin, teinte: '#ffffff', segments: 40 });
  c.forme('metal', new TorusGeometry(0.311, 0.009, 7, 44), x, h + 0.013, z, { rx: DEMI, teinte: LAITON });
  c.mur(x, 0, z, 0.46, h, 0.46);
}

/** Chaise de bistrot en bois courbé. cap : vers où regarde celui qui s'assoit. */
export function chaise(c, x, z, cap, assise = '#2f6470') {
  const [s, k] = [Math.sin(cap), Math.cos(cap)];
  const p = (dx, y, dz) => [x + dx * k + dz * s, y, z - dx * s + dz * k];
  const bois = { teinte: '#8a5a33' };
  const barre = (a, b, r = 0.0125) => c.forme('bois', membre(p(...a), p(...b), [r, r], { cotes: 7, rangs: 2 }), 0, 0, 0, bois);
  for (const [dx, dz] of [[-0.17, 0.16], [0.17, 0.16]]) barre([dx * 1.08, 0.008, dz * 1.12], [dx, 0.44, dz]);
  for (const dx of [-0.165, 0.165]) {
    barre([dx * 1.1, 0.008, -0.2], [dx, 0.45, -0.165]);
    barre([dx, 0.45, -0.165], [dx * 1.06, 0.72, -0.215]);
  }
  c.forme('bois', surface((u, v, q) => {
    const a = Math.PI * u;
    const r = 0.0125;
    const [cx, cy] = [Math.cos(a) * 0.175, 0.72 + Math.sin(a) * 0.15];
    const b = v * TAU;
    const [px, py, pz] = [cx + Math.cos(a) * Math.cos(b) * r, cy + Math.sin(a) * Math.cos(b) * r, -0.215 - (cy - 0.72) * 0.2 + Math.sin(b) * r];
    return q.set(...p(px, py, pz));
  }, 18, 7, { ferme: false }), 0, 0, 0, bois);
  for (const dx of [-0.075, 0, 0.075]) barre([dx * 0.8, 0.46, -0.165], [dx, 0.855 - Math.abs(dx) * 0.3, -0.24], 0.0075);
  c.tour('bois', x, 0.435, z, [[0, 0], [0.2, 0], [0.21, 0.012], [0.2, 0.026], [0, 0.026]], { teinte: '#8a5a33', segments: 26 });
  c.tour('tissu', x, 0.458, z, [[0, 0.03], [0.12, 0.028], [0.18, 0.016], [0.19, 0]], { teinte: assise, segments: 22 });
  c.forme('bois', new TorusGeometry(0.175, 0.009, 6, 26), x, 0.2, z, { rx: DEMI, ...bois });
  c.mur(x, 0, z, 0.36, 0.5, 0.36);
}

export function tasse(c, x, y, z, teinte = '#f7f4ec') {
  c.tour('peint', x, y, z, [[0, 0.002], [0.045, 0.002], [0.066, 0.01], [0.064, 0.013], [0.04, 0.006], [0, 0.006]], { teinte, segments: 24 });
  c.tour('peint', x, y + 0.006, z, [[0, 0], [0.02, 0], [0.034, 0.022], [0.037, 0.055], [0.034, 0.055], [0.031, 0.024], [0, 0.01]], { teinte, segments: 24 });
  c.cylindre('mat', x, y + 0.05, z, 0.0335, 0.003, { ...fin, teinte: '#4a2a18', segments: 20 });
  c.forme('peint', new TorusGeometry(0.014, 0.0038, 6, 14), x + 0.045, y + 0.035, z, { teinte });
}

/** Tabourets et tablette le long de la vitrine. */
function barVitrine(c) {
  const [x0, x1] = [2.15, 4.95];
  const cx = (x0 + x1) / 2;
  c.boite('bois', cx, 1.0, K.z0 + 0.2, x1 - x0, 0.04, 0.38, { ...fin, teinte: BOIS, arrondi: 0.01 });
  c.mur(cx, 0, K.z0 + 0.2, x1 - x0, 1.04, 0.38);
  for (const x of [x0 + 0.25, x1 - 0.25]) c.boite('metalSombre', x, 0, K.z0 + 0.2, 0.05, 1.0, 0.05, { ...fin, teinte: '#1f2428' });
  for (const x of [2.65, 3.55, 4.45]) {
    c.tour('metalSombre', x, 0, K.z0 + 0.72, [[0.17, 0], [0.17, 0.012], [0.04, 0.03], [0.022, 0.06], [0.022, 0.68], [0.05, 0.7]], { teinte: '#1f2428', segments: 22 });
    c.forme('metal', new TorusGeometry(0.12, 0.009, 6, 24), x, 0.28, K.z0 + 0.72, { rx: DEMI, teinte: LAITON });
    c.tour('tissu', x, 0.7, K.z0 + 0.72, [[0.15, 0], [0.165, 0.02], [0.155, 0.05], [0.1, 0.062], [0, 0.064]], { teinte: x === 3.55 ? '#e2ab3f' : '#2f6470', segments: 26 });
    c.mur(x, 0, K.z0 + 0.72, 0.28, 0.76, 0.28);
  }
  tasse(c, 2.5, 1.04, K.z0 + 0.22);
  tasse(c, 4.3, 1.04, K.z0 + 0.2, '#c9553a');
  plante(c, 3.55, 1.04, K.z0 + 0.14, { taille: 0.62, graine: 91, feuilles: 11, pot: '#e2ab3f' });
}

/** La montre : marches de bois couvertes de pains et pièce montée. */
function montre(c) {
  const [x0, x1] = [6.42, 8.62];
  const cx = (x0 + x1) / 2;
  for (let i = 0; i < 3; i += 1) c.boite('bois', cx, 0.0, K.z0 + 0.22 + i * 0.25, x1 - x0, 0.55 + i * 0.13, 0.26, { ...fin, teinte: BOIS, arrondi: 0.006 });
  c.mur(cx, 0, K.z0 + 0.46, x1 - x0, 1.3, 0.76);
  const etage = (i) => [0.55 + i * 0.13, K.z0 + 0.22 + i * 0.25];
  const [y0, z0] = etage(0);
  const [y1, z1] = etage(1);
  const [y2, z2] = etage(2);
  for (let i = 0; i < 5; i += 1) poser(c, 'campagne', x0 + 0.2 + i * 0.3, y0, z0, { ry: i });
  for (let i = 0; i < 5; i += 1) poser(c, 'tartelette', x0 + 1.62 + (i % 5) * 0.105, y0, z0, { ry: i });
  for (let i = 0; i < 9; i += 1) poser(c, 'croissant', x0 + 0.13 + i * 0.13, y1, z1, { ry: DEMI });
  for (let i = 0; i < 7; i += 1) poser(c, 'baguette', x0 + 0.42, y2 + 0.004 + (i % 2) * 0.05, z2 - 0.08 + i * 0.03, { ry: 0.03 * (i - 3) });
  // Pièce montée : trois étages de crème, perles et fleurs
  const [gx, gz, gy] = [x1 - 0.42, z2 - 0.06, y2];
  c.tour('metal', gx, gy, gz, [[0.12, 0], [0.12, 0.006], [0.03, 0.02], [0.03, 0.06], [0.24, 0.07], [0.245, 0.078], [0, 0.078]], { teinte: LAITON, segments: 34 });
  let y = gy + 0.078;
  for (const [r, h] of [[0.2, 0.13], [0.145, 0.12], [0.092, 0.11]]) {
    c.tour('mat', gx, y, gz, [[0, 0], [r, 0], [r, h - 0.012], [r - 0.012, h], [0, h]], { teinte: '#fffaf0', segments: 36 });
    const n = Math.round(r * 150);
    for (let i = 0; i < n; i += 1) c.sphere('laque', gx + Math.sin((i / n) * TAU) * (r + 0.002), y + 0.008, gz + Math.cos((i / n) * TAU) * (r + 0.002), 0.0085, { teinte: '#f6e3c6', segments: 6 });
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + r * 9;
      c.sphere('mat', gx + Math.sin(a) * r, y + h * 0.62, gz + Math.cos(a) * r, 0.018, { teinte: ['#e58aa8', '#f0b3c4', '#e2ab3f'][i % 3], segments: 8, sy: 0.8 });
    }
    y += h;
  }
  for (let i = 0; i < 6; i += 1) c.sphere('mat', gx + Math.sin(i * 1.05) * 0.03, y + 0.014, gz + Math.cos(i * 1.05) * 0.03, 0.02, { teinte: ['#e58aa8', '#f0b3c4'][i % 2], segments: 8 });
  // Tour de macarons
  const [mx, mz] = [x1 - 1.0, z2 - 0.08];
  c.tour('peint', mx, y2, mz, [[0.1, 0], [0.1, 0.01], [0.085, 0.02], [0.012, 0.34], [0, 0.34]], { teinte: '#f7efe0', segments: 24 });
  const parfums = Object.keys(PARFUMS);
  for (let e = 0; e < 8; e += 1) {
    const r = 0.098 - e * 0.0105;
    const n = Math.max(3, Math.round((r * TAU) / 0.043));
    for (let i = 0; i < n; i += 1) {
      const a = ((i + (e % 2) * 0.5) / n) * TAU;
      poser(c, `macaron-${parfums[(i + e) % 5]}`, mx + Math.sin(a) * r, y2 + 0.028 + e * 0.039, mz + Math.cos(a) * r, { ry: a, rx: DEMI, sx: 0.92, sy: 0.92, sz: 0.92, finesse: 0.24 });
    }
  }
}

function magasin(c) {
  vitrineGourmande(c);
  caisse(c);
  etageres(c);
  coinTable(c);
  barVitrine(c);
  montre(c);
  for (const x of [2.7, 3.7, 4.7, 5.75, 6.75, 7.6]) suspension(c, x, 1.98, 11.46);
  suspension(c, 8.02, 1.82, 8.86);
  // Rail de spots tournés vers le mur du fond
  c.boite('metalSombre', 5.45, K.h - 0.045, 12.45, 6.1, 0.03, 0.035, { ...fin, teinte: '#1f2428' });
  for (let i = 0; i < 6; i += 1) {
    const x = 2.75 + i * 1.08;
    c.cylindre('metalSombre', x, K.h - 0.21, 12.47, 0.044, 0.13, { ...fin, teinte: '#1f2428', rx: -0.72, segments: 18 });
    c.cylindre('lumineux', x, K.h - 0.145 - Math.cos(0.72) * 0.067 - 0.002, 12.47 + Math.sin(0.72) * 0.067, 0.036, 0.004, { ...fin, teinte: '#fff0d6', force: 60, rx: -0.72, segments: 16 });
  }
  // Réglettes au-dessus de la montre et du bar
  for (const [a, b] of [[6.4, 8.72], [2.05, 4.98]]) c.boite('lumineux', (a + b) / 2, 2.352, K.z0 + 0.07, b - a, 0.006, 0.02, { ...fin, teinte: '#ffe7c0', force: 9 });
  for (const [x, z] of [[3.55, 9.3], [6.2, 9.3]]) {
    c.cylindre('peint', x, K.h - 0.05, z, 0.19, 0.05, { ...fin, teinte: '#f6efe0', segments: 32 });
    c.cylindre('lumineux', x, K.h - 0.056, z, 0.165, 0.008, { ...fin, teinte: '#fff0d6', force: 6, segments: 28 });
  }
  // Paillasson, plante, pancarte sur la porte d'entrée
  c.boite('mat', K.porte.x, 0.0, K.z0 + 0.75, 1.0, 0.014, 0.62, { ...fin, teinte: '#5a4a3a' });
}

/* Le fournil */

function fournil(c) {
  const { x0, x1, z1 } = FOUR;
  // Four à soles : trois étages, portes vitrées, chaleur
  const [fx, fl, fp] = [x0 + 1.25, 2.1, 1.15];
  const fz = z1 - fp / 2;
  const inox = { ...fin, teinte: '#c9ced2', arrondi: 0.012 };
  c.boite('metal', fx, 0.12, fz, fl, 2.0, fp, { teinte: '#c9ced2', arrondi: 0.016 });
  for (const s of [-1, 1]) c.boite('metalSombre', fx + s * (fl / 2 - 0.08), 0, fz, 0.08, 0.12, fp - 0.1, { ...fin, teinte: '#24282c' });
  const zf = fz - fp / 2;
  for (let i = 0; i < 3; i += 1) {
    const y = 0.42 + i * 0.52;
    c.boite('metalSombre', fx - 0.18, y, zf - 0.006, 1.6, 0.34, 0.02, { ...fin, teinte: '#1c1f22', arrondi: 0.01 });
    c.boite('braise', fx - 0.18, y + 0.05, zf - 0.019, 1.46, 0.24, 0.002, { ...fin, teinte: '#ff8a2e', force: 0.62 });
    c.boite('braise', fx - 0.18, y + 0.05, zf - 0.0205, 1.4, 0.05, 0.002, { ...fin, teinte: '#ffcf6e', force: 0.95 });
    for (let k = 0; k < 9; k += 1) poser(c, 'baguette', fx - 0.82 + k * 0.16, y + 0.085, zf - 0.028, { ry: DEMI, sx: 0.09, sy: 0.9, sz: 0.95, finesse: 0.2 });
    c.boite('vitrine', fx - 0.18, y + 0.04, zf - 0.034, 1.5, 0.27, 0.004, { ...fin, teinte: '#ffb46a' });
    c.forme('metal', membre([fx - 0.86, y + 0.37, zf - 0.07], [fx + 0.5, y + 0.37, zf - 0.07], [0.013, 0.013], { cotes: 8, rangs: 1 }), 0, 0, 0, { teinte: '#e6eaec' });
    for (const dx of [-0.86, 0.5]) c.boite('metal', fx + dx, y + 0.355, zf - 0.04, 0.03, 0.03, 0.07, { ...fin, teinte: '#aeb5ba' });
    // Commandes
    c.boite('plastique', fx + 0.84, y + 0.03, zf - 0.008, 0.3, 0.32, 0.02, { ...fin, teinte: '#2a2f34', arrondi: 0.008 });
    c.boite('lumineux', fx + 0.84, y + 0.24, zf - 0.02, 0.18, 0.06, 0.004, { ...fin, teinte: '#ff6b3a', force: 1.1 });
    for (const dx of [-0.07, 0.07]) c.cylindre('metal', fx + 0.84 + dx, y + 0.12 - 0.012, zf - 0.03, 0.024, 0.024, { ...fin, teinte: '#d6dadd', rx: DEMI, segments: 16 });
  }
  c.boite('metal', fx, 2.12, fz - 0.1, fl + 0.12, 0.26, fp + 0.16, inox);
  c.cylindre('metal', fx + 0.5, 2.38, fz + 0.1, 0.16, K.h - 2.38, { ...fin, teinte: '#b9c0c4', segments: 24 });
  c.mur(fx, 0, fz, fl, 2.4, fp);

  // Chariot à plaques, chargé de croissants
  const [rx, rz] = [x0 + 3.05, z1 - 0.5];
  for (const dx of [-0.27, 0.27]) for (const dz of [-0.3, 0.3]) {
    c.boite('metal', rx + dx, 0.08, rz + dz, 0.025, 1.7, 0.025, { ...fin, teinte: '#cdd2d6' });
    c.sphere('plastique', rx + dx, 0.045, rz + dz, 0.042, { teinte: '#2a2d31', segments: 10 });
  }
  for (let i = 0; i < 9; i += 1) {
    const y = 0.2 + i * 0.18;
    c.boite('metal', rx, y, rz, 0.52, 0.012, 0.58, { ...fin, teinte: '#b9bfc4' });
    for (let a = 0; a < 3; a += 1) for (let b = 0; b < 3; b += 1) if (i % 3 !== 2) poser(c, i % 3 ? 'painChocolat' : 'croissant', rx + (a - 1) * 0.165, y + 0.012, rz + (b - 1) * 0.18, { ry: DEMI, finesse: 0.2 });
  }
  c.boite('metal', rx, 1.78, rz, 0.58, 0.02, 0.64, { ...fin, teinte: '#cdd2d6' });
  c.mur(rx, 0, rz, 0.58, 1.8, 0.64);

  // Grande table de travail, farine, pâtons
  const [tx, tz, tl, tp, th] = [-1.05, 10.25, 3.1, 0.95, 0.9];
  c.boite('bois', tx, th - 0.06, tz, tl, 0.06, tp, { ...fin, teinte: '#d3a56c', arrondi: 0.01 });
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) c.boite('metal', tx + dx * (tl / 2 - 0.08), 0, tz + dz * (tp / 2 - 0.08), 0.06, th - 0.06, 0.06, { ...fin, teinte: '#b9bfc4' });
  c.boite('metal', tx, 0.24, tz, tl - 0.2, 0.03, tp - 0.16, { ...fin, teinte: '#c3c9cd' });
  c.mur(tx, 0, tz, tl, th, tp);
  const r = hasard(301);
  for (let i = 0; i < 26; i += 1) {
    const s = 0.05 + r() * 0.17;
    c.cylindre('mat', tx - 0.9 + r() * 1.5, th + 0.0004 + i * 0.00006, tz - 0.32 + r() * 0.62, s, 0.0006, { ...fin, teinte: '#fbf7ee', segments: 14, sz: 0.5 + r() * 0.5 });
  }
  const pate = { teinte: '#f4e3bd' };
  for (let i = 0; i < 7; i += 1) c.sphere('mat', tx - 1.3 + (i % 4) * 0.17, th + 0.05, tz + 0.16 + Math.floor(i / 4) * 0.16, 0.07, { ...pate, segments: 16, sy: 0.78 });
  c.forme('mat', empiler([[0, 0.2, 0.12], [0.03, 0.21, 0.125], [0.052, 0.17, 0.09]], { cotes: 22, rangs: 5, n: 2.2 }), tx - 0.15, th, tz - 0.12, pate);
  c.forme('bois', membre([tx + 0.32, th + 0.032, tz - 0.26], [tx + 0.78, th + 0.032, tz - 0.1], [0.032, 0.032], { cotes: 14, rangs: 1 }), 0, 0, 0, { teinte: '#c18f58' });
  for (const [a, b] of [[[tx + 0.24, th + 0.032, tz - 0.288], [tx + 0.31, th + 0.032, tz - 0.264]], [[tx + 0.79, th + 0.032, tz - 0.096], [tx + 0.86, th + 0.032, tz - 0.072]]]) c.forme('bois', membre(a, b, [0.014, 0.016], { cotes: 9, rangs: 1 }), 0, 0, 0, { teinte: '#a8713f' });
  // Toile avec des baguettes crues
  for (let i = 0; i < 6; i += 1) {
    c.forme('mat', membre([tx + 0.62, th + 0.026, tz + 0.02 + i * 0.075], [tx + 1.18, th + 0.026, tz + 0.02 + i * 0.075], [0.014, 0.028, 0.028, 0.014], { cotes: 10, rangs: 5, aplat: 0.9 }), 0, 0, 0, pate);
    c.boite('tissu', tx + 0.9, th, tz + 0.058 + i * 0.075, 0.66, 0.034, 0.012, { ...fin, teinte: '#e9e1cf' });
  }
  // Balance et bol
  c.boite('metal', tx + 1.28, th, tz - 0.25, 0.24, 0.05, 0.24, { ...fin, teinte: '#d6dadd', arrondi: 0.012 });
  c.tour('metal', tx + 1.28, th + 0.05, tz - 0.25, [[0, 0], [0.06, 0], [0.13, 0.07], [0.135, 0.075], [0.055, 0.008], [0, 0.008]], { teinte: '#dfe3e5', segments: 28 });

  // Pétrin : cuve, crochet en spirale, pâte
  const [mx, mz] = [x0 + 0.75, 8.75];
  c.boite('peint', mx, 0, mz + 0.42, 0.62, 1.15, 0.36, { teinte: '#f2efe8', arrondi: 0.05, segments: 4 });
  c.boite('peint', mx, 0.98, mz + 0.08, 0.46, 0.22, 0.86, { ...fin, teinte: '#f2efe8', arrondi: 0.06, segments: 4 });
  c.boite('peint', mx, 0, mz, 0.6, 0.12, 0.9, { ...fin, teinte: '#d9d4c8', arrondi: 0.03 });
  c.tour('metal', mx, 0.14, mz - 0.12, [[0, 0], [0.2, 0], [0.34, 0.12], [0.37, 0.38], [0.385, 0.39], [0.36, 0.395], [0.33, 0.14], [0, 0.03]], { teinte: '#d3d8db', segments: 34 });
  c.forme('mat', empiler([[0, 0.29, 0.29], [0.07, 0.3, 0.3], [0.12, 0.2, 0.2]], { cotes: 24, rangs: 5, n: 2 }), mx, 0.3, mz - 0.12, pate);
  c.forme('metal', surface((u, v, s) => {
    const a = v * TAU * 2.2;
    const R = 0.05 + 0.1 * v;
    const b = u * TAU;
    return s.set(mx + Math.sin(a) * (R + Math.cos(b) * 0.014), 1.0 - v * 0.6 + Math.sin(b) * 0.014, mz - 0.12 + Math.cos(a) * (R + Math.cos(b) * 0.014));
  }, 7, 44), 0, 0, 0, { teinte: '#dfe3e5' });
  c.mur(mx, 0, mz + 0.05, 0.75, 1.2, 1.1);

  // Sacs de farine empilés, étagère, crochets
  const sac = (x, y, z, ry) => {
    c.forme('tissu', empiler([[0, 0.2, 0.13], [0.05, 0.225, 0.15], [0.3, 0.22, 0.145], [0.52, 0.205, 0.13], [0.6, 0.18, 0.05], [0.66, 0.19, 0.02]], { cotes: 20, rangs: 9, n: 3.2 }), x, y, z, { ry, teinte: '#e6d9bd' });
    c.forme('imprimeVille', imprimesVille().plan('farine', { h: 0.4 }), x + Math.sin(ry) * -0.1515, y + 0.29, z - Math.cos(ry) * 0.1515, { ry: ry + Math.PI, uvMonde: false });
  };
  sac(x1 - 0.42, 0, z1 - 0.34, 0.12);
  sac(x1 - 0.95, 0, z1 - 0.3, -0.1);
  sac(x1 - 0.62, 0, z1 - 0.78, 0.35);
  c.mur(x1 - 0.66, 0, z1 - 0.5, 0.95, 0.66, 0.75);
  for (const y of [1.45, 1.85]) {
    c.boite('bois', x1 - 0.72, y, z1 - 0.15, 1.3, 0.03, 0.28, { ...fin, teinte: BOIS, arrondi: 0.005 });
    for (let i = 0; i < 5; i += 1) c.tour('peint', x1 - 1.22 + i * 0.25, y + 0.03, z1 - 0.15, [[0, 0], [0.07, 0], [0.085, 0.03], [0.085, 0.13], [0.07, 0.15], [0.07, 0.165], [0, 0.17]], { teinte: ['#f2efe8', '#c9553a', '#2f6470', '#e2ab3f'][(i + (y > 1.5 ? 2 : 0)) % 4], segments: 20 });
  }
  // Pelles à four contre le mur
  for (let i = 0; i < 2; i += 1) {
    c.forme('bois', membre([x0 + 0.09, 0.4, 11.4 + i * 0.3], [x0 + 0.05, 2.3, 11.4 + i * 0.3], [0.013, 0.013], { cotes: 7, rangs: 1 }), 0, 0, 0, { teinte: '#c18f58' });
    c.boite('bois', x0 + 0.1, 0.03, 11.4 + i * 0.3, 0.014, 0.42, 0.24, { ...fin, teinte: '#c18f58', arrondi: 0.005, rz: 0.02 });
  }
  // Tubes au plafond
  for (const z of [9.1, 11.3]) for (const x of [-2.6, 0.2]) {
    c.boite('peint', x, K.h - 0.07, z, 1.5, 0.07, 0.16, { ...fin, teinte: '#f4f4f0', arrondi: 0.01 });
    c.boite('lumineux', x, K.h - 0.078, z, 1.4, 0.008, 0.1, { ...fin, teinte: '#fff3dd', force: 5.5 });
  }
}

/** façade et trottoir dans la zone « centre », l'intérieur dans la sienne. */
export function construireBoulangerie(c) {
  devanture(c);
  const { zone, maille } = c;
  c.dans('boulangerie', 0.55);
  murs(c);
  magasin(c);
  fournil(c);
  c.dans(zone, maille);
}

/** Noms des gourmandises en vente, pour vérifier que tout a sa place. */
export const EN_VENTE = Object.keys(CONFIG.repas);
