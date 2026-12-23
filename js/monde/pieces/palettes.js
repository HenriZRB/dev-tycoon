import { CONFIG } from '../../config.js';
import { TOUR } from '../plan.js';
import { ACIER, atelier, coupe, CUIVRE, finir, NOIR, OR, plaque } from './atelier.js';
import { STYLE_PALETTE } from './imprimes-tours.js';
import { rotor } from './ventilateurs.js';

/**
 * Palettes des tours : un bac en tôle, sa carte mère, un mur de ventilateurs (ou l'arrivée d'eau) et une façade.
 * Origine au centre du dessous, face avant vers +z.
 */

const DEMI = Math.PI / 2;

export const PALETTE = { l: 1.06, h: 0.42, p: 0.66 };
/** Dessus de la carte mère, et dessus des connecteurs où se posent les cartes. */
const SOL = 0.0465;
const POSE = 0.066;
const Z_CARTES = 0.17;

/** Place d'une carte dans une palette. */
export function placeCarte(niveauPalette, rang) {
  const n = CONFIG.pieces.palette.modeles[niveauPalette].gpu;
  const pas = { 4: 0.236, 6: 0.164, 8: 0.1255 }[n];
  return { x: (rang - (n - 1) / 2) * pas, y: POSE, z: Z_CARTES };
}

const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function bac(c, s) {
  const { l, p } = PALETTE;
  const zf = p / 2;
  c.bloc('grain', 0, 0, -0.005, l, 0.004, p - 0.012, s.tole, 0.0006);
  // Flancs pliés, ajourés, plus hauts vers le fond ; et la partie fixe des glissières
  const flanc = [[-zf + 0.006, 0.003], [zf - 0.012, 0.003], [zf - 0.012, 0.068], [0.09, 0.068], [0.055, 0.125], [-zf + 0.006, 0.125]];
  const jours = [0.255, 0.2, 0.145, -0.03, -0.1, -0.17, -0.24].map((z, i) => coupe(0.038, i < 3 ? 0.026 : 0.05, 0.007, z, i < 3 ? 0.036 : 0.062).reverse());
  for (const sx of [-1, 1]) {
    c.forme('grain', plaque(flanc, 0.0018, { biseau: 0.0004, trous: jours }), sx * (l / 2 - 0.001) + 0.0009, 0, 0, { ry: -DEMI, teinte: s.tole });
    c.bloc('metal', sx * (l / 2 + 0.0025), 0.016, -0.02, 0.005, 0.02, p - 0.09, ACIER, 0.0008);
  }
  // Panneau arrière
  c.bloc('grain', 0, 0.003, -zf + 0.007, l - 0.004, 0.122, 0.003, s.tole, 0.0006);
}

/** Carte mère de la palette : pistes, connecteurs, étages de puissance, puces de liaison. */
function carte(c, s, gpu, niveau) {
  const { l, p } = PALETTE;
  c.grain('circuit', 0, SOL - 0.0014, 0.0, l - 0.024, 0.0028, p - 0.04, '#ffffff');
  for (let i = 0; i < gpu; i += 1) {
    const { x, z } = placeCarte(niveau, i);
    // Connecteur à double rangée, cadre d'acier et repère de la place
    c.bloc('plastique', x, SOL, z, 0.1, POSE - SOL, 0.044, '#101214', 0.0012);
    for (const dz of [-0.009, 0.009]) {
      c.grain('mat', x, POSE + 0.0001, z + dz, 0.086, 0.0003, 0.0065, '#030304');
      c.grain('metal', x, POSE + 0.0003, z + dz, 0.082, 0.0003, 0.0022, OR);
    }
    for (const dx of [-1, 1]) c.rond('metal', x + dx * 0.0465, SOL, z, 'y', [[0.0032, 0], [0.0032, 0.022], [0.002, 0.0275], [0, 0.0275]], ACIER, 8);
    c.etiqueter(`gpu-${i}`, { h: 0.0135 }, x - 0.012, SOL + 0.0003, 0.2895, { rx: -DEMI, teinte: '#eef2f5' });
    c.grain('lumineux', x + 0.029, SOL + 0.0012, 0.2895, 0.0085, 0.0018, 0.0042, '#5dff8a');
    // Étage de puissance : bobines et condensateurs devant la carte
    for (let k = 0; k < 4; k += 1) {
      const dx = (k - 1.5) * 0.0205;
      c.bloc('plastique', x + dx, SOL, 0.2665, 0.0158, 0.0088, 0.0148, '#3d434a', 0.0014);
      if (k < 3) c.rond('metal', x + dx + 0.0103, SOL, 0.2505, 'y', [[0.0042, 0], [0.0042, 0.0125], [0.0036, 0.0135], [0, 0.0135]], s.eau ? s.metal : '#b9c0c6', 9);
    }
    c.fin(() => {
      for (let k = 0; k < 9; k += 1) {
        const [cx, cz] = [x - 0.046 + ((k * 37) % 92) / 1000, 0.206 + ((k * 53) % 14) / 1000];
        c.grain('mat', cx, SOL + 0.0007, cz, 0.0032, 0.0014, 0.0018, ['#8a6a4a', '#1c1f23', '#3d434a'][k % 3]);
      }
    });
  }
  // Puces de liaison entre les cartes, sous de petits radiateurs
  const n = gpu / 2;
  for (let i = 0; i < n; i += 1) {
    const x = placeCarte(niveau, i * 2).x + (placeCarte(niveau, 1).x - placeCarte(niveau, 0).x) / 2;
    c.bloc('brosse', x, SOL, 0.226, 0.05, 0.004, 0.026, s.metal, 0.0006);
    c.lames('metal', 'x', x - 0.0225, x + 0.0225, 9, [0, SOL + 0.0125, 0.226], [0.0011, 0.017, 0.025], s.metal);
  }
}

/** Barre de courant où arrivent les câbles des cartes. */
function barre(c, s, gpu, niveau) {
  const { l } = PALETTE;
  c.bloc('metal', 0, 0.286, 0.057, l - 0.12, 0.02, 0.0048, CUIVRE, 0.0008);
  for (const sx of [-1, 1]) {
    c.bloc('plastique', sx * (l / 2 - 0.052), 0.2805, 0.053, 0.026, 0.031, 0.018, NOIR, 0.0012);
    c.rond('metal', sx * (l / 2 - 0.052), 0.296, 0.0615, 'z', [[0.0062, 0], [0.0062, 0.003], [0, 0.0036]], ACIER, 6);
  }
  for (let i = 0; i < gpu; i += 1) {
    const { x } = placeCarte(niveau, i);
    for (const dx of [-0.0168, -0.0072, 0.0072, 0.0168]) c.rond('metal', x + dx, 0.296, 0.0592, 'z', [[0.0038, 0], [0.0038, 0.0022], [0, 0.0028]], ACIER, 6);
  }
}

const VENTILOS = [];
for (const y of [0.1045, 0.2215]) for (let i = 0; i < 9; i += 1) VENTILOS.push([(i - 4) * 0.1155, y]);

/** Mur de dix-huit ventilateurs derrière les cartes. */
function soufflerie(c, s) {
  const { l } = PALETTE;
  const r = 0.0535;
  c.forme('grain', plaque(rect(-l / 2 + 0.006, l / 2 - 0.006, SOL, 0.332), 0.0022, { biseau: 0, trous: VENTILOS.map(([x, y]) => [x, y, r]), segments: 14 }), 0, 0, 0.034, { teinte: s.tole });
  c.bloc('grain', 0, 0.33, 0.016, l - 0.012, 0.004, 0.042, s.tole, 0.0008);
  c.grain('mat', 0, 0.19, 0.0012, l - 0.02, 0.28, 0.001, '#060708');
  for (const [x, y] of VENTILOS) {
    c.rond('metal', x, y, 0.036, 'z', [[r + 0.0022, 0], [r + 0.0016, 0.0012], [r - 0.0002, 0.0012]], s.accent, 18);
    for (const rz of [0.785, -0.785]) c.grain('metal', x, y, 0.0372, r * 2, 0.0016, 0.001, '#7b838a', { rz });
  }
  c.fin(() => { for (const [x, y] of VENTILOS) c.rond('metal', x, y, 0.0368, 'z', [[r * 0.6, 0], [r * 0.6 + 0.0012, 0.0006], [r * 0.6 + 0.0012, 0.0012], [r * 0.6, 0.0012]], '#7b838a', 16); });
}

/** Arrivée d'eau : deux nourrices, une vanne par tuyau, une pompe. */
function nourrice(c, s, gpu, niveau) {
  const { l } = PALETTE;
  c.bloc('brosse', 0, SOL, 0.03, l - 0.012, 0.29, 0.005, '#202327', 0.001);
  for (let i = 0; i < 3; i += 1) c.grain('metal', 0, 0.075 + i * 0.012, 0.0328, l - 0.16, 0.0012, 0.0004, s.metal);
  for (const [y, teinte] of [[0.242, '#3aa0ff'], [0.2, '#ff5a4a']]) {
    const L = l - 0.13;
    c.rond('metal', -L / 2, y, 0.055, 'x', [[0, 0], [0.0125, 0], [0.0142, 0.0016], [0.0142, L - 0.0016], [0.0125, L], [0, L]], '#aab1b7', 18);
    for (const sx of [-1, 1]) {
      c.rond('metal', sx * (L / 2 - 0.012), y, 0.055, 'x', [[0.0142, -0.007], [0.0175, -0.006], [0.0175, 0.006], [0.0142, 0.007]], s.metal, 6);
      c.bloc('metal', sx * (L / 2 - 0.045), y - 0.005, 0.0405, 0.02, 0.01, 0.018, '#8d959c', 0.0008);
    }
    for (let i = 0; i < gpu; i += 1) {
      const x = placeCarte(niveau, i).x + (teinte === '#3aa0ff' ? -0.026 : 0.026);
      c.cable('metal', [[x, y, 0.06], [x, y + 0.004, 0.072], [x, y + 0.014, 0.0745], [x, 0.262, 0.0745]], 0.0062, '#aab1b7', { segments: 8, cotes: 8 });
      c.rond('laque', x, 0.2585, 0.0745, 'y', [[0.0076, 0], [0.0084, 0.0008], [0.0084, 0.0062], [0.0076, 0.007]], teinte, 12);
      c.rond('metal', x, y, 0.066, 'z', [[0.0072, 0], [0.0072, 0.006], [0.0045, 0.008], [0, 0.008]], s.metal, 6);
    }
  }
  // Pompe et débitmètre dans l'angle
  c.rond('grain', -l / 2 + 0.045, SOL, 0.066, 'y', [[0.026, 0], [0.026, 0.05], [0.0235, 0.054], [0.0235, 0.075], [0.02, 0.079], [0, 0.079]], NOIR, 22);
  c.rond('lumineux', -l / 2 + 0.045, SOL + 0.0512, 0.066, 'y', [[0.0252, 0], [0.0252, 0.0016]], s.accent, 22);
}

/** Au fond : deux processeurs, leurs barrettes et quatre blocs d'alimentation. On ne les voit que palette en main. */
function fond(c, s) {
  for (const sx of [-1, 1]) {
    const x = sx * 0.2;
    c.bloc('brosse', x, SOL, -0.1, 0.09, 0.012, 0.09, s.metal, 0.001);
    c.lames('metal', 'x', x - 0.042, x + 0.042, 26, [0, SOL + 0.062, -0.1], [0.0004, 0.1, 0.086], '#b9c0c6');
    c.bloc('grain', x, SOL + 0.112, -0.1, 0.092, 0.004, 0.09, s.tole, 0.0008);
    for (let i = 0; i < 8; i += 1) c.bloc('grain', x + sx * (0.064 + i * 0.0105), SOL, -0.1, 0.0052, 0.036, 0.134, i % 2 ? '#22262b' : '#2f353b', 0.0006);
  }
  for (let i = 0; i < 4; i += 1) {
    const x = (i - 1.5) * 0.24;
    c.bloc('grain', x, SOL, -0.255, 0.21, 0.062, 0.12, '#2a2e33', 0.0014);
    c.bloc('metal', x, SOL + 0.012, -0.193, 0.05, 0.036, 0.004, '#8d959c', 0.0006);
    c.grain('lumineux', x + 0.07, SOL + 0.04, -0.1945, 0.006, 0.006, 0.0008, '#5dff8a');
  }
}

function facade(c, s, niveau) {
  const { l, p } = PALETTE;
  const zf = p / 2;
  const h = 0.07;
  c.tirer('grain', 'x', [[zf - 0.02, 0], [zf - 0.0025, 0], [zf, 0.0025], [zf, h - 0.004], [zf - 0.004, h], [zf - 0.02, h]], -l / 2, l / 2, s.facade, { biseau: 0.0005 });
  // Ligne de lumière sur l'arête
  c.grain('lumineux', 0, h - 0.0012, zf - 0.0012, l - 0.14, 0.0022, 0.0022, s.accent, { rx: 0.785 });
  c.etiqueter(`nom-palette-${niveau}`, { h: 0.022 }, -0.352, 0.0395, zf + 0.0004, { teinte: s.trait });
  c.grain('metal', -0.352, 0.0225, zf + 0.0003, 0.19, 0.0009, 0.0004, s.accent);
  // Six tiroirs de disque : grille, levier, voyant
  for (let i = 0; i < 6; i += 1) {
    const x = -0.192 + i * 0.0625;
    c.bloc('grain', x, 0.009, zf + 0.0006, 0.058, 0.0515, 0.0042, '#14171a', 0.0008);
    c.etiqueter('disque', { h: 0.0415 }, x, 0.0305, zf + 0.0029);
    c.bloc('brosse', x - 0.003, 0.0525, zf + 0.0024, 0.047, 0.006, 0.0058, s.metal, 0.0009);
    c.grain('lumineux', x + 0.0243, 0.0555, zf + 0.003, 0.0032, 0.0046, 0.0008, i % 3 === 1 ? '#ffcf5a' : '#5dff8a');
  }
  // Écran, bouton de marche, prises
  c.bloc('grain', 0.265, 0.0085, zf + 0.0004, 0.152, 0.053, 0.0036, '#090b0d', 0.001);
  c.etiqueter(`ecran-palette-${niveau}`, { h: 0.0465 }, 0.265, 0.035, zf + 0.0024, { neon: true });
  c.rond('metal', 0.372, 0.047, zf - 0.001, 'z', [[0.0088, 0], [0.0088, 0.0032], [0.0076, 0.004], [0, 0.004]], ACIER, 18);
  c.rond('lumineux', 0.372, 0.047, zf + 0.0028, 'z', [[0.0066, 0], [0.0066, 0.0006], [0.0052, 0.0006], [0.0052, 0]], s.accent, 18);
  for (const [i, t] of ['#0a0b0d', '#0a0b0d', '#1f4f9c'].entries()) {
    c.grain('metal', 0.372 + (i - 1) * 0.0215, 0.02, zf + 0.0004, 0.0165, 0.0112, 0.0008, '#9aa2a9');
    c.grain('mat', 0.372 + (i - 1) * 0.0215, 0.02, zf + 0.0009, 0.0135, 0.0082, 0.0004, t);
  }
  // Poignées et vis moletées
  for (const sx of [-1, 1]) {
    const x = sx * (l / 2 - 0.026);
    c.cable('metal', [[x, 0.011, zf - 0.002], [x, 0.011, zf + 0.021], [x, 0.0165, zf + 0.0275], [x, 0.0535, zf + 0.0275], [x, 0.059, zf + 0.021], [x, 0.059, zf - 0.002]], 0.0046, s.metal, { segments: 18, cotes: 7 });
    for (const y of [0.011, 0.059]) c.rond('metal', x, y, zf, 'z', [[0.0082, 0], [0.0082, 0.0018], [0.0062, 0.003]], s.metal, 14);
    c.rond('metal', sx * (l / 2 - 0.0525), 0.035, zf, 'z', [[0.0088, 0], [0.0088, 0.009], [0.0072, 0.0105], [0, 0.0105]], ACIER, 12);
    c.grain('mat', sx * (l / 2 - 0.0525), 0.035, zf + 0.0107, 0.0115, 0.0016, 0.0003, '#101113');
  }
  // Deux cordons courts vers les montants de la tour : réseau à droite, courant à gauche
  const devant = TOUR.p / 2 + 0.012;
  for (const [sx, teinte, r] of [[1, '#2f7de0', 0.0031], [-1, '#17191c', 0.0046]]) {
    const x0 = sx * 0.442;
    c.bloc('plastique', x0, 0.013, zf + 0.0045, 0.0165, 0.0135, 0.013, sx > 0 ? '#c9d3dc' : '#101113', 0.0008);
    c.cable('mat', [[x0, 0.0195, zf + 0.009], [x0 + sx * 0.004, 0.017, zf + 0.034], [x0 + sx * 0.05, 0.008, zf + 0.066], [x0 + sx * 0.098, 0.016, devant + 0.006], [sx * 0.5605, 0.036, devant + 0.004], [sx * 0.5605, 0.046, devant]], r, teinte, { segments: 20, cotes: 6 });
  }
}

/** « monte » : dans une tour, où le fond ne se voit pas. */
export function palette(niveau, monte) {
  const { gpu } = CONFIG.pieces.palette.modeles[niveau];
  const s = STYLE_PALETTE[niveau];
  const c = atelier();
  bac(c, s);
  carte(c, s, gpu, niveau);
  barre(c, s, gpu, niveau);
  if (s.eau) nourrice(c, s, gpu, niveau);
  else soufflerie(c, s);
  if (!monte) fond(c, s);
  facade(c, s, niveau);
  const g = finir(c);
  if (s.eau) return g;
  const modele = rotor(0.0505, { nombre: 7, corde: 0.82, finesse: 3, segments: 10, teinte: s.clair ? '#c3cacf' : '#4a525a', logo: s.accent });
  VENTILOS.forEach(([x, y], i) => {
    const r = modele.clone();
    r.position.set(x, y, 0.0235);
    r.userData.vitesse = i % 2 ? 13 : -13;
    g.add(r);
  });
  return g;
}

/** De loin : un bac, sa façade imprimée, sa ligne de lumière. */
export function paletteLoin(niveau) {
  const { gpu } = CONFIG.pieces.palette.modeles[niveau];
  const s = STYLE_PALETTE[niveau];
  const { l, p } = PALETTE;
  const c = atelier();
  c.grain('grain', 0, 0.022, 0, l, 0.044, p - 0.01, s.tole);
  c.grain('grain', 0, 0.035, p / 2 - 0.01, l, 0.07, 0.02, s.facade);
  c.etiqueter(`facade-palette-${niveau}`, { l, h: 0.07 }, 0, 0.035, p / 2 + 0.0006);
  c.etiqueter(`ecran-palette-${niveau}`, { h: 0.044 }, 0.265, 0.035, p / 2 + 0.0014, { neon: true });
  c.grain('lumineux', 0, 0.0705, p / 2 - 0.004, l - 0.14, 0.0032, 0.004, s.accent);
  c.grain('metal', 0, 0.296, 0.057, l - 0.12, 0.02, 0.005, CUIVRE);
  c.grain('grain', 0, 0.19, 0.03, l - 0.012, 0.29, 0.006, s.eau ? '#202327' : s.tole);
  for (let i = 0; i < gpu; i += 1) c.grain('plastique', placeCarte(niveau, i).x, 0.055, Z_CARTES, 0.1, 0.022, 0.044, '#101214');
  return finir(c);
}
