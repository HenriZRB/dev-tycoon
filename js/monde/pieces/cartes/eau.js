import { LatheGeometry, SphereGeometry, Vector2 } from '../../../lib/three.js';
import { ACIER, coupe, CUIVRE, plaque } from '../atelier.js';
import { carre } from '../ventilateurs.js';
import { DEMI } from './chassis.js';
import { arc, bulle } from './formes.js';
import { mobile } from './helices.js';

/** Cartes refroidies à l'eau : du simple circuit fermé jusqu'au fond des océans. */

const TAU = Math.PI * 2;
/** Un raccord chromé, avec sa bague. */
const RACCORD = [[0.0076, 0], [0.0076, 0.0042], [0.0063, 0.0054], [0.0063, 0.0082], [0.007, 0.009], [0.007, 0.0122], [0.0052, 0.013], [0, 0.013]];
const raccord = (c, x, y, z, axe, teinte = ACIER, n = 18) => c.rond('metal', x, y, z, axe, RACCORD, teinte, n);

/** Un tuyau transparent : le liquide au milieu, le plexiglas autour. */
function tuyau(c, points, r, teinte, { segments = 20, cotes = 9 } = {}) {
  c.cable('laque', points, r * 0.68, teinte, { segments, cotes: cotes - 2 });
  c.cable('acrylique', points, r, '#eefaff', { segments, cotes });
}

/** Sinusoïde de x0 à x1, autour de y. */
const onde = (x0, x1, y, ampli, periode, n = 26, phase = 0) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [x, y + ampli * Math.sin((x / periode) * TAU + phase)]; });

const TURQUOISE = '#17a7b5';
/** Un ventilateur, une pompe, deux tuyaux : l'eau pour les pressés. */
const lagon80 = {
  l: 0.28, e: 0.052, p: 0.128, broches: [6, 2, 1],
  coque: '#eef2f3', second: TURQUOISE, accent: '#c9d2d7', pale: '#dfe9ec', lueur: '#58e6f2', blanc: true,
  fans: [[0.0765, 0, 0.0525]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const [[xf, , r]] = this.fans;
    const xp = -0.0535;
    k.socle({ ailettes: { tubes: 4, teinte: '#cdd6db', cuivre: '#dfe7ec' }, tole: { teinte: '#e6ebed' }, prise: '#e6ebed' });
    k.facade(coupe(l, p, 0.009), 0.0076, 0.0058, '#eef2f3', { biseau: 0.0014, trous: [[xf, 0, r]] });
    // Une vague traverse la coque et passe sous le ventilateur, puis une autre par-dessus
    const R = r + 0.0036;
    const vague = (y, ampli, phase) => {
      const a = Math.asin(y / R);
      const bout = xf - R * Math.cos(a);
      return [[-0.1345, -0.0585], [0.1345, -0.0585], [0.1345, y * 0.6 - 0.024], ...arc(xf, 0, R, Math.asin((y * 0.6 - 0.024) / R), -Math.PI - a, 22), ...onde(-0.1345, bout, y, ampli, 0.074, 20, phase).reverse().slice(1)];
    };
    k.facade(vague(0.009, 0.0072, 1.9), 0.0022, 0.0016, TURQUOISE, { matiere: 'laque', biseau: 0.0005 });
    k.facade(vague(-0.0145, 0.0062, 3.9), 0.0012, 0.0012, '#0d7f8f', { matiere: 'laque', biseau: 0.0004 });
    k.ventilo(xf, 0, r, { jonc: '#dfe7ea', moyeu: 'moyeu-clair', pales: 9 });
    k.dessous(() => {
      // La pompe : une cloche de verre, et sa petite turbine qui brasse
      c.rond('metal', xp, 0, -0.002, 'z', [[0.0345, 0], [0.0345, 0.0052], [0.0325, 0.0068], [0.0288, 0.0068], [0.0282, 0.0044]], '#e3e9ec', k.n);
      c.rond('laque', xp, 0, 0.0002, 'z', [[0.0285, 0], [0, 0]], '#0b5f6e', 26);
      c.rond('lumineux', xp, 0, 0.0004, 'z', [[0.0282, 0], [0.028, 0.0012], [0.0262, 0.0012], [0.026, 0]], this.lueur, k.n);
      c.forme('acrylique', bulle(0.0272, [22, 14, 10][k.leger]), xp, 0, 0.0014, { rx: DEMI, sy: 0.42, teinte: '#c9f6ff' });
      c.fin(() => { for (let i = 0; i < 8; i += 1) c.vis(xp + Math.cos((i / 8) * TAU) * 0.0316, Math.sin((i / 8) * TAU) * 0.0316, 0.0048, 'z', 0.0016, '#aeb8be', { segments: 6 }); });
      c.decalquer('logo-Lagon 80', { h: 0.0098 }, -0.111, 0.0485, -0.0017, { teinte: '#0d7f8f' });
    });
    k.tourner(mobile('pompe-lagon', (m) => {
      for (let i = 0; i < 7; i += 1) { const a = (i / 7) * TAU; m.grain('pale', Math.cos(a) * 0.0125, Math.sin(a) * 0.0125, 0, 0.0185, 0.0042, 0.0034, '#e9fbff', { rz: a + 0.5 }); }
      m.rond('pale', 0, 0, 0, 'z', [[0.0062, -0.002], [0.0062, 0.003], [0.0042, 0.0048], [0, 0.005]], '#e9fbff', 16);
    }), xp, -h - 0.0028, 0, 7);
    // Les deux tuyaux partent de la pompe, passent par la tranche et rentrent dans le radiateur
    for (const [i, x] of [-0.0615, -0.0445].entries()) {
      const z = p / 2 + 0.0012;
      c.rond('metal', x, -h + 0.0042, 0.0302, 'z', [[0.0058, 0], [0.0058, 0.0068], [0.0047, 0.0076], [0.0047, 0.0102]], ACIER, 14);
      c.cable('tresse', [[x, -h + 0.0042, 0.036], [x, -h + 0.0036, 0.0525], [x + 0.004, -h + 0.008, z - 0.001], [x + 0.014, -0.0058 - i * 0.0092, z], [0.004, -0.0032 - i * 0.0092, z], [0.0195, -0.0032 - i * 0.0092, z - 0.003], [0.0275, -0.0032 - i * 0.0092, z - 0.0145]], 0.0042, '#22282d', { segments: [34, 20, 12][k.leger], cotes: [8, 6, 5][k.leger], trame: 0.005 });
      c.rond('laque', 0.0145, -0.0032 - i * 0.0092, z - 0.001, 'x', [[0.0049, 0], [0.0049, 0.0042]], TURQUOISE, 12);
    }
    c.bloc('grain', -0.0905, yPcb - 0.0142, p / 2 - 0.0046, 0.088, 0.0122, 0.0076, '#f4f7f8', 0.0014);
    k.nommer(-0.0905, yPcb - 0.0081, { h: 0.0092, z: -0.0006, teinte: '#17a7b5', neon: true });
    k.dos(coupe(l - 0.003, p - 0.004, 0.0085), '#f4f7f8', { matiere: 'grain', jours: [0, 1, 2, 3, 4].map((i) => coupe(0.0036, 0.062, 0.0016, 0.082 + i * 0.0102, 0).reverse()) });
    if (k.entiere) k.dessus(() => {
      for (const [y, t] of [[-0.018, TURQUOISE], [-0.0275, '#0d7f8f'], [-0.037, '#8fdbe3']]) c.cable('laque', onde(-0.134, 0.062, y, 0.0055, 0.082, 18, y * 120).map(([x, v]) => [x, v, 0.0002]), 0.0013, t, { segments: 46, cotes: 5 });
      c.decalquer('logo-Lagon 80', { h: 0.0205 }, -0.088, 0.031, 0.0002, { teinte: '#0d7f8f' });
      c.decalquer('detail-Lagon 80', { h: 0.0056 }, -0.094, 0.0125, 0.0002, { teinte: '#5b6b72' });
    });
    k.maintien(0.018, '#c9d2d7');
  },
};

const NICKEL = '#d5dbdf';
/** Un bloc d'eau transparent sur toute la carte : on suit le liquide du doigt. */
const lagon90 = {
  l: 0.284, e: 0.036, p: 0.137, broches: [6, 2, 1],
  coque: '#b9c4cb', second: '#1672c9', accent: NICKEL, pale: '#1672c9', lueur: '#4fb8ff',
  fans: [],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    k.socle({ ailettes: false, tole: { teinte: '#c4ccd1' } });
    const bord = coupe(l - 0.012, p - 0.006, 0.012, 0.0045);
    // Embase nickelée, puis le plexiglas
    k.facade(bord, 0.0175, 0.0062, NICKEL, { matiere: 'metal', biseau: 0.0008 });
    k.facade(bord, 0.0112, 0.0112, '#bfe6ff', { matiere: 'acrylique', biseau: 0.0016 });
    const canal = (x0, x1, y0, y1, t = '#1672c9', y = 0.0104) => k.facade(coupe(x1 - x0, y1 - y0, 0.0042, (x0 + x1) / 2, (y0 + y1) / 2), y, 0.0062, t, { matiere: 'lumineux', biseau: 0.0006 });
    canal(-0.108, 0.104, 0.0365, 0.0515);
    canal(-0.108, 0.104, -0.0515, -0.0365);
    canal(-0.1235, -0.1085, -0.0515, 0.0515, '#1a7dd8');
    canal(-0.109, -0.044, -0.0062, 0.0062, '#1a7dd8');
    canal(0.0125, 0.0625, -0.0062, 0.0062, '#1a7dd8');
    canal(0.0625, 0.0755, -0.0062, 0.037, '#1a7dd8');
    canal(0.1055, 0.1225, 0.0165, 0.0515, '#2f97ee');
    canal(0.1055, 0.1225, -0.0515, -0.0165, '#2f97ee');
    k.dessous(() => {
      // Au-dessus de la puce, les micro-ailettes de cuivre
      c.grain('metal', -0.0155, 0, -0.0098, 0.058, 0.058, 0.002, '#aab3b9');
      c.lames('metal', 'x', -0.0385, 0.0075, [30, 18, 10][k.leger], [0, 0, -0.0068], [0.0007, 0.046, 0.0046], CUIVRE);
      for (const s of [-1, 1]) c.grain('metal', -0.0155, s * 0.0262, -0.0062, 0.05, 0.0034, 0.0046, NICKEL);
      // Courant qui file dans les canaux
      if (k.leger < 2) for (const y of [0.044, -0.044]) for (let i = 0; i < 9; i += 1) c.grain('lumineux', -0.098 + i * 0.0235 + (y > 0 ? 0 : 0.01), y + ((i % 3) - 1) * 0.0032, -0.0041, 0.0125, 0.0009, 0.0003, '#bfe9ff');
      for (const [x, y, q] of [[-0.116, 0.03, 0.0021], [-0.113, 0.012, 0.0014], [0.0685, 0.022, 0.0017], [0.114, 0.034, 0.0022], [0.112, -0.03, 0.0015]]) c.forme('laque', bulle(q, 8), x, y, -0.0042, { rx: DEMI, teinte: '#e6f7ff' });
      c.decalquer('logo-Lagon 90', { h: 0.0118 }, -0.0155, 0.0212, -0.0006 + 0.0008, { teinte: '#f4fbff' });
      const vis = [];
      for (const x of [-0.131, -0.09, -0.045, 0, 0.045, 0.09, 0.131]) for (const y of [-0.0605, 0.0605]) vis.push([x, y]);
      for (const [x, y] of [...vis, [-0.0445, 0.029], [0.0135, 0.029], [-0.0445, -0.029], [0.0135, -0.029]]) c.fin(() => c.vis(x + 0.002, y * 0.985, -0.0002, 'z', 0.0025, '#eef1f3', { segments: 6 }));
    });
    // Au bout, une petite pompe et son réservoir ferment la boucle
    const [xb, yb] = [l / 2 - 0.0035, -0.0068];
    for (const z of [-0.034, 0.034]) raccord(c, xb, yb, z, 'x', ACIER, [18, 12, 8][k.leger]);
    if (k.entiere) {
      const xr = l / 2 + 0.034;
      for (const s of [-1, 1]) tuyau(c, [[xb + 0.011, yb, s * 0.034], [xb + 0.018, yb, s * 0.034], [xr - 0.004, yb, s * 0.0325], [xr, yb, s * 0.026]], 0.0052, '#1f8fe6', { segments: 14 });
      c.rond('laque', xr, yb, -0.019, 'z', [[0, 0], [0.0112, 0], [0.0112, 0.038], [0, 0.038]], '#1f8fe6', 24);
      c.rond('acrylique', xr, yb, -0.0205, 'z', [[0.0134, 0], [0.0134, 0.041]], '#dff4ff', 26);
      for (const s of [-1, 1]) {
        c.rond('metal', xr, yb, s * 0.0205, s > 0 ? 'z' : '-z', [[0.0146, -0.0012], [0.0146, 0.0048], [0.0132, 0.0062], [0, 0.0062]], ACIER, 26);
        c.rond('lumineux', xr, yb, s * 0.0189, s > 0 ? 'z' : '-z', [[0.0137, -0.0008], [0.0139, 0], [0.0137, 0.0008]], this.lueur, 26);
      }
    } else for (const z of [-0.034, 0.034]) tuyau(c, [[xb + 0.011, yb, z], [xb + 0.026, yb, z], [xb + 0.034, yb + 0.012, z * 0.9], [xb + 0.026, yb + 0.03, z * 0.8]], 0.0052, '#1f8fe6', { segments: 9, cotes: 7 });
    c.bloc('brosse', -0.05, yPcb - 0.0124, p / 2 - 0.0046, 0.12, 0.0106, 0.0068, '#c4ccd1', 0.0012);
    k.nommer(-0.05, yPcb - 0.0071, { h: 0.0084, z: -0.001, teinte: '#123a63' });
    c.grain('lumineux', -0.05, yPcb - 0.0132, p / 2 - 0.0018, 0.118, 0.001, 0.0012, this.lueur);
    k.dos(coupe(l - 0.003, p - 0.004, 0.006), '#c4ccd1', { jours: [0, 1, 2].map((i) => coupe(0.052, 0.0034, 0.0015, 0.088, -0.012 + i * 0.012).reverse()) });
    if (k.entiere) k.dessus(() => {
      c.decalquer('logo-Lagon 90', { h: 0.0205 }, -0.086, 0.004, 0.0002, { teinte: '#123a63' });
      c.decalquer('detail-Lagon 90', { h: 0.0056 }, -0.0855, -0.0145, 0.0002, { teinte: '#3a4a57' });
      c.grain('metal', -0.0855, 0.0215, 0.0001, 0.086, 0.0008, 0.0003, '#1672c9');
    });
    k.maintien(-0.0155, '#8d99a2');
  },
};

const CORAIL = '#ff6d84';
const ROSE_OR = '#e9b39f';
/** Porcelaine et liquide rose : un réservoir couché, des tubes droits coudés à la main. */
const corail = {
  l: 0.304, e: 0.056, p: 0.135, broches: [6, 2, 1],
  coque: '#f6f1ee', second: '#fbd9d6', accent: ROSE_OR, pale: '#fbeae6', lueur: CORAIL, blanc: true,
  fans: [[0.0985, 0.0, 0.0485]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const [[xf, , r]] = this.fans;
    k.socle({ ailettes: { tubes: 4, teinte: '#e3dcd9', cuivre: ROSE_OR }, tole: { teinte: '#ece5e2' }, prise: '#efe7e4' });
    k.facade(carre(l, 0.016, p), 0.0086, 0.0062, '#f6f1ee', { matiere: 'laque', biseau: 0.0018, trous: [[xf, 0, r]] });
    k.ventilo(xf, 0, r, { jonc: ROSE_OR, moyeu: 'moyeu-clair', puits: '#e9dfdb', pales: 9, enfonce: 0.0106 });
    k.dessous(() => {
      // Une fenêtre où pousse une branche de corail
      c.forme('metal', plaque(coupe(0.176, 0.069, 0.008), 0.0016, { biseau: 0.0005, trous: [coupe(0.1705, 0.0635, 0.0062).reverse()] }), -0.0555, 0.0265, -0.0026, { teinte: ROSE_OR });
      c.grain('laque', -0.0555, 0.0265, -0.0023, 0.171, 0.064, 0.0003, '#fbe3e0');
      c.decalquer('corail', { l: 0.166, h: 0.06 }, -0.0555, 0.0265, -0.0016, { neon: true });
      c.forme('acrylique', plaque(coupe(0.171, 0.064, 0.006), 0.0024, { biseau: 0.0006 }), -0.0555, 0.0265, -0.0014, { teinte: '#ffe6ea' });
      for (const x of [-0.139, 0.028]) for (const y of [-0.0035, 0.0565]) c.fin(() => c.vis(x, y, -0.0012, 'z', 0.002, ROSE_OR, { segments: 9 }));
      // Le réservoir : un cylindre de verre aux deux tiers plein, avec ses bulles
      const [yr, zr, q] = [-0.0385, 0.0012, 0.0158];
      const n = [28, 18, 11][k.leger];
      c.rond('acrylique', -0.1335, yr, zr, 'x', [[q, 0], [q, 0.15]], '#ffe9ee', n);
      c.rond('laque', -0.1325, yr, zr, 'x', [[0, 0], [q * 0.86, 0], [q * 0.86, 0.148], [0, 0.148]], CORAIL, n);
      for (const x of [-0.1425, 0.0135]) c.rond('metal', x, yr, zr, 'x', [[0, 0], [q * 0.92, 0], [q * 1.09, 0.0016], [q * 1.09, 0.0086], [q * 0.92, 0.0102], [0, 0.0102]], ROSE_OR, n);
      for (const x of [-0.092, -0.042]) c.rond('metal', x, yr, zr, 'x', [[q * 1.02, 0], [q * 1.08, 0.0005], [q * 1.08, 0.0025], [q * 1.02, 0.003]], ROSE_OR, n);
      if (k.leger < 2) for (const [x, y, z, b] of [[-0.118, 0.004, 0.0125, 0.0018], [-0.107, -0.003, 0.0132, 0.0012], [-0.07, 0.006, 0.0118, 0.0022], [-0.0225, -0.002, 0.0134, 0.0015], [-0.006, 0.0055, 0.0121, 0.0019]]) c.forme('laque', new SphereGeometry(b, 8, 6), x, yr + y, zr + z, { teinte: '#fff2f4' });
      // Tubes droits, coudés à angle net
      tuyau(c, [[0.024, yr, zr], [0.0325, yr, zr], [0.0372, yr + 0.0016, zr], [0.0385, yr + 0.007, zr], [0.0385, -0.0115, zr], [0.0372, -0.0062, zr - 0.0012], [0.0325, -0.0045, zr - 0.0045]], 0.0042, CORAIL, { segments: [30, 18, 10][k.leger], cotes: [9, 7, 5][k.leger] });
      c.rond('metal', 0.0385, -0.0265, zr, 'y', [[0.0052, 0], [0.0058, 0.0008], [0.0058, 0.0052], [0.0052, 0.006]], ROSE_OR, 14);
      c.rond('metal', 0.0245, yr, zr, 'x', [[0.0062, 0], [0.0062, 0.005], [0.005, 0.006]], ROSE_OR, 14);
    });
    for (const s of [-1, 1]) c.tirer('laque', 'x', [[s * (p / 2 - 0.0056), -h + 0.0044], [s * (p / 2 - 0.0008), -h + 0.0084], [s * p / 2, -h + 0.0105], [s * p / 2, -h + 0.0215], [s * (p / 2 - 0.0026), -h + 0.0215], [s * (p / 2 - 0.0026), -h + 0.0118]], -l / 2 + 0.017, l / 2 - 0.017, '#f6f1ee');
    c.bloc('laque', -0.06, yPcb - 0.0148, p / 2 - 0.0046, 0.128, 0.0124, 0.0076, '#fbf7f5', 0.0016);
    k.nommer(-0.06, yPcb - 0.0086, { h: 0.0094, z: -0.0004, teinte: '#e8506b' });
    for (const x of [-0.118, -0.002]) c.rond('metal', x, yPcb - 0.0086, p / 2 - 0.001, 'z', [[0.0028, 0], [0.0024, 0.0008], [0, 0.0011]], ROSE_OR, 14);
    k.dos(carre(l - 0.002, 0.0155, p - 0.004), '#fbf7f5', { matiere: 'laque', jours: [0, 1, 2, 3].map((i) => [0.08 + i * 0.017, 0, 0.0056]) });
    if (k.entiere) k.dessus(() => {
      c.decalquer('corail', { l: 0.176, h: 0.092 }, -0.054, 0.004, 0.0002);
      c.decalquer('logo-Corail 95', { h: 0.0155 }, -0.096, -0.0525, 0.0003, { teinte: '#d8405c' });
      c.decalquer('detail-Corail 95', { h: 0.0054 }, 0.01, -0.0535, 0.0003, { teinte: '#a86a68' });
    });
    k.maintien(0.046, ROSE_OR);
  },
};

/** Un poisson vu de tous les côtés, qui nage en rond : tête vers +x à la distance d de l'axe. */
function poisson(m, d, angle, t, robe, ventre) {
  m.dansRepere({ x: Math.cos(angle) * d, y: Math.sin(angle) * d, rz: angle + DEMI }, () => {
    m.forme('pale', new SphereGeometry(t, 12, 9), 0, 0, 0, { sx: 1.7, sy: 0.72, sz: 0.98, teinte: robe });
    m.forme('pale', new SphereGeometry(t * 0.82, 10, 7), t * 0.28, 0, -t * 0.24, { sx: 1.5, sy: 0.74, sz: 0.94, teinte: ventre });
    for (const s of [-1, 1]) {
      // Queue en deux voiles, nageoires, yeux
      m.forme('pale', plaque([[-t * 1.3, 0], [-t * 3.1, t * 0.95], [-t * 2.7, t * 0.1], [-t * 1.8, -t * 0.05]], t * 0.08, { biseau: 0 }), 0, 0, 0, { rx: s * DEMI, teinte: robe });
      m.forme('pale', plaque([[t * 0.3, 0], [-t * 0.7, t * 1.05], [-t * 0.2, 0]], t * 0.07, { biseau: 0 }), 0, s * t * 0.58, 0, { rz: s < 0 ? Math.PI : 0, rx: 0.5, teinte: robe });
      m.forme('pale', new SphereGeometry(t * 0.17, 7, 5), t * 1.12, s * t * 0.44, t * 0.24, { teinte: '#101214' });
    }
    m.forme('pale', plaque([[t * 0.6, t * 0.86], [-t * 0.5, t * 1.7], [-t * 0.8, t * 0.8]], t * 0.08, { biseau: 0 }), 0, 0, 0, { rx: DEMI, teinte: robe });
  });
}

/** Un bocal à poissons rouges, monté sur une carte graphique. L'eau est à la bonne température. */
const bocal = {
  l: 0.294, e: 0.055, p: 0.138, broches: [6, 2, 1],
  coque: '#f4f1e8', second: '#2aa6c9', accent: '#f08a3c', pale: '#f6b27a', lueur: '#7fe0ff',
  fans: [[-0.0535, 0, 0.0565], [0.0845, 0, 0.0455]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const [[xb, , R], [xf, , r]] = this.fans;
    const x0 = xb + R + 0.006;
    k.socle({ ailettes: { tubes: 3, teinte: '#c3cdd3', x0: Math.max(0.012, x0 - 0.002), cuivre: '#e8b58a' }, tole: { teinte: '#dfe3e2' }, prise: '#e9e4d6' });
    k.facade(carre(l, 0.034, p), 0.0072, 0.0058, '#f4f1e8', { matiere: 'laque', biseau: 0.0018, trous: [[xb, 0, R], [xf, 0, r]] });
    k.ventilo(xf, 0, r, { jonc: '#f08a3c', moyeu: null, puits: '#dcd6c6', teinte: '#f6b27a', pales: 7, corde: 0.86 });
    c.rond('laque', xf, -h + 0.0088 - r * 0.168, 0, '-y', [[r * 0.28, 0], [r * 0.25, 0.0014], [r * 0.14, 0.0026], [0, 0.003]], '#2aa6c9', 22);
    /* Le bocal : un fond peint, une paroi de verre qu'on voit aussi par la tranche, un hublot bombé */
    const haut = yPcb - 0.0125;
    const n = [40, 26, 14][k.leger];
    c.decalquer('fond-marin', { h: R * 2 }, xb, haut - 0.0002, 0, { rx: DEMI, neon: true });
    const paroi = haut + h - 0.0026;
    c.rond('acrylique', xb, haut, 0, '-y', [[R, 0], [R, paroi]], '#4fc3e6', n);
    // Opaque du côté du connecteur, transparente vers la vitre du PC
    c.forme('laque', new LatheGeometry([[R - 0.0006, paroi], [R - 0.0006, 0]].map(([a, b]) => new Vector2(a, b)), n, -DEMI * 1.25, Math.PI * 1.25), xb, haut, 0, { rx: Math.PI, teinte: '#1c8fb4' });
    c.rond('metal', xb, haut + 0.0024, 0, '-y', [[R + 0.0032, 0], [R + 0.0032, 0.0034], [R + 0.0004, 0.0034]], '#cfd8dc', n);
    c.rond('metal', xb, -h + 0.0024, 0, '-y', [[R + 0.0052, 0], [R + 0.005, 0.0022], [R + 0.0032, 0.0034], [R + 0.0006, 0.0034], [R - 0.0004, 0.0016]], '#dfe6e9', k.n);
    c.forme('acrylique', bulle(R, [28, 18, 12][k.leger]), xb, -h + 0.0012, 0, { rx: Math.PI, sy: 0.14, teinte: '#d9f5ff' });
    k.dessous(() => {
      // Une couronne de galets, d'algues et de coquillages tout autour
      const g = [30, 18, 9][k.leger];
      for (let i = 0; i < g; i += 1) {
        const a = (i / g) * TAU;
        const q = 0.0032 + ((i * 7) % 5) * 0.0005;
        c.forme('laque', new SphereGeometry(q, 7, 5), xb + Math.cos(a) * (R - 0.0044), Math.sin(a) * (R - 0.0044), -0.0245, { sz: 0.7, rz: a, teinte: ['#d9c7a0', '#b9a98a', '#e8ddc4', '#9aa7ab', '#c98f6a'][i % 5] });
      }
      if (k.leger < 2) for (const [a, long, t] of [[2.5, 0.021, '#3fae5c'], [2.74, 0.0155, '#5cc46a'], [2.3, 0.0135, '#2f9450'], [5.4, 0.0185, '#3fae5c'], [5.62, 0.0135, '#5cc46a']]) {
        const [u, v] = [Math.cos(a), Math.sin(a)];
        c.cable('laque', [[xb + u * 0.05, v * 0.05, -0.0225], [xb + u * (0.05 - long * 0.4) - v * 0.002, v * (0.05 - long * 0.4) + u * 0.002, -0.018], [xb + u * (0.05 - long * 0.75) + v * 0.002, v * (0.05 - long * 0.75) - u * 0.002, -0.014], [xb + u * (0.05 - long), v * (0.05 - long), -0.0115]], 0.0011, t, { segments: 9, cotes: 5 });
      }
      for (const [x, y, z, q] of [[0.012, 0.026, -0.008, 0.0017], [0.016, 0.0215, -0.0055, 0.0012], [-0.022, -0.012, -0.007, 0.0014], [-0.018, -0.0165, -0.0045, 0.001]]) c.forme('acrylique', new SphereGeometry(q, 8, 6), xb + x, y, z, { teinte: '#ffffff' });
      c.decalquer('logo-Bocal 95', { h: 0.0098 }, 0.026, -0.0575, 0, { teinte: '#1b7f9c' });
      for (const [x, y] of [[0.0215, 0.055], [0.139, 0.032], [0.139, -0.032]]) c.fin(() => c.vis(x, y, 0, 'z', 0.0022, '#b9b39f', { segments: 9 }));
    });
    // Bulle et Pixel nagent dans un sens, le petit bleu dans l'autre
    k.tourner(mobile('poissons-rouges', (m) => { poisson(m, 0.0325, 0.4, 0.0072, '#ff7a2a', '#ffe3c2'); poisson(m, 0.0275, 3.5, 0.006, '#ff9a3c', '#fff1dc'); }), xb, -h + 0.0142, 0, 0.42);
    k.tourner(mobile('poisson-bleu', (m) => poisson(m, 0.0165, 0, 0.0042, '#2f6fe0', '#a9d4ff')), xb, -h + 0.0218, 0, -0.68, { rx: DEMI });
    c.bloc('laque', 0.0625, -h + 0.0076, p / 2 - 0.0024, 0.112, 0.0122, 0.0042, '#f4f1e8', 0.0012);
    k.nommer(0.0625, -h + 0.0138, { h: 0.0094, z: 0, teinte: '#1b7f9c' });
    k.dos(carre(l - 0.002, 0.033, p - 0.004), '#f4f1e8', { matiere: 'laque', jours: [0, 1, 2, 3].map((i) => [0.062 + i * 0.0175, 0, 0.0056]) });
    if (k.entiere) k.dessus(() => {
      for (const [x, y, q] of [[-0.128, 0.03, 0.0052], [-0.121, 0.042, 0.0034], [-0.1165, 0.0335, 0.0022], [0.13, -0.036, 0.004], [0.1225, -0.0445, 0.0026]]) c.rond('laque', x, y, 0, 'z', [[q, 0], [q, 0.0004], [q * 0.72, 0.0006], [q * 0.72, 0]], '#2aa6c9', 18);
      c.decalquer('logo-Bocal 95', { h: 0.0225 }, -0.066, 0.008, 0.0002, { teinte: '#1b7f9c' });
      c.decalquer('detail-Bocal 95', { h: 0.0056 }, -0.066, -0.0125, 0.0002, { teinte: '#7c8a8c' });
      c.decalquer('bocal-note', { h: 0.0056 }, -0.066, -0.0245, 0.0002, { teinte: '#7c8a8c' });
    });
    k.maintien(0.016, '#cfd8dc');
  },
};

const LAITON = '#cfa356';
const COQUE = '#174a50';
/** Une coque de bathyscaphe : trois hublots de laiton, et ce qui brille au fond. */
const abysse = {
  l: 0.334, e: 0.06, p: 0.138, broches: [6, 2, 1],
  coque: COQUE, second: '#0f363b', accent: LAITON, pale: '#0a1f2a', lueur: '#52f0d8',
  fans: [[-0.1035, 0, 0.0412], [0, 0, 0.0412], [0.1035, 0, 0.0412]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0412;
    k.socle({ ailettes: { tubes: 4, teinte: '#6f8a8c', bas: -h + 0.0145 }, tole: { teinte: '#123a3f' } });
    k.facade(carre(l, 0.03, p), 0.0092, 0.0068, COQUE, { matiere: 'laque', biseau: 0.0026, trous: this.fans.map(([x]) => [x, 0, r]) });
    k.facade(carre(l, 0.03, p), 0.0245, 0.0148, '#113f45', { matiere: 'laque', biseau: 0.0006, trous: [carre(l - 0.0066, 0.0272, p - 0.0066).reverse()] });
    const n = [40, 24, 14][k.leger];
    for (const [i, [x]] of this.fans.entries()) {
      c.decalquer(['meduse', 'lanterne', 'plancton'][i], { h: r * 2.05 }, x, -h + 0.0132, 0, { rx: DEMI, neon: true });
      c.rond('mat', x, -h + 0.0135, 0, '-y', [[r + 0.0004, 0.0105], [r + 0.0004, 0]], '#0a2a33', n);
      // La bague de laiton et ses écrous
      c.rond('metal', x, -h + 0.0032, 0, '-y', [[r + 0.0108, 0], [r + 0.0108, 0.0018], [r + 0.009, 0.0034], [r + 0.0034, 0.0042], [r + 0.0012, 0.0032], [r - 0.0016, 0.0006], [r - 0.0016, -0.0024]], LAITON, k.n);
      const e = [10, 8, 0][k.leger];
      for (let j = 0; j < e; j += 1) { const a = (j / e) * TAU + 0.3; c.rond('metal', x + Math.cos(a) * (r + 0.0064), -h - 0.0008, Math.sin(a) * (r + 0.0064), '-y', [[0.0025, 0], [0.0025, 0.0016], [0.0014, 0.002], [0, 0.002]], '#e6c27c', 6); }
      c.forme('acrylique', bulle(r - 0.0014, [26, 18, 12][k.leger]), x, -h + 0.0016, 0, { rx: Math.PI, sy: 0.15, teinte: '#bff3f0' });
    }
    // Des étincelles vivantes tournent derrière le dernier hublot
    k.tourner(mobile('plancton', (m) => { for (let i = 0; i < 26; i += 1) { const [a, d] = [i * 2.4, r * (0.18 + 0.72 * ((i * 0.618) % 1))]; m.grain('lumineux', Math.cos(a) * d, Math.sin(a) * d, ((i * 7) % 5) * 0.0008, 0.0014 + (i % 3) * 0.0007, 0.0014 + (i % 3) * 0.0007, 0.0004, ['#7dffe8', '#c9fff4', '#58b8ff'][i % 3]); } }, { brille: true }), 0.1035, -h + 0.0088, 0, 0.5);
    k.dessous(() => {
      // Rivets tout autour, tuyaux de laiton entre les hublots
      const bord = [...Array.from({ length: 15 }, (_, i) => [-0.133 + i * 0.019, 0.0628]), ...Array.from({ length: 15 }, (_, i) => [-0.133 + i * 0.019, -0.0628]), ...[-0.03, -0.01, 0.01, 0.03].flatMap((y) => [[-0.1612, y], [0.1612, y]])];
      if (k.leger < 2) for (const [x, y] of bord) c.rond('metal', x, y, -0.0002, 'z', [[0.0017, 0], [0.0014, 0.0008], [0, 0.0012]], '#5f8a8c', 7);
      for (const x of [-0.0518, 0.0518]) for (const s of [-1, 1]) c.cable('metal', [[x - 0.012, s * 0.0545, 0.0002], [x - 0.004, s * 0.0535, 0.0022], [x, s * 0.0475, 0.0024], [x, s * 0.036, 0.0024], [x, s * 0.026, 0.0002]], 0.0027, LAITON, { segments: [16, 10, 6][k.leger], cotes: [8, 6, 5][k.leger] });
    });
    // Sur la tranche : la plaque, un manomètre et une vanne rouge
    c.bloc('brosse', -0.1, -h + 0.0072, p / 2 - 0.0008, 0.096, 0.0142, 0.0022, LAITON, 0.0009);
    k.nommer(-0.1, -h + 0.0143, { h: 0.0096, z: 0.0016, teinte: '#2b1f0c' });
    c.rond('metal', -0.0265, -h + 0.0143, p / 2 - 0.0006, 'z', [[0.0112, 0], [0.0112, 0.0034], [0.0098, 0.0046], [0.0092, 0.0034]], LAITON, 26);
    c.decalquer('manometre', { h: 0.0186 }, -0.0265, -h + 0.0143, p / 2 + 0.0026);
    c.cable('metal', [[0.0065, -h + 0.0143, p / 2 + 0.001], [0.03, -h + 0.0143, p / 2 + 0.001], [0.122, -h + 0.0143, p / 2 + 0.001], [0.134, -h + 0.0143, p / 2 - 0.003]], 0.003, LAITON, { segments: 12, cotes: 7 });
    c.rond('metal', 0.052, -h + 0.0143, p / 2 + 0.0016, 'z', [[0.0032, 0], [0.0032, 0.0052], [0, 0.0056]], LAITON, 10);
    c.rond('laque', 0.052, -h + 0.0143, p / 2 + 0.0052, 'z', [[0.0102, 0], [0.0108, 0.0009], [0.0102, 0.0018], [0.0088, 0.0018], [0.0084, 0.0009], [0.0088, 0], [0.0102, 0]], '#c4392c', 22);
    for (const rz of [0.4, 0.4 + DEMI]) c.grain('laque', 0.052, -h + 0.0143, p / 2 + 0.0062, 0.0186, 0.0018, 0.0014, '#c4392c', { rz });
    k.dos(carre(l - 0.002, 0.029, p - 0.004), COQUE, { matiere: 'laque', jours: [0, 1, 2, 3, 4].map((i) => coupe(0.0036, 0.05, 0.0016, 0.094 + i * 0.0112, 0).reverse()) });
    if (k.entiere) k.dessus(() => {
      for (let i = 0; i < 13; i += 1) for (const s of [-1, 1]) c.fin(() => c.rond('metal', -0.132 + i * 0.022, s * 0.0612, 0, 'z', [[0.0018, 0], [0.0014, 0.0009], [0, 0.0012]], '#5f8a8c', 7));
      c.bloc('brosse', -0.068, -0.0205, 0, 0.142, 0.041, 0.0012, LAITON, 0.0005);
      c.decalquer('logo-Abysse 110', { h: 0.0205 }, -0.068, 0.0045, 0.0014, { teinte: '#2b1f0c' });
      c.decalquer('abysse-note', { h: 0.0068 }, -0.068, -0.0125, 0.0014, { teinte: '#2b1f0c' });
      c.decalquer('detail-Abysse 110', { h: 0.0056 }, -0.068, -0.0335, 0.0002, { teinte: '#bfe3df' });
    });
    k.maintien(0.046, LAITON);
  },
};

export const EAU = { 'Lagon 80': lagon80, 'Lagon 90': lagon90, 'Corail 95': corail, 'Bocal 95': bocal, 'Abysse 110': abysse };
