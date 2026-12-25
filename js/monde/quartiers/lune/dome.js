import { IcosahedronGeometry, TorusGeometry } from '../../../lib/three.js';
import { surface } from '../../surfaces.js';
import { arbre } from '../../ville/batiments.js';
import { batteries, cheminU, cheminV, climatiseur, gaine, marquages, tube } from '../outils.js';
import { facettes } from '../roche.js';
import { coller } from './imprimes.js';
import { combinaison } from './sol.js';

/** La base lunaire : un grand dôme de verre en triangles, un sas blanc, un jardin au fond. Tout est rond, sauf les tours. */

const { asin, cos, hypot, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const BLANC = '#eef0f0';
const ORANGE = '#e8702c';
const fin = { solide: false };

/** Le dôme : une calotte de sphère. Rayon au sol, hauteur, milieu en v. */
export const DOME = { r: 18, h: 11, v: 19 };
const R = (DOME.r ** 2 + DOME.h ** 2) / (2 * DOME.h);
/** Le sas : un tunnel qui traverse le dôme, de la porte du dehors (v0) à celle du dedans (v1). l : demi-largeur. */
export const SAS = { v0: -7.2, v1: 4.3, l: 2.3, h: 3.9 };

/** Hauteur du dôme à cette distance du milieu. */
const voute = (d) => sqrt(R * R - d * d) - (R - DOME.h);

/** Les nœuds et les triangles du dôme : six couronnes autour du sommet. */
const COURONNES = 6;
function resille() {
  const angle = asin(DOME.r / R);
  const noeud = (i, j) => {
    const [t, a] = [(i / COURONNES) * angle, i ? (j / (6 * i)) * TAU : 0];
    return [R * sin(t) * sin(a), R * cos(t) - (R - DOME.h), R * sin(t) * cos(a)];
  };
  const triangles = [];
  const barres = new Map();
  const cle = (p) => p.map((x) => x.toFixed(2)).join();
  const poser = (a, b, c) => {
    const m = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
    // Là où passe le sas, pas de verre.
    if (Math.abs(m[0]) < 2.2 && m[2] > 0 && m[1] < 3.4) return;
    triangles.push([a, b, c]);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) barres.set([cle(p), cle(q)].sort().join('/'), [p, q]);
  };
  for (let i = 0; i < COURONNES; i += 1) for (let s = 0; s < 6; s += 1) for (let k = 0; k <= i; k += 1) {
    const [bas, haut] = [s * (i + 1) + k, s * i + k];
    poser(noeud(i, haut), noeud(i + 1, bas), noeud(i + 1, bas + 1));
    if (k < i) poser(noeud(i, haut), noeud(i + 1, bas + 1), noeud(i, haut + 1));
  }
  return { triangles, barres: [...barres.values()] };
}

function verriere(r) {
  const { c, h } = r;
  const { triangles, barres } = resille();
  const blanc = { r: 1, g: 1, b: 1 };
  c.dansRepere({ x: h.cx, z: h.zf - DOME.v }, () => {
    c.forme('vitre', facettes(triangles.map((t) => [...t, blanc])), 0, 0, 0, { couleurs: true, uvMonde: false });
    const vus = new Map();
    for (const [a, b] of barres) {
      tube(c, 'peint', a, b, 0.062, { teinte: BLANC, segments: 5, tranches: 1, ouvert: true });
      for (const p of [a, b]) vus.set(p.map((x) => x.toFixed(2)).join(), p);
    }
    for (const p of vus.values()) c.forme('peint', new IcosahedronGeometry(0.13, 0), ...p, { teinte: '#c9ced1' });
  });
  // De quoi arrêter le joueur, même après un très grand saut : des paliers qui suivent la courbe
  for (const y of [0, 2.4, 4.4, 6.2, 7.8]) {
    let d = DOME.r;
    while (d > 0 && voute(d) < y + 0.9) d -= 0.1;
    // Au pied, un mur aussi haut que le dôme ; plus haut, deux rangs : on ne se glisse pas derrière.
    for (const k of y ? [0.3, 1.2] : [0.3]) {
      const n = Math.ceil((TAU * (d + k)) / 0.9);
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU;
        if (y < 4 && Math.abs(sin(a) * d) < SAS.l && cos(a) > 0) continue;
        r.mur(sin(a) * (d + k), y, DOME.v - cos(a) * (d + k), 1, y ? 2.4 : DOME.h, 1);
      }
    }
  }
}

/** Le muret au pied du verre, sa ligne de lumière, et le sol en dalles claires. */
function socle(r) {
  const { c, h } = r;
  r.mur(0, -0.5, h.p / 2 - 4, h.l, 0.5, h.p + 8);
  const n = 54;
  c.dansRepere({ x: h.cx, z: h.zf - DOME.v }, () => {
    c.forme('laque', surface((a, t, q) => q.set(cos(a * TAU) * t * (DOME.r - 0.1), 0, sin(a * TAU) * t * (DOME.r - 0.1)), 60, 17), 0, 0, 0, { teinte: '#a2a7aa', coupee: true });
    for (let i = 0; i < n; i += 1) {
      const a = ((i + 0.5) / n) * TAU;
      const p = (d) => [sin(a) * d, cos(a) * d];
      if (Math.abs(p(DOME.r)[0]) < SAS.l + 0.2 && cos(a) > 0) continue;
      const l = (TAU * DOME.r) / n + 0.03;
      const boite = (m, d, y, e, haut, o) => { const [x, z] = p(d); c.boite(m, x, y, z, l * (d / DOME.r), haut, e, { ...fin, ry: a, ...o }); };
      boite('peint', DOME.r - 0.18, 0, 0.44, 0.72, { teinte: BLANC });
      boite('peint', DOME.r - 0.5, 0, 0.2, 0.34, { teinte: '#d3d7d9' });
      boite('lumineux', DOME.r - 0.5, 0.345, 0.05, 0.02, { teinte: '#bfe2ff', force: 4 });
      boite('mat', DOME.r - 1.5, 0, 0.13, 0.0025, { teinte: ORANGE });
      if (i % 3 === 0) { const [x, z] = p(DOME.r - 0.52); r.eclairer(x, 0.42, DOME.v - z, 1.5, 1.5, { teinte: '#cfe6ff', force: 1.5, sens: [0, 1, 0] }); }
    }
    // Les joints des dalles, en rayons
    for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU + 0.13; c.boite('mat', sin(a) * 10.6, 0, cos(a) * 10.6, 0.03, 0.0016, 12.2, { ...fin, teinte: '#8f9599', ry: a }); }
  });
}

/** Le sas : deux portes, des bandes orange, des combinaisons qui attendent. Ses portes bougent : elles sont dans vie.js. */
function sas(r) {
  const { v0, v1, l, h } = SAS;
  const [v, p] = [(v0 + v1) / 2, v1 - v0];
  const mur = { teinte: '#dfe3e4', solide: false };
  r.boite('metalSombre', 0, -0.12, v, l * 2 + 0.6, 0.12, p, { teinte: '#6b7379' });
  for (let i = 0; i < 9; i += 1) r.boite('mat', 0, 0, v0 + 0.8 + i * 1.2, l * 2 - 0.5, 0.003, 0.1, { teinte: ORANGE, solide: false });
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l + 0.15), 0, v, 0.3, h, p, { ...mur, solide: true });
    r.boite('peint', s * (l - 0.32), h - 0.52, v, 0.95, 0.24, p - 0.2, { ...mur, rz: s * 0.72 });
    r.boite('lumineux', s * (l - 0.06), 2.5, v - 0.4, 0.03, 0.07, p - 2.4, { teinte: '#ffe9cf', force: 4, solide: false });
    r.eclairer(s * (l - 0.2), 2.5, v - 0.4, 0.4, p - 2.4, { teinte: '#ffe7cb', force: 2.6, sens: [-s, -0.3, 0] });
    for (let i = 0; i < 6; i += 1) r.boite('metalSombre', s * (l + 0.12), 0, v0 + 0.5 + i * 2.0, 0.5, h + 0.1, 0.16, { teinte: '#b4babe', solide: false });
  }
  r.boite('peint', 0, h, v, l * 2 + 0.6, 0.22, p, { ...mur, solide: true });
  r.mur(0, h, v1 - 2, l * 2 + 2, DOME.h - h, 3.6);
  // La collerette, là où le tunnel traverse le verre
  for (const s of [-1, 1]) r.boite('peint', s * (l + 0.3), 0, v1 - 0.25, 0.75, h + 0.35, 0.6, { teinte: BLANC });
  r.boite('peint', 0, h, v1 - 0.25, l * 2 + 1.35, 0.62, 0.6, { teinte: BLANC });
  for (let i = 0; i < 13; i += 1) r.boite('mat', -l + 0.18 + i * 0.355, h + 0.04, v1 + 0.056, 0.2, 0.2, 0.006, { teinte: i % 2 ? '#23272c' : ORANGE, solide: false });
  coller(r.c, 'sas', { l: 2.6 }, ...r.monde(0, h + 0.42, v1 + 0.06), { ry: PI, teinte: '#2b3036' });
}

/** Deux combinaisons, le casque posé dessus, près du sas. */
function vestiaire(r) {
  r.boite('peint', 5.2, 0, 4.2, 2.6, 0.12, 0.9, { teinte: '#d3d7d9' });
  r.boite('peint', 5.2, 0.12, 3.8, 2.6, 2.1, 0.1, { teinte: BLANC });
  r.mur(5.2, 0, 4.15, 2.6, 2.2, 0.9);
  for (const [u, accent] of [[4.6, ORANGE], [5.8, '#2f7de0']]) combinaison(r.c, ...r.monde(u, 0.12, 4.3), PI, accent);
}

/** Le jardin : un grand bac rond, un arbre, des salades sous des lampes roses. Et un banc pour regarder la Terre. */
function jardin(r) {
  const v = 32.4;
  const { c } = r;
  const [x, , z] = r.monde(0, 0, v);
  r.cylindre('peint', 0, 0, v, 2.3, 0.62, { teinte: BLANC, segments: 36, solide: false });
  r.cylindre('lumineux', 0, 0.05, v, 2.32, 0.03, { teinte: '#bfe2ff', force: 3, segments: 36, solide: false });
  r.cylindre('mat', 0, 0.6, v, 2.12, 0.05, { teinte: '#43322a', segments: 32, solide: false });
  r.mur(0, 0, v, 4.2, 0.64, 4.2);
  c.dansRepere({ y: 0.5 }, () => arbre(c, x, z, { taille: 0.98, graine: 29, fosse: false }));
  for (let i = 0; i < 20; i += 1) {
    const [a, d] = [(i / 20) * TAU, i % 2 ? 1.75 : 1.32];
    const s = 0.15 + (i % 3) * 0.03;
    c.forme('mat', new IcosahedronGeometry(s, 1), x + sin(a) * d, 0.7, z + cos(a) * d, { sy: 0.62, teinte: ['#6fae4e', '#8fc45c', '#4f8f46'][i % 3] });
  }
  for (const s of [-1, 1]) {
    r.boite('lumineux', s * 1.2, 3.9, v, 0.12, 0.05, 2.2, { teinte: '#ff86dd', force: 2.4, solide: false });
    r.tube('metalSombre', [s * 1.2, 3.95, v], [s * 1.2, 6.5, v], 0.01, { teinte: '#8f9599', segments: 4 });
  }
  r.eclairer(0, 3.85, v, 2.4, 2.2, { teinte: '#ff9ae4', force: 2.2 });
  // Un banc de chaque côté, tourné vers le verre
  for (const s of [-1, 1]) {
    r.boite('bois', s * 4.4, 0.4, 32.8, 2.4, 0.07, 0.5, { teinte: '#c79a63', solide: false });
    for (const d of [-0.9, 0.9]) r.boite('metalSombre', s * 4.4 + d, 0, 32.8, 0.08, 0.4, 0.44, { teinte: '#5d656c', solide: false });
    r.mur(s * 4.4, 0, 32.8, 2.4, 0.48, 0.5);
  }
}

/** Une lunette sur son trépied, pointée vers la Terre. */
function lunette(r, u, v) {
  const [x, , z] = r.monde(u, 0, v);
  r.c.dansRepere({ x, z, ry: PI + 0.3 }, () => {
    for (let i = 0; i < 3; i += 1) { const a = (i * TAU) / 3; tube(r.c, 'bois', [sin(a) * 0.5, 0, cos(a) * 0.5], [0, 1.25, 0], 0.024, { teinte: '#8a5a33', segments: 6 }); }
    tube(r.c, 'laque', [0, 1.1, -0.5], [0, 1.72, 0.72], 0.085, { teinte: '#f1f2f1', segments: 14, haut: 0.1 });
    tube(r.c, 'metal', [0, 1.68, 0.64], [0, 1.76, 0.8], 0.115, { teinte: '#d9a23a', segments: 14 });
    tube(r.c, 'metalSombre', [0, 1.02, -0.66], [0, 1.1, -0.5], 0.045, { teinte: '#2b3036', segments: 10 });
  });
  r.mur(u, 0, v, 0.7, 1.4, 0.7);
}

export function dedans(r, h) {
  verriere(r);
  socle(r);
  sas(r);
  vestiaire(r);
  jardin(r);
  lunette(r, -7.6, 32.2);
  // De grands anneaux de lumière au-dessus des allées
  for (const u of [-4.2, 4.2]) for (const v of [12.4, 19.2, 26]) {
    const [x, , z] = r.monde(u, 0, v);
    r.c.forme('lumineux', new TorusGeometry(1.5, 0.045, 5, 30), x, 4.6, z, { rx: PI / 2, teinte: '#fff1dd', force: 4.6 });
    r.c.forme('peint', new TorusGeometry(1.5, 0.062, 4, 30), x, 4.655, z, { rx: PI / 2, teinte: BLANC });
    const y = voute(hypot(u, v - DOME.v)) - 0.1;
    for (let i = 0; i < 3; i += 1) { const a = (i * TAU) / 3; tube(r.c, 'metalSombre', [x + sin(a) * 1.5, 4.7, z + cos(a) * 1.5], [x, y, z], 0.008, { teinte: '#8f9599', segments: 4 }); }
    r.eclairer(u, 4.55, v, 2.6, 2.6, { teinte: '#fff0dc', force: 2.7 });
  }
  marquages(r, h, ORANGE);
  for (const u of [-8.4, 0, 8.4]) {
    const de = u ? 8.4 : 13.4;
    cheminV(r, u, de, 30, 2.92, '#c4cacf');
    // Posés sur des mâts : le verre est trop haut pour y pendre quoi que ce soit.
    for (const v of [de + 0.1, 29.9]) r.boite('metalSombre', u, 0, v, 0.09, 2.92, 0.09, { teinte: '#c4cacf', solide: false });
  }
  cheminU(r, -8.4, 8.4, 30, 2.92, '#c4cacf');
  for (const s of [-1, 1]) {
    const a = s * 1.15;
    const [u, v] = [sin(a) * 15.6, DOME.v - cos(a) * 15.6];
    if (s < 0) climatiseur(r, u, v, { cap: a + PI, teinte: BLANC });
    else batteries(r, u, v, 2, a + PI, '#3b434a');
    r.mur(u, 0, v, 1.7, 2.1, 1.7);
  }
  gaine(r, [[-5.6, 0.4, 5.4], [-5.6, 2.6, 5.4], [-10.8, 2.6, 7.4]], 0.24, { teinte: '#c4cacf', colliers: 0.9 });
  coller(r.c, 'base', { l: 4.4 }, ...r.monde(0, 0.004, 11.4), { rx: -PI / 2, teinte: '#6b7379' });
  coller(r.c, 'doucement', { l: 1.15 }, ...r.monde(-3.35, 1.55, 4.36), { ry: PI });
  return r.lumiere({ niveau: 0.52, clarte: 0.4, surface: 2300 });
}
