import { SphereGeometry } from '../../../lib/three.js';
import { membre } from '../../surfaces.js';
import { CUIVRE, plaque } from '../atelier.js';
import { boule, cristal, galette, jeton, peindre, tore } from './formes.js';
import { mobile } from './helices.js';
import { LARGE as L } from './module.js';

/** Les cartes de la fin : un arbre, un chandelier d'or, un cristal, une étoile, un trou noir. Voir module.js. */

const TAU = Math.PI * 2;
const DEMI = Math.PI / 2;
const DORE = '#f0bd52';

/** Hasard toujours le même, de 0 à 1. */
const alea = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Un arbre qui calcule. Ses fruits s'allument quand il a trouvé. */
const bonsai = {
  h: 0.268, p: 0.092, coque: '#2f5f8f', bord: '#d9b064', sombre: '#20364d', texte: '#fff3d6', lueur: '#ffe27a',
  batir(k) {
    const { c } = k;
    k.semelle(0.062);
    // Un pot d'émail bleu, ses pieds, son circuit doré
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.bloc('laque', sx * 0.036, 0.0255, sz * 0.017, 0.016, 0.006, 0.012, '#26507a', 0.0016);
    c.bloc('laque', 0, 0.0305, 0, 0.1, 0.037, 0.056, this.coque, 0.0058);
    c.bloc('laque', 0, 0.0635, 0, 0.1085, 0.0068, 0.0625, '#3a71a8', 0.0022);
    c.grain('mat', 0, 0.0698, 0, 0.0965, 0.0012, 0.0505, '#4a3524');
    c.decalquer('logo-Bonsaï', { h: 0.0142 }, -0.0125, 0.0495, 0.0283, { teinte: this.bord });
    c.decalquer('feuilles', { h: 0.0225 }, 0.0325, 0.0485, 0.0283, { teinte: this.bord });
    // La mousse, deux cailloux, une lanterne de pierre
    for (const [x, z, r, t] of [[-0.028, 0.0095, 0.0165, '#5d8a3a'], [0.0245, -0.008, 0.0175, '#6d9a45'], [0.008, 0.0135, 0.0115, '#4f7a33'], [-0.0355, -0.0115, 0.0115, '#7aa64e']]) c.forme('laque', new SphereGeometry(r, k.n(9, 6), k.n(4, 2), 0, TAU, 0, DEMI), x, 0.0698, z, { sy: 0.34, teinte: t });
    c.forme('mat', boule(0.0062, 0), 0.0355, 0.0725, 0.0125, { sy: 0.7, teinte: '#8d9296' });
    for (const [y, l, h, t] of [[0.0705, 0.0085, 0.0026, '#a9aeb1'], [0.0731, 0.0036, 0.0062, '#9aa0a3'], [0.0793, 0.0088, 0.0022, '#a9aeb1'], [0.0815, 0.0058, 0.0056, '#b9bdbf'], [0.0871, 0.0104, 0.0024, '#8d9296'], [0.0895, 0.0042, 0.003, '#a9aeb1']]) c.grain('mat', -0.0405, y + h / 2, 0.0142, l, h, l, t);
    c.grain('lumineux', -0.0405, 0.0843, 0.0172, 0.0032, 0.0034, 0.0004, '#ffd27a');
    // Le tronc se tord, les branches partent, un fil de cuivre les guide
    const tronc = [[0.004, 0.068, 0], [0.0175, 0.094, 0.004], [-0.0045, 0.121, 0.001], [0.0135, 0.15, -0.002], [0.0015, 0.183, 0]];
    const epais = [0.0112, 0.0088, 0.0072, 0.0056, 0.0038];
    for (let i = 0; i < 4; i += 1) c.forme('plastique', membre(tronc[i], tronc[i + 1], [epais[i], epais[i + 1]], { cotes: 7, rangs: 2 }), 0, 0, 0, { teinte: i % 2 ? '#6b4a33' : '#5c3f2b' });
    for (const a of [0.6, 2.4, 4.4]) c.forme('plastique', membre([0.004, 0.0755, 0], [0.004 + Math.cos(a) * 0.019, 0.0695, Math.sin(a) * 0.0155], [0.0068, 0.0026], { cotes: 6, rangs: 2 }), 0, 0, 0, { teinte: '#5c3f2b' });
    const branches = [[[0.015, 0.099, 0.004], [0.0405, 0.114, 0.0085]], [[-0.002, 0.12, 0.001], [-0.0365, 0.136, 0.006]], [[0.004, 0.135, 0], [0.0385, 0.158, -0.0085]], [[0.0105, 0.154, -0.002], [-0.0285, 0.181, -0.006]]];
    for (const [a, b] of branches) c.forme('plastique', membre(a, b, [0.0042, 0.0022], { cotes: 6, rangs: 2 }), 0, 0, 0, { teinte: '#6b4a33' });
    c.cable('metal', Array.from({ length: 34 }, (_, i) => { const t = i / 33; const y = 0.076 + t * 0.07; const x = y < 0.094 ? 0.004 + ((y - 0.068) / 0.026) * 0.0135 : y < 0.121 ? 0.0175 - ((y - 0.094) / 0.027) * 0.022 : -0.0045 + ((y - 0.121) / 0.029) * 0.018; const r = 0.0118 - t * 0.0042; return [x + Math.cos(i * 0.95) * r, y, Math.sin(i * 0.95) * r]; }), 0.0009, '#e08a4f', { segments: k.n(54, 26), cotes: k.n(4, 3) });
    // Des nuages de feuillage, plus clairs sur le dessus
    const nuages = [[0.0405, 0.121, 0.009, 0.0185], [-0.0365, 0.1435, 0.0065, 0.0205], [0.0365, 0.1665, -0.0085, 0.0195], [-0.0265, 0.1885, -0.006, 0.0205], [0.0055, 0.2035, 0.002, 0.0245], [0.0185, 0.219, -0.002, 0.0155], [-0.0125, 0.2225, 0.003, 0.0145]];
    nuages.forEach(([x, y, z, r], i) => {
      for (const [dy, q, t] of [[0, 1, i % 2 ? '#2f6b34' : '#37763a'], [r * 0.32, 0.8, i % 2 ? '#4f9a45' : '#5aa84c'], [r * 0.56, 0.5, '#86c45c']]) {
        const g = boule(r * q, k.leger && q < 1 ? 0 : 1);
        const { position } = g.attributes;
        for (let j = 0; j < position.count; j += 1) { const m = 0.88 + 0.26 * alea(Math.round((position.getX(j) + position.getY(j) * 3 + position.getZ(j) * 7) * 9000), i + 1); position.setXYZ(j, position.getX(j) * m, position.getY(j) * m, position.getZ(j) * m); }
        g.computeVertexNormals();
        c.forme('laque', g, x, y + dy, z, { sy: 0.62, sz: 0.94, ry: i, teinte: t });
      }
      for (let j = 0; j < k.n(2, 1); j += 1) c.forme('lumineux', boule(0.0021, 0), x + (alea(i, j + 3) - 0.5) * r * 1.7, y - r * 0.24 + alea(i, j + 5) * r * 0.6, z + r * 0.86, { teinte: j ? '#ffb35c' : this.lueur });
    });
    k.cables(0.062, -0.0345);
  },
  loin(c) {
    c.grain('plastique', 0, 0.051, 0, 0.106, 0.041, 0.058, this.coque);
    c.grain('plastique', 0.004, 0.115, 0, 0.013, 0.1, 0.013, '#5c3f2b');
    for (const [x, y, r, t] of [[0.036, 0.125, 0.021, '#37763a'], [-0.033, 0.148, 0.0225, '#4f9a45'], [0.032, 0.17, 0.021, '#4f9a45'], [-0.003, 0.207, 0.031, '#5aa84c']]) c.forme('plastique', boule(r, 0), x, y, 0, { sy: 0.66, teinte: t });
    c.grain('lumineux', 0.012, 0.196, 0.026, 0.005, 0.005, 0.005, this.lueur);
  },
};

/** Le chandelier d'or d'un ordinateur quantique : chaque étage est plus froid que celui du dessus. */
const quantum = {
  h: 0.29, p: 0.108, coque: '#17191d', bord: DORE, sombre: '#1f2226', texte: DORE, lueur: '#58c8ff',
  batir(k) {
    const { c } = k;
    k.semelle(0.066);
    const etages = [[0.2585, 0.0495], [0.2205, 0.0445], [0.1845, 0.0385], [0.1515, 0.0315], [0.1225, 0.0245], [0.0985, 0.0175]];
    for (const [i, [y, r]] of etages.entries()) {
      c.rond('metal', 0, y, 0, 'y', [[0, -0.0016], [r - 0.001, -0.0016], [r, -0.0008], [r, 0.0012], [r - 0.0012, 0.0022], [0, 0.0022]].map(([a, b]) => [a, b]), i % 2 ? '#e2ab3f' : DORE, k.n(24, 14));
      if (i === etages.length - 1) break;
      const [y2, r2] = etages[i + 1];
      // Colonnettes, lignes coaxiales et petits filtres entre deux étages
      const n = 9 - i;
      for (let j = 0; j < n; j += 1) {
        const a = (j / n) * TAU + i * 0.4;
        const q = r2 * (j % 3 ? 0.8 : 0.52);
        c.grain('metal', Math.cos(a) * q, (y + y2) / 2, Math.sin(a) * q, j % 3 ? 0.0013 : 0.0034, y - y2 - 0.003, j % 3 ? 0.0013 : 0.0034, j % 3 ? '#dfe4e8' : '#d99a5c');
        if (j % 3 === 1) c.grain('metal', Math.cos(a) * q, (y + y2) / 2 + 0.004, Math.sin(a) * q, 0.0044, 0.0082, 0.0044, '#c77b4a');
      }
      // Rangée de vis sur la tranche du plateau
      c.fin(() => { for (let j = 0; j < 12; j += 1) { const a = (j / 12) * TAU; c.rond('metal', Math.cos(a) * (r - 0.0036), y + 0.0021, Math.sin(a) * (r - 0.0036), 'y', [[0.0014, 0], [0, 0.0009]], '#fff0c4', 6); } });
    }
    // Au bout, la puce dans son étui de cuivre, le point le plus froid de la ville
    c.rond('metal', 0, 0.0655, 0, 'y', [[0, 0], [0.0098, 0], [0.0112, 0.0014], [0.0112, 0.0225], [0.0094, 0.0245], [0.0094, 0.0315], [0, 0.0315]], '#d08a55', 20);
    c.rond('lumineux', 0, 0.0752, 0, 'y', [[0.0115, 0], [0.0118, 0.0006], [0.0118, 0.0052], [0.0115, 0.0058]], this.lueur, 20);
    for (const s of [0, Math.PI]) c.cable('metal', Array.from({ length: 21 }, (_, i) => [Math.cos(i * 0.9 + s) * 0.0125, 0.0985 + i * 0.00118, Math.sin(i * 0.9 + s) * 0.0125]), 0.0009, '#dfe4e8', { segments: k.n(32, 18), cotes: k.n(4, 3) });
    // Un voile de givre bleu, la cloche de verre et son cadre
    c.grain('lumineux', 0, 0.0268, 0, 0.082, 0.001, 0.05, '#2f86c9');
    c.rond('metal', 0, 0.0262, 0, 'y', [[0.0545, 0], [0.0545, 0.0052], [0.0525, 0.0066], [0.0495, 0.0066]], DORE, k.n(28, 16));
    c.rond('acrylique', 0, 0.0325, 0, 'y', [[0.0535, 0], [0.0535, 0.2215]], '#cfeaff', k.n(30, 16));
    c.bloc('brosse', 0, 0.262, 0, L, 0.0125, 0.07, this.coque, 0.0032);
    for (const s of [-1, 1]) c.bloc('brosse', s * (L / 2 - 0.0022), 0.0255, -0.0285, 0.0044, 0.24, 0.0088, this.coque, 0.0012);
    c.bloc('brosse', 0, 0.2735, 0.0035, 0.086, 0.0165, 0.058, this.coque, 0.0028);
    c.decalquer('logo-Quantum', { h: 0.0132 }, 0, 0.2817, 0.0327, { teinte: this.texte });
    c.decalquer('quantum-note', { h: 0.0052 }, 0, 0.268, 0.0352, { teinte: '#bfe6ff' });
    k.cables(0.286, -0.0385);
  },
  loin(c) {
    c.rond('metal', 0, 0.066, 0, 'y', [[0.0108, 0], [0.0108, 0.03], [0.0245, 0.057], [0.0075, 0.06], [0.0075, 0.085], [0.0335, 0.087], [0.0075, 0.09], [0.0075, 0.118], [0.043, 0.12], [0.0075, 0.123], [0.0075, 0.17], [0.0495, 0.19]], '#d9a03c', 7);
    c.grain('lumineux', 0, 0.0785, 0, 0.0215, 0.006, 0.0215, this.lueur);
    c.grain('plastique', 0, 0.272, 0, L, 0.024, 0.07, this.coque);
    for (const s of [-1, 1]) c.grain('plastique', s * (L / 2 - 0.0022), 0.145, -0.0285, 0.0044, 0.24, 0.0088, this.coque);
  },
};

/** Un cristal géant, dans sa roche, et un autre qui a décidé de flotter. */
const geode = {
  h: 0.28, p: 0.094, coque: '#3b3346', bord: '#c9a6ff', sombre: '#241f2c', texte: '#efe2ff', lueur: '#b07bff',
  batir(k) {
    const { c } = k;
    k.semelle(0.064);
    // La géode : de la roche dehors, des pointes dedans
    c.rond('mat', 0, 0.0255, 0, 'y', [[0.0435, 0], [0.0505, 0.0095], [0.0515, 0.0225], [0.0465, 0.0345], [0.0415, 0.0365], [0.0365, 0.0285], [0.0265, 0.0205], [0, 0.0165]], '#5a5262', 11, { sz: 0.8 });
    c.grain('lumineux', 0, 0.0452, 0, 0.044, 0.001, 0.034, '#7d3fe0');
    const pousse = [[0, 0, 0, 0.0125, 0.086, 0, 0], [-0.0205, 0.003, 0.3, 0.0092, 0.058, 0.06, 0.34], [0.0215, -0.004, 0.8, 0.0098, 0.066, -0.05, -0.32], [0.0085, 0.0175, 0.1, 0.0074, 0.041, 0.34, -0.16], [-0.0105, 0.0165, 0.5, 0.0066, 0.035, 0.42, 0.24], [-0.031, -0.0085, 0.2, 0.0064, 0.034, -0.2, 0.6], [0.0325, 0.0085, 0.9, 0.0062, 0.03, 0.24, -0.62], [0.003, -0.0185, 0.4, 0.0078, 0.05, -0.36, 0.05]];
    pousse.forEach(([x, z, ry, r, h, rx, rz], i) => {
      const o = { rx, ry, rz };
      if (!k.leger || i < 3) c.forme('acrylique', cristal(r, h, r * 1.7), x, 0.0415, z, { ...o, teinte: ['#b98cff', '#8f7bff', '#7ab8ff', '#e08cff'][i % 4], force: 1.5 });
      c.forme('laque', cristal(r * 0.66, h * 0.9, r * 1.2), x, 0.0425, z, { ...o, teinte: ['#7a45d9', '#5b46c9', '#3f7fd0', '#a848c9'][i % 4] });
      if (!k.leger) c.forme('lumineux', cristal(r * 0.2, h * 1.02, r * 0.5, 4), x, 0.0425, z, { ...o, teinte: '#eadcff' });
    });
    // Deux bras tiennent celui du haut sans le toucher
    const yc = 0.2005;
    for (const s of [-1, 1]) {
      c.cable('metal', [[s * 0.0475, 0.032, -0.0165], [s * 0.0535, 0.08, -0.0185], [s * 0.0535, 0.17, -0.0145], [s * 0.0475, 0.206, -0.006], [s * 0.0355, 0.2075, 0]], 0.0032, '#cfc6dd', { segments: k.n(16, 9), cotes: k.n(6, 4) });
      c.rond('metal', s * 0.0385, 0.2075, 0, s > 0 ? '-x' : 'x', [[0.0072, 0], [0.0072, 0.0026], [0.0032, 0.0098], [0, 0.0102]], this.bord, 12);
      c.forme('lumineux', boule(0.0022, 0), s * 0.0272, 0.2075, 0, { teinte: '#f4eaff' });
    }
    c.forme('lumineux', cristal(0.0034, 0.0295, 0.013, 6), 0, yc - 0.0085, 0, { teinte: '#f0e4ff' });
    c.forme('lumineux', cristal(0.0034, 0.0005, 0.013, 6), 0, yc - 0.0085, 0, { rx: Math.PI, teinte: '#f0e4ff' });
    k.tourner(mobile('cristal-volant', (m) => {
      for (const s of [-1, 1]) m.forme('acrylique', cristal(0.0165, 0.013, 0.0295, 6), 0, 0, 0, { rx: s * DEMI, teinte: '#c79bff', force: 1.7 });
    }, { brille: true }), 0, yc + 0.0065, 0, 0.55, { rx: -DEMI });
    k.tourner(mobile(`halo-cristal-${k.leger}`, (m) => { m.forme('metal', tore(0.0285, 0.0011, k.n(34, 20), k.n(5, 3)), 0, 0, 0, { teinte: this.bord }); for (let i = 0; i < 8; i += 1) m.grain('metal', Math.cos((i / 8) * TAU) * 0.0285, Math.sin((i / 8) * TAU) * 0.0285, 0, 0.0046, 0.0018, 0.0036, '#f0e4ff', { rz: (i / 8) * TAU }); }, { brille: true }), 0, yc + 0.0065, 0, -0.8, { rx: -DEMI + 0.34 });
    c.bloc('brosse', 0, 0.0295, 0.0375, 0.066, 0.0215, 0.0062, this.coque, 0.0018);
    c.decalquer('logo-Cristal', { h: 0.0132 }, 0, 0.0402, 0.0407, { teinte: this.texte });
    k.cables(0.062, -0.0375);
  },
  loin(c) {
    c.rond('plastique', 0, 0.0255, 0, 'y', [[0.045, 0], [0.051, 0.018], [0.043, 0.036], [0, 0.03]], '#5a5262', 7);
    for (const [x, r, h, rz, t] of [[0, 0.0125, 0.1, 0, '#8a55e6'], [-0.021, 0.0095, 0.066, 0.34, '#6f5be0'], [0.0215, 0.01, 0.074, -0.32, '#4f8fe0']]) c.forme('plastique', cristal(r, h - 0.02, 0.018, 5), x, 0.0425, 0, { rz, teinte: t });
    for (const s of [-1, 1]) c.forme('lumineux', cristal(0.0125, 0.0105, 0.026, 4), 0, 0.207, 0, { rx: s > 0 ? 0 : Math.PI, teinte: '#c79bff' });
  },
};

/** Un tokamak de poche : un anneau de plasma, tenu par des bobines. */
const plasma = {
  h: 0.276, p: 0.098, coque: '#e6e9eb', bord: '#ff7ad9', sombre: '#5f676e', texte: '#2b2f35', lueur: '#ff8ae2',
  batir(k) {
    const { c } = k;
    k.semelle(0.066);
    const [y, R] = [0.1395, 0.0375];
    const penche = { y, rx: -0.95 };
    c.dansRepere(penche, () => {
      c.forme('lumineux', tore(R, 0.0068, k.n(36, 20), k.n(6, 5)), 0, 0, 0, { teinte: '#ff5fd0' });
      c.forme('lumineux', tore(R, 0.0032, k.n(32, 18), k.n(4, 3)), 0, 0, 0.0062, { teinte: '#ffe3f8' });
      c.forme('acrylique', tore(R, 0.0112, k.n(32, 18), k.n(7, 5)), 0, 0, 0, { teinte: '#ffb0ee' });
      // Douze bobines en cuivre, carénées d'acier
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU;
        c.dansRepere({ x: Math.cos(a) * R, y: Math.sin(a) * R, rz: a }, () => {
          c.rond('metal', 0, -0.0026, 0, 'y', [[0.0122, 0], [0.0168, 0], [0.0168, 0.0052], [0.0122, 0.0052]], i % 2 ? '#d58a55' : '#cfd5d9', k.n(10, 7));
        });
      }
      // La colonne du milieu et son solénoïde
      c.rond('metal', 0, 0, -0.0285, 'z', [[0, 0], [0.0142, 0], [0.0156, 0.0016], [0.0156, 0.0555], [0.0142, 0.057], [0, 0.057]], '#dfe3e6', k.n(20, 12));
      for (let i = 0; i < 6; i += k.n(1, 2)) c.rond('metal', 0, 0, -0.0235 + i * 0.0088, 'z', [[0.0158, 0], [0.0168, 0.0008], [0.0168, 0.0032], [0.0158, 0.004]], CUIVRE, k.n(16, 10));
      c.rond('lumineux', 0, 0, 0.0288, 'z', [[0.0098, 0], [0.0094, 0.0004], [0, 0.0004]], '#ffd6f5', 18);
      for (const z of [-0.0188, 0.0188]) c.forme('metal', tore(R + 0.0098, 0.0022, k.n(34, 20), k.n(5, 3)), 0, 0, z, { teinte: '#aab2b8' });
    });
    k.tourner(mobile('filaments', (m) => { for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TAU + alea(i) * 0.4; const b = alea(i, 2) * TAU; m.grain('lumineux', Math.cos(a) * (R + Math.cos(b) * 0.0082), Math.sin(a) * (R + Math.cos(b) * 0.0082), Math.sin(b) * 0.0082, 0.0014, 0.0135, 0.0014, i % 2 ? '#ffffff' : '#ffc4f1', { rz: a }); } }, { brille: true }), 0, y, 0, 2.6, { rx: -0.95 });
    // Deux berceaux et leurs vérins, puis le bandeau du nom
    for (const s of [-1, 1]) {
      c.forme('brosse', plaque([[s * 0.0545, 0.0255], [s * 0.036, 0.0255], [s * 0.0375, 0.072], [s * 0.0465, 0.106], [s * 0.0545, 0.106]], 0.0125, { biseau: 0.0012 }), 0, 0, -0.0062, { teinte: this.coque });
      c.bloc('brosse', s * 0.0515, 0.106, -0.0042, 0.0075, 0.104, 0.0145, this.coque, 0.0014);
      c.cable('metal', [[s * 0.0245, 0.0275, 0.021], [s * 0.0275, 0.052, 0.027], [s * 0.0265, 0.078, 0.0305], [s * 0.021, 0.0935, 0.0275]], 0.0026, CUIVRE, { segments: 9, cotes: 5 });
      c.grain('lumineux', s * 0.0555, 0.158, 0.0032, 0.0006, 0.088, 0.0022, this.lueur);
    }
    c.bloc('brosse', 0, 0.209, -0.002, L, 0.0555, 0.054, this.coque, 0.0034);
    k.plaque(0.2362, 0.0266, { haut: 0.0465 });
    c.bloc('brosse', 0, 0.0255, 0.0235, 0.052, 0.026, 0.0135, this.coque, 0.0022);
    c.decalquer('plasma-note', { h: 0.0072 }, 0, 0.0412, 0.0306, { teinte: '#c23f9c' });
    k.cables(0.2645, -0.0315);
  },
  loin(c) {
    c.dansRepere({ y: 0.1395, rx: -0.95 }, () => {
      c.forme('lumineux', tore(0.0375, 0.0085, 12, 4), 0, 0, 0, { teinte: '#ff6fd6' });
      c.rond('metal', 0, 0, -0.028, 'z', [[0.0155, 0], [0.0155, 0.056], [0, 0.057]], '#cfd5d9', 7);
    });
    for (const s of [-1, 1]) c.grain('plastique', s * 0.0515, 0.118, -0.003, 0.0085, 0.184, 0.0145, this.coque);
    c.grain('plastique', 0, 0.237, -0.002, L, 0.055, 0.054, this.coque);
  },
};

/** Une bille d'antimatière qui ne doit toucher à rien. Vraiment à rien. */
const antimatiere = {
  h: 0.282, p: 0.092, coque: '#1b1d21', bord: '#ffc62e', sombre: '#131417', texte: '#ffc62e', lueur: '#a45cff', nomLong: true,
  batir(k) {
    const { c } = k;
    k.semelle(0.066);
    const y = 0.1485;
    for (const s of [-1, 1]) {
      const socle = s < 0 ? 0.0255 : 0.271;
      // Deux aimants face à face, leurs bobines, leur pointe
      c.rond('metal', 0, socle, 0, s < 0 ? 'y' : '-y', [[0.0475, 0], [0.0475, 0.0145], [0.0405, 0.0195], [0.0325, 0.0215], [0.0215, 0.0525], [0.0098, 0.0632], [0, 0.0642]], '#3a3f46', k.n(24, 14));
      for (let i = 0; i < 5; i += 1) c.forme('metal', tore(0.0322 - i * 0.0029, 0.0024, k.n(20, 12), k.n(4, 3)), 0, socle - s * (0.0255 + i * 0.0062), 0, { rx: DEMI, teinte: i % 2 ? '#c77b4a' : '#e2a06a' });
      c.rond('lumineux', 0, socle - s * 0.0635, 0, s < 0 ? 'y' : '-y', [[0.0088, 0], [0.0078, 0.0012], [0, 0.0014]], '#d9b0ff', 16);
      c.decalquer('danger', { l: 0.084, h: 0.0092 }, 0, socle - s * 0.0072, 0.0479, {});
    }
    // La bille : noire au centre, violette autour, et tout le reste s'en écarte
    c.forme('lumineux', boule(0.0082, 1), 0, y, 0, { teinte: '#1a0033' });
    c.forme('acrylique', new SphereGeometry(0.0106, k.n(14, 9), k.n(9, 6)), 0, y, 0, { teinte: '#b45cff', force: 2.4 });
    c.forme('acrylique', new SphereGeometry(0.0142, k.n(14, 9), k.n(9, 6)), 0, y, 0, { teinte: '#7a3cff', force: 1.6 });
    for (let i = 0; i < 7; i += 1) { const [a, b, d] = [alea(i) * TAU, (alea(i, 2) - 0.5) * 2.4, 0.0175 + alea(i, 3) * 0.006]; c.forme('lumineux', boule(0.0009, 0), Math.cos(a) * Math.cos(b) * d, y + Math.sin(b) * d, Math.sin(a) * Math.cos(b) * d, { teinte: '#e9d1ff' }); }
    // Trois anneaux qui tournent chacun à sa façon
    for (const [i, [R, v, rx, ry]] of [[0.0305, 0.9, 1.25, 0.2], [0.0355, -0.7, 0.5, 0.9], [0.0402, 0.5, 1.9, -0.7]].entries()) {
      k.tourner(mobile(`anneau-magnetique-${i}-${k.leger}`, (m) => {
        m.forme('metal', tore(R, 0.0014, k.n(32, 20), k.n(4, 3)), 0, 0, 0, { teinte: ['#ffc62e', '#dfe3e6', '#c77b4a'][i] });
        for (let j = 0; j < 4; j += 1) m.grain('metal', Math.cos((j / 4) * TAU) * R, Math.sin((j / 4) * TAU) * R, 0, 0.0042, 0.0072, 0.0042, '#3a3f46', { rz: (j / 4) * TAU });
      }, { brille: true }), 0, y, 0, v, { rx, ry });
    }
    c.rond('acrylique', 0, 0.0445, 0, 'y', [[0.0455, 0], [0.0455, 0.2075]], '#d9c4ff', k.n(28, 16));
    for (const s of [-1, 1]) c.bloc('brosse', s * (L / 2 - 0.0028), 0.0255, -0.0245, 0.0056, 0.2455, 0.0125, this.coque, 0.0014);
    c.bloc('brosse', 0, 0.2685, 0, L, 0.0142, 0.072, this.coque, 0.0034);
    c.decalquer('logo-Antimatière', { l: 0.066 }, 0, 0.2756, 0.0363, { teinte: this.texte });
    c.decalquer('antimatiere-note', { h: 0.0058 }, 0, 0.0163, 0.0332, { teinte: this.texte });
    k.cables(0.2825, -0.0395);
  },
  loin(c) {
    for (const s of [-1, 1]) c.rond('metal', 0, s < 0 ? 0.0255 : 0.271, 0, s < 0 ? 'y' : '-y', [[0.0475, 0], [0.0475, 0.0155], [0.0325, 0.022], [0.0125, 0.063], [0, 0.0642]], '#4a4f57', 8);
    c.forme('lumineux', boule(0.0145, 0), 0, 0.1485, 0, { teinte: '#a45cff' });
    for (const s of [-1, 1]) c.grain('plastique', s * (L / 2 - 0.0028), 0.148, -0.0245, 0.0056, 0.245, 0.0125, this.coque);
    c.grain('plastique', 0, 0.2755, 0, L, 0.0142, 0.072, this.coque);
    c.grain('lumineux', 0, 0.034, 0.0465, 0.06, 0.0065, 0.001, this.bord);
  },
};

/** Une toute petite étoile, et la cage dorée qui boit sa lumière. */
const etoile = {
  h: 0.268, p: 0.106, coque: '#2a2420', bord: DORE, sombre: '#1c1815', texte: '#ffe2a8', lueur: '#ffb52e',
  batir(k) {
    const { c } = k;
    k.semelle(0.066);
    const y = 0.1555;
    // Le soleil : des grains de lumière qui bougent, et une couronne
    k.tourner(mobile(`soleil-${k.leger}`, (m) => m.forme('lumineux', peindre(new SphereGeometry(0.0262, k.n(24, 14), k.n(16, 10)), (a, b, d, i) => { const v = alea(i, 3); return [v > 0.72 ? '#fff6c9' : v > 0.38 ? '#ffc637' : v > 0.12 ? '#ff9a1f' : '#ff7410']; }), 0, 0, 0, { couleurs: true }), { brille: true }), 0, y, 0, 0.35, { rx: -DEMI + 0.3 });
    c.forme('acrylique', new SphereGeometry(0.0292, k.n(16, 10), k.n(11, 7)), 0, y, 0, { teinte: '#ffb02e', force: 2.2 });
    c.forme('acrylique', new SphereGeometry(0.0332, k.n(16, 10), k.n(11, 7)), 0, y, 0, { teinte: '#ff8a1f', force: 1.4 });
    // Panneaux solaires hexagonaux, en ordre autour d'elle : il en manque, on voit le feu entre deux
    k.tourner(mobile(`cage-solaire-${k.leger}`, (m) => {
      for (const [lat, n, dec] of [[0.62, 7, 0], [0, 9, 0.35], [-0.62, 7, 0.2]]) for (let i = 0; i < n; i += 1) {
        if ((i * 5 + n) % 4 === 0) continue;
        const a = (i / n) * TAU + dec;
        const [x, z, v] = [Math.cos(a) * Math.cos(lat) * 0.0465, Math.sin(lat) * 0.0465, Math.sin(a) * Math.cos(lat) * 0.0465];
        m.dansRepere({ x, y: v, z, rz: a, ry: DEMI - lat }, () => {
          m.forme('metal', jeton(0.0118, 0.0011), 0, 0, 0, { teinte: DORE });
          m.forme('metal', jeton(0.0102, 0.0003), 0, 0, 0.001, { teinte: '#1c3f8f' });
          if (!k.leger) m.forme('metal', jeton(0.0102, 0.0003), 0, 0, -0.0002, { teinte: '#ffdf9a' });
        });
      }
      for (const z of [0.0142, -0.0142]) m.forme('metal', tore(0.0445, 0.0009, k.n(36, 20), 3), 0, 0, z, { teinte: DORE });
    }, { brille: true }), 0, y, 0, -0.28, { rx: -DEMI + 0.24 });
    // Une coupe de miroirs dorés, dessous, et trois bras qui la portent
    c.rond('metal', 0, 0.0515, 0, 'y', [[0, 0.0035], [0.0185, 0.0065], [0.0345, 0.0155], [0.0435, 0.0265], [0.0445, 0.026], [0.0355, 0.0135], [0.0185, 0.0035], [0, 0]].reverse(), DORE, k.n(24, 14));
    c.rond('metal', 0, 0.0255, 0, 'y', [[0.0335, 0], [0.0305, 0.0062], [0.0125, 0.0125], [0.0098, 0.0285]], '#3a322c', 22);
    c.rond('lumineux', 0, 0.0318, 0, 'y', [[0.0312, 0], [0.0305, 0.0009]], this.lueur, 24);
    for (const s of [-1, 1]) c.cable('metal', [[s * 0.0465, 0.0275, -0.0135], [s * 0.0532, 0.07, -0.0265], [s * 0.0535, 0.155, -0.0335], [s * 0.0465, 0.219, -0.0225], [s * 0.028, 0.2415, -0.008]], 0.0034, '#4a4038', { segments: k.n(16, 9), cotes: k.n(6, 4) });
    c.bloc('brosse', 0, 0.2375, -0.006, 0.084, 0.0265, 0.0355, this.coque, 0.0042);
    c.decalquer('logo-Étoile', { h: 0.0165 }, 0, 0.2525, 0.012, { teinte: this.texte });
    c.decalquer('detail-Étoile', { h: 0.0052 }, 0, 0.2425, 0.012, { teinte: this.texte });
    k.cables(0.262, -0.0275);
  },
  loin(c) {
    c.forme('lumineux', boule(0.0305, 1), 0, 0.1555, 0, { teinte: '#ffb52e' });
    c.forme('metal', tore(0.0445, 0.0026, 9, 3), 0, 0.1555, 0, { rx: 1.25, teinte: DORE });
    for (const s of [-1, 1]) c.grain('plastique', s * 0.0525, 0.133, -0.0265, 0.0062, 0.216, 0.0062, '#4a4038');
    c.rond('metal', 0, 0.0255, 0, 'y', [[0.0335, 0], [0.0125, 0.0125], [0.0185, 0.03], [0.0435, 0.052]], '#c98f35', 8);
    c.grain('plastique', 0, 0.2505, -0.006, 0.084, 0.0265, 0.0355, this.coque);
  },
};

/** Le bout du catalogue. La lumière y entre, elle n'en ressort pas. */
const trouNoir = {
  h: 0.284, p: 0.11, coque: '#0e0f12', bord: '#ff9a3c', sombre: '#08090a', texte: '#ffd9a8', lueur: '#ff9a3c',
  batir(k) {
    const { c } = k;
    k.semelle(0.066);
    const y = 0.1555;
    c.forme('lumineux', new SphereGeometry(0.0188, k.n(22, 14), k.n(14, 9)), 0, y, 0, { teinte: '#000000' });
    // La lumière qui frôle le bord, courbée tout autour
    const arc = (r) => peindre(galette(0.0194, 0.0312, k.n(40, 22), k.n(4, 3)), (a, b) => { const d = (Math.hypot(a, b) - 0.0194) / 0.0118; return [d < 0.2 ? '#fff4d9' : d < 0.45 ? '#ffc36a' : d < 0.7 ? '#e8741f' : '#5a1c05', r]; });
    c.forme('lumineux', arc(1), 0, y, 0, { rx: -0.16, couleurs: true });
    // Le disque : la matière tourne, blanche près du bord, rouge en s'éloignant
    k.tourner(mobile(`disque-accretion-${k.leger}`, (m) => m.forme('lumineux', peindre(galette(0.0238, 0.0545, k.n(52, 30), k.n(6, 4)), (a, b) => {
      const d = (Math.hypot(a, b) - 0.0238) / 0.0307;
      const t = Math.atan2(b, a);
      const strie = 0.62 + 0.38 * Math.sin(t * 3 + d * 11) * Math.sin(t * 7 - d * 23 + 1.3);
      return [d < 0.12 ? '#fff6e0' : d < 0.32 ? '#ffd08a' : d < 0.56 ? '#ff9a3c' : d < 0.8 ? '#c9501a' : '#4a1606', strie * (1.05 - d * 0.35)];
    }), 0, 0, 0, { couleurs: true }), { brille: true }), 0, y, 0, 1.1, { rx: -DEMI + 0.24, ry: 0.1 });
    // Ce qui n'a pas eu de chance
    k.tourner(mobile('debris', (m) => { for (let i = 0; i < 12; i += 1) { const [a, d] = [i * 2.4, 0.038 + alea(i, 4) * 0.0155]; m.forme('metal', boule(0.0011 + alea(i, 5) * 0.0012, 0), Math.cos(a) * d, Math.sin(a) * d, (alea(i, 6) - 0.5) * 0.0165, { teinte: '#8d8378' }); } }, { brille: true }), 0, y, 0, 0.7, { rx: -DEMI + 0.24, ry: 0.1 });
    // Quatre griffes et deux couronnes pour le tenir en place, on espère
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      c.cable('metal', [[s * 0.0405, 0.0275, t * 0.0245], [s * 0.0505, 0.052, t * 0.0385], [s * 0.0525, 0.088, t * 0.0405], [s * 0.0465, 0.1135, t * 0.0285], [s * 0.036, 0.1265, t * 0.0165]], 0.0036, '#2b2e33', { segments: k.n(11, 7), cotes: k.n(5, 4) });
      c.cable('metal', [[s * 0.0405, 0.262, t * 0.0225], [s * 0.0505, 0.243, t * 0.0365], [s * 0.052, 0.2165, t * 0.0375], [s * 0.0455, 0.1965, t * 0.0275], [s * 0.0355, 0.1855, t * 0.0165]], 0.0036, '#2b2e33', { segments: k.n(11, 7), cotes: k.n(5, 4) });
      for (const v of [0.1265, 0.1855]) c.forme('lumineux', boule(0.0026, 0), s * 0.0352, v, t * 0.0158, { teinte: this.lueur });
    }
    for (const [v, q] of [[0.0595, 0.0405], [0.2415, 0.0385]]) c.forme('metal', tore(q, 0.0032, k.n(26, 16), k.n(4, 3)), 0, v, 0, { rx: DEMI, teinte: '#3a3f46' });
    c.rond('metal', 0, 0.0255, 0, 'y', [[0.0435, 0], [0.0435, 0.0085], [0.0385, 0.0125], [0.0265, 0.0145], [0, 0.0145]], '#24272b', 26);
    c.rond('lumineux', 0, 0.0398, 0, 'y', [[0.0245, 0], [0.0235, 0.0006], [0.0205, 0.0006], [0.0195, 0]], this.lueur, 26);
    c.bloc('brosse', 0, 0.2585, 0, L - 0.004, 0.0255, 0.0655, this.coque, 0.0046);
    c.decalquer('logo-Trou noir', { h: 0.0168 }, 0, 0.2738, 0.033, { teinte: this.texte });
    c.decalquer('trou-note', { h: 0.0052 }, 0, 0.2638, 0.033, { teinte: '#c9a27a' });
    k.cables(0.282, -0.0375);
  },
  loin(c) {
    c.forme('lumineux', boule(0.0195, 0), 0, 0.1555, 0, { teinte: '#000000' });
    for (const s of [-1, 1]) for (const [y, h] of [[0.08, 0.082], [0.226, 0.066]]) c.grain('plastique', s * 0.0485, y, 0, 0.0055, h, 0.046, '#1b1d20');
    c.forme('lumineux', galette(0.0238, 0.054, 12, 1), 0, 0.1555, 0, { rx: -DEMI + 0.24, teinte: '#ff9a3c' });
    c.forme('lumineux', galette(0.0195, 0.0285, 10, 1), 0, 0.1555, 0, { rx: -0.16, teinte: '#ffc36a' });
    c.grain('plastique', 0, 0.034, 0, 0.082, 0.017, 0.06, '#24272b');
    c.grain('plastique', 0, 0.271, 0, L - 0.004, 0.0255, 0.0655, this.coque);
  },
};

export const FOLLES = { Bonsaï: bonsai, Quantum: quantum, Cristal: geode, Plasma: plasma, Antimatière: antimatiere, Étoile: etoile, 'Trou noir': trouNoir };
