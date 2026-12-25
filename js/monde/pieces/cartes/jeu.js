import { Vector2, Shape } from '../../../lib/three.js';
import { ACIER, coupe, plaque } from '../atelier.js';
import { carre } from '../ventilateurs.js';
import { DEMI, entreCercles, silhouette } from './chassis.js';
import { suite } from './dessins.js';
import { bulle, cristal, nappe, pyramide } from './formes.js';
import { jante } from './helices.js';

/** Cartes de joueur : la glace, la course, la furtive, le cuivre et la transparente. */

const TAU = Math.PI * 2;

const BLANC = '#eef3f6';
const givre = {
  l: 0.28, e: 0.0475, p: 0.128, broches: [4, 2, 1],
  coque: BLANC, second: '#cfe3ee', accent: '#9fc6da', pale: '#dcedf6', lueur: '#7fdcff', blanc: true,
  fans: [[-0.067, 0, 0.0525], [0.067, 0, 0.0525]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0525;
    k.socle({ ailettes: { tubes: 3, teinte: '#d3dce2', cuivre: '#dfe7ec' }, tole: { teinte: '#e6ecef' }, prise: '#e6ecef' });
    const bord = silhouette(l, p, 0.013, [0], 0.005);
    k.facade(bord, 0.0072, 0.0056, BLANC, { biseau: 0.0014, trous: [[-0.067, 0, r], [0.067, 0, r]] });
    for (const [points, t] of [[entreCercles(-0.067, 0.067, r + 0.0036, p / 2 - 0.0085), '#c4dcea'], [entreCercles(null, -0.067, r + 0.0036, p / 2 - 0.0085, -l / 2 + 0.006), '#dbe9f1'], [entreCercles(0.067, null, r + 0.0036, p / 2 - 0.0085, l / 2 - 0.006), '#dbe9f1']]) k.facade(points, 0.0022, 0.0022, t, { matiere: 'brosse', biseau: 0.0006 });
    for (const x of [-0.067, 0.067]) {
      k.ventilo(x, 0, r, { puits: '#dfeaf0', moyeu: null, vitesse: x < 0 ? 11 : -11 });
      c.rond('lumineux', x, -h + 0.0018, 0, '-y', [[r + 0.0022, 0], [r + 0.0018, 0.0009], [r + 0.0008, 0.0009], [r + 0.0002, 0]], this.lueur, k.n);
    }
    // Des cristaux de glace poussent entre les ventilateurs et dans les coins
    const alea = suite(271);
    k.dessous(() => {
      for (const x of [-0.067, 0.067]) c.decalquer('flocon', { h: 0.0265 }, x, 0, -0.0088 + r * 0.17, { teinte: '#5fb4d8' });
      const amas = (x, y, vers, n) => {
        for (let i = 0; i < n; i += 1) {
          const a = vers + (i - (n - 1) / 2) * 0.5 + (alea() - 0.5) * 0.2;
          const long = 0.0115 + alea() * 0.0125 - Math.abs(i - (n - 1) / 2) * 0.0028;
          const q = 0.0026 + alea() * 0.0022;
          c.forme('laque', cristal(q, long, q * 2.2), x, y, 0.0012, { rz: a - DEMI, ry: alea(), teinte: ['#f4fbff', '#a9ddf5', '#d3effb'][i % 3] });
        }
      };
      const n = [5, 4, 2][k.leger];
      amas(0, p / 2 - 0.0095, -DEMI, n);
      amas(0, -p / 2 + 0.0095, DEMI, n);
      if (k.leger < 2) for (const [x, y, v] of [[-l / 2 + 0.0115, p / 2 - 0.0125, -0.785], [l / 2 - 0.0115, p / 2 - 0.0125, -2.356], [-l / 2 + 0.0115, -p / 2 + 0.0125, 0.785], [l / 2 - 0.0115, -p / 2 + 0.0125, 2.356]]) amas(x, y, v, 3);
    });
    for (const s of [-1, 1]) for (const [a, b] of [[-l / 2 + 0.013, -0.024], [0.024, l / 2 - 0.013]]) c.tirer('grain', 'x', [[s * (p / 2 - 0.0056), -h + 0.0022], [s * (p / 2 - 0.0008), -h + 0.0066], [s * p / 2, -h + 0.0085], [s * p / 2, -h + 0.018], [s * (p / 2 - 0.0026), -h + 0.018], [s * (p / 2 - 0.0026), -h + 0.0098]], a, b, BLANC);
    // Une corniche sur la tranche, d'où pendent des stalactites
    c.bloc('grain', -0.028, yPcb - 0.013, p / 2 - 0.0042, 0.172, 0.0108, 0.0078, BLANC, 0.0014);
    k.nommer(-0.058, yPcb - 0.0076, { h: 0.0092, z: 0, teinte: '#3fb2de', neon: true });
    for (let i = 0; i < [21, 13, 6][k.leger]; i += 1) {
      const long = 0.0035 + alea() ** 2 * 0.0105;
      c.rond('laque', -0.11 + (i * 0.166) / [21, 13, 6][k.leger] + alea() * 0.003, yPcb - 0.0126, p / 2 - 0.0036 + (i % 2) * 0.0016, '-y', [[0.0017, 0], [0.0013, long * 0.4], [0.0006, long * 0.8], [0, long]], i % 3 ? '#c9eafa' : '#eefaff', 6);
    }
    k.dos(silhouette(l - 0.003, p - 0.004, 0.012, [0], 0.004), '#f4f8fa', { matiere: 'grain', jours: [0, 1, 2, 3, 4, 5].map((i) => [[0.068 + i * 0.0096, -0.034], [0.0716 + i * 0.0096, -0.034], [0.0776 + i * 0.0096, 0.034], [0.074 + i * 0.0096, 0.034]]) });
    if (k.entiere) k.dessus(() => {
      c.decalquer('flocon', { h: 0.092 }, -0.074, 0, 0.0002, { teinte: '#9fd2ea' });
      c.decalquer('logo-Givre 70', { h: 0.0135 }, 0.0055, -0.044, 0.0002, { teinte: '#5a94ad' });
      c.decalquer('detail-Givre 70', { h: 0.0052 }, 0.006, 0.047, 0.0002, { teinte: '#5a94ad' });
      for (const [x, y] of [[-0.128, 0.05], [0.128, 0.05], [-0.128, -0.05], [0.128, -0.05]]) c.fin(() => c.vis(x, y, -0.0002, 'z', 0.0022, '#cfd9df', { segments: 9 }));
    });
    k.maintien(0.012, '#cfe3ee');
  },
};

const ROUGE = '#d3201f';
/** Une voiture de course vue de côté : ses deux roues sont les ventilateurs. */
const bolide = {
  l: 0.294, e: 0.052, p: 0.124, broches: [6, 2, 1],
  coque: '#17191d', second: ROUGE, accent: '#f4f4f0', pale: '#c9ced2', lueur: '#ffd23f',
  fans: [[-0.084, -0.0165, 0.0385], [0.084, -0.0165, 0.0385]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const [[xa, z, r], [xb]] = this.fans;
    k.socle({ ailettes: { tubes: 3 }, tole: { teinte: '#3a4047' } });
    k.facade(coupe(l, p, 0.006), 0.0112, 0.003, '#1c1f23', { trous: [[xa, z, r], [xb, z, r]] });
    for (const s of [-1, 1]) c.bloc('grain', 0, -h + 0.0084, s * (p / 2 - 0.0014), l - 0.012, 0.0125, 0.0026, s > 0 ? ROUGE : '#1c1f23', 0.0006);
    // Carrosserie : le becquet à gauche, le capot à droite
    const passage = (x) => Array.from({ length: 15 }, (_, i) => [x + Math.cos(-0.4 + (i / 14) * 3.942) * (r + 0.0066), z + Math.sin(-0.4 + (i / 14) * 3.942) * (r + 0.0066)]);
    const caisse = [[0.1405, -0.034], [0.1435, -0.007], [0.131, 0.0125], [0.098, 0.0285], [0.047, 0.0335], [0.026, 0.047], [0.002, 0.0562], [-0.036, 0.0565], [-0.066, 0.0495], [-0.104, 0.0335], [-0.134, 0.0275], [-0.1425, 0.014], [-0.1435, -0.012], [-0.1395, -0.034], ...passage(xa).reverse(), ...passage(xb).reverse()];
    k.facade(caisse, 0.0088, 0.0088, ROUGE, { matiere: 'laque', biseau: 0.0022 });
    for (const [x, sens] of [[xa, 1], [xb, 1]]) {
      // Le pneu, puis la jante qui tourne avec les pales
      c.rond('mat', x, -h + 0.0098, z, '-y', [[r + 0.0056, 0], [r + 0.0056, 0.0066], [r + 0.0042, 0.0082], [r + 0.0012, 0.0084], [r, 0.0066], [r, -0.0012]], '#15171a', k.n);
      k.tourner(jante(r * 0.985, { teinte: '#d3d8dc', ...(k.leger ? { finesse: 3 - k.leger, segments: 18 } : {}) }), x, -h + 0.0092, z, 11 * sens);
    }
    k.dessous(() => {
      const vitre = new Shape([[-0.057, 0.0345], [-0.0335, 0.0492], [0.0005, 0.049], [0.0205, 0.0415], [0.0325, 0.0345]].reverse().map(([a, b]) => new Vector2(a, b)));
      c.forme('laque', plaque(vitre, 0.0012, { biseau: 0.0004 }), 0, 0, -0.0002, { teinte: '#141c26' });
      c.bloc('laque', -0.0145, 0.0335, 0.0002, 0.0024, 0.0164, 0.0016, ROUGE, 0.0004, { rz: 0.06 });
      // Filets blancs, numéro, phare et feu arrière
      for (const [y, e, long] of [[0.0232, 0.0042, 0.122], [0.0172, 0.0016, 0.104]]) c.grain('laque', 0, y, 0.0002, long, e, 0.0003, '#f4f4f0');
      c.pastille('laque', 0, -0.0085, 0, 'z', 0.0165, 0.0006, '#f4f4f0', 30);
      c.decalquer('bolide-75', { h: 0.0205 }, 0, -0.0085, 0.0008);
      for (const [x, t] of [[0.1255, this.lueur], [-0.1375, '#ff3a2c']]) c.bloc('lumineux', x, 0.0012, 0.0004, x > 0 ? 0.0135 : 0.0046, 0.0066, 0.0016, t, 0.0005, { rz: x > 0 ? -0.36 : 0 });
      c.bloc('mat', 0.131, -0.0245, 0.0002, 0.0165, 0.009, 0.0012, '#17191d', 0.0004);
      for (let i = 0; i < 3; i += 1) c.grain('metal', 0.131, -0.0222 + i * 0.0022, 0.0011, 0.0152, 0.0006, 0.0003, '#8d959c');
      // Bas de caisse, portière, échappements, becquet
      c.bloc('mat', 0, -0.0378, 0.0004, 0.064, 0.0046, 0.0022, '#17191d', 0.0006);
      c.grain('mat', -0.0345, 0.0065, 0.0001, 0.0006, 0.051, 0.0003, '#6d0f10');
      c.grain('mat', 0.0355, 0.0035, 0.0001, 0.0006, 0.046, 0.0003, '#6d0f10');
      c.bloc('metal', -0.0275, 0.0088, 0.0004, 0.009, 0.0016, 0.0014, '#dfe3e6', 0.0004);
      for (const y of [-0.0268, -0.0325]) c.rond('metal', -0.1385, y, -0.003, '-x', [[0.0024, 0], [0.0026, 0.0072], [0.0019, 0.0074], [0.0018, 0.001]], '#dfe3e6', 14);
      c.bloc('laque', -0.1235, 0.0478, -0.0072, 0.0385, 0.0046, 0.0086, '#17191d', 0.0012, { rz: -0.14 });
      for (const x of [-0.133, -0.119]) c.bloc('grain', x, 0.027, -0.0042, 0.0026, 0.0215, 0.0036, '#17191d', 0.0004, { rz: 0.16 });
      // La route, sous les roues
      for (let i = 0; i < 6; i += 1) c.grain('mat', -0.118 + i * 0.047, -p / 2 + 0.0042, -0.0081, 0.026, 0.0018, 0.0003, '#e9e6da');
      c.fin(() => { for (const x of [-0.139, 0.139]) for (const y of [-0.055, 0.055]) c.vis(x, y, -0.0083, 'z', 0.002, ACIER, { segments: 8 }); });
    });
    c.bloc('laque', -0.05, yPcb - 0.0142, p / 2 - 0.0044, 0.118, 0.0118, 0.0074, ROUGE, 0.0014);
    for (const y of [-0.0128, -0.0052]) c.grain('laque', -0.05, yPcb + y, p / 2 - 0.0006, 0.116, 0.0009, 0.0003, '#f4f4f0');
    k.nommer(-0.05, yPcb - 0.0088, { h: 0.0082, z: -0.0006 });
    k.dos(coupe(l - 0.003, p - 0.004, 0.006), ROUGE, { matiere: 'laque', jours: [0, 1, 2, 3, 4].map((i) => [[0.079 + i * 0.0118, -0.016], [0.083 + i * 0.0118, -0.016], [0.092 + i * 0.0118, 0.016], [0.088 + i * 0.0118, 0.016]]) });
    if (k.entiere) k.dessus(() => {
      for (const y of [-0.0105, 0.0105]) c.grain('laque', -0.034, y, 0.0002, 0.212, 0.0125, 0.0003, '#f4f4f0');
      c.pastille('laque', -0.078, 0, 0, 'z', 0.0285, 0.0008, '#f4f4f0', 40);
      c.decalquer('bolide-75', { h: 0.0355 }, -0.078, 0, 0.001);
      c.decalquer('logo-Bolide 75', { h: 0.0125 }, 0.012, -0.043, 0.0002);
      c.decalquer('detail-Bolide 75', { h: 0.0052 }, 0.012, 0.0445, 0.0002);
    });
    k.maintien(0.018, '#dfe3e6');
  },
};

const NUIT = '#17191c';
/** Furtive : des pans coupés, du noir, et pas une lumière. */
const onyx = {
  l: 0.29, e: 0.052, p: 0.128, broches: [6, 2, 1],
  coque: '#131518', second: '#1d2024', accent: '#2b2f35', pale: '#1b1d21',
  fans: [[-0.094, 0, 0.0435], [0, 0, 0.0435], [0.094, 0, 0.0435]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0435;
    const xs = [-0.094, 0, 0.094];
    k.socle({ ailettes: { tubes: 4, teinte: '#3a4047', cuivre: '#2b2f34' }, tole: { teinte: '#24282d' } });
    // Un bord en dents de scie, comme les panneaux d'un avion invisible
    const dents = [[-0.145, 0.047], [-0.128, 0.064], [-0.063, 0.064], [-0.047, 0.0565], [-0.031, 0.064], [0.031, 0.064], [0.047, 0.0565], [0.063, 0.064], [0.128, 0.064], [0.145, 0.047]];
    const bord = [...dents, [0.1428, 0], ...[...dents].reverse().map(([x, z]) => [x, -z]), [-0.1428, 0]];
    k.facade(bord, 0.0074, 0.0056, '#15171a', { matiere: 'mat', biseau: 0.0016, trous: xs.map((x) => [x, 0, r]) });
    for (const x of xs) k.ventilo(x, 0, r, { puits: '#0d0e10', moyeu: null, pales: 11, vitesse: x ? 11 : -11 });
    k.dessous(() => {
      for (const x of xs) {
        const six = Array.from({ length: 6 }, (_, i) => [x + Math.cos((i / 6) * TAU) * r * 0.27, Math.sin((i / 6) * TAU) * r * 0.27]);
        c.forme('laque', pyramide(six, 0.0032, { cx: x + 0.002, cy: 0.002 }), 0, 0, -0.0088 + r * 0.168, { teinte: '#101113' });
      }
      // Pointes de diamant entre les hélices, dans les coins, et sur les bouts
      const pans = [];
      for (const s of [-1, 1]) {
        for (const x of [-0.047, 0.047]) pans.push([[[x - 0.0225, s * 0.0585], [x, s * 0.052], [x + 0.0225, s * 0.0585], [x + 0.0072, s * 0.0305], [x, s * 0.0165], [x - 0.0072, s * 0.0305]], 0.0058, '#2b3036']);
        for (const q of [-1, 1]) pans.push([[[q * 0.1395, s * 0.0465], [q * 0.1265, s * 0.0595], [q * 0.0985, s * 0.0595], [q * 0.1205, s * 0.0465], [q * 0.1335, s * 0.0265]], 0.0052, '#2f353b']);
      }
      for (const [points, haut, t] of pans) c.forme('laque', pyramide(points, haut - 0.0018), 0, 0, -0.0018, { teinte: t });
      c.fin(() => { for (const x of [-0.0645, -0.0295, 0.0295, 0.0645]) for (const s of [-1, 1]) c.vis(x, s * 0.0605, -0.0018, 'z', 0.0018, '#3a4047', { segments: 6 }); });
    });
    for (const s of [-1, 1]) for (const [a, b] of [[-0.127, -0.065], [-0.03, 0.03], [0.065, 0.127]]) c.tirer('mat', 'x', [[s * (p / 2 - 0.006), -h + 0.0024], [s * p / 2, -h + 0.0088], [s * (p / 2 - 0.0034), -h + 0.0205], [s * (p / 2 - 0.0056), -h + 0.0205], [s * (p / 2 - 0.0028), -h + 0.0096]], a, b, '#1a1c20', { biseau: 0.0004 });
    // Tranche taillée en biseau, nom noir sur noir
    c.tirer('laque', 'x', [[p / 2 - 0.0092, yPcb - 0.0022], [p / 2 - 0.0022, yPcb - 0.0022], [p / 2 - 0.0002, yPcb - 0.0062], [p / 2 - 0.0026, yPcb - 0.0152], [p / 2 - 0.0092, yPcb - 0.0152]], -0.12, 0.034, NUIT, { biseau: 0.0005 });
    c.dansRepere({ y: yPcb - 0.0107, z: p / 2 - 0.0012, rx: 0.26 }, () => c.decalquer('logo-Onyx 75', { h: 0.0076 }, -0.082, 0, 0.0002, { teinte: '#6b747c' }));
    if (!k.entiere) k.dos(null, '#15171a');
    else {
      k.dos(silhouette(l - 0.004, p - 0.004, 0.014, [-0.047, 0.047], 0.005), '#131518', { matiere: 'mat' });
      k.dessus(() => {
        c.forme('laque', nappe(l - 0.034, p - 0.034, 8, 4, 0.0048, suite(99)), 0, 0, 0.0001, { teinte: '#2b3036' });
        c.decalquer('logo-Onyx 75', { h: 0.0105 }, -0.102, -0.0545, 0.0002, { teinte: '#59626b' });
        c.decalquer('detail-Onyx 75', { h: 0.0048 }, 0.098, -0.0545, 0.0002, { teinte: '#59626b' });
      });
    }
  },
};

const CUIVRES = ['#d98f5c', '#c97c49', '#e2a474'];
/** Tout est dehors : ailettes et caloducs de cuivre, tenus dans un cadre d'acier noir. */
const cuivre = {
  l: 0.286, e: 0.057, p: 0.126, broches: [6, 2, 1],
  coque: '#1d1b1a', second: '#b86f41', accent: '#e2a474', pale: '#4b3527', lueur: '#ffb27a',
  fans: [[-0.0695, 0, 0.0505], [0.0695, 0, 0.0505]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0505;
    k.socle({ ailettes: { tubes: 5, teinte: '#c98455', cuivre: '#e6ac7c', bas: -h + 0.0102 }, tole: { teinte: '#2b2826' } });
    // Cadre soudé : deux longerons, deux traverses, deux cercles
    for (const s of [-1, 1]) c.bloc('grain', 0, -h + 0.0008, s * (p / 2 - 0.0026), l - 0.004, 0.0078, 0.0046, '#1f1d1c', 0.0011);
    for (const x of [-l / 2 + 0.0038, l / 2 - 0.0038]) c.bloc('grain', x, -h + 0.0008, 0, 0.0052, 0.0078, p - 0.006, '#1f1d1c', 0.0011);
    for (const x of [-0.0695, 0.0695]) {
      k.ventilo(x, 0, r, { puits: '#1f1d1c', jonc: '#e2a474', moyeu: 'moyeu-cuivre', pales: 9, vitesse: x < 0 ? 11 : -11 });
      c.rond('grain', x, -h + 0.0066, 0, '-y', [[r + 0.0058, 0], [r + 0.0058, 0.0042], [r + 0.0044, 0.0056], [r + 0.001, 0.0056], [r + 0.0004, 0.004]], '#262322', k.n);
      for (const [dx, dz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) c.bloc('grain', x + dx * 0.0455, -h + 0.0016, dz * 0.0452, 0.0215, 0.0052, 0.0048, '#1f1d1c', 0.0008, { ry: dx * dz * 0.785 });
    }
    k.dessous(() => {
      // Quatre caloducs passent entre les hélices et repartent le long du cadre
      const o = { segments: [26, 16, 9][k.leger], cotes: [9, 7, 5][k.leger] };
      for (const [i, x] of [-0.0126, -0.0042, 0.0042, 0.0126].entries()) {
        const s = Math.sign(x);
        const loin = Math.abs(x) > 0.01 ? 0 : 1;
        const y = p / 2 - 0.0088 + loin * 0.0002;
        const bout = s * (0.052 + loin * 0.014);
        c.cable('metal', [[bout, -y, -0.0068], [s * 0.036, -y, -0.0012], [s * 0.021, -y + 0.004, 0.0008], [x, -y + 0.0205, 0.0008], [x, 0, 0.0008], [x, y - 0.0205, 0.0008], [s * 0.021, y - 0.004, 0.0008], [s * 0.036, y, -0.0012], [bout, y, -0.0068]], 0.0036, CUIVRES[i % 3], o);
      }
      c.forme('brosse', plaque(coupe(0.044, 0.0205, 0.0045), 0.0018, { biseau: 0.0005 }), 0, 0, 0.0036, { teinte: '#d9b072' });
      c.decalquer('logo-Cuivre 80', { l: 0.0375 }, 0, 0, 0.0056, { teinte: '#3b2716' });
      for (const x of [-0.0188, 0.0188]) c.fin(() => c.vis(x, 0, 0.0054, 'z', 0.0014, '#8a6236', { segments: 8 }));
      // Rivets tout le long du cadre
      if (k.leger < 2) for (let i = 0; i < 9; i += 1) for (const s of [-1, 1]) if (Math.abs(i - 4) > 0) c.rond('metal', -0.128 + i * 0.032, s * (p / 2 - 0.0026), -0.0008, 'z', [[0.0016, 0], [0.0014, 0.0007], [0.0007, 0.0011], [0, 0.0012]], CUIVRES[2], 9);
    });
    // Tranche : un jonc de laiton gravé
    c.bloc('brosse', -0.046, yPcb - 0.0152, p / 2 - 0.0042, 0.12, 0.0116, 0.0066, '#c79a5c', 0.0014);
    k.nommer(-0.046, yPcb - 0.0094, { h: 0.0088, z: -0.0007, teinte: '#3b2716' });
    for (const x of [-0.101, 0.009]) c.vis(x, yPcb - 0.0094, p / 2 - 0.001, 'z', 0.0024, '#8a6236', { segments: 10 });
    const jours = [];
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 5; j += 1) jours.push([0.066 + i * 0.0165 + (j % 2) * 0.0082, -0.034 + j * 0.017, 0.0052]);
    k.dos(coupe(l - 0.004, p - 0.004, 0.005), '#c17a4a', { jours });
    if (k.entiere) k.dessus(() => {
      c.decalquer('logo-Cuivre 80', { h: 0.0195 }, -0.072, -0.0375, 0.0002, { teinte: '#4a2814' });
      c.decalquer('detail-Cuivre 80', { h: 0.0056 }, -0.079, 0.0425, 0.0002, { teinte: '#4a2814' });
      for (const x of [-0.136, 0.136]) for (const y of [-0.055, 0.055]) c.fin(() => c.vis(x, y, -0.0002, 'z', 0.0026, '#8a5a34', { segments: 9 }));
    });
    k.maintien(-0.004, '#2b2826');
  },
};

/** Une coque de plexiglas : on voit tout ce qui se passe dessous. */
const transparente = {
  l: 0.306, e: 0.057, p: 0.132, broches: [6, 2, 1],
  coque: '#9fc3cf', second: '#dff1f6', accent: '#e9f8fc', pale: '#e4f6fb', lueur: '#4fe3ff', blanc: true,
  fans: [[-0.0995, 0, 0.0462], [0, 0, 0.0462], [0.0995, 0, 0.0462]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0462;
    const xs = [-0.0995, 0, 0.0995];
    k.socle({ ailettes: { tubes: 5, teinte: '#d9e2e7', cuivre: '#9fd8ea' }, tole: { teinte: '#e3e9ec' }, prise: '#e3e9ec' });
    const rond = carre(l, 0.024, p);
    k.facade(rond, 0.0068, 0.0068, '#c9f1fb', { matiere: 'acrylique', biseau: 0.0022, trous: xs.map((x) => [x, 0, r]) });
    k.facade(rond, 0.0222, 0.0152, '#a9e6f6', { matiere: 'acrylique', biseau: 0.0004, trous: [carre(l - 0.006, 0.0215, p - 0.006).reverse()] });
    // La lumière court dans l'épaisseur du plexiglas
    k.facade(carre(l - 0.0004, 0.024, p - 0.0004), 0.0232, 0.001, this.lueur, { matiere: 'lumineux', biseau: 0, trous: [carre(l - 0.0052, 0.0218, p - 0.0052).reverse()] });
    for (const x of xs) {
      k.ventilo(x, 0, r, { puits: '#cfe6ee', moyeu: null, vitesse: x ? 11 : -11, enfonce: 0.0104 });
      c.rond('lumineux', x, -h + 0.0008, 0, '-y', [[r + 0.0012, 0], [r + 0.0008, 0.0006], [r, 0.0006], [r - 0.0004, 0]], this.lueur, k.n);
      c.forme('acrylique', bulle(r * 0.36, [20, 12, 8][k.leger]), x, -h + 0.0024, 0, { rx: Math.PI, teinte: '#d9f7ff' });
      c.rond('metal', x, -h + 0.0024, 0, '-y', [[r * 0.27, 0], [r * 0.24, 0.0014], [r * 0.1, 0.0022], [0, 0.0024]], '#dfe7eb', 20);
    }
    // Des bulles prises dans la coque, plus petites en remontant
    if (k.leger < 2) k.dessous(() => {
      const alea = suite(85);
      for (let i = 0; i < [26, 14][k.leger]; i += 1) {
        const cote = i % 2 ? 1 : -1;
        const x = [-0.05, 0.05, -0.143, 0.143][i % 4] + (alea() - 0.5) * 0.017;
        c.forme('acrylique', bulle(0.0014 + alea() ** 2 * 0.0042, 9), x, cote * (0.03 + alea() * 0.03), 0, { rx: DEMI, teinte: '#e9fbff' });
      }
      for (const x of [-0.141, 0.141]) for (const s of [-1, 1]) c.fin(() => c.vis(x, s * 0.0545, 0, 'z', 0.0024, '#dfe7eb', { segments: 10 }));
    });
    c.bloc('acrylique', -0.052, yPcb - 0.0156, p / 2 - 0.004, 0.13, 0.0128, 0.0064, '#bff0fc', 0.0012);
    k.nommer(-0.052, yPcb - 0.0092, { h: 0.0102, z: -0.0003, teinte: '#1ea9cf', neon: true });
    if (!k.entiere) k.dos(null, '#d3dee3');
    else {
      k.dos(carre(l - 0.002, 0.023, p - 0.004), '#bfeefb', { matiere: 'acrylique', epais: 0.0026, jours: [0, 1, 2, 3].map((i) => [0.075 + i * 0.0185, 0, 0.0066]) });
      k.dessus(() => {
        c.decalquer('logo-Bulle 85', { h: 0.0225 }, -0.066, -0.0335, 0.0002, { neon: true, teinte: '#bff6ff' });
        c.decalquer('detail-Bulle 85', { h: 0.0058 }, -0.0745, 0.0465, 0.0002, { teinte: '#eafcff' });
        for (const [x, y, q] of [[-0.121, 0.026, 0.0085], [-0.103, 0.036, 0.0052], [-0.109, 0.0165, 0.0036], [0.052, 0.034, 0.0064], [0.062, 0.0225, 0.0034]]) c.forme('acrylique', bulle(q, 16), x, y, 0, { rx: DEMI, teinte: '#f1fdff' });
      });
    }
    k.maintien(-0.006, '#e3edf1');
  },
};

export const JEU = { 'Givre 70': givre, 'Bolide 75': bolide, 'Onyx 75': onyx, 'Cuivre 80': cuivre, 'Bulle 85': transparente };
