import { BoxGeometry, Euler, Quaternion, RingGeometry, TorusGeometry, Vector3 } from '../lib/three.js';
import { FENETRE_APPART } from './appartement.js';
import { construireHangars } from './hangars.js';
import { etiquettes } from './objets.js';
import { APPART as A, HANGARS, PORTE, RUE } from './plan.js';
import { arbre, banc, corbeille, fenetreFacade, hasard, immeuble, lampadaire, LUEURS, vitrine } from './ville/batiments.js';
import { construireArriere } from './ville/arriere.js';
import { construireBoulangerie } from './ville/boulangerie.js';
import { LAMPES, PASSAGES, VIADUC, VOIES } from './ville/carte.js';
import { construireComposants } from './ville/composants.js';
import { construireFlottin } from './ville/flottin.js';
import { construireHorizon } from './ville/horizon.js';
import { construireMarche } from './ville/marche/index.js';
import { construirePlace } from './ville/place.js';
import { construireViaduc } from './ville/viaduc.js';

/** La rue et ses immeubles. L'axe de la rue est z = 0, trottoirs de 3 m de chaque côté. */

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
  c.murPerce('briques', 'z', A.z0 - 0.2, z1 - 0.07, x1 + 0.1, A.y - 0.14, 3.05, 0.1, [{ de: PORTE.de - 0.055, a: PORTE.a + 0.055, bas: 0, haut: PORTE.haut + 0.19 }], { ...mur, solide: false });
  c.boite('briques', cx, 6.11, (z0 + z1) / 2, l, 6.4, z1 - z0, mur);
  c.boite('beton', cx, 12.5, (z0 + z1) / 2, l + 0.3, 0.36, z1 - z0 + 0.3, { teinte: '#d8d1c6' });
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
  // Ligne entre les deux voies, interrompue aux passages piétons ; places de stationnement au sud
  const libre = (x, marge) => PASSAGES.every((p) => Math.abs(x - p.x) > p.l / 2 + marge);
  for (let x = x0 + 2; x < x1; x += 4.2) if (libre(x, 1.4)) c.boite('mat', x, -0.12, VOIES.axe, 2.2, 0.004, 0.12, { teinte: '#e9e6dc', solide: false });
  for (let x = -35.8; x < 5; x += 5.4) c.boite('mat', x, -0.12, r - 1.2, 0.1, 0.004, 2.1, { teinte: '#dcd8cd', solide: false });
  for (const { x, l: large } of PASSAGES) {
    for (let i = 0; i < 7; i += 1) c.boite('mat', x, -0.12, -3.3 + i * 1.1, large, 0.005, 0.55, { teinte: '#efece3', solide: false });
    for (const [voie, sens] of [[VOIES.est, -1], [VOIES.ouest, 1]]) c.boite('mat', x + sens * (large / 2 + 0.75), -0.12, voie, 0.22, 0.005, 2.6, { teinte: '#efece3', solide: false });
  }
  // Bouches d'égout
  for (const x of [-18, 3, 24]) c.cylindre('metalSombre', x, -0.125, -1.9, 0.34, 0.012, { teinte: '#5a5d61', solide: false, segments: 28 });
}

function mobilier(c) {
  for (const x of LAMPES.nord) lampadaire(c, x, -4.5, 1);
  for (const x of LAMPES.sud) lampadaire(c, x, 4.5, -1);
  let g = 5;
  for (const [x, z] of [[-36, 5.4], [-23, 5.4], [-9.5, 5.4], [2.4, 5.4], [-30, -5.4], [-16.5, -5.4], [-8.8, -5.4], [19.7, -5.4], [35.6, -5.4], [42.6, -5.4], [14.2, 5.4], [32, 5.4], [36, 5.4]]) {
    arbre(c, x, z, { graine: g, taille: 0.92 + (g % 5) * 0.06 });
    g += 37;
  }
  for (const x of [-15.1, -2.5, 35]) {
    banc(c, x, 6.24, Math.PI);
    corbeille(c, x + 1.4, 6.2);
  }
}

/** Petite vie de rue : terrasses, boîte aux lettres, vélos. */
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
  grue(c, -122, 34, 48, 0.5);
  grue(c, 92, -30, 52, 2.7);
}

/** Barre entre deux points. */
export function barre(c, matiere, a, b, e, teinte) {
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

/** Clôture grillagée entre deux points alignés sur un axe. */
export function cloture(c, ax, az, bx, bz, h = 2.3) {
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
  // Le viaduc ferme les cours à l'est.
  const bout = VIADUC.x0;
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
  conteneur(c, 45, 0, 22.9, '#c4553a', Math.PI / 2);
  for (let i = 0; i < 6; i += 1) c.boite('mat', 30.2 + i * 2.75, -0.01, 11, 0.1, 0.006, 4.6, { teinte: '#e6e2d8', solide: false });
  arbre(c, 43.6, 9.2, { graine: 355, taille: 1.05 });
  palissade(c, sud.x1, 26, bout, 26, -1);
  palissade(c, sud.x1 + 0.06, sud.z1 - 0.2, sud.x1 + 0.06, 26, 1);
  palissade(c, dc.x1, -31, bout, -31, 1, [1]);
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
  immeuble(c, { ...sud, x0: -17, x1: -4.6, fond: 12, etages: 3, matiere: 'enduit', teinte: '#c9d2c4', graine: 14, creux: 7.2, balcons: 0.5 });
  construireComposants(c);
  immeuble(c, { ...sud, x0: -4.2, x1: 9.2, fond: 12, etages: 4, matiere: 'briques', teinte: '#f0d2bd', graine: 15, creux: 7.2, balcons: 0.4 });
  construireBoulangerie(c);
  c.dans('ouest');
  // Assez profond pour toucher l'immeuble de la place : entre les deux, on sortait du décor.
  immeuble(c, { ...nord, x0: -43.6, x1: -30, fond: 12.1, etages: 5, matiere: 'briques', teinte: '#dcb9a4', graine: 22, boutique: { teinte: '#31404f', store: '#c8553d', nom: 'ÉPICERIE', commerce: 0 } });
  // Le bistrot à gauche, plein ; Flottin à droite, où l'on entre.
  immeuble(c, { ...nord, x0: -29.6, x1: -17, fond: 11, etages: 4, matiere: 'enduit', teinte: '#e3d3ba', graine: 23, creux: 6.9 });
  c.boite('enduit', -26.62, 0, -10.45, 5.56, 3.1, 6.9, { teinte: '#e3d3ba' });
  vitrine(c, -29.2, -24.0, -7.0, 1, { teinte: '#5a3b2a', store: '#8a5d3a', nom: 'BISTROT', commerce: 3 });
  construireFlottin(c);
  c.dans('centre');
  immeuble(c, { ...nord, x0: -16.6, x1: -6.8, fond: 11, etages: 5, matiere: 'briques', teinte: '#c9a898', graine: 24, creux: 7.5 });
  construireHorizon(c);
  c.dans('lointain', 0);
  lointain(c);
  construireArriere(c);
  c.dans('place', 1.5);
  construirePlace(c);
  construireMarche(c);
  c.dans('est', 1.2);
  quartierEst(c);
  construireHangars(c);
  construireViaduc(c);
}
