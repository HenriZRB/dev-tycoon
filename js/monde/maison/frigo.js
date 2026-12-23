import { Group, PlaneGeometry } from '../../lib/three.js';
import { fusionner } from '../fusion.js';
import { atelier, contour, finir, plaque } from '../pieces/atelier.js';
import { APPART as A, FRIGO } from '../plan.js';
import { boisson, FORMES } from './boissons.js';
import { imprimes } from './planche.js';

/**
 * Le frigo : la caisse et le congélateur du bas font partie du décor (voir appartement.js).
 * Ici, sa porte qui s'ouvre, tout ce qu'il y a dedans, et les boissons à prendre.
 * Repère : x au milieu, y au sol, z contre le mur, la porte vers +z.
 */

const TAU = Math.PI * 2;
export const ROUGE = '#d8553f';
const BLANC = '#f3f7f9';
/** Intérieur : du plancher au plafond, et la largeur utile. */
const CREUX = { x: 0.264, y0: 0.6, y1: 1.7, z0: 0.05, z1: 0.54 };
const CLAYETTES = [0.93, 1.19, 1.44];
const PORTE = { l: 0.612, y0: 0.568, y1: 1.745, e: 0.062, z: 0.55 };
const OUVERTE = -1.95;

/** Boissons à portée de main : [genre, x, clayette]. */
const RANGS = [
  ['cola', -0.21, 1], ['cola', -0.134, 1], ['limonade', -0.05, 1], ['limonade', 0.026, 1], ['the', 0.11, 1], ['the', 0.186, 1],
  ['eau', -0.206, 2], ['eau', -0.134, 2], ['jus', -0.05, 2], ['jus', 0.03, 2], ['energie', 0.116, 2], ['energie', 0.18, 2],
];

/** Rectangle aux coins ronds. */
export function arrondi(l, h, r, cx = 0, cy = 0, n = 7) {
  const points = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= n; i += 1) {
      const a = (a0 + i / n) * (Math.PI / 2);
      points.push([cx + sx * (l / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r]);
    }
  }
  return points;
}

function pot(c, x, y, z, r, h, cle, contenu, couvercle) {
  c.rond('verreClair', x, y, z, 'y', [[0, 0.002], [r * 0.92, 0], [r, 0.006], [r, h * 0.78], [r * 0.86, h * 0.86], [r * 0.86, h * 0.9]], '#e8f4f4', 20);
  c.rond('laque', x, y + 0.004, z, 'y', [[0, 0], [r * 0.93, 0.002], [r * 0.93, h * 0.68], [0, h * 0.7]], contenu, 18);
  c.rond('metal', x, y + h * 0.86, z, 'y', [[r * 0.92, 0], [r * 0.94, h * 0.12], [r * 0.88, h * 0.14], [0, h * 0.14]], couvercle, 22);
  c.forme('imprime', imprimes().tube(cle, r * 1.012, h * 0.42), x, y + h * 0.38, z, { uvMonde: false });
}

function flacon(c, x, y, z, r, h, cle, teinte, bouchon) {
  c.rond('laque', x, y, z, 'y', [[0, 0], [r * 0.9, 0], [r, 0.008], [r, h * 0.62], [r * 0.82, h * 0.7], [r * 0.6, h * 0.78], [r * 0.58, h * 0.8]], teinte, 22);
  c.rond('plastique', x, y + h * 0.8, z, 'y', [[r * 0.66, 0], [r * 0.66, h * 0.07], [r * 0.3, h * 0.1], [r * 0.16, h * 0.2], [0, h * 0.2]], bouchon, 20);
  c.forme('imprime', imprimes().tube(cle, r * 1.01, h * 0.3), x, y + h * 0.36, z, { uvMonde: false });
}

function interieur() {
  const c = atelier();
  const { x, y0, y1, z0, z1 } = CREUX;
  const [h, p] = [y1 - y0, z1 - z0];
  const [cy, cz] = [(y0 + y1) / 2, (z0 + z1) / 2];
  // Cuve blanche d'un seul bloc, coins adoucis par des congés
  c.grain('laque', 0, cy, z0, x * 2, h, 0.008, BLANC);
  for (const s of [-1, 1]) {
    c.grain('laque', s * x, cy, cz, 0.008, h, p, BLANC);
    c.rond('laque', s * (x - 0.012), y0 + 0.004, z0 + 0.012, 'y', [[0.013, 0], [0.013, h - 0.008]], BLANC, 12);
  }
  for (const y of [y0, y1]) c.grain('laque', 0, y, cz, x * 2, 0.008, p, BLANC);
  // Dos moulé : gorge et rainures d'écoulement
  for (let i = -5; i <= 5; i += 1) c.bloc('laque', i * 0.042, y0 + 0.33, z0 + 0.0055, 0.006, h - 0.42, 0.004, '#e6edf1', 0.0015);
  // Lampe et molette de froid
  c.bloc('plastique', 0, y1 - 0.03, z1 - 0.12, 0.3, 0.028, 0.1, '#e9eff2', 0.006);
  c.bloc('lumineux', -0.05, y1 - 0.0335, z1 - 0.12, 0.15, 0.006, 0.07, '#eef8ff', 0.002, { force: 5 });
  c.rond('plastique', 0.1, y1 - 0.031, z1 - 0.12, '-y', [[0.021, 0], [0.021, 0.006], [0.017, 0.012], [0, 0.012]], '#ffffff', 24);
  c.grain('mat', 0.1, y1 - 0.0434, z1 - 0.128, 0.003, 0.0006, 0.016, '#d3291f');
  // Clayettes en verre, cerclées de blanc, posées sur leurs glissières
  for (const y of CLAYETTES) {
    c.grain('verreClair', 0, y - 0.004, cz - 0.01, x * 2 - 0.014, 0.005, p - 0.05, '#d5ecf2');
    c.bloc('plastique', 0, y - 0.0125, z1 - 0.034, x * 2 - 0.01, 0.0165, 0.016, '#ffffff', 0.003);
    c.bloc('metal', 0, y - 0.0085, z1 - 0.0255, x * 2 - 0.012, 0.007, 0.002, '#dfe4e7', 0.0008);
    c.bloc('plastique', 0, y - 0.01, z0 + 0.016, x * 2 - 0.01, 0.014, 0.012, '#ffffff', 0.003);
    for (const s of [-1, 1]) c.bloc('laque', s * (x - 0.009), y - 0.02, cz, 0.012, 0.01, p - 0.03, '#e6edf1', 0.003);
  }
  // Bac à légumes : façade translucide, poignée creusée, et ce qu'il y a derrière
  c.grain('verreClair', 0, y0 + 0.13, z1 - 0.035, x * 2 - 0.03, 0.22, 0.006, '#cfe6ee');
  c.bloc('plastique', 0, y0 + 0.236, z1 - 0.034, x * 2 - 0.022, 0.03, 0.022, '#ffffff', 0.005);
  c.grain('mat', 0, y0 + 0.246, z1 - 0.0222, 0.15, 0.012, 0.0008, '#c9d3d8');
  c.bloc('plastique', 0, y0 + 0.012, z1 - 0.034, x * 2 - 0.022, 0.012, 0.014, '#ffffff', 0.003);
  for (const [px, r, teinte] of [[-0.19, 0.038, '#c8352b'], [-0.11, 0.04, '#d64a34'], [0.17, 0.036, '#6fa53a']]) {
    c.sphere('laque', px, y0 + 0.02 + r, z1 - 0.1, r, { teinte, segments: 16, sy: 0.92 });
    c.cable('mat', [[px, y0 + 0.018 + r * 1.86, z1 - 0.1], [px + 0.004, y0 + 0.03 + r * 1.95, z1 - 0.099]], 0.0014, '#4b3420', { segments: 3, cotes: 5 });
  }
  for (let i = 0; i < 3; i += 1) {
    const [px, pz] = [-0.02 + i * 0.03, z1 - 0.09 - i * 0.025];
    c.rond('mat', px, y0 + 0.024 + i * 0.012, pz, 'z', [[0, -0.13], [0.006, -0.09], [0.0125, 0.01], [0.0135, 0.03], [0.007, 0.038], [0, 0.04]], '#e67e22', 14, { rx: Math.PI / 2 - 0.05 * i });
    for (let k = 0; k < 4; k += 1) c.cable('mat', [[px, y0 + 0.024 + i * 0.012, pz + 0.036], [px + (k - 1.5) * 0.006, y0 + 0.05 + i * 0.01, pz + 0.05], [px + (k - 1.5) * 0.016, y0 + 0.085, pz + 0.046]], 0.0016, '#4f8a3a', { segments: 5, cotes: 5 });
  }

  // Clayette du bas : boîte à pizza, restes, lait
  const [bas, milieu, haut] = CLAYETTES;
  c.bloc('peint', -0.08, bas, 0.27, 0.31, 0.034, 0.31, '#d9b27c', 0.002);
  c.forme('imprime', imprimes().plan('pizza', { l: 0.3 }), -0.08, bas + 0.0345, 0.27, { rx: -Math.PI / 2, uvMonde: false });
  c.grain('mat', -0.08, bas + 0.017, 0.4256, 0.3, 0.0012, 0.0008, '#9a7849');
  for (const [i, teinte] of [['0', '#c98a4b'], ['1', '#7fa650']]) {
    const y = bas + 0.036 + Number(i) * 0.062;
    c.bloc('verreClair', -0.12, y, 0.28, 0.17, 0.05, 0.12, '#eaf3f6', 0.008);
    c.bloc('mat', -0.12, y + 0.004, 0.28, 0.158, 0.03, 0.108, teinte, 0.007);
    c.bloc('plastique', -0.12, y + 0.048, 0.28, 0.178, 0.011, 0.128, i === '0' ? '#3f8fcf' : '#e2583e', 0.004);
  }
  const lait = (px, y, pz) => {
    c.bloc('peint', px, y, pz, 0.072, 0.168, 0.072, '#f7fafc', 0.001);
    for (const [dx, dz, ry] of [[0, 0.0363, 0], [0.0363, 0, Math.PI / 2], [-0.0363, 0, -Math.PI / 2]]) c.forme('imprime', imprimes().plan('lait', { l: 0.071, h: 0.166 }), px + dx, y + 0.084, pz + dz, { ry, uvMonde: false });
    for (const s of [-1, 1]) c.grain('peint', px, y + 0.186, pz + s * 0.0175, 0.071, 0.05, 0.0018, '#eef4f8', { rx: -s * 0.78 });
    c.grain('peint', px, y + 0.21, pz, 0.071, 0.02, 0.0026, '#dfe9ef');
    c.rond('plastique', px, y + 0.186, pz + 0.021, 'z', [[0.0125, -0.004], [0.0125, 0.008], [0.011, 0.0095], [0, 0.0095]], '#2f74b8', 20, { rx: Math.PI / 2 - 0.78 });
  };
  lait(0.17, bas, 0.41);
  lait(0.17, bas, 0.31);
  pot(c, 0.09, bas, 0.44, 0.031, 0.085, 'confiture', '#a3203a', '#d9dde0');

  // Derrière la première rangée : le stock
  const stock = (genre, px, y, pz) => {
    const o = boisson(genre);
    o.position.set(px, y, pz);
    return o;
  };
  const groupe = finir(c);
  for (const [genre, px, rang] of RANGS) {
    if (genre === 'jus' || genre === 'eau') groupe.add(stock(genre, px, rang === 1 ? milieu : haut, 0.36));
    else for (const pz of [0.385, 0.305]) groupe.add(stock(genre, px, rang === 1 ? milieu : haut, pz));
  }
  // Lumière froide sur le fond et sous chaque clayette
  const lueur = atelier();
  lueur.forme('halo', new PlaneGeometry(0.8, 1.5), 0, y1 - 0.35, z0 + 0.011, { uvMonde: false, teinte: '#bfe0ff', force: 0.26 });
  for (const y of [y0 + 0.006, ...CLAYETTES.map((v) => v + 0.001)]) lueur.forme('halo', new PlaneGeometry(0.75, 0.7), 0, y, 0.33, { rx: -Math.PI / 2, uvMonde: false, teinte: '#cfe8ff', force: 0.12 });
  groupe.add(finir(lueur));
  return groupe;
}

/** Porte montée sur son axe, au bord gauche. x va de 0 à sa largeur, z = 0 côté intérieur. */
function porte() {
  const c = atelier();
  const { l, y0, y1, e } = PORTE;
  const h = y1 - y0;
  const cy = (y0 + y1) / 2;
  c.forme('laque', plaque(contour(arrondi(l, h, 0.038, l / 2, cy)), e - 0.008, { biseau: 0.009 }), 0, 0, 0.008, { teinte: ROUGE, uvMonde: false });
  // Joint et contreporte
  for (const [x, y, sl, sh] of [[l / 2, y0 + 0.026, l - 0.036, 0.016], [l / 2, y1 - 0.026, l - 0.036, 0.016], [0.026, cy, 0.016, h - 0.05], [l - 0.026, cy, 0.016, h - 0.05]]) c.bloc('mat', x, y - sh / 2, 0.0035, sl, sh, 0.011, '#b9c0c5', 0.003);
  c.forme('laque', plaque(contour(arrondi(l - 0.075, h - 0.075, 0.03, l / 2, cy)), 0.02, { biseau: 0.006 }), 0, 0, -0.012, { teinte: BLANC, uvMonde: false });
  // Poignée chromée, coudée aux deux bouts
  const xp = l - 0.055;
  c.cable('metal', [[xp, 0.74, e - 0.002], [xp, 0.742, e + 0.03], [xp, 0.77, e + 0.041], [xp, 0.9, e + 0.043], [xp, 1.03, e + 0.041], [xp, 1.058, e + 0.03], [xp, 1.06, e - 0.002]], 0.0095, '#e6eaec', { segments: 44, cotes: 14 });
  for (const y of [0.74, 1.06]) c.rond('metal', xp, y, e - 0.001, 'z', [[0.017, 0], [0.0175, 0.003], [0.014, 0.006], [0, 0.006]], '#d5dadd', 22);
  // Baguette et nom de la marque
  c.bloc('metal', l / 2, 1.6, e + 0.0005, l - 0.09, 0.005, 0.003, '#dfe4e7', 0.001);
  c.forme('imprime', imprimes().plan('givre', { h: 0.05 }), 0.13, 1.652, e + 0.0008, { uvMonde: false });
  // Petits mots et aimants
  for (const [cle, x, y, rz, aimant] of [['mot-gpu', 0.2, 1.42, 0.05, '#e2583e'], ['mot-dormir', 0.32, 1.35, -0.07, '#f2c230'], ['mot-coeur', 0.17, 1.27, -0.03, '#3f8fcf']]) {
    c.forme('imprime', imprimes().plan(cle, { l: 0.088 }), x, y, e + 0.0012, { rz, uvMonde: false });
    c.rond('plastique', x, y + 0.036, e + 0.001, 'z', [[0.0105, 0], [0.0105, 0.004], [0.0085, 0.0062], [0, 0.0062]], aimant, 22);
  }

  // Balconnets et leur contenu, côté intérieur (z négatif)
  const [de, a] = [0.062, l - 0.062];
  const cx = l / 2;
  const balconnet = (y, prof, haut) => {
    c.bloc('plastique', cx, y, -0.012 - prof / 2, a - de, 0.007, prof, '#ffffff', 0.002);
    c.grain('verreClair', cx, y + haut / 2, -0.012 - prof, a - de, haut, 0.005, '#d5ecf2');
    c.bloc('plastique', cx, y + haut, -0.012 - prof, a - de + 0.004, 0.009, 0.01, '#ffffff', 0.003);
    for (const x of [de, a]) c.bloc('plastique', x, y, -0.012 - prof / 2, 0.007, haut * 0.86, prof, '#ffffff', 0.002);
  };
  balconnet(0.635, 0.1, 0.075);
  balconnet(1.02, 0.085, 0.06);
  balconnet(1.36, 0.08, 0.045);
  const z = -0.062;
  // En bas : bouteilles
  c.rond('verreClair', 0.115, 0.643, z, 'y', [[0, 0.002], [0.034, 0], [0.037, 0.008], [0.037, 0.15], [0.022, 0.2], [0.0145, 0.225], [0.0145, 0.262]], '#f6d9a6', 24);
  c.rond('laque', 0.115, 0.646, z, 'y', [[0, 0], [0.034, 0.003], [0.034, 0.15], [0.02, 0.19], [0, 0.19]], '#f39a1f', 22);
  c.rond('metal', 0.115, 0.9, z, 'y', [[0.0165, 0], [0.0165, 0.014], [0.015, 0.016], [0, 0.016]], '#f4f4f2', 20);
  c.rond('laque', 0.205, 0.643, z, 'y', [[0, 0], [0.036, 0], [0.038, 0.008], [0.038, 0.14], [0.024, 0.185], [0.016, 0.205], [0.016, 0.226]], '#f8fafb', 24);
  c.rond('plastique', 0.205, 0.866, z, 'y', [[0.0185, 0], [0.0185, 0.013], [0.016, 0.016], [0, 0.016]], '#c8352b', 20);
  flacon(c, 0.29, 0.643, z, 0.031, 0.21, 'ketchup', '#b3261c', '#ffffff');
  flacon(c, 0.366, 0.643, z, 0.03, 0.19, 'moutarde', '#f0b91d', '#c8352b');
  pot(c, 0.445, 0.643, z, 0.034, 0.12, 'cornichons', '#6f9440', '#3f6a24');
  c.rond('laque', 0.516, 0.643, z, 'y', [[0, 0], [0.024, 0], [0.026, 0.008], [0.026, 0.12], [0.012, 0.16], [0.012, 0.2]], '#3c5a2a', 20);
  c.rond('metal', 0.516, 0.842, z, 'y', [[0.0135, 0], [0.0135, 0.012], [0, 0.013]], '#d9b45f', 16);
  // Au milieu : pots
  pot(c, 0.13, 1.028, z + 0.006, 0.032, 0.098, 'miel', '#e39a1c', '#d9b45f');
  pot(c, 0.21, 1.028, z + 0.006, 0.031, 0.088, 'confiture', '#a3203a', '#c8352b');
  c.bloc('peint', 0.33, 1.028, z + 0.006, 0.12, 0.045, 0.058, '#f6e9b8', 0.003);
  c.bloc('metal', 0.33, 1.07, z + 0.006, 0.124, 0.012, 0.062, '#e9edf0', 0.004);
  pot(c, 0.46, 1.028, z + 0.006, 0.031, 0.09, 'miel', '#e39a1c', '#d9b45f');
  // En haut : six œufs dans leur moule
  c.bloc('plastique', 0.24, 1.368, z + 0.008, 0.31, 0.016, 0.056, '#eef3f6', 0.004);
  for (let i = 0; i < 6; i += 1) c.sphere('mat', 0.115 + i * 0.05, 1.4, z + 0.008, 0.0215, { teinte: ['#e9c39c', '#f0d2b0', '#dfb387'][i % 3], segments: 16, sy: 1.28 });
  c.bloc('laque', 0.47, 1.368, z + 0.006, 0.075, 0.062, 0.046, '#8fd3f4', 0.006);
  return finir(c);
}

export class Frigo {
  constructor({ parent, collisions }) {
    const [x, z] = [FRIGO.x, A.z0];
    this.boite = collisions.mobile({ x0: x - FRIGO.l / 2, x1: x + FRIGO.l / 2, y0: A.y + 0.59, y1: A.y + FRIGO.h, z0: z + 0.36, z1: z + 0.614, active: true });
    this.groupe = new Group();
    this.groupe.position.set(FRIGO.x, A.y, A.z0);
    this.dedans = fusionner(interieur(), {});
    this.dedans.visible = false;
    this.axe = new Group();
    this.axe.position.set(-PORTE.l / 2, 0, PORTE.z);
    const battant = fusionner(porte(), {});
    this.axe.add(battant);
    this.fins = [...battant.userData.fins, ...this.dedans.userData.fins];
    this.groupe.add(this.dedans, this.axe);
    this.modeles = new Map(Object.keys(FORMES).map((genre) => [genre, fusionner(boisson(genre), {})]));
    this.places = RANGS.map(([genre, x, rang], i) => {
      const objet = this.modeles.get(genre).clone();
      // Rangées à la main : jamais parfaitement droites.
      objet.position.set(x, CLAYETTES[rang], 0.468 + ((i * 7) % 3) * 0.004);
      objet.rotation.y = (((i * 37) % 11) / 11 - 0.5) * 0.7;
      this.dedans.add(objet);
      return { genre, objet, vide: 0 };
    });
    this.ouvert = false;
    this.angle = 0;
    parent.add(this.groupe);
  }

  basculer(oui = !this.ouvert) {
    this.ouvert = oui;
    this.boite.active = !oui;
  }

  /** Points à viser, dans le monde : la porte, puis chaque boisson. */
  get cibles() {
    const { x, z, y } = { x: this.groupe.position.x, y: this.groupe.position.y, z: this.groupe.position.z };
    const porte = this.ouvert
      ? { x: x - PORTE.l / 2 + Math.cos(-OUVERTE) * 0.42, y: y + 1.2, z: z + PORTE.z + Math.sin(-OUVERTE) * 0.42 }
      : { x: x + 0.04, y: y + 1.18, z: z + PORTE.z + PORTE.e };
    const boissons = this.ouvert ? this.places.flatMap(({ genre, objet, vide }, place) => (vide ? [] : [{ genre, place, x: x + objet.position.x, y: y + objet.position.y + FORMES[genre].h * 0.55, z: z + objet.position.z + 0.02 }])) : [];
    return { porte, boissons };
  }

  prendre(place) {
    const p = this.places[place];
    p.vide = 25;
    p.objet.visible = false;
    return p.genre;
  }

  /** Remet une boisson à la première place libre de sa rangée. */
  ranger(genre) {
    const p = this.places.find((q) => q.genre === genre && q.vide) ?? null;
    if (!p) return;
    p.vide = 0;
    p.objet.visible = true;
  }

  avancer(dt, camera) {
    const vise = this.ouvert ? OUVERTE : 0;
    this.angle += (vise - this.angle) * Math.min(1, dt * 6.5);
    if (Math.abs(vise - this.angle) < 0.001) this.angle = vise;
    this.axe.rotation.y = this.angle;
    this.dedans.visible = this.angle < -0.01;
    const d = Math.hypot(camera.position.x - this.groupe.position.x, camera.position.z - this.groupe.position.z);
    for (const m of this.fins) m.visible = d < 2.4;
    // Le frigo se remplit tout seul, porte fermée.
    for (const p of this.places) {
      if (!p.vide || this.ouvert) continue;
      p.vide = Math.max(0, p.vide - dt);
      if (!p.vide) p.objet.visible = true;
    }
    return d;
  }
}
