import { atelier, finir } from '../pieces/atelier.js';
import { imprimes } from './planche.js';

/** Boissons du frigo, posées debout sur y = 0. Taille réelle. */

/** Où se trouve l'ouverture, et comment on boit : « incline » pour ce qui se penche, sinon à la paille. */
export const FORMES = {
  cola: { h: 0.1155, r: 0.0331, incline: true },
  limonade: { h: 0.1155, r: 0.0331, incline: true },
  the: { h: 0.1155, r: 0.0331, incline: true },
  energie: { h: 0.133, r: 0.0265, incline: true },
  eau: { h: 0.2, r: 0.031, incline: true },
  jus: { h: 0.19, r: 0.032, incline: false },
};

function canette(genre) {
  const c = atelier();
  const { h, r } = FORMES[genre];
  const alu = '#d9dde0';
  // Fond bombé, épaule et bord serti
  c.rond('metal', 0, 0, 0, 'y', [[0, 0.007], [r * 0.6, 0.004], [r * 0.76, 0.0004], [r * 0.82, 0.0008], [r * 0.97, 0.011], [r, 0.0135]], alu, 32);
  c.forme('canette', imprimes().tube(`canette-${genre}`, r, h - 0.029, { face: 0.25 }), 0, 0.0135 + (h - 0.029) / 2, 0, { uvMonde: false });
  c.rond('metal', 0, 0, 0, 'y', [[r, h - 0.0155], [r * 0.99, h - 0.013], [r * 0.83, h - 0.0035], [r * 0.835, h - 0.0008], [r * 0.815, h], [r * 0.79, h - 0.0008], [r * 0.775, h - 0.0055], [r * 0.7, h - 0.0062], [r * 0.68, h - 0.0045], [0, h - 0.0045]], alu, 32);
  c.fin(() => {
    // Languette rivetée et opercule
    c.rond('metal', 0, h - 0.0045, 0, 'y', [[0.0032, 0], [0.0032, 0.0011], [0.0024, 0.0016], [0, 0.0016]], '#eef0f1', 14);
    c.rond('metal', 0, h - 0.0038, 0.0068, 'y', [[0.0082, 0], [0.0086, 0.0005], [0.0082, 0.001], [0.0052, 0.001], [0.0048, 0.0005], [0.0052, 0]], '#e6e9eb', 22, { sz: 1.12 });
    c.bloc('metal', 0, h - 0.0038, -0.0036, 0.0085, 0.001, 0.007, '#e6e9eb', 0.0003);
    c.rond('mat', 0, h - 0.00435, -r * 0.42, 'y', [[r * 0.27, 0], [r * 0.29, 0.0002], [r * 0.3, 0]], '#8d9498', 24, { sz: 0.8 });
    // Gouttes de fraîcheur
    let k = 31;
    for (let i = 0; i < 26; i += 1) {
      k = (k * 16807) % 2147483647;
      const a = (k % 628) / 100;
      const y = 0.017 + ((k >> 5) % 1000) / 1000 * (h - 0.036);
      const t = 0.0007 + ((k >> 9) % 10) / 9000;
      c.sphere('verreClair', Math.sin(a) * r, y, Math.cos(a) * r, t, { segments: 6, teinte: '#ffffff', sy: 1.3 });
    }
  });
  return finir(c);
}

function bouteille() {
  const c = atelier();
  const { h, r } = FORMES.eau;
  const cotes = [];
  for (let i = 0; i < 4; i += 1) cotes.push([r, 0.118 + i * 0.008], [r * 0.955, 0.122 + i * 0.008]);
  const profil = [[0, 0.004], [r * 0.7, 0], [r * 0.95, 0.004], [r, 0.012], [r, 0.045], [r * 0.97, 0.047], [r * 0.97, 0.1], [r, 0.102], ...cotes, [r * 0.97, 0.152], [r * 0.72, 0.17], [r * 0.42, 0.18], [r * 0.42, 0.19]];
  c.rond('verreClair', 0, 0, 0, 'y', profil, '#cfeaff', 28);
  // L'eau, un peu plus dense que le plastique
  c.rond('verreClair', 0, 0.002, 0, 'y', [[0, 0], [r * 0.9, 0.004], [r * 0.93, 0.012], [r * 0.93, 0.15], [r * 0.8, 0.158], [0, 0.158]], '#8cc8f2', 24);
  c.forme('imprime', imprimes().tube('etiquette-eau', r * 0.985, 0.05, { face: 0.25 }), 0, 0.0735, 0, { uvMonde: false });
  c.rond('plastique', 0, h - 0.0135, 0, 'y', [[r * 0.47, 0], [r * 0.48, 0.012], [r * 0.44, 0.0135], [0, 0.0135]], '#2f74b8', 24);
  c.fin(() => { for (let i = 0; i < 24; i += 1) c.grain('plastique', Math.sin((i / 24) * Math.PI * 2) * r * 0.485, h - 0.0072, Math.cos((i / 24) * Math.PI * 2) * r * 0.485, 0.0009, 0.0105, 0.0009, '#2a69a8', { ry: (i / 24) * Math.PI * 2 }); });
  return finir(c);
}

function brique() {
  const c = atelier();
  const [l, h, p] = [0.062, 0.122, 0.042];
  c.bloc('peint', 0, 0, 0, l, h, p, '#7cb342', 0.0015);
  for (const [z, ry] of [[p / 2 + 0.0003, 0], [-p / 2 - 0.0003, Math.PI]]) c.forme('imprime', imprimes().plan('brique-jus', { l: l * 0.97, h: h * 0.985 }), 0, h / 2, z, { ry, uvMonde: false });
  // Rabats du dessus, opercule et paille coudée
  c.bloc('peint', 0, h - 0.0004, 0, l * 0.96, 0.0012, p * 0.96, '#f4f9e8', 0.0004);
  c.bloc('peint', 0, h, -p * 0.36, l * 0.9, 0.0024, 0.006, '#e4edd0', 0.0008);
  c.rond('metal', l * 0.24, h, 0.004, 'y', [[0.0046, 0], [0.0046, 0.0009], [0, 0.0009]], '#dfe3e6', 18);
  c.cable('plastique', [[l * 0.24, h - 0.02, 0.004], [l * 0.24, h + 0.022, 0.005], [l * 0.24, h + 0.038, 0.0065], [l * 0.23, h + 0.048, 0.013], [l * 0.21, h + 0.062, 0.028]], 0.0026, '#ffffff', { segments: 26, cotes: 12 });
  c.fin(() => { for (let i = 0; i < 6; i += 1) c.rond('plastique', l * 0.24 - 0.0003 * i, h + 0.03 + i * 0.0024, 0.0058 + i * 0.0006, 'y', [[0.0026, -0.0008], [0.0034, 0], [0.0026, 0.0008]], '#e9f3ff', 12); });
  return finir(c);
}

export const boisson = (genre) => (genre === 'eau' ? bouteille() : genre === 'jus' ? brique() : canette(genre));
