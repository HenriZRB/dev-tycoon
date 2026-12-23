import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, PlaneGeometry, Quaternion, RingGeometry, TorusGeometry, Vector3 } from '../lib/three.js';
import { FENETRE_APPART } from './appartement.js';
import { construireHangars } from './hangars.js';
import { etiquettes } from './objets.js';
import { APPART as A, HANGARS, RUE } from './plan.js';
import { construireBoulangerie } from './ville/boulangerie.js';
import { construireHorizon } from './ville/horizon.js';

/** La rue et ses immeubles. L'axe de la rue est z = 0, trottoirs de 3 m de chaque côté. */

const LUEURS = ['#ffca80', '#ffdca8', '#ffb768', '#ffe9c9', '#bcd6ff', '#9fc2ff'];

function hasard(graine) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
}

/** Panneau dont la texture montre un morceau de l'atlas des intérieurs (coordonnées en pixels). */
function vitreInterieure(l, h, px, py, pl, ph) {
  const g = new PlaneGeometry(l, h);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (px + uv.getX(i) * pl) / 1024, 1 - (py + (1 - uv.getY(i)) * ph) / 1024);
  return g;
}

const piece = hasard(77);

/** Une fenêtre de façade. « vers » : +1 si la façade regarde le sud, -1 le nord. */
function fenetreFacade(c, x, y, z, l, h, vers, lueur, cadre = '#efe9de', balcon = false) {
  const devant = z + vers * 0.01;
  const n = Math.floor(piece() * 8);
  c.boite('peint', x, y - 0.05, devant + vers * 0.03, l + 0.16, h + 0.1, 0.05, { teinte: cadre, solide: false });
  c.forme('interieurs', vitreInterieure(l, h, (n % 4) * 256 + 2, Math.floor(n / 4) * 256 + 2, 252, 252), x, y + h / 2, devant + vers * 0.061, { ry: vers > 0 ? 0 : Math.PI, uvMonde: false, teinte: lueur });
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

/** Vitrine de commerce au rez-de-chaussée. « commerce » : 0 boulangerie, 1 librairie, 2 fleuriste, 3 café. */
function vitrine(c, x0, x1, z, vers, { teinte, store, nom, commerce = 0 }) {
  const l = x1 - x0;
  const cx = (x0 + x1) / 2;
  const d = z + vers * 0.02;
  const ry = vers > 0 ? 0 : Math.PI;
  c.boite('peint', cx, 0, d + vers * 0.05, l, 3.0, 0.12, { teinte, solide: false });
  const n = Math.max(2, Math.round(l / 1.7));
  const pas = (l - 0.3) / n;
  const [ax, ay] = [(commerce % 2) * 512, 512 + Math.floor(commerce / 2) * 256];
  for (let i = 0; i < n; i += 1) {
    const px = x0 + 0.15 + pas * (i + 0.5);
    const porte = i === Math.floor(n / 2);
    const [bas, h] = porte ? [0.06, 2.24] : [0.55, 1.75];
    // La boutique continue d'une vitre à l'autre.
    const rang = vers > 0 ? i : n - 1 - i;
    c.forme('interieurs', vitreInterieure(pas - 0.16, h, ax + 4 + (rang * 504) / n, porte ? ay + 2 : ay + 20, 504 / n, porte ? 250 : 200), px, bas + h / 2, d + vers * 0.125, { ry, uvMonde: false, teinte: '#fff0d8' });
    c.boite('peint', px, bas - 0.05, d + vers * 0.13, pas - 0.1, 0.05, 0.06, { teinte: '#1f2328', solide: false });
    if (porte) c.boite('metal', px + pas * 0.3, 1.0, d + vers * 0.16, 0.03, 0.3, 0.04, { teinte: '#d8b56a', solide: false });
    else c.boite('peint', px, 0.08, d + vers * 0.13, pas - 0.2, 0.36, 0.03, { teinte: '#ffffff', solide: false, force: 0.12 });
  }
  c.boite('peint', cx, 2.42, d + vers * 0.14, l - 0.1, 0.5, 0.1, { teinte: '#1f2328', solide: false });
  if (nom) c.forme('neon', etiquettes().plan(nom, { h: 0.34 }), cx, 2.67, d + vers * 0.193, { ry, uvMonde: false, teinte: '#ffe9c6' });
  if (store) {
    const bandes = Math.round(l / 0.34);
    for (let i = 0; i < bandes; i += 1) {
      c.boite('tissu', x0 + (l / bandes) * (i + 0.5), 2.24, d + vers * 0.62, l / bandes, 0.02, 1.0, { teinte: i % 2 ? '#f4eee2' : store, solide: false, rx: vers * 0.28 });
    }
  }
}

/** Immeuble d'habitation. */
function immeuble(c, { x0, x1, fond, z, vers, etages, matiere, teinte, graine, boutique, etage = 3.0, balcons = 0.3, cadre, creux = 0 }) {
  const r = hasard(graine);
  const l = x1 - x0;
  const h = 3.2 + etages * etage;
  const cz = z - vers * fond / 2;
  if (creux) {
    // Rez-de-chaussée où l'on entre : les étages au-dessus, deux murs de côté, et le reste derrière.
    c.boite(matiere, (x0 + x1) / 2, 3.1, cz, l, h - 3.1, fond, { teinte });
    for (const [x, s] of [[x0, 1], [x1, -1]]) c.boite(matiere, x + s * 0.1, 0, z - vers * (creux / 2), 0.2, 3.1, creux, { teinte });
    c.boite(matiere, (x0 + x1) / 2, 0, z - vers * (creux + fond) / 2, l, 3.1, fond - creux, { teinte });
  } else c.boite(matiere, (x0 + x1) / 2, 0, cz, l, h, fond, { teinte });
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
  else if (!creux) {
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
  vitrine(c, x0 + 0.4, x1 - 0.4, z1, 1, { teinte: '#24403f', store: '#d95a43', nom: 'CAFÉ DES ARTS', commerce: 3 });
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
  for (let x = -30; x < 8; x += 5.4) c.boite('mat', x, -0.12, r - 1.2, 0.1, 0.004, 2.1, { teinte: '#dcd8cd', solide: false });
  for (let i = 0; i < 7; i += 1) c.boite('mat', 8.4, -0.12, -3.3 + i * 1.1, 2.6, 0.005, 0.55, { teinte: '#efece3', solide: false });
  // Bouches d'égout
  for (const x of [-18, 3, 24]) c.cylindre('metalSombre', x, -0.125, -1.9, 0.34, 0.012, { teinte: '#5a5d61', solide: false, segments: 28 });
}

export function voiture(c, x, z, cap, teinte) {
  const e = { solide: false };
  const cos = Math.cos(cap);
  const sin = Math.sin(cap);
  // Repère local : longueur selon x
  const pose = (matiere, dx, y, dz, l, h, p, o = {}) => c.boite(matiere, x + dx * cos + dz * sin, y - 0.12, z - dx * sin + dz * cos, l, h, p, { ...e, ry: cap, ...o });
  pose('laque', 0, 0.3, 0, 4.15, 0.52, 1.74, { teinte, arrondi: 0.17, segments: 3 });
  pose('laque', -0.1, 0.72, 0, 2.5, 0.62, 1.52, { teinte, arrondi: 0.24, segments: 3 });
  pose('fenetres', -0.1, 0.84, 0, 2.3, 0.38, 1.56, { teinte: '#000000', arrondi: 0.12, segments: 2 });
  pose('fenetres', -0.1, 0.84, 0, 2.56, 0.36, 1.32, { teinte: '#000000', arrondi: 0.12, segments: 2 });
  for (const dx of [-1.32, 1.3]) {
    for (const dz of [-0.8, 0.8]) {
      const px = x + dx * cos + dz * sin;
      const pz = z - dx * sin + dz * cos;
      c.cylindre('mat', px, 0.21, pz, 0.33, 0.22, { teinte: '#17181a', rx: Math.PI / 2, ry: 0, solide: false, segments: 24, rz: -cap });
      c.cylindre('metal', px, 0.21, pz, 0.2, 0.235, { teinte: '#c8cdd1', rx: Math.PI / 2, solide: false, segments: 18, rz: -cap });
    }
  }
  for (const dz of [-0.6, 0.6]) {
    pose('laque', 2.05, 0.56, dz, 0.08, 0.13, 0.32, { teinte: '#fff3d6', arrondi: 0.03 });
    pose('laque', -2.05, 0.58, dz, 0.08, 0.12, 0.34, { teinte: '#ff2a2a', arrondi: 0.03 });
  }
  pose('mat', 0, 0.26, 0, 3.9, 0.12, 1.66, { teinte: '#1c1d20' });
  c.mur(x, -0.12, z, Math.abs(cos) * 4.1 + Math.abs(sin) * 1.7, 1.35, Math.abs(sin) * 4.1 + Math.abs(cos) * 1.7);
}

/** Arbre de rue : un tronc, des branches et des bouquets de feuilles peints sur des cartes. */
export function arbre(c, x, z, { taille = 1, graine = 3, verts = ['#7fae5e', '#6b9c50', '#93bd6c', '#5f8f4a'] } = {}) {
  const r = hasard(graine);
  c.boite('beton', x, 0, z, 1.2, 0.06, 1.2, { teinte: '#b8b1a5', solide: false });
  c.boite('mat', x, 0.03, z, 1.04, 0.04, 1.04, { teinte: '#4b382b', solide: false });
  c.cylindre('mat', x, 0, z, 0.14 * taille, 2.6 * taille, { haut: 0.085 * taille, teinte: '#6f5846', segments: 9 });
  const cime = new Vector3(x, 3.65 * taille, z);
  const bouquets = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + r() * 0.7;
    const d = (i === 0 ? 0 : 0.55 + r() * 0.6) * taille;
    bouquets.push([Math.cos(a) * d, ((i === 0 ? 0.62 : -0.35 + r() * 0.75)) * taille, Math.sin(a) * d, (0.66 + r() * 0.3) * taille]);
  }
  // Branches, du haut du tronc vers les bouquets
  for (const [bx, by, bz] of bouquets.slice(1, 6)) {
    const de = new Vector3(x, 2.35 * taille, z);
    const vers = new Vector3(cime.x + bx * 0.8, cime.y + by, cime.z + bz * 0.8).sub(de);
    const g = new CylinderGeometry(0.022 * taille, 0.05 * taille, vers.length(), 5);
    const e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vers.clone().normalize()));
    const m = de.addScaledVector(vers, 0.5);
    c.forme('mat', g, m.x, m.y, m.z, { rx: e.x, ry: e.y, rz: e.z, teinte: '#6f5846' });
  }
  const positions = [];
  const normales = [];
  const uv = [];
  const couleurs = [];
  const indices = [];
  const n = new Vector3();
  const u = new Vector3();
  const v = new Vector3();
  const p = new Vector3();
  for (const [bx, by, bz, rayon] of bouquets) {
    for (let i = 0; i < 27; i += 1) {
      // Points répartis sur la boule du bouquet
      const h = 1 - (2 * (i + 0.5)) / 27;
      const a = i * 2.39996 + r();
      n.set(Math.sqrt(1 - h * h) * Math.cos(a), h, Math.sqrt(1 - h * h) * Math.sin(a));
      p.copy(n).multiplyScalar(rayon * (0.55 + r() * 0.42)).add(new Vector3(cime.x + bx, cime.y + by, cime.z + bz));
      const incline = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5).add(n).normalize();
      u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(incline).normalize();
      v.crossVectors(incline, u);
      const t = (0.36 + r() * 0.17) * taille;
      const base = positions.length / 3;
      const teinte = new Color(verts[Math.floor(r() * verts.length)]).multiplyScalar(0.72 + 0.42 * Math.max(0, (p.y - cime.y) / taille + 0.5) + r() * 0.12);
      const lisse = p.clone().sub(cime).normalize().multiplyScalar(0.8).add(new Vector3(0, 0.35, 0)).normalize();
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(p.x + u.x * su * t + v.x * sv * t, p.y + u.y * su * t + v.y * sv * t, p.z + u.z * su * t + v.z * sv * t);
        normales.push(lisse.x, lisse.y, lisse.z);
        uv.push((su + 1) / 2, (sv + 1) / 2);
        couleurs.push(teinte.r, teinte.g, teinte.b);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  c.forme('feuillage', g, 0, 0, 0, { uvMonde: false, couleurs: true });
}

function lampadaire(c, x, z, vers) {
  c.cylindre('metalSombre', x, 0, z, 0.1, 0.35, { teinte: '#25282d', solide: false, segments: 12 });
  c.cylindre('metalSombre', x, 0, z, 0.05, 4.7, { teinte: '#25282d', segments: 10 });
  c.boite('metalSombre', x, 4.66, z + vers * 0.55, 0.06, 0.06, 1.2, { teinte: '#25282d', solide: false });
  c.boite('metalSombre', x, 4.62, z + vers * 1.1, 0.24, 0.09, 0.6, { teinte: '#25282d', solide: false, arrondi: 0.03 });
  c.boite('enseigne', x, 4.6, z + vers * 1.1, 0.18, 0.03, 0.5, { teinte: '#ffd9a0', solide: false });
}

function mobilier(c) {
  for (const x of [-40, -28.4, -13.9, 7.3, 22.6, 38.4]) lampadaire(c, x, -4.5, 1);
  for (const x of [-33, -19, -5.5, 11.4, 27.6, 41.6]) lampadaire(c, x, 4.5, -1);
  let g = 5;
  for (const [x, z] of [[-36, 5.4], [-23, 5.4], [-9.5, 5.4], [2.4, 5.4], [-30, -5.4], [-16.5, -5.4], [-8.8, -5.4], [19.7, -5.4], [35.6, -5.4], [42.6, -5.4], [14.2, 5.4], [32, 5.4], [38.4, 5.4]]) {
    arbre(c, x, z, { graine: g, taille: 0.92 + (g % 5) * 0.06 });
    g += 37;
  }
  const autos = ['#d8d9d6', '#b23a2c', '#28527a', '#2b2d31', '#e0b040', '#5f7f6b', '#8a8f96'];
  [-33.1, -27.7, -16.9, -11.5, -0.7].forEach((x, i) => voiture(c, x, 2.85, i % 2 ? Math.PI : 0, autos[i % autos.length]));
  // Bancs et corbeilles
  for (const x of [-14, -2.5, 35]) {
    for (let i = 0; i < 4; i += 1) c.boite('bois', x, 0.42, 6.05 + i * 0.12, 1.7, 0.035, 0.1, { teinte: '#a8713f', solide: false });
    for (let i = 0; i < 3; i += 1) c.boite('bois', x, 0.55 + i * 0.14, 6.52, 1.7, 0.11, 0.035, { teinte: '#a8713f', solide: false });
    for (const s of [-0.7, 0.7]) c.boite('metalSombre', x + s, 0, 6.24, 0.05, 0.9, 0.5, { teinte: '#25282d', solide: false });
    c.mur(x, 0, 6.25, 1.7, 0.5, 0.55);
    c.cylindre('metalSombre', x + 1.4, 0, 6.2, 0.2, 0.75, { teinte: '#33463c', segments: 18 });
  }
}

/** Petite vie de rue : terrasse, boîte aux lettres, vélos, jardinières. */
function vieDeRue(c) {
  const terrasse = (x, z, teinte) => {
    c.cylindre('metalSombre', x, 0, z, 0.2, 0.02, { teinte: '#25282d', solide: false, segments: 16 });
    c.cylindre('metalSombre', x, 0, z, 0.022, 0.72, { teinte: '#25282d', solide: false, segments: 8 });
    c.cylindre('laque', x, 0.72, z, 0.32, 0.025, { teinte: '#f1ece1', segments: 24 });
    for (const s of [-1, 1]) {
      c.boite('peint', x + s * 0.55, 0.44, z, 0.38, 0.03, 0.38, { teinte, solide: false, arrondi: 0.01 });
      c.boite('peint', x + s * 0.73, 0.5, z, 0.025, 0.38, 0.36, { teinte, solide: false, arrondi: 0.008 });
      for (const a of [-0.15, 0.15]) for (const b of [-0.15, 0.15]) c.boite('metalSombre', x + s * 0.55 + a, 0, z + b, 0.02, 0.44, 0.02, { teinte: '#25282d', solide: false });
    }
  };
  for (const x of [-5.2, -3.1, -1.0]) terrasse(x, -6.05, '#d8573d');
  for (const x of [-42, -39.8, -37.6]) terrasse(x, 6.05, '#6b2f2a');
  // Jardinières devant le fleuriste
  for (const x of [-15.6, -13.9, -8.2, -6.4]) {
    c.boite('bois', x, 0, 6.55, 1.0, 0.42, 0.34, { teinte: '#a8713f' });
    c.boite('mat', x, 0.4, 6.55, 0.92, 0.03, 0.26, { teinte: '#3b2b22', solide: false });
    const r = hasard(Math.round(900 + x * 10));
    for (let i = 0; i < 16; i += 1) c.sphere('mat', x - 0.42 + r() * 0.84, 0.5 + r() * 0.12, 6.45 + r() * 0.2, 0.045 + r() * 0.035, { teinte: ['#d85f7d', '#e8a33d', '#f0e6d2', '#5f8f4a', '#4c7d40', '#c9403a'][Math.floor(r() * 6)], segments: 7 });
  }
  // Boîte aux lettres jaune
  c.boite('laque', 4.05, 0.55, -6.55, 0.5, 0.75, 0.36, { teinte: '#f0b429', arrondi: 0.05, segments: 3 });
  c.boite('mat', 4.05, 1.08, -6.365, 0.34, 0.03, 0.01, { teinte: '#16181b', solide: false });
  c.cylindre('metalSombre', 4.05, 0, -6.55, 0.05, 0.56, { teinte: '#2b2f34', solide: false, segments: 10 });
  // Arceaux et vélos
  for (let i = 0; i < 4; i += 1) {
    const x = -27.4 + i * 0.75;
    for (const s of [-1, 1]) c.cylindre('metal', x, 0, -6.2 + s * 0.35, 0.022, 0.75, { teinte: '#c4c9ce', solide: false, segments: 8 });
    c.cylindre('metal', x, 0.75 - 0.35, -6.2, 0.022, 0.7, { teinte: '#c4c9ce', solide: false, segments: 8, rx: Math.PI / 2 });
    if (i === 1 || i === 3) velo(c, x + 0.2, -6.15, i === 1 ? '#2f7de0' : '#d8573d');
  }
}

function velo(c, x, z, teinte) {
  const fin = { solide: false, segments: 6 };
  for (const s of [-1, 1]) {
    c.forme('mat', new TorusGeometry(0.33, 0.016, 6, 28), x, 0.35, z + s * 0.53, { ry: Math.PI / 2, teinte: '#17181a' });
    c.cylindre('metal', x - 0.03, 0.35 - 0.02, z + s * 0.53, 0.03, 0.06, { teinte: '#c4c9ce', solide: false, segments: 8, rz: Math.PI / 2 });
    for (let k = 0; k < 6; k += 1) c.boite('metal', x, 0.05, z + s * 0.53, 0.003, 0.6, 0.004, { teinte: '#aab0b5', solide: false, rx: (k * Math.PI) / 6 });
  }
  const tube = (y0, z0, y1, z1, r = 0.017) => {
    const l = Math.hypot(y1 - y0, z1 - z0);
    c.cylindre('laque', x, (y0 + y1) / 2 - l / 2, z + (z0 + z1) / 2, r, l, { teinte, ...fin, rx: Math.atan2(z1 - z0, y1 - y0) });
  };
  tube(0.35, -0.53, 0.36, -0.08);
  tube(0.35, -0.53, 0.82, -0.2);
  tube(0.36, -0.08, 0.9, -0.24);
  tube(0.36, -0.08, 0.82, 0.36);
  tube(0.82, -0.2, 0.84, 0.36);
  tube(0.35, 0.53, 1.0, 0.33);
  c.boite('mat', x, 0.9, z - 0.26, 0.12, 0.05, 0.25, { teinte: '#17181a', solide: false, arrondi: 0.02 });
  c.cylindre('metalSombre', x, 1.0 - 0.24, z + 0.33, 0.013, 0.48, { teinte: '#17181a', ...fin, rz: Math.PI / 2 });
  c.mur(x, 0, z, 0.3, 1.0, 1.5);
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
    const matiere = h > 44 || r() < 0.3 ? 'tourBureaux' : 'tourLogements';
    const teinte = ['#a9b0bd', '#b9a896', '#c3c6cc', '#97a3b4', '#b58f7c'][Math.floor(r() * 5)];
    c.boite(matiere, x, -2, z, l, h, p, { teinte, solide: false, ry: cap });
    // Le haut se resserre sur les plus grandes, et quelques toits portent une antenne.
    if (h > 40) c.boite(matiere, x, h - 2, z, l * 0.68, 4 + r() * 9, p * 0.68, { teinte, solide: false, ry: cap });
    else c.boite('mat', x + (r() - 0.5) * l * 0.4, h - 2, z + (r() - 0.5) * p * 0.4, 3.4, 2.2, 3, { teinte: '#7f868f', solide: false, ry: cap });
    if (h > 58) {
      c.boite('mat', x, h + 2, z, 0.35, 16, 0.35, { teinte: '#5a616b', solide: false });
      c.boite('lumineux', x, h + 18, z, 0.7, 0.7, 0.7, { teinte: '#ff3b30', force: 1.6, solide: false });
    }
  }
  c.boite('mat', 0, -0.9, 0, 700, 0.3, 700, { teinte: '#565b57', solide: false });
  grue(c, -88, 17, 44, 0.5);
  grue(c, 92, -30, 52, 2.7);
}

/** Barre entre deux points. */
function barre(c, matiere, a, b, e, teinte) {
  const de = new Vector3(...a);
  const vers = new Vector3(...b).sub(de);
  const cap = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vers.clone().normalize()));
  const m = de.addScaledVector(vers, 0.5);
  c.forme(matiere, new BoxGeometry(e, vers.length(), e), m.x, m.y, m.z, { rx: cap.x, ry: cap.y, rz: cap.z, teinte });
}

/** Grue de chantier au loin : mât et flèche en treillis. */
function grue(c, x, z, h, cap) {
  const jaune = '#f0b429';
  const t = 1.0;
  const pas = 4;
  for (const a of [-t, t]) for (const b of [-t, t]) barre(c, 'mat', [x + a, 0, z + b], [x + a, h, z + b], 0.28, jaune);
  for (let y = 0; y < h - 0.5; y += pas) {
    const s = (y / pas) % 2 ? 1 : -1;
    const y1 = Math.min(h, y + pas);
    for (const b of [-t, t]) {
      barre(c, 'mat', [x - s * t, y, z + b], [x + s * t, y1, z + b], 0.16, jaune);
      barre(c, 'mat', [x + b, y, z - s * t], [x + b, y1, z + s * t], 0.16, jaune);
    }
  }
  const [dx, dz] = [Math.sin(cap), Math.cos(cap)];
  const le = (d, y, cote = 0) => [x + dx * d + dz * cote, h + y, z + dz * d - dx * cote];
  c.boite('mat', x, h, z, 2.6, 2.4, 2.6, { teinte: '#e9e4d8', solide: false, ry: cap });
  for (const cote of [-0.8, 0.8]) barre(c, 'mat', le(-13, 2.6, cote), le(36, 2.6, cote), 0.24, jaune);
  barre(c, 'mat', le(0, 4.3), le(35, 3.6), 0.24, jaune);
  for (let d = 1; d < 35; d += 3) for (const cote of [-0.8, 0.8]) {
    barre(c, 'mat', le(d, 2.6, cote), le(d + 1.5, 4.2), 0.14, jaune);
    barre(c, 'mat', le(d + 1.5, 4.2), le(d + 3, 2.6, cote), 0.14, jaune);
  }
  barre(c, 'mat', le(0, 2.6), le(0, 9.5), 0.5, jaune);
  barre(c, 'mat', le(0, 9.4), le(22, 4), 0.1, '#33383d');
  barre(c, 'mat', le(0, 9.4), le(-11, 2.8), 0.1, '#33383d');
  c.boite('mat', x - dx * 11.5, h + 0.4, z - dz * 11.5, 2, 2.4, 3, { teinte: '#8d9298', solide: false, ry: cap });
  barre(c, 'mat', le(25, 2.5), le(25, -15), 0.08, '#33383d');
  c.boite('mat', x + dx * 25, h - 16.4, z + dz * 25, 0.9, 1.4, 0.9, { teinte: '#33383d', solide: false });
  c.boite('lumineux', x, h + 9.5, z, 0.55, 0.55, 0.55, { teinte: '#ff3b30', force: 1.6, solide: false });
}

/** Barrière rouge et blanche en travers de la rue. */
function barriere(c, x) {
  for (let i = 0; i < 6; i += 1) {
    const z = -5.8 + i * 2.32;
    for (const dy of [0.35, 0.72]) for (let k = 0; k < 6; k += 1) c.boite('peint', x, dy, z - 0.95 + k * 0.38, 0.05, 0.22, 0.38, { teinte: k % 2 ? '#f4f1ea' : '#d8452e', solide: false });
    for (const s of [-0.85, 0.85]) {
      c.boite('metalSombre', x, 0, z + s, 0.5, 0.06, 0.06, { teinte: '#33383d', solide: false });
      c.boite('metalSombre', x, 0, z + s, 0.06, 1.0, 0.06, { teinte: '#33383d', solide: false });
    }
  }
  c.mur(x, 0, 0, 0.2, 1.3, 14);
}

/** Palissade de chantier entre deux points alignés sur un axe. « face » : côté où l'on se trouve, +1 ou -1. */
function palissade(c, ax, az, bx, bz, face, affiches = []) {
  const surX = Math.abs(bx - ax) > Math.abs(bz - az);
  const long = Math.abs(surX ? bx - ax : bz - az);
  const n = Math.max(1, Math.round(long / 2.4));
  const l = long / n;
  const pose = (t, y, ecart, large, h, e, teinte) => {
    const x = ax + (bx - ax) * t + (surX ? 0 : ecart * face);
    const z = az + (bz - az) * t + (surX ? ecart * face : 0);
    c.boite('peint', x, y, z, surX ? large : e, h, surX ? e : large, { teinte, solide: false });
  };
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    pose(t, 0, 0, l - 0.02, 2.05, 0.05, i % 2 ? '#2b6a60' : '#2f7368');
    pose(t, 2.07, 0, l - 0.02, 0.5, 0.05, '#efe5d0');
    pose(t, 2.0, 0.03, l - 0.02, 0.075, 0.02, '#e2683c');
    pose((i + 0.02) / n, 0, 0.05, 0.09, 2.66, 0.05, '#1f4640');
    if (affiches.includes(i)) {
      const x = ax + (bx - ax) * t + (surX ? 0 : 0.032 * face);
      const z = az + (bz - az) * t + (surX ? 0.032 * face : 0);
      c.forme('etiquette', etiquettes().plan('TRAVAUX', { l: l * 0.72 }), x, 1.18, z, { ry: surX ? (face > 0 ? 0 : Math.PI) : (face * Math.PI) / 2, uvMonde: false, teinte: '#efe5d0' });
    }
  }
  c.mur((ax + bx) / 2, 0, (az + bz) / 2, Math.abs(bx - ax) + 0.12, 8, Math.abs(bz - az) + 0.12);
}

/** Grande fresque de bandes de couleur sur le côté du petit hangar, le long de l'escalier. */
function fresque(c, x) {
  const e = 0.32;
  const [y, z] = [1.75, -13.4];
  const debut = -7.95;
  ['#b8402c', '#dd7a35', '#efb54a', '#f3e6c8', '#2f7f86'].forEach((teinte, i) => {
    const r = 0.55 + i * e;
    c.boite('peint', x - 0.004, y + r, (debut + z) / 2, 0.008, e, debut - z, { teinte, solide: false });
    c.forme('peint', new RingGeometry(r, r + e, 20, 1, Math.PI / 2, Math.PI / 2), x - 0.0085, y, z, { ry: -Math.PI / 2, teinte });
    c.boite('peint', x - 0.004, 0, z - r - e / 2, 0.008, y, e, { teinte, solide: false });
  });
}

/** Petites choses autour du palier : applique, poubelles et grille au fond du passage. */
function autourDuPalier(c) {
  fresque(c, HANGARS.petitHangar.x0);
  c.boite('metalSombre', 3.72, A.y + 2.42, -12.48, 0.16, 0.1, 0.36, { teinte: '#25282d', solide: false, arrondi: 0.02 });
  c.boite('enseigne', 3.73, A.y + 2.408, -12.48, 0.11, 0.014, 0.28, { teinte: '#ffd9a0', solide: false });
  for (const z of [-14.7, -15.8]) {
    c.boite('plastique', 4.15, 0.1, z, 0.8, 1.05, 0.9, { teinte: '#2f6d4f', arrondi: 0.05, segments: 3 });
    c.boite('plastique', 4.15, 1.13, z, 0.86, 0.08, 0.96, { teinte: '#234f3a', arrondi: 0.03, solide: false });
  }
  cloture(c, 3.6, -16.7, 7, -16.7, 2.6);
  // Du palier, on ne saute pas par-dessus.
  c.mur(5.3, 0, -16.7, 3.6, 14, 0.12);
}

/** Cour derrière l'immeuble : on la voit du palier et entre les façades. */
function cour(c) {
  c.boite('bitume', -2.2, -0.21, -23.9, 17.6, 0.2, 13, { teinte: '#d6d4d0' });
  // Le passage sous le palier
  c.boite('bitume', 5.05, -0.21, -12.2, 3.1, 0.2, 10.4, { teinte: '#d6d4d0' });
  immeuble(c, { z: -30.4, vers: 1, x0: -11, x1: 2.6, fond: 9, etages: 4, matiere: 'briques', teinte: '#e6c9b4', graine: 41, balcons: 0.7 });
  immeuble(c, { z: -30.4, vers: 1, x0: 3, x1: 18, fond: 9, etages: 3, matiere: 'enduit', teinte: '#dcb98f', graine: 42, balcons: 0.5 });
  arbre(c, 1.6, -24.6, { graine: 401, taille: 1.12 });
  arbre(c, 5.6, -21.4, { graine: 433, taille: 0.95 });
  arbre(c, 12.4, -25.4, { graine: 467, taille: 1.1 });
  lampadaire(c, 5.0, -27.6, 1);
}

/* Quartier des hangars */

function conteneur(c, x, y, z, teinte, ry = 0) {
  const o = { solide: false, ry };
  const l = 6.06;
  const h = 2.59;
  const p = 2.44;
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  const pose = (m, dx, dy, dz, a, b, d, t) => c.boite(m, x + dx * cos + dz * sin, y + dy, z - dx * sin + dz * cos, a, b, d, { ...o, teinte: t });
  pose('bardage', 0, 0.08, 0, l - 0.12, h - 0.16, p - 0.1, teinte);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) pose('metalSombre', a * (l / 2 - 0.08), 0, b * (p / 2 - 0.08), 0.16, h, 0.16, teinte);
    for (const dy of [0, h - 0.14]) {
      pose('metalSombre', 0, dy, a * (p / 2 - 0.05), l, 0.14, 0.1, teinte);
      pose('metalSombre', a * (l / 2 - 0.05), dy, 0, 0.1, 0.14, p, teinte);
    }
  }
  for (const dz of [-0.85, -0.35, 0.35, 0.85]) pose('metal', l / 2 + 0.02, 0.15, dz, 0.035, h - 0.35, 0.035, '#c9ced1');
  c.mur(x, y, z, l, h, p, ry);
}

function camion(c, x, z, cap) {
  const cos = Math.cos(cap);
  const sin = Math.sin(cap);
  const y0 = -0.12;
  const pose = (m, dx, y, dz, l, h, p, o = {}) => c.boite(m, x + dx * cos + dz * sin, y0 + y, z - dx * sin + dz * cos, l, h, p, { solide: false, ry: cap, ...o });
  pose('metalSombre', 0, 0.52, 0, 6.6, 0.2, 1.0, { teinte: '#1e2125' });
  pose('peint', -0.9, 0.75, 0, 4.7, 2.35, 2.2, { teinte: '#f1efe9', arrondi: 0.05 });
  pose('peint', -0.9, 1.0, 0, 4.72, 0.35, 2.22, { teinte: '#e2583e' });
  pose('laque', 2.5, 0.55, 0, 1.75, 1.0, 2.05, { teinte: '#e2583e', arrondi: 0.12, segments: 4 });
  pose('laque', 2.3, 1.4, 0, 1.35, 0.95, 1.95, { teinte: '#e2583e', arrondi: 0.16, segments: 4 });
  pose('fenetres', 2.62, 1.52, 0, 0.75, 0.62, 1.7, { teinte: '#000000', arrondi: 0.08, segments: 3 });
  pose('fenetres', 2.3, 1.56, 0, 0.8, 0.5, 1.98, { teinte: '#000000', arrondi: 0.06, segments: 3 });
  for (const dz of [-0.72, 0.72]) pose('laque', 3.38, 0.8, dz, 0.05, 0.16, 0.36, { teinte: '#fff3d6' });
  for (const dx of [-2.3, -1.2, 2.45]) {
    for (const dz of [-0.92, 0.92]) {
      const px = x + dx * cos + dz * sin;
      const pz = z - dx * sin + dz * cos;
      c.cylindre('mat', px, y0 + 0.28, pz, 0.42, 0.28, { teinte: '#17181a', rx: Math.PI / 2, rz: -cap, solide: false, segments: 24 });
      c.cylindre('metal', px, y0 + 0.28, pz, 0.22, 0.3, { teinte: '#c8cdd1', rx: Math.PI / 2, rz: -cap, solide: false, segments: 16 });
    }
  }
  for (const s of [-1, 1]) c.forme('etiquette', etiquettes().plan('livreur', { l: 3.2 }), x - 0.9 * cos + s * 1.112 * sin, y0 + 2.15, z + 0.9 * sin + s * 1.112 * cos, { ry: cap + (s > 0 ? 0 : Math.PI), uvMonde: false });
  c.mur(x, y0, z, Math.abs(cos) * 6.6 + Math.abs(sin) * 2.2, 3.1, Math.abs(sin) * 6.6 + Math.abs(cos) * 2.2);
}

/** Clôture grillagée entre deux points alignés sur un axe. */
function cloture(c, ax, az, bx, bz, h = 2.3) {
  const long = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.round(long / 2.5));
  for (let i = 0; i <= n; i += 1) c.cylindre('metalSombre', ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n, 0.035, h, { teinte: '#5b646b', solide: false, segments: 8 });
  const ry = Math.atan2(-(bz - az), bx - ax);
  c.boite('grille', (ax + bx) / 2, 0.06, (az + bz) / 2, long, h - 0.16, 0.012, { teinte: '#8b949b', uvEchelle: 0.16, ry, solide: false });
  for (const y of [0.05, h - 0.06]) c.boite('metalSombre', (ax + bx) / 2, y, (az + bz) / 2, long, 0.035, 0.035, { teinte: '#5b646b', ry, solide: false });
  c.mur((ax + bx) / 2, 0, (az + bz) / 2, Math.abs(bx - ax) + 0.1, 4, Math.abs(bz - az) + 0.1);
}

function transformateur(c, x, z) {
  c.boite('beton', x, 0, z, 3.6, 0.14, 2.6, { teinte: '#c9c5bc' });
  c.boite('metalSombre', x, 0.14, z, 2.2, 1.7, 1.4, { teinte: '#7f9a8c', arrondi: 0.03 });
  for (const s of [-1, 1]) for (let i = 0; i < 9; i += 1) c.boite('metalSombre', x - 0.95 + i * 0.236, 0.4, z + s * 0.86, 0.05, 1.25, 0.32, { teinte: '#6f8a7d', solide: false });
  for (const dx of [-0.65, 0, 0.65]) {
    c.cylindre('metalSombre', x + dx, 1.84, z, 0.06, 0.6, { teinte: '#7a4a35', solide: false, segments: 12 });
    for (let i = 0; i < 4; i += 1) c.cylindre('laque', x + dx, 1.92 + i * 0.13, z, 0.11, 0.05, { teinte: '#8a5540', solide: false, segments: 14 });
  }
  c.forme('etiquette', etiquettes().plan('danger', { h: 0.42 }), x, 1.1, z + 1.03, { uvMonde: false });
}

function quartierEst(c) {
  const nord = HANGARS.petitHangar;
  const dc = HANGARS.grandHangar;
  const sud = HANGARS.moyenHangar;
  const bout = RUE.x1 + 0.4;
  // Sols
  c.boite('bitume', (6.6 + bout + 6) / 2, -0.21, -24, bout + 6 - 6.6, 0.2, 34, { teinte: '#d6d4d0' });
  c.boite('bitume', (9.2 + bout + 6) / 2, -0.21, 22, bout + 6 - 9.2, 0.2, 30, { teinte: '#d6d4d0' });
  for (const h of [nord, dc, sud]) c.boite('beton', h.cx, -0.03, h.zf + h.vers * 0.3, h.porte.l + 1.6, 0.032, 0.6, { teinte: '#d8d2c8', solide: false });
  // Entre deux bâtiments voisins, une tôle ferme le passage.
  const tole = (x0, x1, z, teinte) => {
    c.boite('bardage', (x0 + x1) / 2, 0, z, x1 - x0, 4.1, 0.08, { teinte });
    c.boite('metalSombre', (x0 + x1) / 2, 4.1, z, x1 - x0, 0.06, 0.12, { teinte: '#5b646b', solide: false });
  };
  tole(nord.x1, dc.x0, -8.4, '#8f979d');
  tole(9.2, sud.x0, 8.3, '#b9c0c5');
  // À l'est du data center : le poste électrique
  cloture(c, dc.x1, -9.0, bout, -9.0);
  transformateur(c, 43.4, -12.2);
  conteneur(c, 43.2, 0, -19, '#c4553a', Math.PI / 2);
  conteneur(c, 43.2, 2.59, -19, '#d9a441', Math.PI / 2);
  arbre(c, 41.4, -14.8, { graine: 301, taille: 1.1 });
  // Cour aux conteneurs, au sud
  conteneur(c, 32.8, 0, 20.4, '#c4553a');
  conteneur(c, 39.2, 0, 20.4, '#2f6d8f');
  conteneur(c, 36, 2.59, 20.4, '#e0b040');
  conteneur(c, 33.2, 0, 23.4, '#8a9096');
  conteneur(c, 39.6, 0, 23.4, '#5f8f6b');
  conteneur(c, 39.4, 2.59, 23.4, '#b9bec2');
  conteneur(c, 44.7, 0, 15.6, '#c4553a', Math.PI / 2);
  camion(c, 37.4, 12.4, 0.06);
  voiture(c, 31.6, 11.0, Math.PI / 2, '#b23a2c');
  for (let i = 0; i < 6; i += 1) c.boite('mat', 30.2 + i * 2.75, -0.01, 11, 0.1, 0.006, 4.6, { teinte: '#e6e2d8', solide: false });
  arbre(c, 43.6, 9.2, { graine: 355, taille: 1.05 });
  palissade(c, sud.x1, 26, bout, 26, -1);
  palissade(c, sud.x1 + 0.06, sud.z1 - 0.2, sud.x1 + 0.06, 26, 1);
  // Bout de la rue
  barriere(c, RUE.x1 - 1.6);
  palissade(c, bout, -9, bout, 26, -1, [3, 9]);
  c.mur((6.6 + bout) / 2, 0, -33, bout - 6.6, 8, 1);
}

export function construireVille(c) {
  c.dans('centre', 1.1);
  chaussee(c);
  monImmeuble(c);
  mobilier(c);
  vieDeRue(c);
  autourDuPalier(c);
  c.dans('cour', 1.5);
  cour(c);
  const sud = { z: 7.05, vers: -1 };
  const nord = { z: -7.0, vers: 1 };
  c.dans('ouest', 1.4);
  immeuble(c, { ...sud, x0: -44.6, x1: -31, fond: 12, etages: 4, matiere: 'enduit', teinte: '#d8c3a5', graine: 12, boutique: { teinte: '#6b2f2a', store: '#6b2f2a', nom: 'CAFÉ DU QUAI', commerce: 3 } });
  immeuble(c, { ...sud, x0: -30.6, x1: -17.4, fond: 12, etages: 5, matiere: 'briques', teinte: '#e8cbb8', graine: 13, boutique: { teinte: '#2b4a63', store: '#2f6d8f', nom: 'LIBRAIRIE', commerce: 1 } });
  c.dans('centre');
  immeuble(c, { ...sud, x0: -17, x1: -4.6, fond: 12, etages: 3, matiere: 'enduit', teinte: '#c9d2c4', graine: 14, boutique: { teinte: '#3c5a45', store: '#4f8a5b', nom: 'FLEURS', commerce: 2 }, balcons: 0.5 });
  immeuble(c, { ...sud, x0: -4.2, x1: 9.2, fond: 12, etages: 4, matiere: 'briques', teinte: '#f0d2bd', graine: 15, creux: 7.2, balcons: 0.4 });
  construireBoulangerie(c);
  c.dans('ouest');
  immeuble(c, { ...nord, x0: -43.6, x1: -30, fond: 11, etages: 5, matiere: 'briques', teinte: '#dcb9a4', graine: 22, boutique: { teinte: '#31404f', store: '#c8553d', nom: 'ÉPICERIE', commerce: 0 } });
  immeuble(c, { ...nord, x0: -29.6, x1: -17, fond: 11, etages: 4, matiere: 'enduit', teinte: '#e3d3ba', graine: 23, boutique: { teinte: '#5a3b2a', store: '#8a5d3a', nom: 'BISTROT', commerce: 3 } });
  c.dans('centre');
  immeuble(c, { ...nord, x0: -16.6, x1: -6.8, fond: 11, etages: 5, matiere: 'briques', teinte: '#c9a898', graine: 24, creux: 7.5 });
  construireHorizon(c);
  c.dans('lointain', 0);
  lointain(c);
  // À l'ouest, la rue est fermée par un chantier.
  c.dans('ouest', 1.4);
  barriere(c, RUE.x0 + 1.8);
  palissade(c, RUE.x0 + 0.1, -7.2, RUE.x0 + 0.1, 7.2, 1, [1, 4]);
  palissade(c, RUE.x0 + 0.1, -7.2, -43.6, -7.2, 1);
  palissade(c, RUE.x0 + 0.1, 7.2, -44.6, 7.2, -1);
  c.dans('est', 1.2);
  quartierEst(c);
  construireHangars(c);
}
