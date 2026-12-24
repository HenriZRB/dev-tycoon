import { BufferGeometry, Float32BufferAttribute } from '../lib/three.js';
import { APPART as A, ESCALIER, ETABLI, FRIGO, OBJETS, PALIER, PORTE } from './plan.js';

/** L'appartement de départ : un studio sous les toits, avec vue sur la rue. */

const FENETRE = { de: -2.55, a: 1.85, bas: 0.72, haut: 2.38 };

/** Tissu plissé : un ruban ondulé, du haut vers le bas. */
export function rideau(largeur, hauteur, plis, amplitude) {
  const n = plis * 8;
  const positions = [];
  const normales = [];
  const uv = [];
  const indices = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const a = t * plis * Math.PI * 2;
    const x = (t - 0.5) * largeur;
    const z = Math.sin(a) * amplitude;
    const pente = (Math.cos(a) * amplitude * plis * Math.PI * 2) / largeur;
    const l = Math.hypot(pente, 1);
    for (const y of [0, hauteur]) {
      positions.push(x, y, z);
      normales.push(-pente / l, 0, 1 / l);
      uv.push(t, y);
    }
    if (i < n) {
      const b = i * 2;
      indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

/** Feuille : une goutte légèrement pliée. */
function feuille(longueur, largeur) {
  const n = 8;
  const positions = [];
  const normales = [];
  const uv = [];
  const indices = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const l = Math.sin(Math.PI * Math.min(1, t ** 0.72)) * largeur * 0.5 + 0.0008;
    const y = Math.sin(t * Math.PI * 0.75) * longueur * 0.16;
    for (const s of [-1, 0, 1]) {
      positions.push(s * l, y + Math.abs(s) * l * 0.35, t * longueur);
      const nx = -s * 0.33;
      const nz = -Math.cos(t * Math.PI * 0.75) * 0.38;
      const d = Math.hypot(nx, 1, nz);
      normales.push(nx / d, 1 / d, nz / d);
      uv.push(0, 0);
    }
    if (i < n) {
      const b = i * 3;
      indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

function hasard(graine) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
}

export function plante(c, x, y, z, { taille = 1, graine = 7, pot = '#d9d2c5', feuilles = 14, vert = ['#3f7a4a', '#2f6440', '#5b9258'] } = {}) {
  const r = hasard(graine);
  c.cylindre('peint', x, y, z, 0.11 * taille, 0.2 * taille, { haut: 0.14 * taille, teinte: pot, segments: 24, solide: taille > 0.8 });
  c.cylindre('mat', x, y + 0.185 * taille, z, 0.125 * taille, 0.012 * taille, { teinte: '#3b2b22', solide: false });
  for (let i = 0; i < feuilles; i += 1) {
    const angle = (i / feuilles) * Math.PI * 2 * 2.4 + r() * 0.5;
    const pente = 0.25 + r() * 0.85;
    const long = (0.3 + r() * 0.24) * taille;
    const tige = (0.1 + r() * 0.38) * taille;
    const g = feuille(long, long * 0.42);
    const dx = Math.sin(angle) * 0.05 * taille;
    const dz = Math.cos(angle) * 0.05 * taille;
    c.cylindre('mat', x + dx / 2, y + 0.19 * taille, z + dz / 2, 0.006 * taille, tige, { teinte: '#486b3e', segments: 2, solide: false });
    c.forme('feuille', g, x + dx, y + 0.19 * taille + tige, z + dz, { rx: -pente * 0.9, ry: angle, teinte: vert[i % vert.length] });
  }
}

function murs(c) {
  const { x0, x1, z0, z1, y, h } = A;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const blanc = '#efe7da';
  c.boite('parquet', cx, y - 0.12, cz, x1 - x0 + 0.3, 0.12, z1 - z0 + 0.3);
  c.boite('enduit', cx, y + h, cz, x1 - x0 + 0.4, 0.14, z1 - z0 + 0.4, { teinte: '#f6f1e8' });
  // Nord en briques, ouest coloré, sud percé d'une grande fenêtre, est percé de la porte
  c.boite('briques', cx, y, z0 - 0.08, x1 - x0 + 0.4, h, 0.16, { teinte: '#f3e3d6' });
  c.boite('enduit', x0 - 0.08, y, cz, 0.16, h, z1 - z0 + 0.4, { teinte: '#4a6a72' });
  c.murPerce('enduit', 'x', x0 - 0.2, x1 + 0.2, z1 + 0.05, y, h, 0.1, [FENETRE], { teinte: blanc });
  c.murPerce('enduit', 'z', z0 - 0.2, z1 + 0.2, x1 + 0.05, y, h, 0.1, [{ ...PORTE, bas: 0 }], { teinte: blanc });
  // Poutres
  for (const x of [-2.3, 0, 2.3]) c.boite('bois', x, y + h - 0.17, cz, 0.15, 0.17, z1 - z0, { teinte: '#7a5236', solide: false, arrondi: 0.012 });
  // Plinthes
  const p = { teinte: '#f4eee3', solide: false, arrondi: 0.006 };
  c.boite('peint', cx, y, z1 - 0.012, x1 - x0, 0.09, 0.024, p);
  c.boite('peint', x0 + 0.012, y, cz, 0.024, 0.09, z1 - z0, p);
  c.boite('peint', x1 - 0.012, y, (PORTE.a + 0.09 + z1) / 2, 0.024, 0.09, z1 - PORTE.a - 0.09, p);
}

function fenetre(c) {
  const { z1, y } = A;
  const { de, a, bas, haut } = FENETRE;
  const l = a - de;
  const cx = (a + de) / 2;
  const noir = { teinte: '#23262b', solide: false, arrondi: 0.006 };
  const z = z1 + 0.09;
  // Ébrasement
  c.boite('peint', cx, y + bas - 0.03, z1 + 0.05, l + 0.12, 0.03, 0.34, { teinte: '#f7f2e8', solide: false, arrondi: 0.008 });
  // Cadre et montants
  c.boite('metalSombre', cx, y + bas, z, l, 0.05, 0.06, noir);
  c.boite('metalSombre', cx, y + haut - 0.05, z, l, 0.05, 0.06, noir);
  for (let i = 0; i <= 4; i += 1) c.boite('metalSombre', de + 0.025 + (i * (l - 0.05)) / 4, y + bas, z, i % 4 === 0 ? 0.05 : 0.035, haut - bas, 0.06, noir);
  c.boite('metalSombre', cx, y + bas + 1.12, z, l, 0.032, 0.05, noir);
  c.panneau('vitre', cx, y + (bas + haut) / 2, z, l, haut - bas);
  c.mur(cx, y + bas, z, l, haut - bas, 0.06);
  // Radiateur
  for (let i = 0; i < 16; i += 1) c.boite('peint', 0.72 + i * 0.062, y + 0.12, z1 - 0.09, 0.045, 0.5, 0.09, { teinte: '#f3efe7', solide: false, arrondi: 0.018 });
  c.mur(1.2, y, z1 - 0.09, 1.05, 0.65, 0.12);
  // Tringle et rideaux
  c.cylindre('metalSombre', cx, y + 2.5, z1 - 0.12, 0.012, 5.1, { rz: Math.PI / 2, teinte: '#23262b', solide: false, segments: 10 });
  for (const [x, plis] of [[de - 0.16, 6], [a + 0.2, 6]]) {
    c.forme('voilage', rideau(0.56, 2.42, plis, 0.032), x, y + 0.06, z1 - 0.12, { teinte: '#eadbc0' });
  }
}

function coinBureau(c) {
  const { y } = A;
  const { x, z } = { x: -0.35, z: -7.66 };
  const plateau = y + 0.74;
  c.boite('bois', x, plateau, z, 1.72, 0.035, 0.74, { teinte: '#a8713f', arrondi: 0.012 });
  for (const dx of [-0.78, 0.78]) {
    for (const dz of [-0.3, 0.3]) c.boite('metalSombre', x + dx, y, z + dz, 0.035, 0.74, 0.035, { teinte: '#1f2226', solide: false, arrondi: 0.006 });
    c.boite('metalSombre', x + dx, y + 0.02, z, 0.03, 0.03, 0.6, { teinte: '#1f2226', solide: false });
  }
  c.mur(x, y, z, 1.7, 0.76, 0.72);
  // Caisson
  c.boite('peint', x + 0.6, y + 0.1, z, 0.36, 0.6, 0.6, { teinte: '#e9e2d6', arrondi: 0.012, solide: false });
  for (let i = 0; i < 3; i += 1) {
    c.boite('peint', x + 0.6, y + 0.12 + i * 0.195, z - 0.302, 0.33, 0.18, 0.014, { teinte: '#f4eee3', arrondi: 0.006, solide: false });
    c.boite('metal', x + 0.6, y + 0.2 + i * 0.195, z - 0.315, 0.1, 0.012, 0.012, { teinte: '#c9a45c', solide: false });
  }
  // Lampe de bureau
  const lx = x + 0.62;
  const lz = z + 0.14;
  c.cylindre('metalSombre', lx, plateau + 0.035, lz, 0.075, 0.016, { teinte: '#e2583e', solide: false });
  c.cylindre('metalSombre', lx - 0.02, plateau + 0.05, lz, 0.008, 0.32, { teinte: '#e2583e', solide: false, rz: 0.12 });
  c.cylindre('metalSombre', lx - 0.13, plateau + 0.35, lz - 0.02, 0.008, 0.24, { teinte: '#e2583e', solide: false, rz: 1.1 });
  c.tour('metalSombre', lx - 0.24, plateau + 0.35, lz - 0.02, [[0.075, 0], [0.07, 0.03], [0.045, 0.07], [0.018, 0.1], [0, 0.1]], { teinte: '#e2583e', rz: -0.25 });
  c.sphere('lumineux', lx - 0.24, plateau + 0.365, lz - 0.02, 0.028, { teinte: '#fff0cf', force: 30 });
  // Tasse, carnets, crayons
  c.cylindre('peint', x - 0.52, plateau + 0.035, z - 0.12, 0.038, 0.095, { teinte: '#f2efe8', solide: false });
  c.cylindre('mat', x - 0.52, plateau + 0.12, z - 0.12, 0.033, 0.006, { teinte: '#3a2114', solide: false });
  c.boite('peint', x - 0.66, plateau + 0.035, z + 0.16, 0.17, 0.02, 0.23, { teinte: '#d95a43', solide: false, ry: 0.18, arrondi: 0.004 });
  c.boite('peint', x - 0.65, plateau + 0.055, z + 0.15, 0.15, 0.018, 0.21, { teinte: '#2c5061', solide: false, ry: -0.1, arrondi: 0.004 });
  plante(c, x - 0.72, plateau + 0.035, z + 0.2, { taille: 0.55, graine: 31, feuilles: 11, pot: '#c8553d' });

  // Chaise, reculée pour laisser voir le laptop
  const cx = x - 0.62;
  const cz = z - 1.02;
  c.cylindre('metalSombre', cx, y + 0.06, cz, 0.03, 0.4, { teinte: '#2a2d31', solide: false });
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    c.boite('metalSombre', cx + Math.sin(a) * 0.15, y + 0.055, cz + Math.cos(a) * 0.15, 0.04, 0.03, 0.3, { teinte: '#2a2d31', solide: false, ry: a });
    c.sphere('plastique', cx + Math.sin(a) * 0.29, y + 0.03, cz + Math.cos(a) * 0.29, 0.028, { teinte: '#15171a', segments: 8 });
  }
  c.boite('tissu', cx, y + 0.45, cz, 0.5, 0.09, 0.48, { teinte: '#39424b', arrondi: 0.04, segments: 2, solide: false, ry: 0.5 });
  c.boite('tissu', cx - 0.11, y + 0.62, cz - 0.2, 0.44, 0.52, 0.07, { teinte: '#39424b', arrondi: 0.03, segments: 2, solide: false, ry: 0.5, rx: -0.1 });
  c.mur(cx, y, cz, 0.44, 0.5, 0.44);
}

function etabli(c) {
  const { x0, x1, z, y, profondeur } = ETABLI;
  const cx = (x0 + x1) / 2;
  const l = x1 - x0;
  c.boite('bois', cx, y - 0.05, z, l, 0.05, profondeur, { teinte: '#b9854f', arrondi: 0.01 });
  c.mur(cx, A.y, z, l, y - A.y, profondeur);
  for (const x of [x0 + 0.06, cx, x1 - 0.06]) {
    for (const dz of [-profondeur / 2 + 0.06, profondeur / 2 - 0.06]) {
      c.boite('metalSombre', x, A.y, z + dz, 0.05, y - A.y - 0.05, 0.05, { teinte: '#24272c', solide: false, arrondi: 0.006 });
    }
  }
  c.boite('metalSombre', cx, A.y + 0.14, z - 0.05, l - 0.1, 0.03, profondeur - 0.24, { teinte: '#33373d', solide: false });
  // Ruban lumineux sous l'étagère, lampe d'atelier du plan de travail
  c.boite('bois', cx, A.y + 2.0, A.z0 + 0.14, l, 0.035, 0.26, { teinte: '#8a5d3a', solide: false, arrondi: 0.006 });
  c.boite('lumineux', cx, A.y + 1.985, A.z0 + 0.2, l - 0.1, 0.012, 0.03, { teinte: '#ffd9a0', force: 5, solide: false });
  // Boîtes et outils sur l'étagère
  const couleurs = ['#d95a43', '#e8c26a', '#f1ece2', '#4f8a8b', '#2c3e50', '#c98b5a'];
  let x = x0 + 0.2;
  const r = hasard(99);
  while (x < x1 - 0.25) {
    const largeur = 0.12 + r() * 0.2;
    const h = 0.1 + r() * 0.17;
    c.boite(r() > 0.5 ? 'carton' : 'peint', x + largeur / 2, A.y + 2.035, A.z0 + 0.14, largeur, h, 0.19, { teinte: r() > 0.5 ? '#ffffff' : couleurs[Math.floor(r() * 6)], solide: false, arrondi: 0.006 });
    x += largeur + 0.05 + r() * 0.12;
  }
}

function lit(c) {
  const { x0, y } = A;
  const x = x0 + 0.62;
  const z = -9.35;
  c.boite('bois', x, y + 0.08, z, 1.12, 0.2, 2.08, { teinte: '#8a5d3a', arrondi: 0.015 });
  c.boite('bois', x, y, z + 1.05, 1.12, 0.82, 0.06, { teinte: '#8a5d3a', arrondi: 0.015 });
  c.boite('tissu', x, y + 0.26, z, 1.05, 0.2, 1.98, { teinte: '#f1ece1', arrondi: 0.06, segments: 2 });
  c.boite('tissu', x + 0.015, y + 0.33, z - 0.28, 1.13, 0.17, 1.44, { teinte: '#c9603f', arrondi: 0.07, segments: 2, solide: false });
  c.boite('tissu', x + 0.015, y + 0.4, z + 0.38, 1.12, 0.12, 0.26, { teinte: '#f4efe6', arrondi: 0.05, segments: 2, solide: false });
  c.boite('tissu', x - 0.02, y + 0.44, z + 0.72, 0.68, 0.15, 0.4, { teinte: '#ffffff', arrondi: 0.07, segments: 2, solide: false, rx: 0.12 });
  c.mur(x, y, z, 1.12, 0.52, 2.08);
  // Étagères et livres au-dessus du lit
  const livres = ['#d95a43', '#2c5061', '#e8c26a', '#f1ece2', '#6f8f5f', '#8a4a5e', '#3b3f46'];
  const r = hasard(17);
  for (const [ey, de, a] of [[y + 1.35, -9.9, -8.5], [y + 1.75, -9.5, -8.4]]) {
    c.boite('bois', x0 + 0.12, ey, (de + a) / 2, 0.24, 0.03, a - de, { teinte: '#a8713f', solide: false, arrondi: 0.005 });
    let p = de + 0.06;
    while (p < a - 0.4) {
      const e = 0.022 + r() * 0.03;
      const h = 0.17 + r() * 0.09;
      c.boite('peint', x0 + 0.11, ey + 0.03, p + e / 2, 0.15, h, e, { teinte: livres[Math.floor(r() * livres.length)], solide: false });
      p += e + 0.003;
    }
    plante(c, x0 + 0.12, ey + 0.03, a - 0.17, { taille: 0.48, graine: Math.round(ey * 100), feuilles: 12 });
  }
  // Table de nuit et lampe
  c.boite('peint', x0 + 0.24, y, z - 1.32, 0.42, 0.46, 0.4, { teinte: '#f1ebdf', arrondi: 0.015 });
  c.cylindre('peint', x0 + 0.24, y + 0.46, z - 1.32, 0.05, 0.14, { teinte: '#d2a95e', solide: false });
  c.tour('lumineux', x0 + 0.24, y + 0.6, z - 1.32, [[0.11, 0], [0.075, 0.15]], { teinte: '#ffcf8f', force: 1.7 });
}

function cuisine(c) {
  const { x0, z0, y } = A;
  const de = x0;
  const a = -1.62;
  const cx = (de + a) / 2;
  const l = a - de;
  c.boite('peint', cx, y + 0.1, z0 + 0.3, l, 0.76, 0.58, { teinte: '#dfe6e0', arrondi: 0.008 });
  c.boite('mat', cx, y, z0 + 0.27, l, 0.1, 0.5, { teinte: '#2b2d30', solide: false });
  c.boite('bois', cx, y + 0.86, z0 + 0.31, l + 0.02, 0.04, 0.63, { teinte: '#c9925a', arrondi: 0.008 });
  const portes = 3;
  for (let i = 0; i < portes; i += 1) {
    const px = de + (l / portes) * (i + 0.5);
    c.boite('peint', px, y + 0.13, z0 + 0.595, l / portes - 0.02, 0.7, 0.018, { teinte: '#e9efe9', arrondi: 0.007, solide: false });
    c.boite('metal', px, y + 0.77, z0 + 0.612, 0.16, 0.012, 0.014, { teinte: '#c9a45c', solide: false });
    c.boite('peint', px, y + 1.48, z0 + 0.17, l / portes - 0.015, 0.62, 0.33, { teinte: '#e9efe9', arrondi: 0.008, solide: false });
    c.boite('metal', px, y + 1.52, z0 + 0.342, 0.16, 0.012, 0.014, { teinte: '#c9a45c', solide: false });
  }
  c.mur(cx, y + 1.48, z0 + 0.17, l, 0.62, 0.33);
  c.boite('lumineux', cx, y + 1.468, z0 + 0.2, l - 0.1, 0.01, 0.025, { teinte: '#ffe2b0', force: 6, solide: false });
  // Crédence, évier, robinet, plaque
  c.boite('laque', cx, y + 0.9, z0 + 0.012, l, 0.58, 0.02, { teinte: '#f3f5f1', solide: false });
  for (let i = 1; i < 9; i += 1) c.boite('mat', de + (l / 9) * i, y + 0.9, z0 + 0.023, 0.004, 0.58, 0.002, { teinte: '#cfd4cc', solide: false });
  for (let i = 1; i < 6; i += 1) c.boite('mat', cx, y + 0.9 + i * 0.097, z0 + 0.023, l, 0.004, 0.002, { teinte: '#cfd4cc', solide: false });
  c.boite('metal', de + 0.45, y + 0.9, z0 + 0.32, 0.5, 0.006, 0.4, { teinte: '#c9ced1', solide: false });
  c.boite('metalSombre', de + 0.45, y + 0.9035, z0 + 0.32, 0.42, 0.004, 0.32, { teinte: '#6f767b', solide: false });
  c.cylindre('metal', de + 0.45, y + 0.9, z0 + 0.1, 0.012, 0.24, { teinte: '#d5dadd', solide: false });
  c.cylindre('metal', de + 0.45, y + 1.08, z0 + 0.17, 0.01, 0.15, { teinte: '#d5dadd', rx: Math.PI / 2, solide: false });
  c.boite('laque', a - 0.38, y + 0.9, z0 + 0.32, 0.52, 0.008, 0.46, { teinte: '#17191c', solide: false, arrondi: 0.003 });
  c.cylindre('metal', a - 0.5, y + 0.91, z0 + 0.24, 0.085, 0.1, { teinte: '#c4553d', solide: false });
  frigo(c);
}

/** Caisse du frigo et congélateur du bas. La porte du haut et l'intérieur bougent : voir maison/frigo.js. */
function frigo(c) {
  const { y, z0 } = A;
  const { x, l, h } = FRIGO;
  const rouge = { teinte: '#d8553f', solide: false };
  const p = 0.525;
  const zc = z0 + 0.02 + p / 2;
  const zf = z0 + 0.02 + p;
  for (const s of [-1, 1]) c.boite('laque', x + s * (l / 2 - 0.0225), y + 0.05, zc, 0.045, h - 0.05, p, { ...rouge, arrondi: 0.01 });
  c.boite('laque', x, y + h - 0.045, zc, l, 0.045, p, { ...rouge, arrondi: 0.014 });
  c.boite('laque', x, y + 0.05, zc, l - 0.08, 0.54, p - 0.01, { ...rouge, arrondi: 0 });
  c.boite('laque', x, y + 0.59, z0 + 0.03, l - 0.08, h - 0.63, 0.02, { teinte: '#f3f7f9', solide: false });
  // Porte du congélateur, sa poignée et la plinthe
  c.boite('laque', x, y + 0.058, zf + 0.034, l - 0.008, 0.502, 0.06, { ...rouge, arrondi: 0.018, segments: 4 });
  c.boite('metal', x, y + 0.5, zf + 0.09, 0.3, 0.017, 0.017, { teinte: '#e6eaec', solide: false, arrondi: 0.008, segments: 3 });
  for (const s of [-1, 1]) c.boite('metal', x + s * 0.135, y + 0.5, zf + 0.075, 0.02, 0.017, 0.03, { teinte: '#d5dadd', solide: false, arrondi: 0.005 });
  c.boite('mat', x, y + 0.012, zf - 0.02, l - 0.03, 0.045, 0.05, { teinte: '#1c1e21', solide: false });
  for (let i = 0; i < 16; i += 1) c.boite('mat', x - 0.255 + i * 0.034, y + 0.018, zf + 0.0056, 0.02, 0.032, 0.002, { teinte: '#3a3e43', solide: false });
  for (const s of [-1, 1]) for (const dz of [-0.2, 0.2]) c.cylindre('mat', x + s * 0.25, y, zc + dz, 0.02, 0.05, { teinte: '#101113', solide: false, segments: 12 });
  // Le haut est creux : la porte a sa propre boîte, qui disparaît quand elle s'ouvre.
  c.mur(x, y, z0 + 0.307, l, 0.59, 0.614);
  c.mur(x, y + 0.59, z0 + 0.18, l, h - 0.59, 0.36);
}

function salon(c) {
  const { x1, y } = A;
  // Tapis
  c.boite('tissu', 0.15, y, -10.25, 2.5, 0.014, 1.75, { teinte: '#e6d8c0', solide: false, arrondi: 0.006 });
  c.boite('tissu', 0.15, y + 0.002, -10.25, 2.26, 0.0145, 1.51, { teinte: '#b9543c', solide: false, arrondi: 0.006 });
  c.boite('tissu', 0.15, y + 0.004, -10.25, 2.1, 0.0145, 1.35, { teinte: '#ecdfc8', solide: false, arrondi: 0.006 });
  // Canapé contre le mur est
  const x = x1 - 0.46;
  const z = -9.05;
  const vert = '#5d7c6a';
  c.boite('tissu', x, y + 0.12, z, 0.86, 0.26, 1.8, { teinte: vert, arrondi: 0.06, segments: 2, solide: false });
  c.boite('tissu', x + 0.32, y + 0.3, z, 0.24, 0.52, 1.8, { teinte: vert, arrondi: 0.09, segments: 2, solide: false });
  for (const dz of [-0.82, 0.82]) c.boite('tissu', x - 0.02, y + 0.12, z + dz, 0.86, 0.46, 0.2, { teinte: vert, arrondi: 0.08, segments: 2, solide: false });
  for (const dz of [-0.36, 0.36]) c.boite('tissu', x - 0.1, y + 0.35, z + dz, 0.64, 0.17, 0.7, { teinte: '#698a77', arrondi: 0.06, segments: 2, solide: false });
  c.boite('tissu', x + 0.12, y + 0.5, z - 0.5, 0.14, 0.36, 0.38, { teinte: '#e3b04b', arrondi: 0.06, segments: 2, solide: false, rz: -0.25, rx: 0.1 });
  c.boite('tissu', x + 0.12, y + 0.5, z + 0.5, 0.14, 0.34, 0.36, { teinte: '#f1e7d6', arrondi: 0.06, segments: 2, solide: false, rz: -0.28 });
  c.mur(x, y, z, 0.86, 0.5, 1.8);
  c.mur(x + 0.32, y, z, 0.24, 0.82, 1.8);
  for (const dz of [-0.8, 0.8]) for (const dx of [-0.34, 0.34]) c.cylindre('bois', x + dx, y, z + dz, 0.02, 0.13, { teinte: '#8a5d3a', solide: false, segments: 8 });
  // Lampadaire
  c.cylindre('metalSombre', x1 - 0.3, y, -7.72, 0.13, 0.02, { teinte: '#26292d', solide: false });
  c.cylindre('metalSombre', x1 - 0.3, y, -7.72, 0.012, 1.5, { teinte: '#26292d', solide: false, segments: 8 });
  c.tour('lumineux', x1 - 0.3, y + 1.42, -7.72, [[0.17, 0], [0.12, 0.26]], { teinte: '#ffcb88', force: 1.9 });
  c.mur(x1 - 0.3, y, -7.72, 0.2, 1.6, 0.2);
  // Grande plante
  plante(c, A.x0 + 0.34, y, A.z1 - 0.42, { taille: 1.55, graine: 12, feuilles: 24, pot: '#e8e1d3' });
  // Suspension au centre
  c.cylindre('mat', 0.15, y + 2.1, -10.25, 0.004, 0.65, { teinte: '#1b1b1b', solide: false, segments: 6 });
  c.tour('metalSombre', 0.15, y + 1.96, -10.25, [[0.24, 0], [0.225, 0.03], [0.13, 0.13], [0.05, 0.18], [0.02, 0.2]], { teinte: '#24403f', segments: 32 });
  c.sphere('lumineux', 0.15, y + 1.99, -10.25, 0.06, { teinte: '#ffe3b8', force: 34 });
}

function decorations(c) {
  const { x0, x1, y, z0 } = A;
  // Affiches sur le mur ouest
  const affiche = (z, bas, l, h, fond, formes) => {
    c.boite('bois', x0 + 0.012, y + bas, z, 0.02, h + 0.05, l + 0.05, { teinte: '#33261d', solide: false });
    c.boite('mat', x0 + 0.02, y + bas + 0.025, z, 0.012, h, l, { teinte: fond, solide: false });
    formes(x0 + 0.027, y + bas + 0.025, z, l, h);
  };
  affiche(-11.35, 1.15, 0.6, 0.84, '#f3e6cf', (x, py, z, l, h) => {
    c.cylindre('mat', x, py + h * 0.62, z, l * 0.3, 0.004, { teinte: '#d95a43', rz: Math.PI / 2, solide: false, segments: 40 });
    for (let i = 0; i < 6; i += 1) c.boite('mat', x + 0.002, py + 0.06 + i * 0.045, z, 0.004, 0.02, l * (0.8 - i * 0.07), { teinte: '#24403f', solide: false });
  });
  affiche(-10.82, 1.3, 0.34, 0.46, '#24403f', (x, py, z, l, h) => {
    for (const [dy, dz, t] of [[0.32, 0, '#e8c26a'], [0.2, -0.06, '#f3e6cf'], [0.2, 0.06, '#d95a43'], [0.09, 0, '#f3e6cf']]) c.boite('mat', x, py + dy, z + dz, 0.004, 0.08, 0.08, { teinte: t, solide: false, rx: 0.6 });
  });
  // Paillasson et chaussures
  c.boite('tissu', x1 - 0.5, y, (PORTE.de + PORTE.a) / 2, 0.55, 0.015, 0.8, { teinte: '#6b5a48', solide: false });
  for (const [dx, dz] of [[0, 0], [0.13, 0.02]]) {
    c.boite('tissu', x1 - 0.42 + dx, y, -11.72 + dz, 0.1, 0.075, 0.27, { teinte: '#e9e6df', solide: false, arrondi: 0.03, segments: 2 });
    c.boite('plastique', x1 - 0.42 + dx, y, -11.72 + dz, 0.104, 0.025, 0.28, { teinte: '#d95a43', solide: false, arrondi: 0.01 });
  }
  // Panneau des câbles : deux patères
  const { cables } = OBJETS.appart;
  c.boite('bois', cables.x, cables.y - 0.24, z0 + 0.012, 0.46, 0.48, 0.024, { teinte: '#a8713f', solide: false, arrondi: 0.005 });
}

/** Cadre de la porte et palier extérieur, escalier compris. */
function palier(c) {
  const { y } = A;
  const cz = (PORTE.de + PORTE.a) / 2;
  const cadre = { teinte: '#23262b', solide: false, arrondi: 0.008 };
  /** La moitié du cadre qu'on voit de ce côté : du dehors, l'appartement n'est pas toujours dessiné. */
  const dormant = (x, l) => {
    for (const z of [PORTE.de - 0.02, PORTE.a + 0.02]) c.boite('bois', x, y, z, l, PORTE.haut + 0.055, 0.08, cadre);
    c.boite('bois', x, y + PORTE.haut - 0.02, cz, l - 0.006, 0.08, PORTE.a - PORTE.de + 0.12, cadre);
  };
  dormant(PORTE.x + 0.0175, 0.125);
  c.dans('centre', 0.6);
  dormant(PORTE.x + 0.155, 0.15);
  // La sonnette
  const [sx, sy, sz] = [PORTE.x + 0.252, y + 1.24, PORTE.a + 0.24];
  c.boite('metal', sx, sy - 0.075, sz, 0.012, 0.15, 0.075, { teinte: '#c9a24e', solide: false, arrondi: 0.004 });
  c.boite('mat', sx + 0.008, sy - 0.052, sz, 0.008, 0.03, 0.03, { teinte: '#1c1d20', solide: false, arrondi: 0.003 });
  c.boite('mat', sx + 0.0065, sy + 0.012, sz, 0.004, 0.034, 0.056, { teinte: '#f4f0e4', solide: false });
  const { x0, x1, z0, z1 } = PALIER;
  c.boite('beton', (x0 + x1) / 2, y - 0.2, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, { teinte: '#d8d2c8' });
  c.boite('tissu', x0 + 0.62, y, cz, 0.62, 0.018, 0.9, { teinte: '#54483b', solide: false });
  // Marches
  const { haut, bas, marches } = ESCALIER;
  const giron = (bas - haut) / marches;
  const pas = y / marches;
  const ex = (ESCALIER.x0 + ESCALIER.x1) / 2;
  const el = ESCALIER.x1 - ESCALIER.x0;
  for (let i = 0; i < marches; i += 1) {
    const h = y - (i + 1) * pas;
    if (h < 0.01) continue;
    c.boite('beton', ex, Math.max(0, h - 0.24), haut + giron * (i + 0.5), el, Math.min(h, 0.24), giron + 0.02, { teinte: '#cfc8bd' });
    c.mur(ex, 0, haut + giron * (i + 0.5), el, h, giron + 0.02);
  }
  // Garde-corps
  const fer = { teinte: '#23262b', solide: false };
  const rampe = (ax, az, bx, bz, ya, yb) => {
    const long = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(long / 0.16));
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      c.boite('metalSombre', ax + (bx - ax) * t, ya + (yb - ya) * t, az + (bz - az) * t, 0.018, 1, 0.018, fer);
    }
    const pente = Math.atan2(yb - ya, long);
    const cap = Math.atan2(bx - ax, bz - az);
    for (const dy of [0.06, 1.0]) {
      c.boite('metalSombre', (ax + bx) / 2, (ya + yb) / 2 + dy - 0.02, (az + bz) / 2, 0.045, 0.04, Math.hypot(long, yb - ya), { ...fer, ry: cap, rx: -pente });
    }
  };
  rampe(x0 + 0.05, z1 - 0.03, ESCALIER.x0, z1 - 0.03, y, y);
  c.mur((x0 + ESCALIER.x0) / 2, y, z1 - 0.03, ESCALIER.x0 - x0, 1.1, 0.06);
  rampe(x1 - 0.03, z0 + 0.03, x1 - 0.03, haut, y, y);
  c.mur(x1 - 0.03, y, (z0 + haut) / 2, 0.06, 1.1, haut - z0);
  rampe(x0 + 0.05, z0 + 0.03, x1 - 0.03, z0 + 0.03, y, y);
  c.mur((x0 + x1) / 2, y, z0 + 0.03, x1 - x0, 1.1, 0.06);
  rampe(x1 - 0.03, haut, x1 - 0.03, bas, y, 0);
  rampe(ESCALIER.x0 + 0.03, haut, ESCALIER.x0 + 0.03, bas, y, 0);
  for (let i = 0; i < marches; i += 1) {
    const h = y - (i + 1) * pas;
    for (const x of [x1 - 0.03, ESCALIER.x0 + 0.03]) c.mur(x, h, haut + giron * (i + 0.5), 0.06, 1.2, giron);
  }
}

export function construireAppartement(c) {
  c.dans('appart', 0.24);
  murs(c);
  fenetre(c);
  coinBureau(c);
  etabli(c);
  lit(c);
  cuisine(c);
  salon(c);
  decorations(c);
  palier(c);
}

export { FENETRE as FENETRE_APPART };
