import { PlaneGeometry } from '../../lib/three.js';
import { ACIER, atelier, barreRGB, coupe, finir, OR, plaque } from './atelier.js';
import { GX } from './cartes.js';
import { CM } from './mere.js';
import { carre, ventilateur } from './ventilateurs.js';

/**
 * Boîtiers. Origine au centre du dessous. Côté vitré vers +z, dos vers -x, façade vers +x.
 * L'intérieur est complet : plateau de carte mère, passe-câbles, caches d'extension, cache d'alimentation, câblage.
 */

const DEMI = Math.PI / 2;
export const BOITIER = { l: 0.46, h: 0.475, p: 0.225 };
const { l: L, h: H, p: P } = BOITIER;
const PIED = 0.012;
const T = 0.0022;
/** Face avant du plateau sur lequel se visse la carte mère. */
const PLATEAU = -0.1;
const CACHE = 0.1145;

export const STYLE_BOITIER = [
  { coque: '#24272c', interieur: '#2d3137', facade: '#2a2e33', second: '#3b4148', liseres: '#6a727a', cable: ['#1b1d21', '#24272c'], gaine: '#1b1d21' },
  { coque: '#1b1e22', interieur: '#262a2f', facade: '#1f2327', second: '#343a41', liseres: '#98a2ab', lueur: '#7d6bff', halo: 1.1, cable: ['#1b1d21', '#5b4fd0'], gaine: '#1b1d21' },
  { coque: '#eceeef', interieur: '#dfe3e5', facade: '#f4f5f6', second: '#c6ccd0', liseres: '#aab2b9', lueur: '#5fe0ff', halo: 0.55, cable: ['#f1f3f4', '#b9c2c9'], gaine: '#e4e8ea' },
  { coque: '#15171a', interieur: '#1c1f23', facade: '#15171a', second: '#2b2f34', liseres: '#d9ab58', lueur: '#ffb35c', halo: 0.95, cable: ['#17191c', '#c08c4e'], gaine: '#17191c' },
];

/** Repères de montage, pour chaque type de pièce. Les sorties arrière touchent le dos. */
const MERE = { x: -0.1, y: 0.294, z: -0.092 };
export const SUPPORTS = {
  carteMere: MERE,
  processeur: { x: MERE.x + CM.socket[0], y: MERE.y + CM.socket[1], z: MERE.z + 0.0058 },
  ventirad: { x: MERE.x + CM.socket[0], y: MERE.y + CM.socket[1], z: MERE.z + 0.0102 },
  memoire: { x: MERE.x + CM.ram + 0.0196, y: MERE.y + CM.socket[1], z: MERE.z + 0.026 },
  carteGraphique: CM.pcie.map((y) => ({ x: -0.052, y: MERE.y + y - 0.021, z: -0.0175 })),
  alimentation: { x: -0.1475, y: 0.0625, z: -0.018 },
  ventilateurs: { x: 0.1995, y: 0.2755, z: -0.004 },
};

/** Passe-câbles du plateau : [x, y, largeur, hauteur]. */
const PASSAGES = [[0.045, 0.3975, 0.022, 0.066], [0.045, 0.3105, 0.022, 0.066], [0.045, 0.2235, 0.022, 0.066], [-0.178, 0.4585, 0.05, 0.0135], [-0.075, 0.4585, 0.05, 0.0135], [-0.13, 0.1275, 0.07, 0.0135], [-0.02, 0.1275, 0.07, 0.0135]];
/** Hauteur du milieu de chaque emplacement d'extension, du haut vers le bas. */
const EXTENSION = Array.from({ length: 7 }, (_, i) => MERE.y + CM.pcie[0] - 0.0072 - i * 0.02032);

const rect = (x0, x1, y0, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
/** Trois orientations de tôle : debout face au joueur, debout de profil, couchée. */
const face = (c, m, points, z, e, teinte, o) => c.forme(m, plaque(points, e, o), 0, 0, z, { teinte });
const profil = (c, m, points, x, e, teinte, o) => c.forme(m, plaque(points, e, o), x, 0, 0, { ry: -DEMI, teinte });
const couchee = (c, m, points, y, e, teinte, o) => c.forme(m, plaque(points, e, o), 0, y, 0, { rx: DEMI, teinte });

/** Cache d'un emplacement libre, avec sa vis moletée. */
function cacheExtension(c, y, teinte) {
  const trous = [];
  for (let i = 0; i < 9; i += 1) trous.push(rect(-0.0715 + i * 0.0148, -0.0615 + i * 0.0148, y - 0.0052, y + 0.0052));
  profil(c, 'grain', rect(-0.0945, 0.0635, y - 0.0088, y + 0.0088).reverse(), -L / 2 + 0.0032, 0.0011, teinte, { biseau: 0.0002, trous: trous.map((t) => t) });
  c.grain('grain', -L / 2 - 0.0012, y, 0.0668, 0.0092, 0.0172, 0.0012, teinte);
}

const visMoletee = (c, x, y, z, axe, teinte, r = 0.0042) => c.rond('metal', x, y, z, axe, [[r * 0.82, 0], [r, r * 0.16], [r, r * 1.1], [r * 0.86, r * 1.3], [r * 0.5, r * 1.3], [r * 0.42, r * 1.05], [0, r * 1.05]], teinte, 12);

function structure(c, niveau, s) {
  const x0 = -L / 2;
  /* Pieds : bague, corps, patin */
  for (const dx of [-0.185, 0.185]) {
    for (const dz of [-0.082, 0.082]) {
      c.rond('mat', dx, 0, dz, 'y', [[0.0105, 0], [0.0125, 0.0012], [0.0125, 0.003]], '#0e0f11', 22);
      c.rond('grain', dx, 0.003, dz, 'y', [[0.0135, 0], [0.0165, 0.0065], [0.0165, 0.0092]], niveau === 2 ? '#d3d8dc' : '#1b1d21', 22);
      c.rond('metal', dx, 0.0092, dz, 'y', [[0.0172, 0], [0.0172, 0.0026], [0.0158, 0.0034]], s.liseres, 26);
    }
  }
  /* Fond, avec son filtre à poussière */
  couchee(c, 'grain', coupe(L - 0.012, P, 0.002), PIED + T, T, s.coque, { biseau: 0.0005 });
  couchee(c, 'nid', coupe(0.15, 0.13, 0.004, -0.1475, 0), PIED - 0.0002, 0.0003, '#3a4047', { biseau: 0 });
  /* Panneau de droite, derrière le plateau, avec deux ouïes embouties */
  face(c, 'grain', rect(x0, L / 2 - 0.016, PIED, H).reverse(), -P / 2, T, s.coque, { biseau: 0.0005 });
  for (let i = 0; i < 7; i += 1) c.grain('mat', 0.135, 0.16 + i * 0.012, -P / 2 - 0.0002, 0.05, 0.0024, 0.0003, niveau === 2 ? '#aab1b7' : '#0c0d0f');

  /* Plateau de carte mère, percé pour les câbles */
  const trous = PASSAGES.map(([x, y, a, b]) => coupe(a, b, 0.0045, x, y).reverse());
  face(c, 'grain', rect(x0 + 0.002, 0.182, PIED, H - T).reverse(), PLATEAU - 0.0014, 0.0014, s.interieur, { biseau: 0.0003, trous });
  c.grain('mat', 0, 0.245, PLATEAU - 0.0062, L - 0.05, 0.44, 0.0003, niveau === 2 ? '#30353b' : '#060708');
  for (const [x, y, a, b] of PASSAGES) {
    // Membrane souple : un cadre et deux lèvres fendues
    face(c, 'mat', coupe(a + 0.006, b + 0.006, 0.006, x, y), PLATEAU - 0.0002, 0.0018, '#15171a', { biseau: 0.0006, trous: [coupe(a - 0.001, b - 0.001, 0.004, x, y).reverse()] });
    const debout = b > a;
    for (const k of [-1, 1]) c.grain('mat', x + (debout ? k * a * 0.26 : 0), y + (debout ? 0 : k * b * 0.26), PLATEAU - 0.0008, debout ? a * 0.5 : a, debout ? b : b * 0.5, 0.0008, '#1d2024');
    c.fin(() => { for (let k = -2; k <= 2; k += 1) c.grain('mat', x + (debout ? 0 : k * a * 0.17), y + (debout ? k * b * 0.17 : 0), PLATEAU - 0.0002, debout ? a * 0.9 : 0.0008, debout ? 0.0008 : b * 0.9, 0.0004, '#050506'); });
  }
  // Entretoises, attaches de câbles, embouti décoratif
  for (const dx of [-0.1155, 0.036, 0.1155]) for (const dy of [0.146, -0.008, -0.146]) c.rond('metal', MERE.x + dx, MERE.y + dy, PLATEAU, 'z', [[0.0032, 0], [0.0032, 0.0062], [0.0018, 0.0062], [0.0018, 0.004], [0, 0.004]], OR, 6);
  face(c, 'grain', coupe(0.082, 0.262, 0.01, 0.122, 0.3185), PLATEAU - 0.0002, 0.0022, s.interieur, { biseau: 0.001 });
  c.fin(() => {
    for (let i = 0; i < 6; i += 1) for (let j = 0; j < 3; j += 1) c.rond('mat', 0.096 + j * 0.026, 0.212 + i * 0.0425, PLATEAU + 0.0021, 'z', [[0.0021, 0], [0.0021, 0.0002], [0, 0.0002]], '#0b0c0e', 8);
    for (const y of [0.18, 0.262, 0.35, 0.438]) {
      c.grain('grain', 0.0725, y, PLATEAU + 0.0024, 0.0085, 0.0034, 0.0014, s.interieur);
      c.grain('mat', 0.0725, y, PLATEAU + 0.0016, 0.011, 0.0012, 0.003, '#15171a');
    }
  });

  /* Dos : sorties, ventilateur, extensions, alimentation, tout est découpé */
  const yv = 0.3655;
  const zv = 0.0185;
  const dos = rect(-P / 2, P / 2, PIED, H).reverse();
  profil(c, 'grain', dos, x0 + T, T, s.coque, {
    biseau: 0.0004,
    segments: 22,
    trous: [rect(-0.0935, -0.0572, 0.2815, 0.441), [zv, yv, 0.0565], rect(-0.0725, 0.0655, EXTENSION[6] - 0.0105, EXTENSION[0] + 0.0102), rect(-0.0905, 0.0545, 0.0205, 0.1045)],
  });
  profil(c, 'nid', carre(0.116, 0.05).map(([a, b]) => [a + zv, b + yv]), x0 + 0.0011, 0.0002, s.second, { biseau: 0 });
  for (let i = 0; i < 6; i += 1) c.grain('grain', x0 + 0.0011, (EXTENSION[i] + EXTENSION[i + 1]) / 2, -0.0035, 0.002, 0.0021, 0.14, s.coque);
  c.grain('grain', x0 - 0.0062, (EXTENSION[0] + EXTENSION[6]) / 2, 0.0732, 0.0125, 0.147, 0.0014, s.coque);
  for (const y of EXTENSION) visMoletee(c, x0 - 0.0062, y, 0.0739, 'z', ACIER, 0.0036);
  for (const dy of [-1, 1]) for (const dz of [-1, 1]) c.vis(x0, yv + dy * 0.0525, zv + dz * 0.0525, '-x', 0.003, '#8d959c', { segments: 9 });
  for (const y of [0.06, 0.24, 0.42]) visMoletee(c, x0, y, -P / 2 + 0.006, '-x', s.liseres);

  /* Toit : cadre et grille en nid d'abeille, bordés d'un filtre aimanté */
  couchee(c, 'grain', coupe(L, P, 0.003), H, T, s.coque, { biseau: 0.0006, trous: [coupe(0.342, 0.152, 0.008, -0.022, 0).reverse()] });
  couchee(c, 'nid', coupe(0.348, 0.158, 0.008, -0.022, 0), H - 0.0009, 0.0003, s.second, { biseau: 0 });
  couchee(c, 'mat', coupe(0.352, 0.162, 0.01, -0.022, 0), H + 0.0011, 0.0013, niveau === 2 ? '#d9dee1' : '#1c1f23', { biseau: 0.0004, trous: [coupe(0.336, 0.146, 0.007, -0.022, 0).reverse()] });

  /* Cache de l'alimentation : dessus ajouré, devant plié avec le logo */
  const aeration = [];
  for (let i = 0; i < 9; i += 1) {
    const x = -0.2 + i * 0.0132;
    aeration.push([[x, -0.05], [x + 0.016, 0.046], [x + 0.022, 0.046], [x + 0.006, -0.05]]);
  }
  couchee(c, 'grain', rect(x0 + T, 0.186, PLATEAU, 0.1065).reverse(), CACHE, 0.0015, s.interieur, { biseau: 0.0004, trous: [...aeration, rect(-0.045, 0.02, -0.092, -0.079), rect(0.052, 0.1, -0.092, -0.079)] });
  const devant = [[-0.0605, PIED + T], [-0.0605, 0.088], [-0.046, CACHE - 0.001], [0.186, CACHE - 0.001], [0.186, PIED + T]];
  face(c, 'grain', devant, 0.105, 0.0015, s.interieur, { biseau: 0.0004 });
  c.grain('grain', -0.144, CACHE - 0.0055, 0.1058, 0.168, 0.009, 0.0015, s.interieur);
  c.imprimer(`cube-${niveau}`, { h: 0.0155 }, 0.095, 0.0605, 0.1068);
  for (let i = 0; i < 5; i += 1) c.grain('mat', -0.036 + i * 0.0052, 0.0605 + i * 0.0, 0.1066, 0.0016, 0.062, 0.0002, niveau === 2 ? '#8b939a' : '#0b0c0e', { rz: -0.26 });
  // SSD vissé sur le cache
  c.bloc('metal', 0.112, CACHE, 0.024, 0.1, 0.0068, 0.0695, '#2b2f35', 0.0009);
  c.imprimer('ssd', { l: 0.092 }, 0.112, CACHE + 0.0069, 0.024, { rx: -DEMI });
  c.bloc('plastique', 0.0605, CACHE + 0.0008, 0.012, 0.0045, 0.0046, 0.034, '#0e0f11', 0.0005);

  /* Cadre du côté vitré : quatre barres et leurs plots */
  const z = P / 2;
  c.bloc('grain', 0, H - 0.0105, z - 0.0035, L, 0.0083, 0.007, s.coque, 0.001);
  c.bloc('grain', 0, PIED + T, z - 0.0035, L, 0.0062, 0.007, s.coque, 0.001);
  c.bloc('grain', x0 + 0.0045, PIED, z - 0.0035, 0.009, H - PIED - 0.001, 0.007, s.coque, 0.001);
  c.bloc('grain', L / 2 - 0.0205, PIED, z - 0.0035, 0.008, H - PIED - 0.001, 0.007, s.coque, 0.001);
  for (const x of [-0.2135, 0.2]) for (const y of [0.034, H - 0.03]) c.rond('metal', x, y, z - 0.003, 'z', [[0.0046, 0], [0.0046, 0.0024], [0.0036, 0.003], [0.0026, 0.003], [0.0026, 0.0012], [0, 0.0012]], s.liseres, 16);

  /* Berceau des ventilateurs de façade */
  const { y: yf, z: zf } = SUPPORTS.ventilateurs;
  profil(c, 'grain', rect(PLATEAU, z - 0.007, PIED + T, H - T).reverse(), 0.2148, 0.0014, s.interieur, { biseau: 0.0003, segments: 20, trous: [-1, 0, 1].map((k) => [zf, yf + k * 0.123, 0.0575]) });
  c.fin(() => { for (const k of [-1, 0, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) c.vis(0.2149, yf + k * 0.123 + dy * 0.0525, zf + dz * 0.0525, 'x', 0.0026, '#8d959c', { segments: 8 }); });
}

/** Bandeau du dessus : bouton, prises USB et casque. */
function bandeau(c, niveau, s) {
  const x = L / 2 - 0.0315;
  couchee(c, 'grain', coupe(0.03, 0.168, 0.006, x, 0), H + 0.0018, 0.002, niveau === 2 ? '#d9dee1' : '#15171a', { biseau: 0.0006 });
  const y = H + 0.0018;
  c.rond('metal', x, y, 0.058, 'y', [[0.0102, 0], [0.0102, 0.0008], [0.0092, 0.0016], [0.0084, 0.0016], [0.0082, 0.0008]], s.liseres, 30);
  c.rond('lumineux', x, y, 0.058, 'y', [[0.0082, 0.0006], [0.0076, 0.0012], [0.007, 0.0006]], s.lueur ?? '#eaf2f7', 30);
  c.rond('brosse', x, y, 0.058, 'y', [[0.007, 0], [0.007, 0.0015], [0.0064, 0.0021], [0, 0.0019]], ACIER, 26);
  c.rond('plastique', x, y, 0.0375, 'y', [[0.0036, 0], [0.0036, 0.0009], [0, 0.0012]], s.second, 16);
  for (const z of [0.0185, -0.0015]) {
    for (const k of [-1, 1]) {
      c.grain('metal', x + k * 0.0035, y + 0.0003, z, 0.0006, 0.001, 0.0146, '#cfd4d8');
      c.grain('metal', x, y + 0.0003, z + k * 0.0071, 0.0066, 0.001, 0.0006, '#cfd4d8');
    }
    c.grain('mat', x, y + 0.0001, z, 0.0064, 0.0002, 0.0136, '#050506');
    c.grain('plastique', x + 0.0012, y + 0.0004, z, 0.0024, 0.0005, 0.0122, '#2f6fd0');
  }
  couchee(c, 'metal', coupe(0.0044, 0.0104, 0.0018, x, -0.0205), y + 0.0006, 0.0007, '#cfd4d8', { biseau: 0.0001, trous: [coupe(0.003, 0.009, 0.0012, x, -0.0205).reverse()] });
  c.grain('mat', x, y + 0.0002, -0.0205, 0.003, 0.0002, 0.009, '#050506');
  for (const z of [-0.0385, -0.0525]) c.rond('metal', x, y, z, 'y', [[0.0036, 0], [0.0036, 0.0008], [0.0022, 0.0008], [0.002, 0.0001], [0, 0.0001]], '#cfd4d8', 18);
}

/** Façades : chacune sa forme. */
function facade(c, niveau, s) {
  const x = L / 2;
  const z = P / 2;
  if (niveau === 0) {
    // Panneau lisse, ouvert d'un côté par des lames inclinées
    profil(c, 'grain', coupe(P, H - PIED, 0.008, 0, (H + PIED) / 2), x, 0.0148, s.facade, { biseau: 0.0022, trous: [rect(-0.082, 0.026, 0.052, 0.445)] });
    c.grain('nid', x - 0.0095, 0.2485, -0.028, 0.0003, 0.394, 0.109, '#30353b');
    for (let i = 0; i < 17; i += 1) c.bloc('grain', x - 0.0045, 0.0585 + i * 0.0232, -0.028, 0.0062, 0.0088, 0.1085, s.second, 0.0012, { rz: 0.62 });
    c.grain('metal', x + 0.0001, 0.2485, 0.0345, 0.0004, 0.33, 0.0012, s.liseres);
    c.imprimer('cube-0', { h: 0.0115 }, x + 0.0002, 0.0315, 0.0, { ry: DEMI });
  } else if (niveau === 1) {
    // Grille en nid d'abeille dans un cadre à pans coupés, tendue par deux traverses
    const cadre = coupe(P, H - PIED, 0.012, 0, (H + PIED) / 2);
    const trou = [[-0.088, 0.05], [-0.088, 0.418], [-0.066, 0.445], [0.066, 0.445], [0.088, 0.418], [0.088, 0.05], [0.066, 0.034], [-0.066, 0.034]];
    profil(c, 'grain', cadre, x, 0.0148, s.facade, { biseau: 0.0026, trous: [trou] });
    c.forme('nid', plaque([...trou].reverse(), 0.0003, { biseau: 0 }), x - 0.0052, 0, 0, { ry: -DEMI, teinte: '#4a5159' });
    for (const k of [-1, 1]) {
      profil(c, 'brosse', [[k * 0.088, 0.33], [k * 0.088, 0.352], [k * 0.012, 0.262], [k * 0.012, 0.24]], x - 0.0006, 0.0042, s.second, { biseau: 0.0008 });
      profil(c, 'brosse', [[k * 0.088, 0.15], [k * 0.088, 0.172], [k * 0.012, 0.262], [k * 0.012, 0.24]], x - 0.0006, 0.0042, s.second, { biseau: 0.0008 });
      c.forme('lumineux', barreRGB(0.0009, 0.36, 0.0022, 'y', 0.62, 0.95), x - 0.0002, 0.234, k * 0.0955, { couleurs: true });
    }
    c.imprimer('cube-1', { h: 0.0108 }, x + 0.0002, 0.0238, 0, { ry: DEMI });
  } else if (niveau === 3) {
    // Lames de noyer debout devant la grille, dans un cadre d'acier noir, soulignées de laiton
    profil(c, 'grain', coupe(P, H - PIED, 0.01, 0, (H + PIED) / 2), x - 0.004, 0.0108, s.facade, { biseau: 0.0022, trous: [rect(-0.0985, 0.0985, 0.062, 0.456)] });
    c.grain('nid', x - 0.0125, 0.259, 0, 0.0003, 0.394, 0.197, '#33383e');
    const n = 11;
    for (let i = 0; i < n; i += 1) {
      const zc = -0.0885 + i * 0.0177;
      c.bloc('bois', x - 0.0052, 0.064, zc, 0.0146, 0.39, 0.0104, i % 3 === 1 ? '#8b5c3a' : i % 3 ? '#7a4f31' : '#946643', 0.0022);
    }
    for (const y of [0.0605, 0.4575]) c.grain('brosse', x - 0.0034, y, 0, 0.0012, 0.0016, 0.196, s.liseres);
    c.grain('lumineux', x - 0.0088, 0.0595, 0, 0.0008, 0.0014, 0.19, s.lueur);
    c.imprimer('cube-3', { h: 0.0118 }, x - 0.0036, 0.0365, 0, { ry: DEMI });
  } else {
    // Panneau blanc plissé : l'air passe entre les plis, la lumière aussi
    profil(c, 'grain', coupe(P, H - PIED, 0.014, 0, (H + PIED) / 2), x - 0.0052, 0.0096, s.facade, { biseau: 0.002, trous: [rect(-0.09, 0.09, 0.054, 0.45)] });
    c.grain('nid', x - 0.0125, 0.252, 0, 0.0003, 0.396, 0.182, '#8f989f');
    const n = 9;
    for (let i = 0; i < n; i += 1) {
      const zc = -0.08 + i * 0.02;
      const pli = [[zc - 0.0088, -0.0052], [zc + 0.0025, 0.0056], [zc + 0.0056, 0.0056], [zc + 0.0088, -0.0052], [zc + 0.0062, -0.0052], [zc + 0.0036, 0.0036], [zc + 0.0034, 0.0036], [zc - 0.0056, -0.0052]];
      const haut = 0.4;
      // Le pli est dessiné vu de dessus (z, x) puis étiré en hauteur.
      c.forme('grain', plaque(pli.map(([a, b]) => [b + x - 0.0058, a]), haut, { biseau: 0.0005 }), 0, 0.452, 0, { rx: DEMI, teinte: s.facade });
      if (i < n - 1) c.grain('lumineux', x - 0.0088, 0.252, zc + 0.01, 0.0006, 0.386, 0.0011, s.lueur);
    }
    c.grain('brosse', x - 0.0049, 0.0445, 0, 0.0012, 0.0014, 0.18, s.liseres);
    c.imprimer('cube-2', { h: 0.0118 }, x - 0.0048, 0.0285, 0, { ry: DEMI });
  }
}

/** « monte » : sans caches d'extension ; ils sont posés avec les câbles, selon les cartes présentes. */
export function boitier(niveau, monte = false) {
  const s = STYLE_BOITIER[niveau];
  const c = atelier();
  structure(c, niveau, s);
  bandeau(c, niveau, s);
  facade(c, niveau, s);
  if (!monte) for (const y of EXTENSION) cacheExtension(c, y, s.second);
  const g = finir(c);
  // Un ventilateur d'extraction est fourni avec chaque boîtier.
  const v = ventilateur(0.12, { niveau: niveau >= 2 ? niveau : 0, couleur: niveau >= 2 ? s.lueur : null, sens: -1 });
  v.rotation.y = DEMI;
  v.position.set(-L / 2 + 0.0155, 0.3655, 0.0185);
  g.add(v);
  return g;
}

/* Câblage intérieur : seulement entre les pièces déjà posées. */

/** Nappe de fils parallèles. points : trajet du milieu. sens : direction dans laquelle les fils s'alignent. */
function nappe(c, points, sens, n, pas, r, teintes, segments = 16) {
  for (let i = 0; i < n; i += 1) {
    const d = (i - (n - 1) / 2) * pas;
    c.cable('grain', points.map((p, k) => p.map((v, a) => v + sens[a] * d * (k === points.length - 1 ? 0.72 : 1))), r, teintes[i % teintes.length], { segments, cotes: 5 });
  }
}

function cablageDe({ pieces, gpu }) {
  const s = STYLE_BOITIER[pieces.boitier];
  const c = atelier();
  const [clair, sombre] = s.cable;
  const pose = (v) => v !== null && v !== undefined;
  // Caches des emplacements que les cartes n'occupent pas
  const pris = new Set();
  gpu.forEach((niveau, i) => {
    const premier = i === 0 ? 0 : Math.round((CM.pcie[0] - CM.pcie[i]) / 0.02032);
    const larges = Math.ceil((GX[niveau]?.e ?? 0.04) / 0.02032);
    for (let k = 0; k < larges; k += 1) pris.add(premier + k);
  });
  EXTENSION.forEach((y, i) => { if (!pris.has(i)) cacheExtension(c, y, s.second); });

  if (pose(pieces.alimentation) && pose(pieces.carteMere)) {
    // Gros connecteur de la carte mère : deux rangs de douze fils, tenus par un peigne
    const [x, y, z] = [MERE.x + 0.1155, MERE.y + 0.0305, MERE.z + 0.0128];
    c.bloc('plastique', x, y - 0.0262, z + 0.0058, 0.0092, 0.0524, 0.0116, pieces.boitier === 2 ? '#eef0f1' : '#17191c', 0.0007);
    for (const k of [0, 1]) {
      const dx = (k - 0.5) * 0.0042;
      nappe(c, [[x + dx, y, z + 0.0112], [x + dx, y, z + 0.0225 + k * -0.003], [x + 0.0085 + dx * 0.4, y, z + 0.0305 - k * 0.0045], [0.0425 - k * 0.0045, y - 0.004, z + 0.016 - k * 0.003], [0.0455 - k * 0.003, y - 0.0085, PLATEAU - 0.004]], [0, 1, 0], 12, 0.0042, 0.00185, k ? [clair] : [clair, clair, sombre]);
    }
    for (const [px, pz] of [[x + 0.0022, 0.0262], [x + 0.0185, 0.0262]]) c.bloc('plastique', px, y - 0.0265, z + pz, 0.0022, 0.053, 0.0072, '#d9dde0', 0.0005);
    // Alimentation du processeur, en haut à gauche
    const xc = MERE.x - 0.0795;
    const yc = MERE.y + 0.1445;
    c.bloc('plastique', xc, yc - 0.0046, z + 0.0058, 0.0176, 0.0092, 0.0116, pieces.boitier === 2 ? '#eef0f1' : '#17191c', 0.0006);
    for (const k of [0, 1]) nappe(c, [[xc, yc + (k - 0.5) * 0.0042, z + 0.0112], [xc, yc + (k - 0.5) * 0.0042, z + 0.019], [xc + 0.001, yc + 0.0085, z + 0.0225 - k * 0.0035], [xc + 0.0015, yc + 0.0195, z + 0.009 - k * 0.0025], [xc + 0.0015, 0.4585, PLATEAU - 0.004]], [1, 0, 0], 4, 0.0042, 0.00185, k ? [clair] : [clair, sombre], 14);
  }
  if (pose(pieces.alimentation)) {
    // Alimentation des cartes graphiques : la nappe sort du passe-câbles et plonge vers la carte
    gpu.forEach((niveau, i) => {
      const g = GX[niveau];
      // La plus petite carte n'a pas de prise : le connecteur de la carte mère lui suffit.
      const [n, prises] = g ? [g.broches[0], g.broches[2]] : [4, 1];
      const { l, p } = g ?? { l: 0.27, p: 0.115 };
      const y = MERE.y + CM.pcie[i] - 0.012;
      const z = p - 0.0795;
      for (let k = 0; k < prises; k += 1) {
        const x = -0.226 + l / 2 + l * 0.27 + k * (n * 0.0038 + 0.0032);
        c.bloc('plastique', x, y - 0.0043, z + 0.0052, n * 0.0038 + 0.0012, 0.0086, 0.0112, pieces.boitier === 2 ? '#eef0f1' : '#17191c', 0.0006);
        const but = Math.max(0.0455, x + 0.02);
        for (const r of [0, 1]) {
          const dy = (r - 0.5) * 0.0038;
          nappe(c, [[x, y + dy, z + 0.0098], [x, y + dy, z + 0.0195], [x + 0.006, y - 0.008 + dy, z + 0.0265 - r * 0.0035], [but + 0.004, y - 0.0325 + dy, z * 0.55], [but, y - 0.0385 + dy * 0.5, z * 0.1 - 0.03], [0.046, 0.2235 - i * 0.012, PLATEAU - 0.004]], [0.92, 0, 0.39], n, 0.0038, 0.0017, r ? [clair] : [clair, sombre], 22);
        }
        c.bloc('plastique', x + 0.0012, y - 0.0068, z + 0.0212, n * 0.0038 + 0.0022, 0.0106, 0.0022, '#d9dde0', 0.0004);
      }
    });
    // SSD : données et courant
    c.cable('grain', [[0.0585, CACHE + 0.0032, 0.005], [0.042, CACHE + 0.0035, 0.004], [0.035, CACHE + 0.0035, -0.03], [0.062, CACHE + 0.002, -0.07], [0.072, CACHE - 0.012, -0.0855]], 0.0028, s.gaine, { segments: 20, cotes: 6 });
  }
  if (pose(pieces.carteMere)) {
    // Câbles de façade : une nappe plate et quelques fils fins le long du bas
    const [x, y, z] = [MERE.x + 0.1125, MERE.y - 0.033, MERE.z + 0.0135];
    c.bloc('plastique', x, y - 0.0044, z + 0.004, 0.0165, 0.0088, 0.0085, '#17191c', 0.0006);
    c.cable('grain', [[x, y, z + 0.0075], [x + 0.001, y, z + 0.0145], [x + 0.0125, y - 0.002, z + 0.0185], [0.0435, y - 0.014, z + 0.007], [0.0455, 0.2135, PLATEAU - 0.004]], 0.0036, s.gaine, { segments: 18, cotes: 7 });
    c.fin(() => {
      for (let i = 0; i < 4; i += 1) {
        const x1 = MERE.x + 0.087 + i * 0.0026;
        c.cable('grain', [[x1, MERE.y - 0.1465, MERE.z + 0.0085], [x1, MERE.y - 0.148, MERE.z + 0.013], [x1 - 0.004, MERE.y - 0.158, MERE.z + 0.011], [x1 - 0.012 - i * 0.004, 0.1275, PLATEAU - 0.004]], 0.0008, ['#c4392c', '#17191c', '#e6e9ea', '#2f6fd0'][i], { segments: 12, cotes: 4 });
      }
    });
  }
  return finir(c);
}

const reserve = new Map();

/** Câbles et caches d'une machine, selon ce qui est déjà monté. */
export function cablesInternes(m) {
  const { boitier: b, alimentation = null, carteMere = null } = m.pieces;
  const cle = [b, alimentation === null ? '-' : 'a', carteMere === null ? '-' : 'c', ...m.gpu].join('/');
  if (!reserve.has(cle)) reserve.set(cle, cablageDe(m));
  return reserve.get(cle).clone(true);
}

/** Vitre latérale et lumière intérieure, posées quand la machine tourne. */
export function vitreBoitier(niveau) {
  const s = STYLE_BOITIER[niveau];
  const c = atelier();
  const z = P / 2;
  c.boite('verreFume', 0, PIED + 0.002, z + 0.0018, L - 0.004, H - PIED - 0.004, 0.0032, { solide: false, teinte: '#ffffff' });
  for (const x of [-0.2135, 0.2]) for (const y of [0.034, H - 0.03]) c.rond('metal', x, y, z + 0.0034, 'z', [[0.0066, 0], [0.0066, 0.0032], [0.0058, 0.0042], [0.0046, 0.0042], [0.0042, 0.0034], [0, 0.0034]], s.liseres, 20);
  const teinte = s.lueur ?? '#dfe9ff';
  // Sur un intérieur blanc, la même lumière paraît deux fois plus forte.
  const force = s.halo ?? 0.12;
  c.boite('lumineux', -0.01, H - 0.0128, z - 0.0125, L - 0.07, 0.002, 0.0036, { solide: false, teinte, force: 1.6 });
  if (s.lueur) c.boite('lumineux', 0.045, CACHE + 0.0002, 0.1035, 0.27, 0.0014, 0.0022, { solide: false, teinte, force: 1.6 });
  c.forme('halo', new PlaneGeometry(0.44, 0.42), 0.0, 0.3, PLATEAU + 0.0026, { uvMonde: false, teinte, force: 0.75 * force });
  c.forme('halo', new PlaneGeometry(0.44, 0.24), 0.0, CACHE + 0.0008, 0.0, { rx: -DEMI, uvMonde: false, teinte, force: 0.8 * force });
  c.forme('halo', new PlaneGeometry(0.44, 0.26), 0.0, 0.34, 0.045, { uvMonde: false, teinte, force: 0.22 * force });
  return finir(c);
}
