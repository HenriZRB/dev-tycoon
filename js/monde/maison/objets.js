import { SphereGeometry } from '../../lib/three.js';
import { atelier, contour, finir, plaque } from '../pieces/atelier.js';
import { imprimes } from './planche.js';
import { arrondi, DEMI, groupe, hasard, lueur, TAU, vivant } from './outils.js';
import { tourne } from './sol.js';

/** Petits objets, à poser sur un meuble ou par terre. Repère : centre de l'objet, y = 0 dessous, la face vers +z. */

function cactus() {
  const c = atelier();
  c.rond('peint', 0, 0, 0, 'y', [[0, 0], [0.043, 0], [0.047, 0.006], [0.044, 0.009], [0, 0.009]], '#b9623c', 30);
  c.rond('peint', 0, 0.006, 0, 'y', [[0, 0], [0.031, 0], [0.041, 0.052], [0.0465, 0.052], [0.0475, 0.056], [0.0475, 0.068], [0.0455, 0.071], [0.0415, 0.07], [0.0405, 0.06]], '#cc7248', 32);
  c.rond('mat', 0, 0.063, 0, 'y', [[0.041, 0], [0.02, 0.004], [0, 0.005]], '#3b2b22', 20);
  const r = hasard(3);
  c.fin(() => { for (let i = 0; i < 26; i += 1) c.sphere('mat', (r() - 0.5) * 0.066, 0.068, (r() - 0.5) * 0.066, 0.0016 + r() * 0.0018, { teinte: ['#e6ddcb', '#b9a98c', '#d8c7a4'][i % 3], segments: 6 }); });
  // Corps à côtes, un bras de chaque côté
  const cotes = (n) => (a) => 1 + 0.1 * Math.abs(Math.cos((a * n) / 2)) - 0.05;
  const dome = (q, h) => Array.from({ length: 16 }, (_, i) => {
    const t = i / 15;
    return [q * (t < 0.68 ? 0.86 + 0.14 * Math.sin((t / 0.68) * DEMI) : Math.sqrt(Math.max(0, 1 - ((t - 0.68) / 0.32) ** 2))) + 0.00005, h * t];
  });
  const piece = (x, y, z, q, h, n, o = {}) => c.forme('peint', tourne(dome(q, h), n * 6, cotes(n)), x, y, z, { teinte: '#4f8f4a', uvMonde: false, ...o });
  piece(0, 0.062, 0, 0.0265, 0.125, 10);
  for (const [s, y, h] of [[1, 0.108, 0.052], [-1, 0.092, 0.042]]) {
    c.cable('peint', [[s * 0.018, y, 0], [s * 0.034, y + 0.001, 0], [s * 0.041, y + 0.008, 0], [s * 0.042, y + 0.02, 0]], 0.0098, '#4f8f4a', { segments: 12, cotes: 12 });
    piece(s * 0.042, y + 0.012, 0, 0.0112, h, 8);
  }
  // Aiguilles par bouquets, le long des côtes
  c.fin(() => {
    for (let i = 0; i < 10; i += 1) for (let k = 0; k < 7; k += 1) {
      const a = (i / 10) * TAU;
      const t = 0.1 + k * 0.125;
      const [q] = dome(0.0265, 0.125)[Math.round(t * 15)];
      for (const d of [-0.5, 0, 0.5]) c.grain('mat', Math.sin(a) * (q * 1.05 + 0.002), 0.062 + t * 0.125, Math.cos(a) * (q * 1.05 + 0.002), 0.0004, 0.0004, 0.0062, '#f3ead2', { ry: a + d, rx: d * 0.8 });
    }
  });
  // Fleur au sommet
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU;
    c.sphere('peint', Math.sin(a) * 0.0088, 0.1862, Math.cos(a) * 0.0088, 0.0068, { teinte: i % 2 ? '#ff6fa5' : '#ff8fba', segments: 10, sx: 0.62, sy: 0.32, ry: a, rx: -0.5 });
  }
  c.sphere('peint', 0, 0.1882, 0, 0.0042, { teinte: '#ffd35c', segments: 10 });
  return finir(c);
}

function lave() {
  const c = atelier();
  const alu = '#c9ced2';
  c.rond('metal', 0, 0, 0, 'y', [[0, 0.002], [0.05, 0], [0.056, 0.004], [0.057, 0.012], [0.032, 0.088], [0.0315, 0.096], [0.036, 0.104], [0.044, 0.146], [0.0455, 0.15], [0.043, 0.152]], alu, 44);
  c.fin(() => { for (let i = 0; i < 30; i += 1) c.grain('mat', Math.sin((i / 30) * TAU) * 0.0327, 0.0925, Math.cos((i / 30) * TAU) * 0.0327, 0.0022, 0.005, 0.0012, '#7c838a', { ry: (i / 30) * TAU }); });
  const verre = [[0.0435, 0.15], [0.0462, 0.175], [0.0445, 0.22], [0.036, 0.29], [0.0275, 0.335], [0.0255, 0.345]];
  c.rond('verreClair', 0, 0, 0, 'y', verre, '#ff9ad0', 36);
  // Liquide éclairé par dessous : un dégradé du rose au violet
  for (let i = 0; i < 6; i += 1) {
    const [a, b] = [i / 6, (i + 1) / 6];
    const en = (t) => {
      const y = 0.152 + t * 0.186;
      let k = 0;
      while (verre[k + 1][1] < y && k < verre.length - 2) k += 1;
      const [[q0, y0], [q1, y1]] = [verre[k], verre[k + 1]];
      return [(q0 + ((q1 - q0) * (y - y0)) / (y1 - y0)) * 0.95, y];
    };
    c.rond('verreClair', 0, 0, 0, 'y', [en(a), en(b)], ['#ff4fa0', '#f046a6', '#d43fb0', '#b03ac0', '#8a3bd0', '#6c40dc'][i], 32, { force: 1.6 });
  }
  c.rond('lumineux', 0, 0.151, 0, 'y', [[0.043, 0], [0, 0.001]], '#ffb089', 28, { force: 1.6 });
  c.rond('metal', 0, 0, 0, 'y', [[0.0262, 0.338], [0.0275, 0.342], [0.0225, 0.388], [0.0195, 0.394], [0, 0.395]], alu, 36);
  lueur(c, 0, 0.0025, 0, 0.5, 0.5, '#ff5fae', 0.4, { rx: -DEMI });
  // Bulles de cire : elles montent, se posent, redescendent
  const bulles = [[0.017, 0.11, 0, 1], [0.013, 0.16, 2.1, 0.8], [0.0105, 0.13, 4.0, 1.25], [0.0085, 0.19, 1.2, 1.5], [0.0205, 0.05, 5.2, 0.5]].map(([q, v, phase, amplitude], i) => {
    const b = atelier();
    b.forme('lumineux', new SphereGeometry(q, 20, 14), 0, 0, 0, { teinte: ['#ff7a3d', '#ff5a5a', '#ff8f45', '#ff6a6a', '#ff6f3a'][i], force: 1.35, uvMonde: false });
    const o = groupe(finir(b));
    return vivant(o, ({ temps }) => {
      const t = 0.5 - 0.5 * Math.cos(temps * v * 2.2 + phase);
      const y = i === 4 ? 0.166 + t * 0.008 : 0.172 + t * (0.148 - q);
      const bord = 0.5 * Math.max(0, 0.04 - (y - 0.17) * 0.12 - q);
      o.position.set(Math.sin(temps * 0.31 * amplitude + phase) * bord, y, Math.cos(temps * 0.27 * amplitude + phase * 2) * bord);
      const etire = 1 + 0.28 * Math.sin(temps * v * 2.2 + phase);
      o.scale.set(1 / Math.sqrt(etire), etire * (i === 4 ? 0.55 : 1), 1 / Math.sqrt(etire));
    });
  });
  return groupe(finir(c), ...bulles);
}

function robot() {
  const c = atelier();
  const [bleu, creme, orange, acier] = ['#3f8f96', '#f3ead6', '#e8722f', '#c9ced2'];
  // Bottes et jambes en soufflet
  for (const s of [-1, 1]) {
    c.boite('laque', s * 0.027, 0, 0.007, 0.038, 0.026, 0.06, { teinte: orange, arrondi: 0.009, segments: 4, solide: false });
    for (let i = 0; i < 4; i += 1) c.rond('plastique', s * 0.027, 0.025 + i * 0.0085, 0, 'y', [[0.0095, 0], [0.0125, 0.0042], [0.0095, 0.0085]], '#3a4046', 18);
  }
  // Buste : façade crème avec son cadran, sa grille et ses boutons
  c.boite('laque', 0, 0.058, 0, 0.104, 0.092, 0.07, { teinte: bleu, arrondi: 0.013, segments: 4, solide: false });
  c.forme('laque', plaque(contour(arrondi(0.078, 0.066, 0.008)), 0.004, { biseau: 0.0012 }), 0, 0.105, 0.0342, { teinte: creme, uvMonde: false });
  c.rond('metal', -0.018, 0.117, 0.038, 'z', [[0.0165, 0], [0.0165, 0.0025], [0.0145, 0.0035], [0.0135, 0.0015]], acier, 28);
  c.rond('mat', -0.018, 0.117, 0.038, 'z', [[0.0138, 0.0012], [0, 0.0012]], '#fdfaf2', 24);
  c.grain('mat', -0.0145, 0.1205, 0.0396, 0.0012, 0.0125, 0.0006, '#d3291f', { rz: -0.8 });
  c.fin(() => { for (let i = 0; i < 7; i += 1) c.grain('mat', -0.018 + Math.cos(Math.PI * (0.12 + i * 0.127)) * 0.011, 0.117 + Math.sin(Math.PI * (0.12 + i * 0.127)) * 0.011, 0.0394, 0.0007, 0.0022, 0.0004, '#23262b', { rz: Math.PI * (0.12 + i * 0.127) - DEMI }); });
  for (const [i, t] of ['#d3291f', '#ffc928', '#35b06a'].entries()) c.rond('laque', 0.014 + i * 0.0105, 0.124, 0.038, 'z', [[0.0042, 0], [0.0042, 0.0022], [0.003, 0.0036], [0, 0.004]], t, 16);
  for (let i = 0; i < 4; i += 1) c.grain('mat', 0.0245, 0.111 - i * 0.0048, 0.0386, 0.03, 0.0021, 0.0008, '#23262b');
  for (let i = 0; i < 5; i += 1) c.bloc('lumineux', -0.026 + i * 0.013, 0.082, 0.0385, 0.0085, 0.0055, 0.0012, ['#5dffa0', '#5dffa0', '#ffd23e', '#ffd23e', '#ff5a4d'][i], 0.0004, { force: 1.1 });
  // Cou, tête, yeux ronds, bouche en grille, antenne
  for (let i = 0; i < 2; i += 1) c.rond('plastique', 0, 0.149 + i * 0.0055, 0, 'y', [[0.016, 0], [0.019, 0.0028], [0.016, 0.0055]], '#3a4046', 22);
  c.boite('laque', 0, 0.159, 0, 0.088, 0.062, 0.062, { teinte: bleu, arrondi: 0.015, segments: 4, solide: false });
  for (const s of [-1, 1]) {
    c.rond('metal', s * 0.021, 0.196, 0.0295, 'z', [[0.0145, 0], [0.0145, 0.0042], [0.0125, 0.0055], [0.0112, 0.0032]], acier, 26);
    c.rond('lumineux', s * 0.021, 0.196, 0.0295, 'z', [[0.0115, 0.003], [0.008, 0.0048], [0, 0.0054]], '#7ff3ff', 22, { force: 1.5 });
    c.pastille('mat', s * 0.021, 0.196, 0.0345, 'z', 0.0035, 0.0006, '#0a2530', 14);
    c.rond('metal', s * 0.043, 0.19, 0, s > 0 ? 'x' : '-x', [[0.0125, 0], [0.0125, 0.004], [0.0095, 0.0065], [0.004, 0.0065], [0.004, 0.013], [0, 0.0135]], acier, 22);
  }
  c.bloc('mat', 0, 0.1705, 0.0305, 0.034, 0.0095, 0.0022, '#23262b', 0.0008);
  for (let i = 0; i < 7; i += 1) c.grain('metal', -0.0135 + i * 0.0045, 0.1752, 0.0319, 0.0011, 0.0078, 0.0008, acier);
  c.rond('metal', 0, 0.2205, 0, 'y', [[0.0085, 0], [0.0075, 0.004], [0.0016, 0.0065], [0.0013, 0.028]], acier, 16);
  c.sphere('lumineux', 0, 0.2525, 0, 0.0058, { teinte: '#ff4d3d', force: 1.3, segments: 14 });
  // Bras annelés et pinces
  for (const s of [-1, 1]) {
    c.sphere('metal', s * 0.0555, 0.134, 0, 0.011, { teinte: acier, segments: 16 });
    const bras = [[s * 0.06, 0.13, 0.002], [s * 0.073, 0.112, 0.006], [s * 0.074, 0.09, 0.016]];
    c.cable('plastique', bras, 0.0062, '#3a4046', { segments: 12, cotes: 12 });
    c.fin(() => { for (let i = 0; i < 6; i += 1) { const t = i / 5; const q = [0, 1, 2].map((k) => bras[0][k] * (1 - t) ** 2 + bras[1][k] * 2 * t * (1 - t) + bras[2][k] * t * t); c.sphere('plastique', q[0], q[1], q[2], 0.0074, { teinte: '#2b3036', segments: 10, sy: 0.42 }); } });
    c.rond('laque', s * 0.074, 0.087, 0.018, 'y', [[0.0095, -0.007], [0.0105, 0], [0.0095, 0.005], [0, 0.006]], orange, 18);
    for (const d of [-1, 1]) c.cable('laque', [[s * 0.074 + d * 0.004, 0.081, 0.02], [s * 0.074 + d * 0.0115, 0.073, 0.026], [s * 0.074 + d * 0.0045, 0.064, 0.03]], 0.0034, orange, { segments: 10, cotes: 9 });
  }
  // Clé de remontoir dans le dos
  c.rond('metal', 0, 0.108, -0.035, '-z', [[0.0045, 0], [0.0045, 0.012], [0, 0.012]], '#d9b45f', 14);
  for (const s of [-1, 1]) c.forme('metal', plaque(contour(arrondi(0.022, 0.017, 0.008, s * 0.013, 0)), 0.003, { biseau: 0.0008, trous: [[s * 0.014, 0, 0.0042]] }), 0, 0.108, -0.049, { teinte: '#d9b45f', uvMonde: false, rz: 0.35 });
  return finir(c);
}

function canard() {
  const c = atelier();
  const [jaune, orange] = ['#ffd02b', '#f2791f'];
  const boule = (x, y, z, q, sx, sy, sz, o = {}) => c.sphere('laque', x, y, z, q, { teinte: jaune, segments: 28, sx, sy, sz, ...o });
  boule(0, 0.0335, 0.002, 0.042, 0.92, 0.8, 1.14, { segments: 36 });
  boule(0, 0.049, -0.044, 0.02, 0.86, 0.62, 1.1, { rx: 0.75 });
  boule(0, 0.05, 0.017, 0.022, 0.95, 0.9, 0.95);
  boule(0, 0.073, 0.02, 0.0265, 1, 0.98, 1);
  // Houppette
  c.cable('laque', [[0, 0.097, 0.014], [0.001, 0.104, 0.008], [0.004, 0.1035, 0.0]], 0.0032, jaune, { segments: 8, cotes: 8 });
  for (const s of [-1, 1]) {
    boule(s * 0.034, 0.04, -0.008, 0.021, 0.36, 0.72, 1.15, { rx: 0.28, ry: s * 0.12 });
    c.sphere('laque', s * 0.0145, 0.0795, 0.0385, 0.0046, { teinte: '#ffffff', segments: 14, sz: 0.55, ry: s * 0.45 });
    c.sphere('laque', s * 0.0152, 0.0797, 0.0403, 0.0032, { teinte: '#101113', segments: 12, sz: 0.55, ry: s * 0.45 });
    c.sphere('laque', s * 0.0148, 0.0812, 0.0418, 0.0009, { teinte: '#ffffff', segments: 8 });
  }
  // Bec entrouvert
  c.sphere('laque', 0, 0.0715, 0.0475, 0.0115, { teinte: orange, segments: 20, sx: 1.12, sy: 0.34, sz: 0.95, rx: -0.16 });
  c.sphere('laque', 0, 0.0668, 0.0452, 0.0095, { teinte: '#dd6a15', segments: 18, sx: 1.0, sy: 0.28, sz: 0.85, rx: 0.12 });
  return finir(c);
}

function fusee() {
  const c = atelier();
  const [creme, rouge, nuit, or] = ['#f4eee0', '#d3392b', '#25406b', '#d9b45f'];
  c.rond('bois', 0, 0, 0, 'y', [[0, 0], [0.071, 0], [0.073, 0.003], [0.073, 0.011], [0.07, 0.015], [0, 0.015]], '#8a5d3a', 48);
  c.bloc('metal', 0, 0.002, 0.0716, 0.034, 0.008, 0.004, or, 0.001);
  // Corps galbé, bandes et nez
  const q = (t) => 0.0335 * Math.sin(Math.PI * (0.2 + t * 0.64)) ** 0.82;
  const y = (t) => 0.082 + t * 0.176;
  const bande = (a, b, teinte, plus = 0, n = 10) => c.rond('laque', 0, 0, 0, 'y', Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [q(t) + plus, y(t)]; }), teinte, 40);
  bande(0, 1, creme, 0, 22);
  bande(0.02, 0.09, rouge, 0.0006);
  bande(0.3, 0.335, nuit, 0.0005, 3);
  bande(0.36, 0.375, nuit, 0.0005, 2);
  bande(0.8, 0.83, nuit, 0.0005, 3);
  const [q1, y1] = [q(1), y(1)];
  c.rond('laque', 0, 0, 0, 'y', [[q1 + 0.0006, y1 - 0.002], [q1 * 0.86, y1 + 0.018], [q1 * 0.55, y1 + 0.036], [q1 * 0.2, y1 + 0.05], [0.0016, y1 + 0.056], [0.0013, y1 + 0.074], [0, y1 + 0.0745]], rouge, 36);
  c.sphere('metal', 0, y1 + 0.0755, 0, 0.0028, { teinte: or, segments: 12 });
  // Hublot cerclé, rivets
  c.rond('metal', 0, y(0.6), q(0.6) - 0.0035, 'z', [[0.0128, 0], [0.0128, 0.0052], [0.0108, 0.0064], [0.0094, 0.0046]], or, 30);
  c.rond('laque', 0, y(0.6), q(0.6) - 0.0035, 'z', [[0.0098, 0.0042], [0.006, 0.0056], [0, 0.0062]], '#2f8fc4', 24);
  c.fin(() => {
    for (let i = 0; i < 8; i += 1) c.sphere('metal', Math.cos((i / 8) * TAU) * 0.0116, y(0.6) + Math.sin((i / 8) * TAU) * 0.0116, q(0.6) + 0.0026, 0.0008, { teinte: '#fff3cf', segments: 6 });
    for (const t of [0.12, 0.78]) for (let i = 0; i < 22; i += 1) c.sphere('metal', Math.sin((i / 22) * TAU) * (q(t) + 0.0002), y(t), Math.cos((i / 22) * TAU) * (q(t) + 0.0002), 0.0009, { teinte: '#c9ced2', segments: 6 });
  });
  // Trois ailerons qui servent de pieds
  const aile = [[0.016, 0.098], [0.031, 0.094], [0.052, 0.064], [0.0655, 0.012], [0.0655, 0], [0.056, 0], [0.046, 0.03], [0.024, 0.05], [0.014, 0.052]];
  for (let i = 0; i < 3; i += 1) c.forme('laque', plaque(contour(aile), 0.0072, { biseau: 0.0022 }).translate(0, 0, -0.0036), 0, 0.014, 0, { ry: (i / 3) * TAU + 0.52, teinte: rouge, uvMonde: false });
  // Tuyère
  c.rond('metal', 0, 0.05, 0, 'y', [[0.017, 0], [0.0185, 0.001], [0.0115, 0.022], [0.0115, 0.036]], '#8d9499', 26);
  c.rond('mat', 0, 0.051, 0, 'y', [[0.0162, 0], [0.004, 0.02], [0, 0.02]], '#0a0a0b', 20);
  return finir(c);
}

function lune() {
  const c = atelier();
  const r = 0.094;
  const g = new SphereGeometry(r, 44, 30);
  const { uv } = g.attributes;
  const p = imprimes().rects.get('lune');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, p.u0 + uv.getX(i) * (p.u1 - p.u0), p.v0 + uv.getY(i) * (p.v1 - p.v0));
  c.forme('imprimeNeon', g, 0, 0.142, 0, { teinte: '#ffe3ae', force: 1.35, uvMonde: false, rz: 0.3 });
  // Trois branches de hêtre qui se croisent
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * TAU + 0.3;
    const [s, k] = [Math.sin(a), Math.cos(a)];
    c.cable('bois', [[s * 0.088, 0.004, k * 0.088], [s * 0.05, 0.034, k * 0.05], [-s * 0.034, 0.05, -k * 0.034], [-s * 0.066, 0.079, -k * 0.066]], 0.0052, '#d9a766', { segments: 18, cotes: 10 });
  }
  c.rond('metal', 0, 0.036, 0, 'y', [[0.009, 0], [0.0095, 0.004], [0.009, 0.012], [0, 0.013]], '#d9b45f', 18);
  lueur(c, 0, 0.0025, 0, 0.72, 0.72, '#ffd08a', 0.36, { rx: -DEMI });
  return finir(c);
}

export const PETITS = { cactus, lave, robot, canard, fusee, lune };
