import { ACIER, coupe, CUIVRE, OR, plaque } from '../atelier.js';
import { jeton } from './formes.js';
import { mobile } from './helices.js';
import { LARGE as L } from './module.js';

/** Modules de data center, du plus sage au plus étrange. Voir module.js. */

const TAU = Math.PI * 2;
const DEMI = Math.PI / 2;

/** Quatre montants, du dessus de la semelle jusqu'à y. */
const montants = (c, y, x, z, teinte, r = 0.0042) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.bloc('brosse', sx * x, 0.0255, sz * z, r * 2, y - 0.0255, r * 2, teinte, 0.0009); };

/** Des ailettes en plumes de chaque côté d'une arête bleue. */
const n150 = {
  h: 0.272, p: 0.052, coque: '#27457f', bord: '#b9cbe8', sombre: '#152848', texte: '#eaf1ff', lueur: '#8fc1ff',
  batir(k) {
    const { c, zf } = k;
    k.semelle();
    const plumes = k.n(15, 11);
    for (let i = 0; i < plumes; i += 1) for (const s of [-1, 1]) c.grain('metal', s * 0.0278, 0.052 + (i * 0.157) / (plumes - 1), -0.002, 0.0535, 0.0012, 0.041, i % 3 === 1 ? '#8fa9cf' : '#d3dae1', { rz: s * 0.52 });
    // L'arête : une chambre à vapeur, sa ligne de lumière, ses deux caloducs
    c.bloc('brosse', 0, 0.0255, 0.0015, 0.0142, 0.176, 0.05, this.coque, 0.0026);
    c.grain('lumineux', 0, 0.113, zf + 0.0009, 0.0026, 0.148, 0.0008, this.lueur);
    for (const s of [-1, 1]) {
      c.cable('metal', [[s * 0.0125, 0.03, 0.017], [s * 0.0135, 0.06, 0.0185], [s * 0.0135, 0.18, 0.0185], [s * 0.0125, 0.2, 0.017]], 0.0028, CUIVRE, { segments: 10, cotes: 6 });
      // Longerons qui ferment les ailes
      c.bloc('brosse', s * (L / 2 - 0.0016), 0.0255, -0.002, 0.0032, 0.178, 0.0435, this.coque, 0.0009);
      for (let i = 0; i < 6; i += 1) c.grain('mat', s * (L / 2 + 0.0001), 0.055 + i * 0.024, -0.002, 0.0002, 0.0085, 0.028, '#0d1830');
    }
    c.bloc('brosse', 0, 0.203, 0, L, 0.0625, k.p, this.coque, 0.0032);
    k.plaque(0.2342, zf + 0.0012);
    c.cable('metal', [[-0.034, 0.265, -0.0125], [-0.034, 0.273, -0.0125], [-0.029, 0.2775, -0.0125], [0.029, 0.2775, -0.0125], [0.034, 0.273, -0.0125], [0.034, 0.265, -0.0125]], 0.0021, this.bord, { segments: 14, cotes: 5 });
    k.cables(0.268);
  },
  loin(c) {
    c.grain('grain', 0, 0.109, 0, L, 0.178, 0.044, '#a9b5c4');
    c.grain('plastique', 0, 0.115, 0.002, 0.0145, 0.176, 0.05, this.coque);
    c.grain('lumineux', 0, 0.113, 0.0275, 0.003, 0.15, 0.001, this.lueur);
    c.grain('plastique', 0, 0.234, 0, L, 0.063, 0.052, this.coque);
  },
};

/** La carte dans son bain : elle bulle, au sens propre. */
const bain = {
  h: 0.274, p: 0.06, coque: '#d7dee2', bord: '#3fd8b4', sombre: '#7c878e', texte: '#16403a', lueur: '#6bffd8',
  batir(k) {
    const { c, zf } = k;
    k.semelle();
    montants(c, 0.226, L / 2 - 0.0045, zf - 0.0045, '#c4cdd2');
    c.grain('lumineux', 0, 0.0268, 0, L - 0.022, 0.0018, k.p - 0.02, this.lueur);
    // La cuve, le liquide et sa surface
    c.grain('acrylique', 0, 0.126, 0, L - 0.0045, 0.198, k.p - 0.0045, '#dffcf5');
    c.grain('acrylique', 0, 0.1175, 0, L - 0.009, 0.178, k.p - 0.009, '#39e3bb');
    c.grain('acrylique', 0, 0.2068, 0, L - 0.009, 0.0006, k.p - 0.009, '#b9ffee');
    // Dedans : un circuit debout, deux grosses puces, leur mémoire
    c.grain('circuit', 0, 0.115, -0.0085, 0.086, 0.156, 0.0026, '#ffffff', { force: 3 });
    for (const y of [0.078, 0.148]) {
      c.bloc('metal', 0, y - 0.018, -0.0032, 0.038, 0.036, 0.008, '#dfe4e7', 0.0012);
      c.decalquer(`logo-${k.nom}`, { l: 0.031 }, 0, y, 0.001, { teinte: '#39434a' });
      for (const s of [-1, 1]) for (const d of [-0.0105, 0.0105]) if (k.leger) c.grain('plastique', s * 0.0318, y + d, -0.0061, 0.0125, 0.0125, 0.0022, '#15171a'); else c.puce(s * 0.0318, y + d, -0.0072, 0.0125, 0.0125, 0.0022, { pattes: 3, textes: 1 });
    }
    for (let i = 0; i < 6; i += 1) c.rond('plastique', -0.031 + i * 0.0124, 0.113, -0.0072, 'z', [[0.0036, 0], [0.0036, 0.0082], [0.003, 0.0088], [0, 0.0088]], i % 2 ? '#26306b' : '#c9ced2', 8);
    // Les bulles montent en tournant
    k.tourner(mobile(`bulles-bain-${k.leger}`, (m) => {
      for (let i = 0; i < k.n(28, 12); i += 1) {
        const [a, d, y] = [i * 2.4, 0.013 + ((i * 0.618) % 1) * 0.009, ((i * 0.382) % 1) * 0.165 - 0.08];
        m.forme('acrylique', jeton(0.0011 + ((i * 7) % 5) * 0.00042, 0.0006, 7), Math.cos(a) * d * 1.05, Math.sin(a) * d * 1.05, y, { rx: DEMI, ry: a, teinte: '#ffffff', force: 2.4 });
      }
    }, { brille: true }), 0, 0.122, 0.004, 0.8, { rx: -DEMI });
    // Au-dessus, la vapeur se condense sur un serpentin de cuivre
    c.bloc('brosse', 0, 0.2245, 0, L, 0.006, k.p, this.coque, 0.0012);
    c.cable('metal', Array.from({ length: 45 }, (_, i) => [-0.043 + i * 0.00196, 0.2415 + Math.sin(i * 0.785) * 0.0078, Math.cos(i * 0.785) * 0.0165]), 0.0021, CUIVRE, { segments: k.n(72, 40), cotes: k.n(5, 3) });
    for (const s of [-1, 1]) c.bloc('brosse', s * (L / 2 - 0.003), 0.2295, 0, 0.006, 0.0275, k.p, this.coque, 0.0012);
    c.bloc('brosse', 0, 0.2562, 0, L, 0.0075, k.p, this.coque, 0.0016);
    c.bloc('brosse', 0, 0.2295, zf - 0.0025, L - 0.012, 0.0265, 0.0028, this.coque, 0.0006);
    c.decalquer(`logo-${k.nom}`, { h: 0.0165 }, 0, 0.2445, zf + 0.0006, { teinte: this.texte });
    c.decalquer(`detail-${k.nom}`, { h: 0.0056 }, 0, 0.2335, zf + 0.0006, { teinte: this.texte });
    k.cables(0.268);
  },
  loin(c) {
    c.grain('plastique', 0, 0.118, 0, L - 0.004, 0.185, 0.055, '#1fae8f');
    c.grain('circuit', 0, 0.118, 0.0282, 0.08, 0.15, 0.001, '#ffffff', { force: 3 });
    c.grain('lumineux', 0, 0.029, 0.0285, 0.1, 0.004, 0.001, this.lueur);
    c.grain('plastique', 0, 0.244, 0, L, 0.04, 0.06, this.coque);
  },
};

/** La plus grosse puce jamais posée sur une carte, à nu sous une vitre. */
const n500 = {
  h: 0.286, p: 0.054, coque: '#a3121f', bord: '#e8ecee', sombre: '#2b2f34', texte: '#ffffff', lueur: '#ff5a4a',
  batir(k) {
    const { c, zf } = k;
    k.semelle();
    c.bloc('laque', 0, 0.0255, -0.0035, L, 0.23, k.p - 0.007, this.coque, 0.0034);
    c.forme('metal', plaque(coupe(0.1, 0.13, 0.009), 0.0032, { biseau: 0.0009, trous: [coupe(0.0905, 0.1205, 0.006).reverse()] }), 0, 0.112, zf - 0.0042, { teinte: this.bord });
    // Substrat doré, puce miroir, huit piles de mémoire et une forêt de composants
    c.grain('circuit', 0, 0.112, zf - 0.0058, 0.0905, 0.1205, 0.0016, '#ffcf6a', { force: 8 });
    c.bloc('metal', 0, 0.0845, zf - 0.0048, 0.0445, 0.055, 0.0026, '#f1f4f6', 0.0005);
    c.decalquer('puce-n500', { l: 0.0425, h: 0.053 }, 0, 0.112, zf - 0.0021);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) {
      c.bloc('metal', s * 0.0325, 0.0795 + i * 0.018, zf - 0.0048, 0.0135, 0.0152, 0.0034, '#3a4047', 0.0006);
      c.grain('lumineux', s * 0.0325, 0.0871 + i * 0.018, zf - 0.0012, 0.0085, 0.0011, 0.0003, this.lueur);
    }
    c.fin(() => { for (let i = 0; i < 11; i += 1) for (const y of [0.0612, 0.1628]) c.cms(-0.0375 + i * 0.0075, y, zf - 0.005, 0.0038, 0.0022, i % 3 ? '#8a6a4a' : '#1c1f23'); });
    c.grain('acrylique', 0, 0.112, zf - 0.0004, 0.0915, 0.1215, 0.0012, '#ffffff');
    for (const x of [-1, 1]) for (const y of [0.052, 0.172]) c.vis(x * 0.0455, y, zf - 0.0006, 'z', 0.0026, ACIER, { segments: 8 });
    k.plaque(0.2145, zf - 0.0042 + 0.0052, { haut: 0.056, teinte: this.coque });
    c.grain('lumineux', 0, 0.0345, zf - 0.0066, L - 0.02, 0.0022, 0.0008, this.lueur);
    // L'eau arrive par le haut, dans deux gros raccords
    c.bloc('metal', 0, 0.2555, -0.002, L - 0.006, 0.0155, k.p - 0.01, ACIER, 0.0026);
    for (const [x, t] of [[-0.028, '#3aa0ff'], [0.028, '#ff5a4a']]) {
      c.rond('metal', x, 0.271, -0.002, 'y', [[0.0125, 0], [0.0125, 0.0058], [0.0102, 0.0072], [0.0102, 0.0132], [0.0114, 0.0142], [0.0114, 0.0186], [0.0084, 0.02]], ACIER, 16);
      c.rond('laque', x, 0.2784, -0.002, 'y', [[0.0104, 0], [0.0109, 0.0006], [0.0109, 0.0034], [0.0104, 0.004]], t, 16);
      c.cable('tresse', [[x, 0.288, -0.002], [x, 0.306, -0.006], [x, 0.317, -0.034], [x, 0.298, -0.07], [x, 0.252, -0.088], [x, 0.205, -0.098]], 0.0074, '#22252a', { segments: k.n(14, 8), cotes: k.n(7, 5), trame: 0.006 });
    }
  },
  loin(c) {
    c.grain('plastique', 0, 0.14, 0, L, 0.23, 0.047, this.coque);
    c.grain('metal', 0, 0.112, 0.0245, 0.098, 0.128, 0.002, '#b98f3c');
    c.grain('metal', 0, 0.112, 0.0262, 0.045, 0.055, 0.0016, '#eef1f3');
    c.grain('lumineux', 0, 0.036, 0.0245, 0.09, 0.004, 0.001, this.lueur);
    for (const x of [-0.028, 0.028]) c.grain('metal', x, 0.277, 0, 0.02, 0.022, 0.02, ACIER);
  },
};

/** Sept étages de puces, et la lumière qui file entre eux. */
const pile = {
  h: 0.27, p: 0.058, coque: '#2a2733', bord: '#b48cff', sombre: '#1a1821', texte: '#efe6ff', lueur: '#a874ff',
  batir(k) {
    const { c } = k;
    k.semelle();
    const etages = 7;
    for (let i = 0; i < etages; i += 1) {
      const y = 0.0295 + i * 0.0256;
      const [l, p] = [L - 0.004 - i * 0.0052, k.p - i * 0.0022];
      c.bloc('brosse', 0, y, 0, l, 0.0188, p, i % 2 ? '#35313f' : this.coque, 0.0014);
      c.grain('lumineux', 0, y + 0.0222, 0, l - 0.0115, 0.0056, p - 0.0095, i % 2 ? '#c99bff' : this.lueur);
      // Une rangée de contacts dorés et le numéro de l'étage
      c.grain('metal', 0, y + 0.0028, p / 2 + 0.0001, l - 0.016, 0.0018, 0.0003, OR);
      for (let j = 0; j < 6; j += 1) c.grain('mat', (j - 2.5) * (l - 0.03) / 6, y + 0.0112, p / 2 + 0.0001, (l - 0.03) / 7.6, 0.0066, 0.0003, '#100f15');
      for (const s of [-1, 1]) {
        c.grain('metal', s * (l / 2 + 0.0001), y + 0.0028, 0, 0.0003, 0.0018, p - 0.016, OR);
        c.fin(() => { for (let j = 0; j < 4; j += 1) c.grain('mat', s * (l / 2 + 0.0001), y + 0.0112, -0.018 + j * 0.012, 0.0003, 0.0066, 0.0085, '#100f15'); });
      }
    }
    // Quatre tirants traversent tout, serrés en haut par des écrous
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      c.rond('metal', sx * 0.0325, 0.0255, sz * 0.0185, 'y', [[0.0022, 0], [0.0022, 0.194], [0, 0.194]], '#d9dde2', 7);
      c.rond('metal', sx * 0.0325, 0.2095, sz * 0.0185, 'y', [[0.0052, 0], [0.0052, 0.0036], [0, 0.0036]], this.bord, 6);
    }
    c.bloc('brosse', 0, 0.2065, 0, 0.0835, 0.0042, 0.0475, '#35313f', 0.0008);
    c.bloc('brosse', 0, 0.2145, -0.004, 0.0775, 0.046, 0.0335, this.coque, 0.0024);
    k.plaque(0.2375, 0.0142, { large: 0.0745, haut: 0.041, h: 0.0148 });
    k.cables(0.2645, -0.0245);
  },
  loin(c) {
    for (let i = 0; i < 4; i += 1) {
      const l = L - 0.006 - i * 0.0095;
      c.grain('plastique', 0, 0.0465 + i * 0.0448, 0, l, 0.0355, 0.057 - i * 0.004, i % 2 ? '#35313f' : this.coque);
      c.grain('lumineux', 0, 0.0688 + i * 0.0448, 0, l - 0.012, 0.0085, 0.047 - i * 0.004, this.lueur);
    }
    c.grain('plastique', 0, 0.237, -0.004, 0.0775, 0.046, 0.034, this.coque);
  },
};

/** Cinq galettes de silicium entières, l'une derrière l'autre, qui tournent dans la lumière. */
const wafer = {
  h: 0.27, p: 0.07, coque: '#e4e8ea', bord: '#c98af0', sombre: '#5b636a', texte: '#2b2f35', lueur: '#ffd0fb',
  batir(k) {
    const { c } = k;
    k.semelle(0.066);
    const [y, r] = [0.1205, 0.0525];
    // Le berceau : deux joues percées, et une gorge par galette
    for (const s of [-1, 1]) {
      c.bloc('grain', s * (L / 2 - 0.0028), 0.0255, 0, 0.0052, 0.182, 0.064, this.coque, 0.0012);
      c.grain('lumineux', s * (L / 2 - 0.0058), 0.1165, 0, 0.0006, 0.156, 0.0022, this.lueur);
      for (let i = 0; i < 5; i += 1) c.grain('plastique', s * (L / 2 - 0.0068), 0.044, -0.0255 + i * 0.0128, 0.0058, 0.036, 0.0036, '#b9c0c5');
      for (const z of [-0.018, 0.018]) c.grain('mat', s * (L / 2 + 0.0001), 0.112, z, 0.0003, 0.118, 0.0085, '#8f989f');
    }
    c.bloc('grain', 0, 0.0255, 0, L - 0.012, 0.0125, 0.062, '#c9d0d4', 0.0012);
    c.grain('lumineux', 0, 0.0384, 0, L - 0.03, 0.0008, 0.05, this.lueur);
    c.grain('mat', 0, y, -0.0318, L - 0.012, 0.166, 0.0012, '#1d1a26');
    // Le disque argenté reste sur place ; seul son dessin tourne, on voit défiler les puces
    for (let i = 0; i < 5; i += 1) c.rond('metal', 0, y, -0.0262 + i * 0.0128, 'z', [[0, -0.0005], [r, -0.0005], [r, 0.0005], [0, 0.0005]], ['#c9b3e6', '#b3c4ea', '#a9dbe2', '#c4e6bd', '#ecd6a9'][i], k.n(34, 20));
    k.tourner(mobile('galettes', (m) => { for (let i = 0; i < 5; i += 1) m.decalquer('galette', { h: r * 1.98 }, 0, 0, -0.0256 + i * 0.0128, { rz: i * 0.3 }); }, { brille: true }), 0, y, 0.0001, 0.16);
    // Le portique qui porte le nom
    c.bloc('grain', 0, 0.2045, 0, L, 0.057, 0.0605, this.coque, 0.0036);
    k.plaque(0.2325, 0.0318, { haut: 0.047 });
    k.cables(0.2645);
  },
  loin(c) {
    for (const s of [-1, 1]) c.grain('plastique', s * (L / 2 - 0.003), 0.115, 0, 0.006, 0.182, 0.064, this.coque);
    c.grain('mat', 0, 0.12, -0.03, L - 0.012, 0.166, 0.002, '#1d1a26');
    c.rond('metal', 0, 0.1205, 0.022, 'z', [[0.0525, 0], [0, 0.0004]], '#c9b3e6', 18);
    c.decalquer('galette', { h: 0.104 }, 0, 0.1205, 0.0235);
    c.grain('plastique', 0, 0.233, 0, L, 0.057, 0.06, this.coque);
  },
};

const ARC_EN_CIEL = ['#ff4d4d', '#ff9a3c', '#ffe04a', '#5dff7a', '#4fc3ff', '#8f6bff'];
/** Des calculs à la lumière : un prisme, des guides d'onde et une gerbe de fibres. */
const photon = {
  h: 0.27, p: 0.056, coque: '#101218', bord: '#cfd8e2', sombre: '#1c1f27', texte: '#ffffff', lueur: '#ffffff',
  batir(k) {
    const { c, zf } = k;
    k.semelle();
    c.bloc('laque', 0, 0.0255, -0.004, L, 0.236, k.p - 0.012, this.coque, 0.0036);
    c.decalquer('guides', { l: L - 0.014, h: 0.138 }, 0, 0.108, zf - 0.0096, { neon: true });
    // Le prisme de verre, le rayon blanc qui entre et l'éventail qui sort
    const [y, q] = [0.112, 0.0235];
    const pointes = [0, 1, 2].map((i) => [Math.cos(DEMI + (i / 3) * TAU) * q, Math.sin(DEMI + (i / 3) * TAU) * q]);
    c.forme('acrylique', plaque(pointes, 0.0145, { biseau: 0.0012 }), 0, y, zf - 0.0088, { teinte: '#f2f8ff' });
    c.forme('acrylique', plaque(pointes.map(([a, b]) => [a * 0.86, b * 0.86]), 0.0125, { biseau: 0.0012 }), 0, y, zf - 0.0078, { teinte: '#dfeaff' });
    c.grain('lumineux', -0.0315, y - 0.0068, zf - 0.0018, 0.046, 0.0017, 0.0017, '#ffffff', { rz: 0.24 });
    ARC_EN_CIEL.forEach((t, i) => c.grain('lumineux', 0.0315, y - 0.0012 - i * 0.0031, zf - 0.0018, 0.0455, 0.0017, 0.0015, t, { rz: -0.06 - i * 0.082 }));
    c.forme('lumineux', jeton(0.003, 0.0012, 14), -0.0108, y - 0.0012, zf - 0.0012, { teinte: '#ffffff' });
    k.plaque(0.2205, zf - 0.0082, { haut: 0.05, h: 0.0175, teinte: '#181b23' });
    // Les fibres sortent du haut et retombent devant, un point de lumière au bout
    const fibres = k.n(13, 7);
    for (let i = 0; i < fibres; i += 1) {
      const t = i / (fibres - 1) - 0.5;
      const teinte = ARC_EN_CIEL[Math.min(5, Math.floor((i / fibres) * 6))];
      const bas = 0.186 - Math.abs(Math.sin(i * 2.1)) * 0.03;
      c.cable('acrylique', [[t * 0.03, 0.2605, 0.002], [t * 0.044, 0.2775 - Math.abs(t) * 0.006, 0.009], [t * 0.082, 0.2725 - Math.abs(t) * 0.012, 0.0245], [t * 0.106, 0.245 - Math.abs(t) * 0.014, 0.0325], [t * 0.111, bas, 0.0315]], 0.00085, teinte, { segments: k.n(10, 6), cotes: k.n(4, 3) });
      c.forme('lumineux', jeton(0.0014, 0.0016, 6), t * 0.111, bas - 0.0006, 0.0308, { teinte });
    }
    c.rond('metal', 0, 0.259, 0.001, 'y', [[0.0185, 0], [0.0185, 0.0042], [0.0165, 0.0062], [0, 0.0062]], this.bord, 22);
    for (const s of [-1, 1]) c.grain('metal', s * (L / 2 + 0.0002), 0.143, -0.004, 0.0004, 0.21, 0.0014, this.bord);
    k.cables(0.268);
  },
  loin(c) {
    c.grain('plastique', 0, 0.143, -0.004, L, 0.236, 0.044, this.coque);
    c.grain('lumineux', -0.03, 0.106, 0.019, 0.045, 0.003, 0.002, '#ffffff', { rz: 0.24 });
    ARC_EN_CIEL.forEach((t, i) => { if (i % 2) c.grain('lumineux', 0.031, 0.111 - i * 0.0031, 0.019, 0.045, 0.004, 0.002, t, { rz: -0.06 - i * 0.082 }); });
    c.forme('acrylique', jeton(0.024, 0.012, 3), 0, 0.112, 0.018, { rz: DEMI, teinte: '#ffffff' });
  },
};

/** Un bloc noir, un trait de lumière. C'est tout, et c'est beaucoup. */
const n1000 = {
  h: 0.302, p: 0.066, coque: '#050506', bord: '#8d959c', sombre: '#17191c', texte: '#6b747c', lueur: '#f4f8ff',
  batir(k) {
    const { c, zf } = k;
    k.semelle(0.062);
    // Il flotte à un doigt de sa base
    c.grain('lumineux', 0, 0.0262, 0, L - 0.03, 0.0016, 0.036, this.lueur);
    c.bloc('laque', 0, 0.0365, 0, 0.1055, 0.262, 0.0615, this.coque, 0.0016);
    c.grain('mat', 0, 0.0342, 0, 0.0955, 0.0046, 0.0515, '#0c0d0f');
    c.grain('lumineux', 0.0165, 0.1675, zf - 0.0021, 0.0015, 0.262, 0.0006, this.lueur);
    c.grain('lumineux', 0.0165, 0.2987, 0, 0.0015, 0.0006, 0.0612, this.lueur);
    c.decalquer(`logo-${k.nom}`, { h: 0.0082 }, -0.0335, 0.0475, zf - 0.0021, { teinte: this.texte });
    // De tout près, on devine des lignes gravées et des ouïes au ras de la surface
    c.fin(() => {
      for (let i = 0; i < 9; i += 1) c.grain('metal', -0.0195, 0.082 + i * 0.024, zf - 0.0022, 0.0655, 0.0003, 0.0003, '#1d2024');
      for (const s of [-1, 1]) for (let i = 0; i < 30; i += 1) c.grain('mat', s * 0.0528, 0.0505 + i * 0.008, -0.004, 0.0002, 0.0035, 0.044, '#17191c');
    });
    k.cables(0.29, -zf - 0.003);
  },
  loin(c) {
    c.grain('lumineux', 0, 0.0268, 0, L - 0.03, 0.002, 0.04, this.lueur);
    c.grain('plastique', 0, 0.1675, 0, 0.1055, 0.262, 0.0615, this.coque);
    c.grain('lumineux', 0.0165, 0.1675, 0.0312, 0.003, 0.262, 0.001, this.lueur);
  },
};

export const PRO = { N150: n150, 'Bain 350': bain, N500: n500, 'Pile 600': pile, 'Galette 800': wafer, 'Photon 900': photon, N1000: n1000 };
