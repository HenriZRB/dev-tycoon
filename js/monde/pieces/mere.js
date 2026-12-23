import { BufferGeometry, Float32BufferAttribute } from '../../lib/three.js';
import { atelier, barreRGB, contour, coupe, finir, OR, plaque } from './atelier.js';

/** Carte mère, processeur et mémoire. Plan xy, composants vers +z. */

const DEMI = Math.PI / 2;

/** Plan de la carte ATX : 24,4 x 30,5 cm, sorties arrière à gauche. Le boîtier et le circuit imprimé s'en servent. */
export const CM = {
  l: 0.244,
  h: 0.305,
  socket: [-0.022, 0.066],
  ram: 0.046,
  pcie: [-0.01, -0.078],
  slot: [-0.0815, 0.0075],
};
const TROUS = [[-0.1155, 0.146], [-0.1155, -0.008], [-0.1155, -0.146], [0.036, 0.146], [0.036, -0.008], [0.036, -0.146], [0.1155, 0.146], [0.1155, -0.008], [0.1155, -0.146]];
/** Ports au dos : [genre, hauteur du centre]. */
const PORTS = [['usb', 0.132], ['video', 0.1105], ['usb4', 0.0835], ['usb4', 0.0565], ['reseau', 0.0315], ['antennes', 0.0145], ['audio', -0.0005]];

const [SX, SY] = CM.socket;

/** Ce que le circuit imprimé doit savoir des composants posés dessus. */
export const PLAN_CIRCUIT = {
  ...CM,
  trous: TROUS,
  ombres: [
    [SX, SY, 0.056, 0.06], [-0.0775, 0.07, 0.027, 0.1], [-0.021, 0.1225, 0.078, 0.025], [-0.105, 0.066, 0.034, 0.15], [0.0605, SY, 0.036, 0.143], [0.1155, 0.03, 0.011, 0.055],
    [-0.037, CM.pcie[0], 0.092, 0.009], [-0.037, CM.pcie[1], 0.092, 0.009], [-0.069, -0.122, 0.028, 0.008], [-0.012, 0.017, 0.088, 0.024], [-0.03, -0.043, 0.09, 0.024], [0.074, -0.083, 0.07, 0.066], [-0.012, -0.1035, 0.088, 0.022],
  ],
  noms: [
    ['DIMM_A1', 0.046, -0.0085, 9], ['A2', 0.0558, -0.0085, 9], ['B1', 0.0656, -0.0085, 9], ['B2', 0.0754, -0.0085, 9], ['PCIEX16_1', -0.066, -0.0195, 11], ['PCIEX16_2', -0.066, -0.0875, 11], ['PCIEX1', -0.07, -0.1305, 10],
    ['ATX_PWR', 0.106, 0.031, 11, -DEMI], ['CPU_PWR', -0.071, 0.1365, 10], ['CPU_FAN', 0.024, 0.134, 10], ['PUMP', 0.024, 0.127, 10], ['USB_C', 0.1, -0.021, 10], ['SATA6G', 0.1035, -0.128, 10, -DEMI], ['HD AUDIO', -0.1, -0.1405, 9], ['F_PANEL', 0.092, -0.1405, 9], ['USB 3', 0.1, -0.034, 10],
  ],
};

/** Semis de petits carrés plats, face à +z : contacts dorés d'un socket ou d'un processeur. */
function semis(nx, ny, pas, cote, trou = 0) {
  const positions = [];
  const normales = [];
  const indices = [];
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      const x = (i - (nx - 1) / 2) * pas;
      const y = (j - (ny - 1) / 2) * pas;
      if (Math.abs(x) < trou && Math.abs(y) < trou) continue;
      const d = positions.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(x + (a * cote) / 2, y + (b * cote) / 2, 0);
        normales.push(0, 0, 1);
      }
      indices.push(d, d + 1, d + 2, d, d + 2, d + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setIndex(indices);
  return g;
}

/** Radiateur taillé dans la masse : un contour, des arêtes cassées, des rainures sur le dessus. */
function dissipateur(c, matiere, points, z, haut, teinte, { rainures = 0, sens = 'x', fond = '#0b0c0e', marge = 0.004 } = {}) {
  c.forme(matiere, plaque(points, haut, { biseau: 0.0009 }), 0, 0, z, { teinte });
  if (!rainures) return;
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (let i = 0; i < rainures; i += 1) {
    const t = (i + 0.5) / rainures;
    if (sens === 'y') c.grain('mat', (x0 + x1) / 2, y0 + marge + t * (y1 - y0 - marge * 2), z + haut + 0.00006, x1 - x0 - marge * 1.2, 0.0012, 0.0002, fond);
    else c.grain('mat', x0 + marge + t * (x1 - x0 - marge * 2), (y0 + y1) / 2, z + haut + 0.00006, 0.0012, y1 - y0 - marge * 1.2, 0.0002, fond);
  }
}

/** Ports arrière, ouverts vers -x. */
function sorties(c, niveau) {
  const x = -CM.l / 2 - 0.0045;
  const z = 0.0165;
  const prise = (y, zp, l, h, couleur, fond = '#050506') => {
    for (const s of [-1, 1]) {
      c.grain('metal', x + 0.0042, y + s * (h / 2 + 0.0003), zp, 0.0096, 0.0006, l + 0.0014, '#c6cbcf');
      c.grain('metal', x + 0.0042, y, zp + s * (l / 2 + 0.0004), 0.0096, h + 0.001, 0.0006, '#c6cbcf');
    }
    c.grain('mat', x + 0.0062, y, zp, 0.0004, h, l, fond);
    if (couleur) c.grain('plastique', x + 0.003, y + h * 0.16, zp, 0.0062, h * 0.3, l * 0.86, couleur);
  };
  // Tôle derrière les prises
  c.bloc('brosse', x + 0.0092, -0.012, z + 0.0005, 0.0012, 0.158, 0.034, niveau ? '#c4cace' : '#2a2e33', 0.0003);
  for (const [genre, y] of PORTS) {
    if (genre === 'usb' || genre === 'usb4') {
      const teintes = genre === 'usb' ? ['#15171a', '#15171a'] : ['#2f6fd0', niveau ? '#c4392c' : '#2f6fd0', '#2f6fd0', '#15171a'];
      c.bloc('metal', x + 0.0062, y - 0.0088, z, 0.0062, 0.0176, 0.0296, '#aeb4b9', 0.0004);
      teintes.forEach((t, i) => prise(y + (i % 2 ? -0.0044 : 0.0044), z + (teintes.length > 2 ? (i < 2 ? -0.0074 : 0.0074) : 0), 0.0126, 0.0052, t));
    } else if (genre === 'video') {
      prise(y + 0.0046, z, 0.0148, 0.0048, '#1b1d20');
      prise(y - 0.0046, z, 0.0158, 0.0048, '#1b1d20');
    } else if (genre === 'reseau') {
      prise(y, z - 0.0066, 0.0134, 0.012, null);
      c.fin(() => {
        for (let k = 0; k < 8; k += 1) c.grain('metal', x + 0.0034, y - 0.0042, z - 0.0066 + (k - 3.5) * 0.0012, 0.004, 0.0003, 0.0005, OR);
        c.grain('lumineux', x - 0.0004, y + 0.0048, z - 0.0112, 0.0003, 0.0016, 0.0024, '#ffb35c');
        c.grain('lumineux', x - 0.0004, y + 0.0048, z - 0.0021, 0.0003, 0.0016, 0.0024, '#5dff9a');
      });
      prise(y, z + 0.0092, 0.0094, 0.0038, '#d9dde0');
    } else if (genre === 'antennes') {
      for (const s of [-1, 1]) {
        c.rond('metal', x + 0.0088, y, z + s * 0.0076, '-x', [[0.0036, 0], [0.0036, 0.003], [0.0029, 0.0032], [0.0029, 0.0102], [0.0022, 0.0104], [0.0022, 0.0066], [0, 0.0066]], OR, 12);
      }
    } else {
      ['#d7a13e', '#d3567c', '#3f8fd9', '#57b36a', '#1b1d20', '#2b2f34'].forEach((t, i) => {
        c.rond('plastique', x + 0.0088, y + (i % 2 ? -0.0046 : 0.0046), z + (Math.floor(i / 2) - 1) * 0.0098, '-x', [[0.0042, 0], [0.0042, 0.0044], [0.0036, 0.0052], [0.0021, 0.0052], [0.0019, 0.002], [0, 0.002]], t, 14);
      });
    }
  }
}

/** Emplacement d'extension, au choix blindé. */
function connecteur(c, y, x0, x1, blinde) {
  const [m, l] = [(x0 + x1) / 2, x1 - x0];
  c.bloc('plastique', m, y - 0.0037, 0.0063, l, 0.0074, 0.0112, blinde ? '#25292e' : '#15171a', 0.0006);
  if (blinde) {
    for (const s of [-1, 1]) c.grain('brosse', m, y + s * 0.004, 0.0062, l + 0.001, 0.0006, 0.0112, '#d2d7da');
    c.grain('brosse', x0 - 0.0002, y, 0.0062, 0.0008, 0.0086, 0.0112, '#d2d7da');
    c.fin(() => { for (let i = 0; i < 7; i += 1) for (const s of [-1, 1]) c.grain('mat', x0 + (l * (i + 0.5)) / 7, y + s * 0.00436, 0.0032, 0.003, 0.0002, 0.0028, '#2a2e33'); });
  }
  c.grain('mat', m, y, 0.01196, l - 0.0044, 0.0018, 0.0002, '#000000');
  c.fin(() => { for (const s of [-1, 1]) c.grain('metal', m, y + s * 0.00098, 0.01202, l - 0.006, 0.0002, 0.0002, OR); });
  c.bloc('plastique', x0 + 0.0118, y - 0.0012, 0.0118, 0.0018, 0.0024, 0.0012, blinde ? '#25292e' : '#15171a', 0.0002);
  if (l < 0.06) return;
  // Loquet au bout
  c.bloc('plastique', x1 + 0.0036, y - 0.0044, 0.007, 0.0062, 0.0088, 0.0142, '#2d3237', 0.0008);
  c.bloc('plastique', x1 + 0.0066, y - 0.0032, 0.0122, 0.0072, 0.0064, 0.0026, '#3a4047', 0.0006, { ry: -0.3 });
}

/** Habillage de chaque gamme : radiateurs, second ton, lumière, capot des sorties, condensateurs. */
const STYLE_MERE = [
  { corps: '#2a2e34', second: '#3c424a', accent: null, capot: '#1d2024', manchon: '#1b1d21', m2: '#c9ced2' },
  { corps: '#d3d8dc', second: '#5b636b', accent: '#8f7bff', capot: '#eceeef', manchon: '#c9ced2', m2: '#3b4148' },
  { corps: '#26292e', second: '#b58a50', accent: '#ffb35c', capot: '#15171a', manchon: '#c08c4e', m2: '#ecd2a0' },
];

export function carteMere(niveau) {
  const c = atelier();
  const { l, h } = CM;
  const beau = niveau > 0;
  const z = 0.0008;
  const habit = beau ? 'brosse' : 'grain';
  const { corps, second, accent, capot: teinteCapot, manchon, m2 } = STYLE_MERE[niveau];

  /* Circuit imprimé percé, texturé à ses vraies dimensions */
  const carte = plaque(coupe(l, h, 0.0015), 0.0016, { biseau: 0, trous: TROUS.map(([x, y]) => [x, y, 0.0021]) });
  const { position, normal, uv } = carte.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, normal.getZ(i) < -0.5 ? 0.5 - position.getX(i) / l : position.getX(i) / l + 0.5, position.getY(i) / h + 0.5);
  c.forme('circuitMere', carte, 0, 0, -z, { uvMonde: false, teinte: '#ffffff' });
  for (const [x, y] of TROUS) c.vis(x, y, z, 'z', 0.0032, '#d9dde0', { segments: 10 });

  /* Socket : cadre d'acier, levier, tapis de contacts */
  c.bloc('plastique', SX, SY - 0.0305, z + 0.0014, 0.053, 0.061, 0.0028, '#15171a', 0.0005);
  c.forme('brosse', plaque(coupe(0.056, 0.052, 0.004, SX, SY), 0.0012, { biseau: 0.0003, trous: [coupe(0.0425, 0.0425, 0.002, SX, SY).reverse()] }), 0, 0, z + 0.0034, { teinte: '#c9ced2' });
  c.fin(() => {
    c.forme('metal', semis(26, 26, 0.00148, 0.00074, 0.006), SX, SY, z + 0.00295, { teinte: OR });
    for (const s of [-1, 1]) c.bloc('brosse', SX + s * 0.014, SY - 0.0305, z + 0.0042, 0.0105, 0.0055, 0.0014, '#b6bcc1', 0.0003);
  });
  c.cable('metal', [[SX + 0.0305, SY + 0.028, z + 0.0032], [SX + 0.0308, SY + 0.01, z + 0.0036], [SX + 0.0308, SY - 0.026, z + 0.0036], [SX + 0.0325, SY - 0.0315, z + 0.0046], [SX + 0.0345, SY - 0.0335, z + 0.0058]], 0.0008, '#c4c9ce', { segments: 14, cotes: 6 });

  /* Étage d'alimentation : selfs, condensateurs, radiateurs reliés par un caloduc */
  for (let i = 0; i < 9; i += 1) {
    const y = SY - 0.0395 + i * 0.0099;
    c.bloc('mat', -0.0585, y - 0.0043, z + 0.0032, 0.0086, 0.0086, 0.006, '#4b525a', 0.0009);
    if (i % 2 === 0) c.fin(() => c.imprimer('r47', { h: 0.0038 }, -0.0585, y, z + 0.0063));
  }
  for (let i = 0; i < 6; i += 1) {
    const x = SX - 0.0205 + i * 0.0099;
    c.bloc('mat', x, 0.1035 - 0.0043, z + 0.0032, 0.0086, 0.0086, 0.006, '#4b525a', 0.0009);
    if (i % 2 === 1) c.fin(() => c.imprimer('r47', { h: 0.0038 }, x, 0.1035, z + 0.0063));
  }
  for (let i = 0; i < 6; i += 1) c.condensateur(SX + 0.0325, SY - 0.026 + i * 0.0105, z, 'z', 0.0031, 0.0078, { manchon });
  for (let i = 0; i < 4; i += 1) c.condensateur(SX - 0.022 + i * 0.0145, SY - 0.0375, z, 'z', 0.0031, 0.0078, { manchon });
  const zr = z + 0.0044;
  dissipateur(c, habit, [[-0.0905, 0.02], [-0.0705, 0.02], [-0.066, 0.0245], [-0.066, 0.11], [-0.0725, 0.1165], [-0.0905, 0.1165]], zr, 0.0205, corps, { rainures: 11, sens: 'y' });
  dissipateur(c, habit, [[-0.06, 0.111], [0.012, 0.111], [0.0165, 0.1155], [0.0165, 0.134], [-0.06, 0.134]], zr, 0.0205, corps, { rainures: 9 });
  c.cable('metal', [[-0.078, 0.03, zr + 0.009], [-0.078, 0.1, zr + 0.009], [-0.0765, 0.118, zr + 0.009], [-0.066, 0.1235, zr + 0.009], [-0.05, 0.1235, zr + 0.009]], 0.003, '#c98a5a', { segments: 18, cotes: 7 });
  // Capot des sorties
  const capot = [[-0.1215, -0.0115], [-0.103, -0.0115], [-0.0925, -0.001], [-0.0925, 0.1225], [-0.0985, 0.1435], [-0.1215, 0.1435]];
  c.forme('grain', plaque(capot, 0.0355, { biseau: 0.0016 }), 0, 0, z + 0.001, { teinte: teinteCapot });
  c.forme(habit, plaque([[-0.119, 0.0], [-0.1045, 0.0], [-0.0955, 0.0085], [-0.0955, 0.058], [-0.119, 0.0815]], 0.0014, { biseau: 0.0005 }), 0, 0, z + 0.036, { teinte: second });
  c.imprimer(`mere-${niveau}`, { h: 0.0125 }, -0.1075, 0.112, z + 0.0367, { rz: DEMI, teinte: '#ffffff' });
  if (accent) c.forme('lumineux', barreRGB(0.0014, 0.1, 0.0006, 'y', 0.58, 0.9), -0.094, 0.06, z + 0.0366, { couleurs: true });
  sorties(c, niveau);

  /* Mémoire : quatre emplacements et leurs loquets */
  for (let i = 0; i < 4; i += 1) {
    const x = CM.ram + i * 0.0098;
    c.bloc('plastique', x, SY - 0.0665, z + 0.0042, 0.0062, 0.133, 0.0084, i % 2 ? '#15171a' : second, 0.0005);
    if (beau) for (const s of [-1, 1]) c.grain('brosse', x + s * 0.0033, SY, z + 0.0038, 0.0005, 0.129, 0.0066, '#cfd4d8');
    c.grain('mat', x, SY, z + 0.00846, 0.0016, 0.127, 0.0002, '#000000');
    c.bloc('plastique', x, SY + 0.0145, z + 0.0082, 0.0024, 0.0016, 0.0012, i % 2 ? '#15171a' : second, 0.0002);
    for (const s of [-1, 1]) {
      c.bloc('plastique', x, SY + s * 0.0695 - 0.0032, z + 0.0056, 0.0064, 0.0064, 0.0112, '#d6dbdf', 0.0008);
      c.bloc('plastique', x, SY + s * 0.0705 - 0.0026, z + 0.0122, 0.0056, 0.0052, 0.0034, '#e6eaec', 0.0009, { rx: s * -0.35 });
    }
  }

  /* Extensions, SSD et puce principale */
  connecteur(c, CM.pcie[0], ...CM.slot, true);
  connecteur(c, CM.pcie[1], ...CM.slot, beau);
  connecteur(c, -0.122, CM.slot[0], CM.slot[0] + 0.0255, false);
  const ssd = (y, x0, x1) => {
    dissipateur(c, habit, [[x0, y - 0.0098], [x1 - 0.0065, y - 0.0098], [x1, y - 0.0033], [x1, y + 0.0098], [x0 + 0.0065, y + 0.0098], [x0, y + 0.0033]], z + 0.003, 0.0072, corps, {});
    for (let i = 0; i < 4; i += 1) c.grain('mat', x0 + 0.024 + i * 0.0034, y, z + 0.01026, 0.0011, 0.0135, 0.0002, '#0b0c0e', { rz: -0.5 });
    c.imprimer('m2', { h: 0.0062 }, x1 - 0.016, y, z + 0.0103, { teinte: m2 });
    c.vis(x0 + 0.0062, y - 0.0045, z + 0.0102, 'z', 0.002, '#cfd4d8', { segments: 9 });
    c.vis(x1 - 0.0052, y + 0.0045, z + 0.0102, 'z', 0.002, '#cfd4d8', { segments: 9 });
  };
  ssd(0.0165, -0.056, 0.032);
  ssd(-0.0425, -0.0745, 0.0145);
  ssd(-0.1035, -0.056, 0.032);
  // Radiateur de la puce principale : deux étages décalés, et le nom
  dissipateur(c, habit, [[0.041, -0.114], [0.1035, -0.114], [0.1075, -0.11], [0.1075, -0.058], [0.0985, -0.049], [0.041, -0.049]], z + 0.002, 0.0072, second, {});
  dissipateur(c, habit, [[0.0435, -0.1115], [0.0955, -0.1115], [0.1045, -0.1025], [0.1045, -0.0605], [0.0965, -0.0525], [0.0435, -0.0525]], z + 0.009, 0.0044, corps, {});
  c.imprimer(`mere-${niveau}`, { h: 0.027 }, 0.0675, -0.0835, z + 0.0136, { teinte: '#ffffff' });
  for (let i = 0; i < 6; i += 1) c.grain('mat', 0.0905 + i * 0.0019, -0.0985 + i * 0.0034, z + 0.01346, 0.0008, 0.011, 0.0002, '#0b0c0e', { rz: -0.5 });
  if (accent) c.grain('lumineux', 0.0725, -0.1094, z + 0.0137, 0.052, 0.0013, 0.0006, accent);

  /* Alimentation, données, têtes de ventilateurs */
  c.alveoles(0.1155, 0.0305, z, 2, 12, 0.0042, 0.0118, { teinte: '#d9dcd8', fond: '#17191c' });
  c.bloc('plastique', 0.1225, 0.0275, z + 0.0075, 0.0022, 0.0075, 0.0062, '#cfd2ce', 0.0005);
  c.alveoles(-0.0795, 0.1445, z, 4, 2, 0.0042, 0.0118, { teinte: '#17191c' });
  c.alveoles(-0.0595, 0.1445, z, beau ? 4 : 2, 2, 0.0042, 0.0118, { teinte: '#17191c' });
  c.fin(() => {
    for (const [x, y] of [[0.024, 0.1405], [0.0375, 0.1385], [0.1, -0.008], [-0.0995, -0.066]]) {
      c.bloc('plastique', x, y - 0.0028, z + 0.0012, 0.0105, 0.0056, 0.0024, '#e6e9ea', 0.0003);
      for (let k = 0; k < 4; k += 1) c.grain('metal', x - 0.0038 + k * 0.00254, y, z + 0.0044, 0.0006, 0.0006, 0.0062, OR);
    }
    // Rangée de broches du bas
    for (const [x, n] of [[-0.1, 5], [-0.062, 4], [-0.036, 5], [-0.004, 5], [0.026, 4], [0.092, 5]]) {
      c.bloc('plastique', x, -0.1495, z + 0.0012, n * 0.00254 + 0.0006, 0.0056, 0.0024, '#15171a', 0.0003);
      for (let i = 0; i < n; i += 1) for (const s of [-1, 1]) c.grain('metal', x + (i - (n - 1) / 2) * 0.00254, -0.1467 + s * 0.00127, z + 0.0042, 0.0006, 0.0006, 0.006, OR);
    }
  });
  // USB interne, SATA couchés sur le bord droit
  c.bloc('plastique', 0.1125, -0.0375, z + 0.0056, 0.018, 0.0088, 0.0112, '#2f6fd0', 0.0008);
  c.grain('mat', 0.1125, -0.0331, z + 0.0113, 0.0155, 0.0062, 0.0002, '#0a1a33');
  for (let i = 0; i < 4; i += 1) {
    const y = -0.0535 - Math.floor(i / 2) * 0.0 - i * 0.0155;
    c.bloc('plastique', 0.1165, y - 0.0066, z + 0.0042, 0.0135, 0.0132, 0.0084, '#22262b', 0.0006);
    c.grain('mat', 0.12335, y, z + 0.0044, 0.0002, 0.0106, 0.0054, '#000000');
    c.grain('plastique', 0.1222, y, z + 0.0036, 0.0026, 0.0082, 0.0012, '#15171a');
  }
  // Pile, puces, écran de contrôle, boutons, condensateurs audio
  c.rond('metal', 0.0205, -0.0405, z, 'z', [[0.0112, 0], [0.0112, 0.0016], [0.0102, 0.0022], [0.01, 0.0034], [0.0094, 0.0038], [0, 0.0038]], '#d7dce0', 26);
  c.fin(() => {
    for (const [a, b] of [[0.0052, 0.0011], [0.0011, 0.0052]]) c.grain('mat', 0.0205, -0.0405, z + 0.00385, a, b, 0.0001, '#8f969c');
    c.puce(-0.101, -0.079, z, 0.0085, 0.0085, 0.0011, { pattes: 9, cotes: 4 });
    c.puce(-0.1, -0.0325, z, 0.0095, 0.0095, 0.0011, { pattes: 10, cotes: 4 });
    c.puce(0.0265, -0.1255, z, 0.0052, 0.0072, 0.0014, { pattes: 4 });
    c.puce(0.052, -0.129, z, 0.011, 0.011, 0.0012, { pattes: 12, cotes: 4 });
    c.puce(0.0985, 0.0085, z, 0.0062, 0.0062, 0.001, { pattes: 6, cotes: 4 });
    c.puce(0.0265, -0.0265, z, 0.0062, 0.0082, 0.0013, { pattes: 5 });
    for (const [i, teinte] of [[0, '#c4392c'], [1, '#17191c']]) {
      c.bloc('plastique', 0.0875 + i * 0.0105, 0.1405, z + 0.0013, 0.0074, 0.0074, 0.0026, '#cfd4d8', 0.0003);
      c.rond('plastique', 0.0875 + i * 0.0105, 0.1442, z + 0.0026, 'z', [[0.0027, 0], [0.0027, 0.0012], [0, 0.0014]], teinte, 12);
    }
    const semer = (n, cx, cy, dx, dy) => {
      for (let i = 0; i < n; i += 1) {
        const a = Math.abs(Math.sin(i * 127.1 + cx * 991)) * 43758.5453;
        const b = Math.abs(Math.sin(i * 311.7 + cy * 577)) * 24634.6345;
        c.cms(cx + ((a % 1) - 0.5) * dx, cy + ((b % 1) - 0.5) * dy, z, 0.0019, 0.001, ['#8a6a4a', '#15171a', '#3d434a'][i % 3]);
      }
    };
    semer(16, SX, SY - 0.0445, 0.046, 0.005);
    semer(12, 0.031, 0.02, 0.016, 0.03);
    semer(12, 0.029, -0.075, 0.014, 0.03);
    semer(14, -0.1, -0.105, 0.03, 0.03);
  });
  c.bloc('plastique', 0.1085, 0.1395, z + 0.0022, 0.0125, 0.0082, 0.0044, '#15171a', 0.0004);
  c.imprimer('debug', { h: 0.0062 }, 0.1085, 0.1436, z + 0.0045, { neon: true });
  for (let i = 0; i < 6; i += 1) c.condensateur(-0.1135 + (i % 3) * 0.0082, -0.121 - Math.floor(i / 3) * 0.0092, z, 'z', 0.003, 0.0082, { manchon: '#b98a3c', repere: '#2a2018' });
  if (beau) c.forme('lumineux', barreRGB(0.0008, 0.072, 0.0014, 'y', 0.62, 0.95), 0.1213, -0.108, z - 0.0004, { couleurs: true });
  return finir(c);
}

/* Processeur : face gravée vers +z. */

export function processeur(niveau) {
  const c = atelier();
  const capot = ['#dfe2e4', '#dfe2e4', '#e6e9eb', '#e9d29c', '#3a3d42'][niveau];
  // Circuit avec ses deux encoches de détrompage
  const cote = (s) => [[s * 0.02, -s * 0.0194], [s * 0.02, 0.0062 - s * 0.0012], [s * 0.0188, 0.0062 - s * 0.0007], [s * 0.0188, 0.0062 + s * 0.0007], [s * 0.02, 0.0062 + s * 0.0012], [s * 0.02, s * 0.0194], [s * 0.0194, s * 0.02], [-s * 0.0194, s * 0.02]];
  c.forme('circuit', plaque([...cote(1), ...cote(-1)], 0.0013, { biseau: 0 }), 0, 0, -0.0006, { teinte: niveau >= 3 ? '#ffffff' : '#8fdcae' });
  // Capot : une semelle à oreilles, puis le plateau
  const e = 0.0168;
  const semelle = [[-0.0085, -e - 0.0018], [0.0085, -e - 0.0018], [0.0095, -e], [e, -e], [e, -0.0085], [e + 0.0018, -0.0075], [e + 0.0018, 0.0075], [e, 0.0085], [e, e], [0.0095, e], [0.0085, e + 0.0018], [-0.0085, e + 0.0018], [-0.0095, e], [-e, e], [-e, 0.0085], [-e - 0.0018, 0.0075], [-e - 0.0018, -0.0075], [-e, -0.0085], [-e, -e], [-0.0095, -e]];
  c.forme('brosse', plaque(semelle, 0.0014, { biseau: 0.0003 }), 0, 0, 0.0008, { teinte: capot });
  c.forme('brosse', plaque(coupe(0.0292, 0.0292, 0.0014), 0.0017, { biseau: 0.0005 }), 0, 0, 0.0021, { teinte: capot });
  c.imprimer(`cpu-${niveau}`, { h: 0.0272 }, 0, 0, 0.00385);
  c.fin(() => {
    // Condensateurs autour du capot, repère du coin, et contacts dorés dessous
    for (let i = 0; i < 9; i += 1) for (const s of [-1, 1]) if (Math.abs(i - 4) > 0) c.cms(-0.0128 + i * 0.0032, s * 0.0186, 0.0007, 0.0015, 0.0008, '#8a6a4a', 0.0005);
    c.forme('metal', plaque(contour([[-0.0193, -0.0193], [-0.0168, -0.0193], [-0.0193, -0.0168]]), 0.0001, { biseau: 0 }), 0, 0, 0.0007, { teinte: OR });
    c.forme('metal', semis(28, 28, 0.00134, 0.00088, 0.0055), 0, 0, -0.00066, { ry: Math.PI, teinte: OR });
    for (let i = 0; i < 12; i += 1) c.cms(((i % 4) - 1.5) * 0.0022, (Math.floor(i / 4) - 1) * 0.0026, -0.0011, 0.0014, 0.0008, '#8a6a4a', 0.0005);
  });
  const g = finir(c);
  g.scale.setScalar(1.12);
  return g;
}

/* Mémoire : deux barrettes debout, contacts vers -z. */

const RAM = [
  null,
  { coque: '#2c3137', second: '#434a52', crete: '#383e45' },
  { coque: '#d0d5d9', second: '#9aa2a9', crete: '#e2e6e8', lueur: '#6fe3ff' },
  { coque: '#1b1d21', second: '#aab2b9', crete: '#26292e', lueur: 'rgb' },
  { coque: '#15171a', second: '#c99a5c', crete: '#e2bb7a', lueur: '#ffb35c' },
];

function barrette(c, x, niveau) {
  const s = RAM[niveau];
  const [y0, y1] = [-0.0665, 0.0665];
  // Circuit au contour d'une vraie barrette, avec l'encoche décalée
  const bord = -0.0165;
  const dessin = plaque([[y0, bord], [0.0035, bord], [0.0035, bord + 0.0034], [0.0053, bord + 0.0034], [0.0053, bord], [y1, bord], [y1, -0.0035], [y1 - 0.0014, -0.0015], [y1, 0.0005], [y1, 0.0145], [y0, 0.0145], [y0, 0.0005], [y0 + 0.0014, -0.0015], [y0, -0.0035]], 0.0012, { biseau: 0 });
  // Le contour est dessiné dans le plan (y, z) : un quart de tour autour de chaque axe le met en place.
  c.forme('circuit', dessin, x - 0.0006, 0, 0, { rx: DEMI, ry: DEMI, teinte: niveau ? '#ffffff' : '#9fe0b8' });
  c.fin(() => {
    for (let i = 0; i < 46; i += 1) {
      const y = y0 + 0.0032 + i * 0.00278;
      if (y > 0.0018 && y < 0.007) continue;
      for (const cote of [-1, 1]) c.grain('metal', x + cote * 0.00065, y, bord + 0.0023, 0.0001, 0.0018, 0.0036, OR);
    }
  });
  if (!s) {
    // Entrée de gamme : puces nues et autocollant
    for (let i = 0; i < 8; i += 1) {
      const y = -0.0585 + i * 0.0148 + (i > 3 ? 0.0132 : 0);
      for (const cote of [-1, 1]) {
        c.bloc('plastique', x + cote * 0.0011, y - 0.0052, 0.002, 0.001, 0.0104, 0.0125, '#17191c', 0.0002);
        c.fin(() => { c.grain('mat', x + cote * 0.00163, y + 0.002, 0.003, 0.0001, 0.0055, 0.0011, '#7d848b'); c.grain('mat', x + cote * 0.00163, y + 0.001, 0.0, 0.0001, 0.0034, 0.0009, '#7d848b'); });
      }
    }
    c.bloc('plastique', x + 0.0011, -0.0022, 0.0045, 0.001, 0.0056, 0.0062, '#17191c', 0.0002);
    c.imprimer('ram-0', { h: 0.0112 }, x + 0.00172, -0.036, 0.0036, { ry: DEMI, rz: DEMI });
    return;
  }
  const haut = [0, 0.0185, 0.0215, 0.0235, 0.0262][niveau];
  for (const cote of [-1, 1]) {
    // Coque en tôle pliée, dessus en dents de scie, renfort au centre
    const crete = niveau === 1 ? [[y1, haut], [y1 - 0.012, haut + 0.0022], [0.022, haut + 0.0022], [0.016, haut - 0.0008], [-0.016, haut - 0.0008], [-0.022, haut + 0.0022], [y0 + 0.012, haut + 0.0022], [y0, haut]]
      : [[y1, haut - 0.0045], [y1 - 0.0045, haut], [y0 + 0.0045, haut], [y0, haut - 0.0045]];
    const coque = plaque([[y0, -0.0098], [y0 + 0.003, -0.0118], [y1 - 0.003, -0.0118], [y1, -0.0098], ...crete], 0.0017, { biseau: 0.0005 });
    c.forme('brosse', coque, x + (cote > 0 ? 0.0009 : -0.0026), 0, 0, { rx: DEMI, ry: DEMI, teinte: s.coque });
    const plat = plaque([[-0.05, -0.0085], [0.046, -0.0085], [0.05, -0.0045], [0.05, haut - 0.0092], [0.042, haut - 0.0062], [-0.046, haut - 0.0062], [-0.05, haut - 0.0092]], 0.0008, { biseau: 0.0003 });
    c.forme('brosse', plat, x + (cote > 0 ? 0.0024 : -0.0032), 0, 0, { rx: DEMI, ry: DEMI, teinte: s.second });
    c.fin(() => {
      for (let i = 0; i < 6; i += 1) c.grain('mat', x + cote * 0.00325, 0.0285 + i * 0.0032, haut * 0.5 - 0.0072, 0.0002, 0.0011, haut * 0.56, '#0c0e10', { rx: 0.42 });
      for (const y of [-0.0565, 0.0565]) c.vis(x + cote * 0.0026, y, 0.0035, cote > 0 ? 'x' : '-x', 0.0016, '#cfd4d8', { segments: 8 });
    });
    c.imprimer(`ram-${niveau}`, { h: 0.0098 }, x + cote * 0.00325, -0.0165, 0.0018, { ry: cote * DEMI, rz: cote * DEMI });
  }
  if (s.lueur) {
    // Barre diffusante au sommet, tenue par des griffes
    if (s.lueur === 'rgb') c.forme('lumineux', barreRGB(0.0052, 0.117, 0.0056, 'y', 0.5, 1.45), x, 0, haut + 0.0012, { couleurs: true });
    else c.grain('lumineux', x, 0, haut + 0.0012, 0.0052, 0.117, 0.0056, s.lueur);
    for (const y of [-0.0625, -0.0205, 0.0205, 0.0625]) c.bloc('brosse', x, y - 0.0022, haut + 0.0006, 0.0072, 0.0044, 0.0074, s.crete, 0.0006);
  } else {
    for (let i = 0; i < 11; i += 1) c.bloc('brosse', x, -0.0575 + i * 0.0115 - 0.0038, haut + 0.0002, 0.0052, 0.0076, 0.0034, s.crete, 0.0006);
  }
}

export function memoire(niveau) {
  const c = atelier();
  for (const x of [-0.0098, 0.0098]) barrette(c, x, niveau);
  return finir(c);
}

