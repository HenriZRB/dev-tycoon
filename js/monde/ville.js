import { IcosahedronGeometry } from '../lib/three.js';
import { FENETRE_APPART } from './appartement.js';
import { APPART as A } from './plan.js';

/** La rue et ses immeubles. L'axe de la rue est z = 0, trottoirs de 3 m de chaque côté. */

export const RUE = { x0: -62, x1: 50, chaussee: 4, trottoir: 7 };

const LUEURS = ['#ffca80', '#ffdca8', '#ffb768', '#ffe9c9', '#bcd6ff', '#9fc2ff'];

function hasard(graine) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
}

/** Une fenêtre de façade. « vers » : +1 si la façade regarde le sud, -1 le nord. */
function fenetreFacade(c, x, y, z, l, h, vers, lueur, cadre = '#efe9de', balcon = false) {
  const devant = z + vers * 0.01;
  c.boite('peint', x, y - 0.05, devant + vers * 0.03, l + 0.16, h + 0.1, 0.05, { teinte: cadre, solide: false });
  c.boite('fenetres', x, y, devant + vers * 0.045, l, h, 0.03, { teinte: lueur, solide: false });
  c.boite('peint', x, y, devant + vers * 0.065, 0.045, h, 0.02, { teinte: cadre, solide: false });
  c.boite('peint', x, y + h * 0.6, devant + vers * 0.065, l, 0.04, 0.02, { teinte: cadre, solide: false });
  c.boite('peint', x, y - 0.11, devant + vers * 0.09, l + 0.26, 0.07, 0.2, { teinte: '#d9d2c6', solide: false });
  if (balcon) {
    c.boite('beton', x, y - 0.2, devant + vers * 0.42, l + 0.7, 0.1, 0.8, { teinte: '#cfc8bd', solide: false });
    for (let i = 0; i <= 12; i += 1) c.boite('metalSombre', x - (l + 0.62) / 2 + ((l + 0.62) / 12) * i, y - 0.1, devant + vers * 0.8, 0.018, 0.85, 0.018, { teinte: '#25282d', solide: false });
    c.boite('metalSombre', x, y + 0.74, devant + vers * 0.8, l + 0.68, 0.04, 0.045, { teinte: '#25282d', solide: false });
    for (const s of [-1, 1]) c.boite('metalSombre', x + s * (l + 0.66) / 2, y + 0.74, devant + vers * 0.42, 0.035, 0.04, 0.8, { teinte: '#25282d', solide: false });
  }
}

/** Vitrine de commerce au rez-de-chaussée. */
function vitrine(c, x0, x1, z, vers, { teinte, store, lueur = '#ffd9a0' }) {
  const l = x1 - x0;
  const cx = (x0 + x1) / 2;
  const d = z + vers * 0.02;
  c.boite('peint', cx, 0, d + vers * 0.05, l, 3.0, 0.12, { teinte, solide: false });
  const n = Math.max(2, Math.round(l / 1.7));
  const pas = (l - 0.3) / n;
  for (let i = 0; i < n; i += 1) {
    const px = x0 + 0.15 + pas * (i + 0.5);
    const porte = i === Math.floor(n / 2);
    c.boite('fenetres', px, porte ? 0.06 : 0.55, d + vers * 0.12, pas - 0.16, porte ? 2.24 : 1.75, 0.03, { teinte: lueur, solide: false });
    if (porte) c.boite('metal', px + pas * 0.3, 1.0, d + vers * 0.16, 0.03, 0.3, 0.04, { teinte: '#d8b56a', solide: false });
  }
  c.boite('peint', cx, 2.42, d + vers * 0.14, l - 0.1, 0.5, 0.1, { teinte: '#1f2328', solide: false });
  if (store) {
    const bandes = Math.round(l / 0.34);
    for (let i = 0; i < bandes; i += 1) {
      c.boite('tissu', x0 + (l / bandes) * (i + 0.5), 2.24, d + vers * 0.62, l / bandes, 0.02, 1.0, { teinte: i % 2 ? '#f4eee2' : store, solide: false, rx: vers * 0.28 });
    }
  }
}

/** Immeuble d'habitation. */
function immeuble(c, { x0, x1, fond, z, vers, etages, matiere, teinte, graine, boutique, etage = 3.0, balcons = 0.3, cadre }) {
  const r = hasard(graine);
  const l = x1 - x0;
  const h = 3.2 + etages * etage;
  const cz = z - vers * fond / 2;
  c.boite(matiere, (x0 + x1) / 2, 0, cz, l, h, fond, { teinte });
  c.boite('beton', (x0 + x1) / 2, h, cz, l + 0.24, 0.32, fond + 0.24, { teinte: '#d8d1c6', solide: false });
  c.boite('beton', (x0 + x1) / 2, 3.05, z + vers * 0.06, l + 0.06, 0.18, 0.2, { teinte: '#d8d1c6', solide: false });
  const n = Math.max(2, Math.floor(l / 2.7));
  const pas = l / n;
  for (let e = 0; e < etages; e += 1) {
    for (let i = 0; i < n; i += 1) {
      const allume = r() < 0.46;
      const lueur = allume ? LUEURS[Math.floor(r() * LUEURS.length)] : '#05060a';
      fenetreFacade(c, x0 + pas * (i + 0.5), 3.2 + e * etage + 0.72, z, 1.15, 1.62, vers, lueur, cadre, r() < balcons);
    }
  }
  if (boutique) vitrine(c, x0 + 0.4, x1 - 0.4, z, vers, boutique);
  else {
    for (let i = 0; i < n; i += 1) fenetreFacade(c, x0 + pas * (i + 0.5), 0.95, z, 1.15, 1.6, vers, r() < 0.4 ? LUEURS[0] : '#05060a', cadre);
  }
  // Toiture : cheminées, climatisations, antenne
  for (let i = 0; i < 3; i += 1) {
    const px = x0 + 1 + r() * (l - 2);
    c.boite('metalSombre', px, h + 0.32, cz + (r() - 0.5) * fond * 0.5, 0.9 + r() * 0.8, 0.7 + r() * 0.5, 0.9, { teinte: '#8b9096', solide: false, arrondi: 0.03 });
  }
  c.cylindre('metalSombre', x0 + 1.2 + r() * 2, h + 0.3, cz, 0.03, 2.6, { teinte: '#3b3f45', solide: false, segments: 6 });
}

function monImmeuble(c) {
  const mur = { teinte: '#ead9c8' };
  const x0 = -6.4;
  const x1 = 3.5;
  const z1 = -7.0;
  const z0 = -17;
  const cx = (x0 + x1) / 2;
  const l = x1 - x0;
  // Rez-de-chaussée, voisins de palier et étages : l'appartement reste creux
  c.boite('briques', cx, 0, (z0 + z1) / 2, l, 3.06, z1 - z0, mur);
  c.boite('briques', (x0 + A.x0 - 0.2) / 2, 3.06, (z0 + z1) / 2, A.x0 - 0.2 - x0, 3.05, z1 - z0, mur);
  c.boite('briques', cx, 3.06, (z0 + A.z0 - 0.2) / 2, l, 3.05, A.z0 - 0.2 - z0, mur);
  c.murPerce('briques', 'x', A.x0 - 0.2, x1, z1 + 0.0, A.y - 0.14, 3.05, 0.14, [{ de: FENETRE_APPART.de, a: FENETRE_APPART.a, bas: FENETRE_APPART.bas + 0.14, haut: FENETRE_APPART.haut + 0.14 }], { ...mur, solide: false });
  c.boite('briques', x1 + 0.1, A.y - 0.14, (A.z0 + z1) / 2 + 0.7, 0.1, 3.05, z1 - A.z0 - 1.55, { ...mur, solide: false });
  c.boite('briques', x1 + 0.1, A.y + 2.15, -12.5, 0.1, 0.9, 1.9, { ...mur, solide: false });
  c.boite('briques', cx, 6.11, (z0 + z1) / 2, l, 6.4, z1 - z0, mur);
  c.boite('beton', cx, 12.5, (z0 + z1) / 2, l + 0.3, 0.36, z1 - z0 + 0.3, { teinte: '#d8d1c6', solide: false });
  c.boite('beton', cx, 3.02, z1 + 0.06, l + 0.1, 0.16, 0.24, { teinte: '#d8d1c6', solide: false });
  c.boite('beton', (FENETRE_APPART.de + FENETRE_APPART.a) / 2, A.y + FENETRE_APPART.bas - 0.12, z1 + 0.14, FENETRE_APPART.a - FENETRE_APPART.de + 0.3, 0.1, 0.24, { teinte: '#e6dfd4', solide: false });
  fenetreFacade(c, -5.0, 3.95, z1, 1.15, 1.6, 1, '#ffca80');
  for (let e = 0; e < 2; e += 1) for (let i = 0; i < 4; i += 1) fenetreFacade(c, x0 + 1.3 + i * 2.45, 6.9 + e * 3, z1, 1.15, 1.62, 1, (i + e) % 3 ? '#05060a' : LUEURS[(i * 2 + e) % 6], '#efe9de', (i + e) % 4 === 1);
  vitrine(c, x0 + 0.4, x1 - 0.4, z1, 1, { teinte: '#24403f', store: '#d95a43' });
}

function chaussee(c) {
  const { x0, x1, chaussee: r, trottoir: t } = RUE;
  const cx = (x0 + x1) / 2;
  const l = x1 - x0;
  c.boite('bitume', cx, -0.32, 0, l, 0.2, r * 2);
  for (const s of [-1, 1]) {
    c.boite('trottoir', cx, -0.2, s * (r + t) / 2 + s * 0.1, l, 0.2, t - r - 0.2);
    c.boite('beton', cx, -0.2, s * (r + 0.1), l, 0.21, 0.2, { teinte: '#d9d4ca', solide: false });
  }
  c.mur(cx, -0.32, 0, l, 0.2, r * 2);
  // Ligne centrale, stationnement, passage piéton
  for (let x = x0 + 2; x < x1; x += 4.2) c.boite('mat', x, -0.12, 0, 2.2, 0.004, 0.12, { teinte: '#e9e6dc', solide: false });
  for (let x = -30; x < 44; x += 5.4) c.boite('mat', x, -0.12, r - 1.2, 0.1, 0.004, 2.1, { teinte: '#dcd8cd', solide: false });
  for (let i = 0; i < 7; i += 1) c.boite('mat', 9.4, -0.12, -3.3 + i * 1.1, 2.6, 0.005, 0.55, { teinte: '#efece3', solide: false });
  // Bouches d'égout
  for (const x of [-18, 3, 26]) c.cylindre('metalSombre', x, -0.125, -1.9, 0.34, 0.012, { teinte: '#5a5d61', solide: false, segments: 28 });
}

export function voiture(c, x, z, cap, teinte) {
  const e = { solide: false };
  const cos = Math.cos(cap);
  const sin = Math.sin(cap);
  // Repère local : longueur selon x
  const pose = (matiere, dx, y, dz, l, h, p, o = {}) => c.boite(matiere, x + dx * cos + dz * sin, y - 0.12, z - dx * sin + dz * cos, l, h, p, { ...e, ry: cap, ...o });
  pose('laque', 0, 0.3, 0, 4.15, 0.52, 1.74, { teinte, arrondi: 0.17, segments: 6 });
  pose('laque', -0.1, 0.72, 0, 2.5, 0.62, 1.52, { teinte, arrondi: 0.24, segments: 6 });
  pose('fenetres', -0.1, 0.84, 0, 2.3, 0.38, 1.56, { teinte: '#000000', arrondi: 0.12, segments: 4 });
  pose('fenetres', -0.1, 0.84, 0, 2.56, 0.36, 1.32, { teinte: '#000000', arrondi: 0.12, segments: 4 });
  for (const dx of [-1.32, 1.3]) {
    for (const dz of [-0.8, 0.8]) {
      const px = x + dx * cos + dz * sin;
      const pz = z - dx * sin + dz * cos;
      c.cylindre('mat', px, 0.21, pz, 0.33, 0.22, { teinte: '#17181a', rx: Math.PI / 2, ry: 0, solide: false, segments: 24, rz: -cap });
      c.cylindre('metal', px, 0.21, pz, 0.2, 0.235, { teinte: '#c8cdd1', rx: Math.PI / 2, solide: false, segments: 18, rz: -cap });
    }
  }
  for (const dz of [-0.6, 0.6]) {
    pose('enseigne', 2.05, 0.56, dz, 0.08, 0.13, 0.32, { teinte: '#fff3d6', arrondi: 0.03 });
    pose('enseigne', -2.05, 0.58, dz, 0.08, 0.12, 0.34, { teinte: '#ff2a2a', arrondi: 0.03 });
  }
  pose('mat', 0, 0.26, 0, 3.9, 0.12, 1.66, { teinte: '#1c1d20' });
  c.mur(x, -0.12, z, Math.abs(cos) * 4.1 + Math.abs(sin) * 1.7, 1.35, Math.abs(sin) * 4.1 + Math.abs(cos) * 1.7);
}

export function arbre(c, x, z, { taille = 1, graine = 3, verts = ['#5f8f4a', '#4c7d40', '#77a558'] } = {}) {
  const r = hasard(graine);
  c.boite('beton', x, 0, z, 1.2, 0.06, 1.2, { teinte: '#b8b1a5', solide: false });
  c.boite('mat', x, 0.03, z, 1.04, 0.04, 1.04, { teinte: '#4b382b', solide: false });
  c.cylindre('mat', x, 0, z, 0.13 * taille, 2.5 * taille, { haut: 0.075 * taille, teinte: '#6a5140', segments: 10 });
  for (let i = 0; i < 9; i += 1) {
    const a = r() * Math.PI * 2;
    const d = (i === 0 ? 0 : 0.35 + r() * 0.75) * taille;
    const ry = 0.55 + r() * 0.45;
    const g = new IcosahedronGeometry(ry * taille, 2);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k += 1) {
      const px = p.getX(k);
      const py = p.getY(k);
      const pz = p.getZ(k);
      const f = 1 + 0.13 * Math.sin(px * 9 + i) * Math.sin(py * 8 + i * 2) * Math.sin(pz * 9);
      p.setXYZ(k, px * f, py * f * 0.86, pz * f);
    }
    g.computeVertexNormals();
    c.forme('mat', g, x + Math.cos(a) * d, (2.9 + r() * 1.15) * taille, z + Math.sin(a) * d, { teinte: verts[i % verts.length] });
  }
}

function lampadaire(c, x, z, vers) {
  c.cylindre('metalSombre', x, 0, z, 0.1, 0.35, { teinte: '#25282d', solide: false, segments: 12 });
  c.cylindre('metalSombre', x, 0, z, 0.05, 4.7, { teinte: '#25282d', segments: 10 });
  c.boite('metalSombre', x, 4.66, z + vers * 0.55, 0.06, 0.06, 1.2, { teinte: '#25282d', solide: false });
  c.boite('metalSombre', x, 4.62, z + vers * 1.1, 0.24, 0.09, 0.6, { teinte: '#25282d', solide: false, arrondi: 0.03 });
  c.boite('enseigne', x, 4.6, z + vers * 1.1, 0.18, 0.03, 0.5, { teinte: '#ffd9a0', solide: false });
}

function mobilier(c) {
  for (const x of [-40, -26, -12, 7.2, 24, 38]) lampadaire(c, x, -4.5, 1);
  for (const x of [-33, -19, -5.5, 12, 30.5, 45]) lampadaire(c, x, 4.5, -1);
  let g = 5;
  for (const [x, z] of [[-36, 5.4], [-23, 5.4], [-9.5, 5.4], [2.4, 5.4], [-30, -5.4], [-16.5, -5.4], [-8.8, -5.4], [19, -5.4], [33, -5.4]]) {
    arbre(c, x, z, { graine: g, taille: 0.92 + (g % 5) * 0.06 });
    g += 37;
  }
  const autos = ['#d8d9d6', '#b23a2c', '#28527a', '#2b2d31', '#e0b040', '#5f7f6b', '#8a8f96'];
  [-33.1, -27.7, -16.9, -11.5, -0.7, 4.7, 26.3, 37.1].forEach((x, i) => voiture(c, x, 2.85, i % 2 ? Math.PI : 0, autos[i % autos.length]));
  // Bancs et corbeilles
  for (const x of [-14, -2.5, 22]) {
    for (let i = 0; i < 4; i += 1) c.boite('bois', x, 0.42, 6.05 + i * 0.12, 1.7, 0.035, 0.1, { teinte: '#a8713f', solide: false });
    for (let i = 0; i < 3; i += 1) c.boite('bois', x, 0.55 + i * 0.14, 6.52, 1.7, 0.11, 0.035, { teinte: '#a8713f', solide: false });
    for (const s of [-0.7, 0.7]) c.boite('metalSombre', x + s, 0, 6.24, 0.05, 0.9, 0.5, { teinte: '#25282d', solide: false });
    c.mur(x, 0, 6.25, 1.7, 0.5, 0.55);
    c.cylindre('metalSombre', x + 1.4, 0, 6.2, 0.2, 0.75, { teinte: '#33463c', segments: 18 });
  }
}

function lointain(c) {
  const r = hasard(2024);
  for (let i = 0; i < 74; i += 1) {
    const a = (i / 74) * Math.PI * 2 + r() * 0.05;
    const d = 105 + r() * 85;
    const x = Math.cos(a) * d * 1.15;
    const z = Math.sin(a) * d;
    const l = 10 + r() * 13;
    const p = 10 + r() * 13;
    const h = 16 + r() ** 2 * 74;
    const cap = Math.round(r() * 3) * 0.12;
    c.boite('mat', x, -2, z, l, h, p, { teinte: ['#6d7686', '#7d7f88', '#8a8f9b', '#5f6878'][i % 4], solide: false, ry: cap });
    const n = 10 + Math.floor(h / 3);
    for (let k = 0; k < n; k += 1) {
      const face = r() < 0.5;
      const versCentre = face ? -Math.sign(z) : -Math.sign(x);
      const px = face ? x + (r() - 0.5) * (l - 2) : x + versCentre * (l / 2 + 0.1);
      const pz = face ? z + versCentre * (p / 2 + 0.1) : z + (r() - 0.5) * (p - 2);
      c.boite('fenetres', px, 2 + r() * (h - 6), pz, face ? 1.5 : 0.1, 1.1, face ? 0.1 : 1.5, { teinte: LUEURS[Math.floor(r() * 6)], solide: false });
    }
  }
  c.boite('mat', 0, -0.9, 0, 700, 0.3, 700, { teinte: '#565b57', solide: false });
}

export function construireVille(c) {
  c.dans('ville');
  chaussee(c);
  monImmeuble(c);
  mobilier(c);
  const sud = { z: 7.05, vers: -1 };
  const nord = { z: -7.0, vers: 1 };
  immeuble(c, { ...sud, x0: -58, x1: -45, fond: 12, etages: 5, matiere: 'briques', teinte: '#d9b8a8', graine: 11 });
  immeuble(c, { ...sud, x0: -44.6, x1: -31, fond: 12, etages: 4, matiere: 'enduit', teinte: '#d8c3a5', graine: 12, boutique: { teinte: '#6b2f2a', store: '#6b2f2a' } });
  immeuble(c, { ...sud, x0: -30.6, x1: -17.4, fond: 12, etages: 5, matiere: 'briques', teinte: '#e8cbb8', graine: 13, boutique: { teinte: '#2b4a63', store: '#2f6d8f' } });
  immeuble(c, { ...sud, x0: -17, x1: -4.6, fond: 12, etages: 3, matiere: 'enduit', teinte: '#c9d2c4', graine: 14, boutique: { teinte: '#3c5a45', store: '#4f8a5b' }, balcons: 0.5 });
  immeuble(c, { ...sud, x0: -4.2, x1: 9.2, fond: 12, etages: 4, matiere: 'briques', teinte: '#f0d2bd', graine: 15, boutique: { teinte: '#3a2f4a', store: '#e8b04a' }, balcons: 0.4 });
  immeuble(c, { ...nord, x0: -58, x1: -44, fond: 11, etages: 4, matiere: 'enduit', teinte: '#cdbfae', graine: 21 });
  immeuble(c, { ...nord, x0: -43.6, x1: -30, fond: 11, etages: 5, matiere: 'briques', teinte: '#dcb9a4', graine: 22, boutique: { teinte: '#31404f', store: '#c8553d' } });
  immeuble(c, { ...nord, x0: -29.6, x1: -17, fond: 11, etages: 4, matiere: 'enduit', teinte: '#e3d3ba', graine: 23, boutique: { teinte: '#5a3b2a', store: '#8a5d3a' } });
  immeuble(c, { ...nord, x0: -16.6, x1: -6.8, fond: 11, etages: 5, matiere: 'briques', teinte: '#c9a898', graine: 24 });
  immeuble(c, { ...nord, x0: 6.6, x1: 16, fond: 11, etages: 4, matiere: 'enduit', teinte: '#d6d9d2', graine: 25, boutique: { teinte: '#23262b', store: '#d95a43' } });
  lointain(c);
  // Limites de la promenade
  c.mur(RUE.x0 - 0.5, 0, 0, 1, 6, 40);
  c.mur(RUE.x1 + 0.5, 0, 0, 1, 6, 40);
}
