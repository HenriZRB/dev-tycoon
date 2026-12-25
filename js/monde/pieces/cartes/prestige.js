import { LatheGeometry, Vector2 } from '../../../lib/three.js';
import { barreRGB, coupe, plaque } from '../atelier.js';
import { DEMI, silhouette } from './chassis.js';
import { arc, cristal, facetter } from './formes.js';

/** Cartes de joueur, tout en haut du rayon : l'armure, le néon et l'or massif. */

const TAU = Math.PI * 2;
const LAQUE = '#121113';
const VERMILLON = '#b3202a';
const DORURE = '#e0b04a';

/** Plaques d'armure lacées, des cornes dorées, et un sabre couché sur la tranche. */
const samourai = {
  l: 0.334, e: 0.062, p: 0.141, broches: [6, 2, 2],
  coque: LAQUE, second: VERMILLON, accent: DORURE, pale: '#a81f28', lueur: '#ff5a4a',
  fans: [[-0.1085, 0, 0.0545], [0.1085, 0, 0.0545]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0545;
    k.socle({ ailettes: { tubes: 5, teinte: '#7d858c' }, tole: { teinte: '#24262a' } });
    k.facade(silhouette(l, p, 0.011, [-0.047, 0.047], 0.004), 0.0082, 0.006, LAQUE, { matiere: 'laque', biseau: 0.0014, trous: [[-0.1085, 0, r], [0.1085, 0, r]] });
    for (const x of [-0.1085, 0.1085]) {
      k.ventilo(x, 0, r, { jonc: DORURE, moyeu: null, pales: 11, vitesse: x < 0 ? 11 : -11 });
      c.rond('laque', x, -h + 0.0088 - r * 0.168, 0, '-y', [[r * 0.29, 0], [r * 0.27, 0.0012], [r * 0.2, 0.002], [0, 0.0022]], LAQUE, 26);
      c.decalquer('mon', { h: r * 0.42 }, x, -h + 0.0088 - r * 0.168 - 0.0023, 0, { rx: DEMI, teinte: DORURE });
    }
    k.dessous(() => {
      // Rangées d'écailles laquées, chacune passe sur la suivante, tenues par des lacets rouges
      const rangs = [0.0585, 0.0455, 0.0325, 0.0195];
      const n = [9, 7, 5][k.leger];
      for (const s of [-1, 1]) for (const [j, y] of rangs.entries()) for (let i = 0; i < n; i += 1) {
        const large = 0.0945 / n;
        const x = (i - (n - 1) / 2) * large;
        if (k.leger || j % 2) c.grain('laque', x, s * y, 0.0014 - j * 0.0002, large * 0.94, 0.0128, 0.0024, j % 2 ? '#1c1a1d' : VERMILLON, { rx: s * 0.13 });
        else c.bloc('laque', x, s * y - 0.0066, 0.0002 - j * 0.0002, large * 0.95, 0.0132, 0.0024, VERMILLON, 0.0008, { rx: s * 0.13 });
        if (k.entiere) c.grain('plastique', x, s * (y - 0.0014), 0.0021 - j * 0.0002, 0.0013, 0.0066, 0.0008, j % 2 ? '#d8433f' : DORURE);
      }
      // Le cimier : un croissant d'or et son disque
      const lune = [...arc(0, 0.012, 0.0425, Math.PI * 1.02, Math.PI * 1.98, [22, 14, 9][k.leger]), ...arc(0, 0.0245, 0.0405, Math.PI * 1.92, Math.PI * 1.08, [22, 14, 9][k.leger])];
      c.forme('metal', plaque(lune, 0.0026, { biseau: 0.0008 }), 0, 0, 0.0032, { teinte: DORURE });
      c.rond('metal', 0, -0.0055, 0.0022, 'z', [[0.0172, 0], [0.0172, 0.0026], [0.0158, 0.0038], [0.0142, 0.0038], [0.0136, 0.003], [0, 0.003]], DORURE, 34);
      c.decalquer('mon', { h: 0.0225 }, 0, -0.0055, 0.0053, { teinte: '#3a1210' });
      for (let i = 0; i < 12 && k.leger < 2; i += 1) c.rond('metal', Math.cos((i / 12) * TAU) * 0.0151, -0.0055 + Math.sin((i / 12) * TAU) * 0.0151, 0.0058, 'z', [[0.0011, 0], [0.0008, 0.0008], [0, 0.001]], '#f1cf7d', 7);
      // Ferrures dorées aux quatre coins
      for (const x of [-1, 1]) for (const y of [-1, 1]) {
        c.forme('metal', plaque([[x * 0.1635, y * 0.0405], [x * 0.1635, y * 0.0595], [x * 0.1558, y * 0.0672], [x * 0.137, y * 0.0672], [x * 0.1452, y * 0.0592], [x * 0.1555, y * 0.0502]], 0.0014, { biseau: 0.0004 }), 0, 0, -0.0024, { teinte: DORURE });
        c.fin(() => c.vis(x * 0.1575, y * 0.0612, -0.0011, 'z', 0.0019, '#8a6a2c', { segments: 8 }));
      }
    });
    for (const s of [-1, 1]) for (const [a, b] of [[-l / 2 + 0.011, -0.07], [-0.024, 0.024], [0.07, l / 2 - 0.011]]) c.tirer('laque', 'x', [[s * (p / 2 - 0.0056), -h + 0.0026], [s * (p / 2 - 0.0012), -h + 0.0066], [s * p / 2, -h + 0.0088], [s * p / 2, -h + 0.022], [s * (p / 2 - 0.0026), -h + 0.022], [s * (p / 2 - 0.0026), -h + 0.0102]], a, b, s > 0 && a > -0.05 && b < 0.05 ? VERMILLON : LAQUE);
    /* Le sabre : garde ronde, poignée tressée, lame à peine courbe */
    const ys = yPcb - 0.0128;
    const zs = p / 2 + 0.0018;
    c.dansRepere({ y: ys, z: zs }, () => {
      const lame = [];
      for (let i = 0; i <= 14; i += 1) lame.push([-0.066 + i * 0.0088, 0.0034 + 0.0042 * (i / 14) ** 2]);
      for (let i = 14; i >= 0; i -= 1) lame.push([-0.066 + i * 0.0088 - (i === 14 ? 0.0085 : 0), -0.0034 + 0.0042 * (i / 14) ** 2]);
      c.forme('metal', plaque(lame.reverse(), 0.0018, { biseau: 0.0006 }), 0, 0, -0.0009, { teinte: '#eef1f3' });
      c.bloc('metal', -0.0685, -0.0042, 0, 0.0056, 0.0084, 0.0034, DORURE, 0.0006);
      c.rond('metal', -0.0735, 0, 0, 'x', [[0, 0], [0.0086, 0], [0.0092, 0.0006], [0.0092, 0.0016], [0.0086, 0.0022], [0, 0.0022]], '#2a2623', 22);
      c.bloc('mat', -0.1135, -0.0044, 0, 0.0775, 0.0088, 0.0054, VERMILLON, 0.0014);
      for (let i = 0; i < 9 && k.leger < 2; i += 1) for (const s of [-1, 1]) c.grain('mat', -0.146 + i * 0.0082, 0, 0.0028, 0.0108, 0.0024, 0.0008, LAQUE, { rz: s * 0.82 });
      c.bloc('metal', -0.1525, -0.0047, 0, 0.0036, 0.0094, 0.006, DORURE, 0.001);
      for (const x of [-0.098, -0.03, 0.034]) c.bloc('metal', x, -0.0072, -0.0024, 0.0032, 0.0144, 0.0024, DORURE, 0.0005);
    });
    k.dos(silhouette(l - 0.003, p - 0.004, 0.0105, [-0.047, 0.047], 0.0035), LAQUE, { matiere: 'laque', jours: [0, 1, 2, 3, 4].map((i) => coupe(0.0034, 0.07, 0.0015, 0.108 + i * 0.0102, 0).reverse()) });
    if (k.entiere) k.dessus(() => {
      c.decalquer('vagues', { l: 0.2, h: 0.058 }, -0.056, -0.034, 0.0002, { teinte: '#8a6a2c' });
      c.pastille('laque', -0.09, 0.0085, 0.0001, 'z', 0.0335, 0.001, VERMILLON, 48);
      c.decalquer('mon', { h: 0.036 }, -0.09, 0.0085, 0.0013, { teinte: '#f1cf7d' });
      c.decalquer('logo-Samouraï 100', { h: 0.0148 }, 0.0085, 0.045, 0.0004, { teinte: DORURE });
      c.decalquer('detail-Samouraï 100', { h: 0.0054 }, 0.0085, 0.0305, 0.0004, { teinte: '#c9b27a' });
    });
    k.maintien(0.032, DORURE);
  },
};

const ROSE = '#ff3fb4';
const CYAN = '#35e6ff';
/** Deux tubes de néon s'enroulent autour des hélices, et un soleil des années 80 se couche au dos. */
const neon = {
  l: 0.342, e: 0.063, p: 0.142, broches: [6, 2, 2],
  coque: '#160d26', second: '#2a1846', accent: ROSE, pale: '#3a2a5c', lueur: CYAN,
  fans: [[-0.1125, 0, 0.052], [0, 0, 0.052], [0.1125, 0, 0.052]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.052;
    const xs = [-0.1125, 0, 0.1125];
    k.socle({ circuit: { x1: l * 0.2 }, ailettes: { tubes: 6, teinte: '#8a83a3', cuivre: '#c86bb0' }, tole: { teinte: '#241a38' } });
    k.facade(coupe(l, p, 0.013), 0.0078, 0.006, '#160d26', { matiere: 'laque', biseau: 0.0016, trous: xs.map((x) => [x, 0, r]) });
    for (const [i, x] of xs.entries()) {
      k.ventilo(x, 0, r, { jonc: 'rgb', moyeu: null, pales: 11, vitesse: i === 1 ? -12 : 12 });
      // Un puits sans fond : des anneaux de plus en plus petits et de plus en plus sombres
      const y = -h + 0.0088 - r * 0.168;
      c.rond('laque', x, y, 0, '-y', [[r * 0.29, 0], [r * 0.29, 0.001], [r * 0.27, 0.0016], [0, 0.0016]], '#07040d', 28);
      ['#ff3fb4', '#b92a96', '#6d1c74', '#331144'].slice(0, 4 - k.leger).forEach((t, j) => c.rond('lumineux', x, y - 0.0017, 0, '-y', [[r * (0.25 - j * 0.058), 0], [r * (0.232 - j * 0.058), 0.0002]], i === 1 ? ['#35e6ff', '#27a5c4', '#1a6386', '#102f4c'][j] : t, 26));
    }
    k.dessous(() => {
      const R = r + 0.0056;
      const onde = (s) => xs.flatMap((x, i) => { const sens = (i % 2 ? -1 : 1) * s; return arc(x, 0, R, sens > 0 ? Math.PI * 0.94 : Math.PI * 1.06, sens > 0 ? Math.PI * 0.06 : Math.PI * 1.94, 9); }).map(([x, y]) => [x, y, 0.0014]);
      const o = { segments: [84, 50, 26][k.leger], cotes: [7, 5, 4][k.leger] };
      c.cable('lumineux', onde(1), 0.0017, ROSE, o);
      c.cable('lumineux', onde(-1).map(([x, y, z]) => [x, y, z + (Math.abs(y) < 0.02 ? 0.0032 : 0)]), 0.0017, CYAN, o);
      // Supports de verre, et le quadrillage dans les coins
      if (k.leger < 2) for (const x of xs) for (const s of [-1, 1]) c.bloc('metal', x, s * R - 0.0022, -0.001, 0.0044, 0.0044, 0.0024, '#cfd4d8', 0.0006);
      for (const x of [-1, 1]) for (const y of [-1, 1]) c.decalquer('grille-neon', { l: 0.026, h: 0.024 }, x * 0.1535, y * 0.0545, -0.0017, { neon: true, teinte: x * y > 0 ? '#8a2f9c' : '#1f7f9c' });
    });
    for (const s of [-1, 1]) {
      c.tirer('laque', 'x', [[s * (p / 2 - 0.0056), -h + 0.0024], [s * (p / 2 - 0.001), -h + 0.0064], [s * p / 2, -h + 0.0088], [s * p / 2, -h + 0.0245], [s * (p / 2 - 0.0026), -h + 0.0245], [s * (p / 2 - 0.0026), -h + 0.01]], -l / 2 + 0.013, l / 2 - 0.013, '#1d1231');
      c.grain('lumineux', 0, -h + 0.0255, s * (p / 2 - 0.0013), l - 0.03, 0.0011, 0.0014, s > 0 ? ROSE : CYAN);
    }
    // Sur la tranche, un battement de cœur en tube bleu
    const pouls = [[-0.02, 0], [0.004, 0], [0.0085, 0.0048], [0.013, -0.0058], [0.0185, 0.0068], [0.0235, -0.003], [0.027, 0], [0.056, 0]];
    c.bloc('laque', -0.05, yPcb - 0.0162, p / 2 - 0.005, 0.212, 0.0142, 0.0078, '#0d0718', 0.0014);
    k.nommer(-0.114, yPcb - 0.0092, { h: 0.0112, z: -0.0008, teinte: ROSE, neon: true });
    c.dansRepere({ y: yPcb - 0.0092, z: p / 2 }, () => pouls.slice(1).forEach(([x, y], i) => {
      const [a, b] = pouls[i];
      c.grain('lumineux', (a + x) / 2 - 0.026, (b + y) / 2, 0, Math.hypot(x - a, y - b) + 0.0008, 0.0011, 0.0011, CYAN, { rz: Math.atan2(y - b, x - a) });
    }));
    c.forme('lumineux', barreRGB(l - 0.05, 0.0016, 0.0008, 'x', 0.5, 0.95), 0, -h + 0.0165, p / 2 + 0.0002, { couleurs: true });
    k.dos(coupe(l - 0.003, p - 0.004, 0.0125), '#1a1030', { matiere: 'laque', jours: [0, 1, 2, 3, 4, 5].map((i) => coupe(0.0034, 0.074, 0.0015, 0.0985 + i * 0.0098, 0).reverse()) });
    if (k.entiere) k.dessus(() => {
      c.decalquer('couchant', { l: 0.206, h: 0.103 }, -0.055, 0.0085, 0.0002, { neon: true });
      c.decalquer('logo-Néon 100', { h: 0.0155 }, -0.118, -0.056, 0.0003, { neon: true, teinte: ROSE });
      c.decalquer('detail-Néon 100', { h: 0.0054 }, 0.013, -0.056, 0.0003, { teinte: '#d9c9ff' });
      for (const s of [-1, 1]) c.grain('lumineux', 0, s * (p / 2 - 0.0062), 0.0001, l - 0.036, 0.0009, 0.0004, s > 0 ? CYAN : ROSE);
    });
  },
};

const FIN = '#f4c44e';
/** Un lingot : de l'or, un poinçon, des pierres. Le reste, c'est une carte graphique. */
const lingot = {
  l: 0.314, e: 0.06, p: 0.14, broches: [6, 2, 2],
  coque: FIN, second: '#c9952e', accent: '#fff1c4', pale: '#2a2216', lueur: '#ffe9b0',
  fans: [[-0.0955, 0, 0.0498], [0.0955, 0, 0.0498]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0498;
    k.socle({ ailettes: { tubes: 5, teinte: '#d9b978', cuivre: FIN }, tole: { teinte: '#d9ab45' }, prise: '#2a2216' });
    k.facade(coupe(l, p, 0.003), 0.0104, 0.0104, FIN, { matiere: 'metal', biseau: 0.0044, trous: [[-0.0955, 0, r], [0.0955, 0, r]] });
    const pierre = (q, cotes) => facetter(new LatheGeometry([[q, 0], [q, q * 0.16], [q * 0.62, q * 0.52], [0, q * 0.52]].map(([a, b]) => new Vector2(a, b)), cotes));
    for (const x of [-0.0955, 0.0955]) {
      k.ventilo(x, 0, r, { puits: '#8a6420', moyeu: null, pales: 11, vitesse: x < 0 ? 10 : -10, enfonce: 0.0102 });
      // Un bord strié, comme celui d'une pièce de monnaie
      c.rond('metal', x, -h + 0.0002, 0, '-y', [[r + 0.0054, 0], [r + 0.005, 0.0016], [r + 0.0032, 0.0022], [r + 0.0012, 0.0016], [r, -0.0016]], '#ffd971', k.n);
      const n = [54, 30, 0][k.leger];
      for (let i = 0; i < n; i += 1) c.grain('metal', x + Math.cos((i / n) * TAU) * (r + 0.0052), -h - 0.0003, Math.sin((i / n) * TAU) * (r + 0.0052), 0.0024, 0.0014, 0.0013, '#e2ab3a', { ry: -(i / n) * TAU });
      c.rond('metal', x, -h + 0.0102 - r * 0.168, 0, '-y', [[r * 0.3, 0], [r * 0.28, 0.0016], [r * 0.2, 0.0024], [0, 0.0024]], FIN, 28);
      c.forme('laque', pierre(r * 0.19, 8), x, -h + 0.0102 - r * 0.168 - 0.0022, 0, { rx: Math.PI, teinte: '#e8f6ff' });
    }
    k.dessous(() => {
      // Le cartouche du milieu, avec son poinçon
      c.forme('metal', plaque(coupe(0.0705, 0.106, 0.008), 0.0016, { biseau: 0.0005, trous: [coupe(0.0645, 0.1, 0.0066).reverse()] }), 0, 0, -0.0002, { teinte: '#ffd971' });
      c.grain('metal', 0, 0, 0.0001, 0.066, 0.1005, 0.0003, '#cf9b30');
      c.decalquer('poincon', { h: 0.0905 }, 0, 0, 0.0006, { teinte: '#5a3d0e' });
      if (k.leger < 2) for (const [x, y, t] of [[-0.0425, 0.0588, '#d3203a'], [0.0425, 0.0588, '#1f8f5a'], [-0.0425, -0.0588, '#1f8f5a'], [0.0425, -0.0588, '#d3203a']]) {
        c.rond('metal', x, y, -0.0002, 'z', [[0.0062, 0], [0.0058, 0.0014], [0.0046, 0.0018]], '#ffd971', 16);
        c.forme('laque', pierre(0.0046, 8), x, y, 0.0004, { rx: DEMI, teinte: t });
      }
      for (const x of [-0.148, 0.148]) for (const y of [-0.061, 0.061]) c.fin(() => c.vis(x, y, 0, 'z', 0.0025, '#a9781f', { segments: 10 }));
    });
    // Flancs d'or, inclinés comme ceux d'un lingot
    for (const s of [-1, 1]) for (const [a, b] of [[-l / 2 + 0.004, -0.052], [-0.044, 0.044], [0.052, l / 2 - 0.004]]) c.tirer('metal', 'x', [[s * (p / 2 - 0.0008), -h + 0.0092], [s * (p / 2 + 0.0014), -h + 0.026], [s * (p / 2 - 0.0014), -h + 0.026], [s * (p / 2 - 0.0034), -h + 0.0092]], a, b, FIN, { biseau: 0.0004 });
    c.bloc('metal', -0.05, yPcb - 0.0164, p / 2 - 0.0046, 0.168, 0.0136, 0.0082, FIN, 0.002);
    k.nommer(-0.082, yPcb - 0.0096, { h: 0.0098, z: -0.0002, teinte: '#5a3d0e' });
    c.decalquer('or-fin', { h: 0.0062 }, 0.006, yPcb - 0.0096, p / 2 - 0.0002, { teinte: '#5a3d0e' });
    c.grain('lumineux', -0.05, yPcb - 0.0174, p / 2 - 0.0014, 0.166, 0.0009, 0.0012, this.lueur);
    k.dos(coupe(l - 0.003, p - 0.003, 0.003), FIN, { matiere: 'metal', epais: 0.0026, jours: [0, 1, 2, 3, 4].map((i) => coupe(0.0034, 0.07, 0.0015, 0.098 + i * 0.0104, 0).reverse()) });
    if (k.entiere) k.dessus(() => {
      c.forme('metal', plaque(coupe(0.232, 0.116, 0.009), 0.001, { biseau: 0.0003, trous: [coupe(0.226, 0.11, 0.0076).reverse()] }), -0.034, 0, 0, { teinte: '#ffe39a' });
      c.decalquer('poincon', { h: 0.094 }, -0.1, 0, 0.0002, { teinte: '#5a3d0e' });
      c.decalquer('logo-Lingot 110', { h: 0.0185 }, 0.0245, 0.036, 0.0002, { teinte: '#5a3d0e' });
      c.decalquer('detail-Lingot 110', { h: 0.0056 }, 0.0245, -0.043, 0.0002, { teinte: '#5a3d0e' });
      c.rond('metal', 0.03, -0.0035, 0, 'z', [[0.0155, 0], [0.015, 0.0014], [0.012, 0.002]], '#ffd971', 30);
      c.forme('laque', cristal(0.0122, 0.0016, 0.0048, 10), 0.03, -0.0035, 0.0002, { rx: DEMI, teinte: '#e8f6ff' });
    });
  },
};

export const PRESTIGE = { 'Samouraï 100': samourai, 'Néon 100': neon, 'Lingot 110': lingot };
