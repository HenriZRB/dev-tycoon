import { TOUR } from '../plan.js';
import { ACIER, atelier, coupe, CUIVRE, finir, NOIR, plaque } from './atelier.js';
import { STYLE_TOUR } from './imprimes-tours.js';
import { rotor } from './ventilateurs.js';

/** Tours de data center. Origine au centre du dessous, face avant vers +z. */

const DEMI = Math.PI / 2;
const { l, h, p } = TOUR;
/** Largeur d'un montant. */
const M = 0.055;
const X = l / 2;
const Z = p / 2;

/** Hauteur du bas de chaque palette dans la tour. */
export const etage = (i) => 0.13 + i * 0.475;

const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const VENTILOS = Array.from({ length: 6 }, (_, i) => -0.4765 + i * 0.1235);
/** Bandeau du haut : bas, milieu, haut. */
const BANDEAU = [2.041, 2.147, 2.253];

function montants(c, s) {
  const [y0, y1] = [0.05, h - 0.042];
  for (const sx of [-1, 1]) {
    // Devant : profilé à gorge, où court un filet de lumière
    const forme = [[0, 0.01], [0.01, 0], [0.0155, 0], [0.0155, 0.0052], [0.0245, 0.0052], [0.0245, 0], [M, 0], [M, M], [0, M]];
    c.tirer('grain', 'y', forme.map(([u, v]) => [sx * (X - u), Z - v]), y0, y1, s.cadre, { biseau: 0.0007 });
    c.grain('lumineux', sx * (X - 0.02), (y0 + y1) / 2, Z - 0.0042, 0.0072, y1 - y0 - 0.06, 0.0018, s.accent);
    for (const k of [0, 1]) c.etiqueter(`rail-${s.clair ? 1 : 0}-${k}`, { l: 0.932 }, sx * (X - 0.0397), 0.598 + k * 0.934, Z + 0.0006, { rz: DEMI });
    c.bloc('grain', sx * (X - M / 2), y0, -Z + M / 2, M, y1 - y0, M, s.cadre, 0.004);
  }
  // Goulotte de courant à gauche, faisceau réseau à droite, avec une prise par étage
  c.bloc('grain', -X + 0.0485, 0.1, Z + 0.0055, 0.0125, 1.9, 0.0108, NOIR, 0.0016);
  for (let i = 0; i < 4; i += 1) {
    const y = etage(i) + 0.031;
    for (const sx of [-1, 1]) {
      c.bloc('plastique', sx * (X - 0.0395), y, Z + 0.0062, 0.0285, 0.0345, 0.0125, NOIR, 0.0014);
      c.grain('lumineux', sx * (X - 0.0325), y + 0.0295, Z + 0.0127, 0.0042, 0.0042, 0.0006, sx > 0 ? '#5dff8a' : s.accent);
      c.fin(() => { for (const dy of [0.0045, 0.03]) c.vis(sx * (X - 0.0485), y + dy, Z + 0.0123, 'z', 0.0019, '#8d959c', { segments: 8 }); });
    }
  }
  for (let k = 0; k < 4; k += 1) {
    // Quatre câbles : du commutateur au montant, puis chacun jusqu'à son étage
    const x = X - 0.0548 + k * 0.0041;
    const xp = 0.146 + k * 0.036;
    const bas = etage(3 - k) + 0.066;
    c.cable('mat', [[xp, 1.9975, Z - 0.012], [xp + 0.004, 1.992, Z + 0.012], [xp + 0.06, 1.972 - k * 0.002, Z + 0.021], [x - 0.05, 1.952 - k * 0.003, Z + 0.018], [x - 0.006, 1.925, Z + 0.0085], [x, 1.88, Z + 0.0045], [x, bas + 0.05, Z + 0.0045], [x + 0.004, bas, Z + 0.009]], 0.0021, '#2f7de0', { segments: 34, cotes: 5 });
    c.bloc('plastique', xp, 1.9925, Z - 0.0175, 0.0098, 0.0092, 0.013, '#c9d3dc', 0.0006);
  }
  for (let i = 0; i < 6; i += 1) c.bloc('plastique', X - 0.0488, 0.42 + i * 0.29, Z + 0.0035, 0.021, 0.0095, 0.0082, '#24282d', 0.0012);
}

function socle(c, s, niveau) {
  c.bloc('grain', 0, 0.044, 0, l - 0.012, 0.06, p - 0.012, s.cadre, 0.003);
  // Plinthe ajourée, avec le nom et la plaque du constructeur
  const trous = [];
  for (let j = 0; j < 3; j += 1) for (let i = 0; i < 9; i += 1) trous.push(coupe(0.03, 0.0062, 0.0028, -0.16 + i * 0.04, 0.069 + j * 0.0145).reverse());
  c.forme('grain', plaque(rect(-X + M + 0.002, X - M - 0.002, 0.05, 0.1175), 0.0024, { biseau: 0.0005, trous }), 0, 0, Z - 0.0145, { teinte: s.bandeau });
  c.grain('mat', 0, 0.083, Z - 0.0152, l - M * 2 - 0.02, 0.05, 0.0004, '#050607');
  c.etiqueter(`nom-tour-${niveau}`, { h: 0.03 }, -0.36, 0.0845, Z - 0.0117, { teinte: s.trait });
  c.etiqueter(`plaque-tour-${niveau}`, { h: 0.05 }, 0.325, 0.084, Z - 0.0117);
  c.etiqueter('tension', { h: 0.05 }, 0.458, 0.084, Z - 0.0117);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [x, z] = [sx * (X - 0.085), sz * (Z - 0.085)];
      c.rond('metal', x, 0, z, 'y', [[0.031, 0], [0.034, 0.003], [0.034, 0.008], [0.016, 0.0135], [0.0098, 0.0145], [0.0098, 0.05]], ACIER, 16);
      c.rond('metal', x, 0.024, z, 'y', [[0.0165, 0], [0.0165, 0.0085], [0.0098, 0.0085]], '#8d959c', 6);
    }
  }
}

function flancs(c, s, niveau) {
  for (const sx of [-1, 1]) {
    const x = sx * (X - 0.011);
    c.grain('grille', x, 1.17, 0, 0.0003, 2.09, p - 0.1, s.flanc);
    // Cadre plié, bande pleine avec la puissance écrite en grand, raidisseurs, loquets
    for (const [y, haut] of [[0.112, 0.036], [2.226, 0.05]]) c.bloc('grain', x, y, 0, 0.0085, haut, p - 0.108, s.cadre, 0.0012);
    for (const z of [-1, 1]) c.bloc('grain', x, 0.112, z * (Z - M - 0.013), 0.0085, 2.14, 0.026, s.cadre, 0.0012);
    c.bloc('grain', x, 1.2, 0, 0.0095, 0.235, p - 0.112, s.cadre, 0.0016);
    c.etiqueter(`flanc-tour-${niveau}`, { h: 0.2 }, x + sx * 0.0054, 1.3165, 0, { ry: sx * DEMI, teinte: s.trait });
    c.grain('brosse', x + sx * 0.0049, 1.2045, 0, 0.0006, 0.003, p - 0.13, s.accent);
    for (const y of [0.62, 1.86]) c.bloc('grain', x, y, 0, 0.0085, 0.024, p - 0.14, s.cadre, 0.0012);
    for (const z of [-1, 1]) for (const y of [0.2, 2.14]) {
      c.rond('metal', x + sx * 0.0042, y, z * (Z - M - 0.013), sx > 0 ? 'x' : '-x', [[0.0098, 0], [0.0098, 0.0016], [0.0076, 0.0026], [0, 0.0026]], ACIER, 14);
      c.grain('mat', x + sx * 0.0069, y, z * (Z - M - 0.013), 0.0003, 0.0112, 0.002, '#101113', { rx: 0.7 });
    }
  }
}

/** Glissières, fond et arrivées de courant ou d'eau. */
function interieur(c, s, niveau) {
  for (let i = 0; i < 4; i += 1) {
    const y = etage(i);
    for (const sx of [-1, 1]) {
      c.bloc('metal', sx * (X - M - 0.006), y - 0.0055, -0.012, 0.034, 0.0026, p - 0.14, '#99a1a8', 0.0006);
      c.bloc('metal', sx * (X - M + 0.0072), y - 0.0055, -0.012, 0.0028, 0.05, p - 0.14, '#8b939a', 0.0006);
      for (const z of [-0.2, 0.05, 0.27]) c.rond('metal', sx * (X - M + 0.0056), y + 0.032, z, sx > 0 ? '-x' : 'x', [[0.0046, 0], [0.0046, 0.0022], [0, 0.0028]], ACIER, 6);
    }
    c.bloc('grain', 0, y - 0.03, -Z + 0.03, l - 0.1, 0.018, 0.02, s.cadre, 0.0014);
  }
  // Porte arrière ajourée et deux colonnes de prises
  c.grain('grille', 0, 1.15, -Z + 0.008, l - 0.08, 2.14, 0.0003, s.flanc);
  for (const sx of [-1, 1]) {
    const x = sx * (X - 0.105);
    c.bloc('grain', x, 0.14, -Z + 0.05, 0.05, 1.86, 0.042, '#17191c', 0.0016);
    for (let i = 0; i < 16; i += 1) {
      c.grain('mat', x, 0.215 + i * 0.108, -Z + 0.0713, 0.029, 0.037, 0.0004, i % 4 === 3 ? '#9c3226' : '#050506');
      c.grain('metal', x, 0.215 + i * 0.108, -Z + 0.0717, 0.0042, 0.013, 0.0004, ACIER);
    }
    c.grain('lumineux', x, 1.97, -Z + 0.0716, 0.03, 0.013, 0.0006, s.accent);
  }
  if (niveau === 1) for (const x of [-0.12, 0, 0.12]) c.bloc('metal', x, 0.12, -Z + 0.03, 0.05, 1.9, 0.008, CUIVRE, 0.001);
  if (niveau >= 2) {
    // Refroidissement liquide : deux colonnes et une vanne par étage
    for (const [x, teinte] of [[-0.2, '#3aa0ff'], [0.2, '#ff5a4a']]) {
      c.rond('metal', x, 0.1, -Z + 0.075, 'y', [[0.021, 0], [0.024, 0.003], [0.024, 1.9], [0.021, 1.903], [0, 1.903]], '#aab1b7', 18);
      for (let i = 0; i < 4; i += 1) {
        const y = etage(i) + 0.2;
        c.rond('laque', x, y - 0.035, -Z + 0.075, 'y', [[0.0244, 0], [0.0252, 0.001], [0.0252, 0.015], [0.0244, 0.016]], teinte, 18);
        c.rond('metal', x, y, -Z + 0.075, 'z', [[0.0135, 0.018], [0.0135, 0.034], [0.0108, 0.036], [0.0108, 0.07], [0.0085, 0.072]], ACIER, 14);
        c.bloc('laque', x, y + 0.0125, -Z + 0.116, 0.0075, 0.004, 0.034, teinte, 0.0008, { ry: 0.6 });
      }
    }
  }
}

function toit(c, s) {
  c.bloc('grain', 0, h - 0.043, 0, l, 0.043, p, s.cadre, 0.0042);
  for (const [x, large] of [[-0.325, 0.2], [0.285, 0.2]]) {
    c.bloc('mat', x, h - 0.001, -Z + 0.14, large, 0.0042, 0.07, '#0b0c0e', 0.0008);
    c.bloc('grain', x, h - 0.0005, -Z + 0.103, large + 0.012, 0.0058, 0.008, s.flanc, 0.0008);
    c.bloc('grain', x, h - 0.0005, -Z + 0.177, large + 0.012, 0.0058, 0.008, s.flanc, 0.0008);
  }
}

/** Commutateur réseau, juste sous le bandeau. */
function commutateur(c) {
  c.bloc('grain', 0, 1.9845, Z - 0.17, l - M * 2 - 0.004, 0.047, 0.3, '#1c2024', 0.0012);
  c.etiqueter('reseau', { h: 0.043 }, 0.0, 2.008, Z - 0.0191);
  for (const sx of [-1, 1]) {
    c.bloc('grain', sx * (X - M - 0.022), 1.9845, Z - 0.0195, 0.04, 0.047, 0.0024, '#24282d', 0.0008);
    c.fin(() => { for (const y of [1.995, 2.0215]) c.vis(sx * (X - M - 0.022), y, Z - 0.0172, 'z', 0.0034, ACIER, { segments: 10 }); });
  }
}

function bandeau(c, s, niveau) {
  const [y0, ym, y1] = BANDEAU;
  const z = Z - 0.021;
  const r = 0.0565;
  const xe = 0.352;
  c.bloc('grain', 0, y0 + 0.004, z - 0.034, l - M * 2, y1 - y0 - 0.008, 0.02, '#08090a', 0.001);
  c.forme('grain', plaque(rect(-X + M + 0.001, X - M - 0.001, y0, y1), 0.0044, { biseau: 0.0012, trous: [...VENTILOS.map((x) => [x, ym, r]), coupe(0.196, 0.138, 0.006, xe, ym).reverse()], segments: 26 }), 0, 0, z, { teinte: s.bandeau });
  for (const x of VENTILOS) {
    c.rond('grain', x, ym, z, 'z', [[r, 0.003], [r, -0.021]], NOIR, 28);
    c.rond('lumineux', x, ym, z + 0.0036, 'z', [[r + 0.0042, 0], [r + 0.0036, 0.0011], [r + 0.0022, 0.0011], [r + 0.0018, 0]], s.accent, 32);
    // Grille de protection : trois cercles de fil et quatre rayons
    for (const a of [0.785, -0.785]) c.grain('metal', x, ym, z + 0.0034, r * 2, 0.0017, 0.0014, '#8d959c', { rz: a });
    c.fin(() => {
      for (const k of [0.34, 0.58, 0.82]) c.rond('metal', x, ym, z + 0.003, 'z', [[r * k, 0], [r * k + 0.0013, 0.0007], [r * k + 0.0013, 0.0014], [r * k, 0.0014]], '#8d959c', 22);
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) c.vis(x + dx * 0.0525, ym + dy * 0.0525, z + 0.0042, 'z', 0.0028, '#9aa2a9', { segments: 8 });
    });
  }
  // Écran sous verre, dans son cadre
  c.bloc('grain', xe, ym - 0.071, z - 0.004, 0.2, 0.142, 0.0048, NOIR, 0.0014);
  c.etiqueter(`ecran-tour-${niveau}`, { h: 0.126 }, xe, ym, z + 0.0013, { neon: true });
  // Commandes : marche, molette, arrêt d'urgence, trois voyants
  const xc = 0.499;
  c.rond('metal', xc, ym + 0.05, z + 0.0042, 'z', [[0.0165, 0], [0.0165, 0.0032], [0.0148, 0.0044], [0, 0.0044]], ACIER, 22);
  c.rond('lumineux', xc, ym + 0.05, z + 0.0086, 'z', [[0.0122, 0], [0.0122, 0.0007], [0.0098, 0.0007], [0.0098, 0]], s.accent, 22);
  c.rond('metal', xc, ym + 0.006, z + 0.0042, 'z', [[0.0155, 0], [0.0155, 0.002], [0.0122, 0.0026], [0.0118, 0.0136], [0.0106, 0.0148], [0, 0.0148]], '#6a727a', 20);
  c.grain('mat', xc, ym + 0.0118, z + 0.0191, 0.0016, 0.0075, 0.0003, '#ffffff');
  c.rond('laque', xc, ym - 0.042, z + 0.0042, 'z', [[0.0186, 0], [0.0186, 0.0016]], '#ffcf33', 22);
  c.rond('laque', xc, ym - 0.042, z + 0.0052, 'z', [[0.0092, 0], [0.0092, 0.0062], [0.0148, 0.0076], [0.0148, 0.0118], [0.0118, 0.0148], [0, 0.0158]], '#d8301f', 22);
  for (const [i, t] of ['#5dff8a', '#5dff8a', '#ffcf5a'].entries()) c.rond('lumineux', xc - 0.012 + i * 0.012, ym - 0.083, z + 0.0042, 'z', [[0.0028, 0], [0.0028, 0.0011], [0, 0.0018]], t, 10);
}

export function tour(niveau) {
  const s = STYLE_TOUR[niveau];
  const c = atelier();
  socle(c, s, niveau);
  montants(c, s);
  flancs(c, s, niveau);
  interieur(c, s, niveau);
  toit(c, s);
  commutateur(c);
  bandeau(c, s, niveau);
  const g = finir(c);
  const modele = rotor(0.0535, { nombre: 7, corde: 0.82, finesse: 4, segments: 18, teinte: s.pale, logo: s.accent });
  for (const [i, x] of VENTILOS.entries()) {
    const r = modele.clone();
    r.position.set(x, BANDEAU[1], Z - 0.034);
    r.userData.vitesse = i % 2 ? 12 : -12;
    g.add(r);
  }
  return g;
}

export function tourLoin(niveau) {
  const s = STYLE_TOUR[niveau];
  const c = atelier();
  const plein = (x, y0, y1, z, large, long, teinte = s.cadre) => c.grain('grain', x, (y0 + y1) / 2, z, large, y1 - y0, long, teinte);
  plein(0, 0.03, 0.118, 0, l - 0.012, p - 0.012);
  plein(0, h - 0.043, h, 0, l, p);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) plein(sx * (X - M / 2), 0.05, h - 0.042, sz * (Z - M / 2), M, M);
    c.grain('lumineux', sx * (X - 0.02), 1.15, Z + 0.0006, 0.0075, 2.1, 0.0014, s.accent);
    c.grain('grille', sx * (X - 0.011), 1.17, 0, 0.0003, 2.09, p - 0.1, s.flanc);
    plein(sx * (X - 0.011), 1.2, 1.435, 0, 0.0095, p - 0.112);
    c.etiqueter(`flanc-tour-${niveau}`, { h: 0.2 }, sx * (X - 0.0055), 1.3165, 0, { ry: sx * DEMI, teinte: s.trait });
  }
  c.grain('grille', 0, 1.15, -Z + 0.008, l - 0.08, 2.14, 0.0003, s.flanc);
  if (niveau === 1) for (const x of [-0.12, 0, 0.12]) c.grain('metal', x, 1.07, -Z + 0.03, 0.05, 1.9, 0.008, CUIVRE);
  if (niveau >= 2) for (const [x, t] of [[-0.2, '#3aa0ff'], [0.2, '#ff5a4a']]) c.rond('metal', x, 0.1, -Z + 0.075, 'y', [[0.024, 0], [0.024, 1.9]], t, 6);
  const [y0, ym, y1] = BANDEAU;
  plein(0, 1.9845, y1, Z - 0.05, l - M * 2, 0.06, s.bandeau);
  c.etiqueter(`bandeau-${niveau}`, { l: l - M * 2 - 0.004, h: y1 - y0 }, 0, ym, Z - 0.0188);
  c.etiqueter(`ecran-tour-${niveau}`, { h: 0.132 }, 0.392, ym, Z - 0.0178, { neon: true });
  c.etiqueter('reseau', { h: 0.043 }, 0, 2.008, Z - 0.0188);
  c.etiqueter(`nom-tour-${niveau}`, { h: 0.03 }, -0.36, 0.0845, Z - 0.0052, { teinte: s.trait });
  return finir(c);
}

/** Descente de câbles, du chemin de câbles jusqu'au toit de la tour. leger : pour les tours qu'on voit de loin. */
function descente(leger) {
  const c = atelier();
  const z0 = -Z + 0.14;
  const tuyau = (x, teinte, r, matiere, cotes) => {
    c.cable(leger ? 'mat' : matiere, [[x, h - 0.01, z0], [x, h + 0.05, z0], [x + 0.012, h + 0.2, z0 + 0.012], [x + 0.045, h + 0.4, z0 + 0.06], [x + 0.055, h + 0.62, z0 + 0.1]], r, teinte, { segments: leger ? 4 : 18, cotes: leger ? Math.ceil(cotes / 2) : cotes, trame: matiere === 'tresse' && !leger ? 0.012 : 0 });
  };
  for (const x of [-0.375, -0.325, -0.275]) {
    tuyau(x, '#1d2024', 0.0155, 'tresse', 10);
    if (leger) continue;
    c.rond('plastique', x, h - 0.002, z0, 'y', [[0.026, 0], [0.026, 0.018], [0.0225, 0.0215], [0.0225, 0.034], [0.0185, 0.039], [0.0155, 0.039]], '#101214', 14);
    c.rond('laque', x, h + 0.0075, z0, 'y', [[0.0262, 0], [0.0268, 0.0008], [0.0268, 0.0052], [0.0262, 0.006]], '#d8452e', 14);
  }
  for (let i = 0; i < 6; i += 1) tuyau(0.232 + i * 0.0165, i === 5 ? '#ffb35c' : '#2f7de0', 0.0052, 'mat', 6);
  if (!leger) for (const y of [0.09, 0.27]) c.bloc('plastique', 0.273 + y * 0.09, h + y, z0 + y * 0.05, 0.106, 0.012, 0.017, '#1b1e22', 0.0018);
  return finir(c);
}
export const cablesTour = () => descente(false);
export const cablesLoin = () => descente(true);
