import { Group } from '../../lib/three.js';
import { ACIER, atelier, coupe, CUIVRE, finir, plaque } from './atelier.js';
import { ventilateur } from './ventilateurs.js';

/** Refroidisseurs du processeur. Base contre le capot, en z = 0, le reste vient vers le joueur (+z). */

const DEMI = Math.PI / 2;

/** Semelle de cuivre, bloc et barre de fixation avec ses vis à ressort. */
function base(c, teinte, metal) {
  c.bloc('brosse', 0, -0.02, 0.0016, 0.04, 0.04, 0.0032, CUIVRE, 0.0004);
  c.bloc('brosse', 0, -0.0225, 0.0072, 0.046, 0.045, 0.0082, teinte, 0.0012);
  for (let i = 0; i < 6; i += 1) c.grain('mat', -0.0155 + i * 0.0062, 0, 0.01142, 0.0018, 0.034, 0.0003, '#0d0f11');
  c.forme('brosse', plaque([[-0.0085, -0.046], [0.0085, -0.046], [0.0115, -0.024], [0.0115, 0.024], [0.0085, 0.046], [-0.0085, 0.046], [-0.0115, 0.024], [-0.0115, -0.024]], 0.0022, { biseau: 0.0005 }), 0, 0, 0.0115, { teinte: metal });
  for (const s of [-1, 1]) {
    c.rond('metal', 0, s * 0.0395, 0.0052, 'z', [[0.0034, 0], [0.0034, 0.0006], [0.0026, 0.0012], [0.0034, 0.0018], [0.0026, 0.0024], [0.0034, 0.003], [0.0026, 0.0036], [0.0034, 0.0042], [0.0026, 0.0048], [0.0034, 0.0054], [0.0034, 0.0062]], '#aeb5ba', 12);
    c.vis(0, s * 0.0395, 0.0137, 'z', 0.0036, ACIER, { segments: 12 });
  }
}

/** Tour d'ailettes empilées vers +z, traversée par des caloducs. */
function tour(c, x, { large = 0.046, haut = 0.118, n = 38, ailette = '#c9cfd3', tube = CUIVRE, tubes = 4, z0 = 0.036, z1 = 0.124 }) {
  const [a, b] = [large / 2, haut / 2];
  // Bord en vagues côté ventilateur : le bruit de l'air baisse, la silhouette y gagne.
  const cote = (s) => {
    const points = [];
    for (let i = 0; i <= 10; i += 1) points.push([s * (a - (i % 2 ? 0.0034 : 0)), s * (-b + 0.004 + (i / 10) * (haut - 0.008))]);
    return points;
  };
  const feuille = plaque([[-a + 0.004, -b], [a - 0.004, -b], ...cote(1), [a - 0.004, b], [-a + 0.004, b], ...cote(-1)], 0.00045, { biseau: 0 });
  for (let i = 0; i < n; i += 1) c.forme('metal', feuille, x, 0, z0 + (i * (z1 - z0)) / (n - 1), { teinte: ailette });
  // Agrafes qui tiennent les ailettes entre elles
  for (const y of [-b * 0.62, b * 0.62]) for (const s of [-1, 1]) c.grain('metal', x + s * (a - 0.0085), y, (z0 + z1) / 2, 0.0008, 0.005, z1 - z0, ailette);
  for (let i = 0; i < tubes; i += 1) {
    const y = ((i + 0.5) / tubes - 0.5) * haut * 0.78;
    const yb = ((i + 0.5) / tubes - 0.5) * 0.034;
    const sens = x === 0 ? (i % 2 ? 1 : -1) : Math.sign(x);
    const xt = x + (x === 0 ? sens * large * 0.2 : 0);
    c.cable('metal', [[-sens * 0.014, yb, 0.0072], [sens * 0.012, yb, 0.0072], [xt * 0.62 + sens * 0.012, yb + (y - yb) * 0.35, 0.0125], [xt, y * 0.94, 0.0265], [xt, y, 0.04], [xt, y, z1 + 0.001]], 0.0031, tube, { segments: 22, cotes: 8 });
    c.rond('metal', xt, y, z1, 'z', [[0.0031, 0], [0.0031, 0.0056], [0.0021, 0.0076], [0.0009, 0.0084], [0, 0.0084]], tube, 10);
  }
}

/** Fil d'acier qui tient le ventilateur contre la tour. */
function clip(c, x, sens) {
  for (const s of [-1, 1]) c.cable('metal', [[x, s * 0.052, 0.03], [x - sens * 0.02, s * 0.0588, 0.034], [x - sens * 0.0215, s * 0.0594, 0.077], [x - sens * 0.02, s * 0.0588, 0.12], [x, s * 0.052, 0.124]], 0.0008, '#d2d7da', { segments: 18, cotes: 5 });
}

function chapeau(c, x, large, haut, z, teinte, gravure, { fond = 'brosse', filet = null } = {}) {
  const points = coupe(large + 0.002, haut + 0.002, 0.006, x);
  c.forme(fond, plaque(points, 0.0032, { biseau: 0.0008 }), 0, 0, z, { teinte });
  if (filet) c.forme('metal', plaque(coupe(large - 0.007, haut - 0.007, 0.0045, x), 0.0003, { biseau: 0, trous: [coupe(large - 0.0084, haut - 0.0084, 0.0041, x).reverse()] }), 0, 0, z + 0.0032, { teinte: filet });
  if (gravure) c.imprimer(gravure, { h: 0.0076 }, x + large * 0.33, 0, z + 0.0034, { rz: DEMI });
  c.fin(() => { for (const dx of [-1, 1]) for (const dy of [-1, 1]) c.vis(x + dx * (large / 2 - 0.006), dy * (haut / 2 - 0.0085), z + 0.0031, 'z', 0.002, '#cfd4d8', { segments: 8 }); });
}

function air(niveau) {
  const c = atelier();
  const duo = niveau === 1;
  const g = new Group();
  if (duo) {
    base(c, '#2a2e33', '#3a4047');
    for (const x of [-0.046, 0.022]) {
      tour(c, x, { large: 0.04, n: 34, ailette: '#8d959c', tube: '#5a6169', tubes: 5 });
      chapeau(c, x, 0.04, 0.118, 0.1248, '#2b2f35', x < 0 ? null : 'airduo', { filet: '#c98a5a' });
    }
    clip(c, 0.054, 1);
  } else {
    base(c, '#b9bfc4', ACIER);
    tour(c, 0, {});
    chapeau(c, 0, 0.046, 0.118, 0.1248, '#23272c', 'air', { fond: 'grain' });
    clip(c, 0.05, 1);
  }
  g.add(finir(c));
  const poser = (x) => {
    const v = ventilateur(0.12, { niveau: 0 });
    v.rotation.y = DEMI;
    v.position.set(x, 0, 0.078);
    g.add(v);
  };
  if (duo) [-0.012, 0.056].forEach(poser);
  else poser(0.0365);
  return g;
}

/** Position du radiateur par rapport au processeur : sous le toit du boîtier. */
const RADIATEUR = [0.102, 0.097, 0.112];

const EAU = {
  2: { bague: '#d3d8dc', lueur: '#5fe0ff', gaine: '#2c3036', socle: '#33383e', raccord: '#2b2f35', reservoir: '#1f2327', ailette: '#59626a', ventilo: 1 },
  3: { bague: '#d9ab58', lueur: '#ffb35c', gaine: '#1b1d20', socle: '#1f2226', raccord: '#c08c4e', reservoir: '#15171a', ailette: '#8a6a44', ventilo: 3 },
};

function eau(niveau) {
  const s = EAU[niveau];
  const c = atelier();
  // Pompe : semelle, corps cylindrique cranté, bague, écran sous verre
  c.bloc('brosse', 0, -0.022, 0.0018, 0.044, 0.044, 0.0036, CUIVRE, 0.0004);
  c.forme('brosse', plaque(coupe(0.074, 0.074, 0.02), 0.0024, { biseau: 0.0005, trous: [[0, 0, 0.0265]] }), 0, 0, 0.0034, { teinte: s.socle });
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    c.rond('metal', dx * 0.0262, dy * 0.0262, 0.0056, 'z', [[0.004, 0], [0.004, 0.0068], [0.0032, 0.0078], [0, 0.0078]], ACIER, 14);
    c.vis(dx * 0.0262, dy * 0.0262, 0.0132, 'z', 0.0024, '#e2e6e8', { segments: 9 });
  }
  c.rond('grain', 0, 0, 0.0036, 'z', [[0.0318, 0], [0.0325, 0.0012], [0.0325, 0.0215], [0.0312, 0.0232], [0.0312, 0.0262]], '#1d2024', 48);
  c.fin(() => { for (let i = 0; i < 40; i += 1) { const a = (i / 40) * Math.PI * 2; c.grain('mat', Math.cos(a) * 0.0326, Math.sin(a) * 0.0326, 0.0148, 0.0012, 0.0014, 0.0145, '#0d0f11', { rz: a }); } });
  c.rond('brosse', 0, 0, 0.0288, 'z', [[0.0316, 0], [0.0326, 0.0009], [0.0326, 0.0042], [0.0316, 0.0052], [0.0292, 0.0052], [0.0286, 0.0044]], s.bague, 48);
  c.rond('lumineux', 0, 0, 0.0328, 'z', [[0.0286, 0], [0.0286, 0.0004], [0.0268, 0.0004], [0.0268, 0]], s.lueur, 48);
  c.imprimer(`jauge-${niveau}`, { h: 0.0536 }, 0, 0, 0.0329, { neon: true });
  // Raccords pivotants et tuyaux gainés jusqu'au radiateur
  const [rx, ry, rz] = RADIATEUR;
  [[-0.0105, rx - 0.186, -0.018], [0.0105, rx - 0.186, 0.018]].forEach(([dx, x2, dz], i) => {
    c.rond('metal', dx, 0.031, 0.0165, 'y', [[0.0074, 0], [0.0074, 0.005], [0.0066, 0.0058], [0.0066, 0.0092]], s.raccord, 14);
    c.cable('tresse', [[dx, 0.038, 0.0165], [dx, 0.052, 0.0195], [dx - 0.012 + i * 0.006, 0.0655, 0.036], [dx - 0.034, 0.0705, 0.064], [x2 + 0.034, 0.072, rz + dz * 0.6], [x2 + 0.0145, ry - 0.0105, rz + dz], [x2 + 0.0165, ry - 0.0085, rz + dz]], 0.0062, s.gaine, { segments: 40, cotes: 10, trame: 0.006 });
    c.rond('metal', x2 + 0.0125, ry - 0.0145, rz + dz, 'y', [[0.0072, -0.004], [0.0076, 0], [0.0076, 0.006]], s.raccord, 12);
  });
  // Radiateur de 36 cm couché sous le toit : réservoirs, tubes plats, ailettes serrées
  const L = 0.394;
  for (const cote of [-1, 1]) c.forme('grain', plaque(coupe(0.027, 0.12, 0.005), 0.018, { biseau: 0.0012 }), rx + cote * (L / 2 - 0.009) - 0.009, ry, rz, { ry: DEMI, rz: DEMI, teinte: s.reservoir });
  for (const cote of [-1, 1]) c.bloc('grain', rx, ry - 0.0135, rz + cote * 0.0585, L - 0.034, 0.027, 0.003, s.reservoir, 0.0008);
  c.lames('metal', 'z', rz - 0.049, rz + 0.049, 13, [rx, ry, 0], [L - 0.034, 0.021, 0.0019], '#3a4047');
  c.lames('metal', 'x', rx - L / 2 + 0.02, rx + L / 2 - 0.02, 118, [0, ry, rz], [0.0004, 0.0205, 0.112], s.ailette);
  const g = finir(c);
  for (let i = 0; i < 3; i += 1) {
    const v = ventilateur(0.12, { niveau: s.ventilo, couleur: s.lueur, sens: i % 2 ? -1 : 1 });
    v.rotation.x = DEMI;
    v.position.set(rx - 0.121 + i * 0.121, ry - 0.0266, rz);
    g.add(v);
  }
  return g;
}

export const ventirad = (niveau) => (niveau >= 2 ? eau(niveau) : air(niveau));
