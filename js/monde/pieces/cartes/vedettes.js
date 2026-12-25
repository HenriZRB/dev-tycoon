import { ACIER, coupe, plaque } from '../atelier.js';
import { rotor } from '../ventilateurs.js';
import { DEMI, silhouette } from './chassis.js';
import { arc } from './formes.js';
import { bobine } from './helices.js';

/** Cartes de joueur : le cinéma, le requin et la tempête. */

/** Trois bobines, de la pellicule, un clap, et sur la tranche un écran qui montre les gains de l'IA en direct. */
const cine = {
  l: 0.308, e: 0.057, p: 0.136, broches: [6, 2, 1],
  coque: '#131417', second: '#8f1f2b', accent: '#d9b05f', pale: '#b9c0c6', lueur: '#ffdf9a',
  fans: [[-0.107, 0, 0.0432], [-0.0145, 0, 0.0432], [0.078, 0, 0.0432]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0432;
    const xs = this.fans.map(([x]) => x);
    k.socle({ ailettes: { tubes: 4 }, tole: { teinte: '#2b2f34' } });
    k.facade(coupe(l, p, 0.005), 0.0074, 0.0056, '#17181b', { biseau: 0.0012, trous: xs.map((x) => [x, 0, r]) });
    for (const x of xs) {
      k.puits(x, 0, r, { teinte: '#0c0d0f', jonc: this.accent });
      c.rond('laque', x, -h + 0.0018, 0, '-y', [[r + 0.0056, 0], [r + 0.0054, 0.0008], [r + 0.0032, 0.0008], [r + 0.003, 0]], '#a3202f', k.n);
      k.tourner(bobine(r * 0.985, { teinte: '#c3c9ce', ...(k.leger ? { finesse: 3 - k.leger, segments: [0, 20, 12][k.leger] } : {}) }), x, -h + 0.0098, 0, x === xs[1] ? -8 : 8);
    }
    k.dessous(() => {
      // La pellicule court sur les deux bords
      for (const y of [-0.0585, 0.0585]) {
        c.bloc('laque', 0, y - 0.0066, -0.0018, l - 0.012, 0.0132, 0.0036, '#0b0c0e', 0.0008);
        c.decalquer('pellicule', { l: l - 0.016, h: 0.0112 }, 0, y, 0.0001);
      }
      // Le clap, au bout
      c.bloc('grain', 0.1385, -0.0445, -0.0014, 0.0215, 0.089, 0.0036, '#0e0f11', 0.0008);
      c.decalquer('clap', { l: 0.0205, h: 0.0875 }, 0.1385, 0, 0.0005);
      c.fin(() => { for (const y of [-0.0405, 0.0405]) c.vis(0.1295, y, 0.0005, 'z', 0.0018, this.accent, { segments: 8 }); });
    });
    for (const s of [-1, 1]) if (s < 0 || k.leger) c.tirer('grain', 'x', [[s * (p / 2 - 0.0056), -h + 0.0024], [s * p / 2, -h + 0.0076], [s * p / 2, -h + 0.021], [s * (p / 2 - 0.0026), -h + 0.021], [s * (p / 2 - 0.0026), -h + 0.0092]], -l / 2 + 0.006, l / 2 - 0.006, '#17181b');
    // L'écran, tourné vers la vitre du PC
    c.bloc('grain', -0.052, -h + 0.0022, p / 2 - 0.0062, 0.186, 0.0408, 0.0072, '#0c0d0f', 0.0016);
    c.bloc('brosse', -0.052, -h + 0.0022, p / 2 - 0.0036, 0.1795, 0.0012, 0.0052, this.accent, 0.0003);
    c.afficher({ l: 0.176, h: 0.033 }, -0.052, -h + 0.0238, p / 2 - 0.0024);
    c.bloc('grain', 0.0985, -h + 0.0024, p / 2 - 0.0028, 0.106, 0.0172, 0.0052, '#17181b', 0.0012);
    k.nommer(0.1005, -h + 0.0112, { h: 0.0098, z: 0, teinte: this.accent });
    k.dos(coupe(l - 0.003, p - 0.004, 0.005), '#7d1a26', { matiere: 'grain', jours: [0, 1, 2, 3, 4, 5].map((i) => coupe(0.0032, 0.066, 0.0014, 0.0885 + i * 0.0094, 0).reverse()) });
    if (k.entiere) k.dessus(() => {
      // Une enseigne de cinéma, avec ses ampoules
      c.bloc('grain', -0.054, -0.0335, -0.0004, 0.158, 0.067, 0.0014, '#17181b', 0.0006);
      c.decalquer('logo-Ciné 85', { h: 0.0365 }, -0.054, 0.004, 0.0012, { neon: true, teinte: this.lueur });
      c.decalquer('detail-Ciné 85', { h: 0.0056 }, -0.054, -0.0205, 0.0012, { teinte: '#e9d9b0' });
      for (let i = 0; i < 38; i += 1) {
        const t = i / 38;
        const tour = 2 * (0.15 + 0.059);
        const d = t * tour;
        const [x, y] = d < 0.15 ? [-0.075 + d, 0.0295] : d < 0.209 ? [0.075, 0.0295 - (d - 0.15)] : d < 0.359 ? [0.075 - (d - 0.209), -0.0295] : [-0.075, -0.0295 + (d - 0.359)];
        c.rond('lumineux', -0.054 + x, y, 0.001, 'z', [[0.0019, 0], [0.0015, 0.0011], [0, 0.0016]], i % 2 ? '#ffd27a' : '#fff0c4', 7);
      }
    });
    k.maintien(0.052, this.accent);
  },
};

const PEAU = '#4f6b80';
/** Un requin de profil : les hélices lui servent de ventre, et ses ailettes d'aileron. */
const requin = {
  l: 0.326, e: 0.061, p: 0.134, broches: [6, 2, 2],
  coque: '#16283a', second: PEAU, accent: '#e9eef1', pale: '#22303c', lueur: '#62d0ff',
  fans: [[-0.066, -0.002, 0.0445], [0.032, -0.002, 0.0445]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const [[xa, z, r], [xb]] = this.fans;
    const R = r + 0.0032;
    k.socle({ ailettes: { tubes: 5, teinte: '#9fb0bc' }, tole: { teinte: '#33424f' } });
    k.facade(coupe(l, p, 0.007), 0.0118, 0.0032, '#16283a', { matiere: 'laque', trous: [[xa, z, r], [xb, z, r]] });
    for (const s of [-1, 1]) c.bloc('grain', 0, -h + 0.0088, s * (p / 2 - 0.0014), l - 0.014, 0.0128, 0.0026, '#16283a', 0.0006);
    const dos = [[0.092, -0.0125], [0.14, -0.0045], [0.156, 0.0035], [0.1585, 0.0125], [0.14, 0.0285], [0.108, 0.043], [0.07, 0.0535], [0.02, 0.058], [-0.03, 0.0565], [-0.08, 0.0505], [-0.122, 0.0365], [-0.15, 0.061], [-0.1612, 0.0622], [-0.1505, 0.0265], [-0.1465, 0.002]];
    const ventre = [[-0.1505, -0.0225], [-0.1608, -0.0512], [-0.1495, -0.0495], [-0.12, -0.0315], [-0.1, -0.0455], [-0.066, -0.0572], [-0.02, -0.0592], [0.032, -0.0588], [0.07, -0.0528], [0.1, -0.0415], [0.1235, -0.0275]];
    k.facade([...dos, ...ventre], 0.0092, 0.0066, '#eef2f4', { matiere: 'laque', biseau: 0.0008, trous: [[xa, z, R], [xb, z, R]] });
    // Le dos gris suit les hélices par le dessus et laisse le ventre blanc
    k.facade([...dos, [-0.1492, -0.0165], [-0.121, -0.0135], ...arc(xa, z, R + 0.0002, Math.PI * 1.1, -Math.PI * 0.1), ...arc(xb, z, R + 0.0002, Math.PI * 1.1, -Math.PI * 0.1), [0.0835, -0.0165]], 0.0044, 0.0044, PEAU, { matiere: 'laque', biseau: 0.0016 });
    for (const x of [xa, xb]) k.ventilo(x, z, r, { puits: '#0e1a26', jonc: '#dfe7ec', moyeu: 'moyeu-acier', pales: 11, vitesse: x === xa ? 11 : -11, enfonce: 0.0104 });
    k.dessous(() => {
      // La gueule et ses dents
      c.forme('mat', plaque([[0.093, -0.013], [0.1225, -0.0268], [0.139, -0.0058]], 0.0008, { biseau: 0 }), 0, 0, -0.0072, { teinte: '#7a1420' });
      const rang = (x0, y0, x1, y1, n, haut) => {
        for (let i = 0; i < n; i += 1) {
          const [u, v] = [(x1 - x0) / n, (y1 - y0) / n];
          const [a, b] = [x0 + u * i, y0 + v * i];
          c.forme('laque', plaque([[a, b], [a + u, b + v], [a + u * 0.5, b + v * 0.5 + haut]], 0.0014, { biseau: 0 }), 0, 0, -0.0052, { teinte: '#fbfaf4' });
        }
      };
      rang(0.0965, -0.0122, 0.1375, -0.0052, 8, -0.0056);
      rang(0.1005, -0.0165, 0.1215, -0.0268, 5, 0.005);
      // L'œil, les ouïes, la nageoire
      c.rond('laque', 0.1125, 0.0185, -0.0002, 'z', [[0.0056, 0], [0.005, 0.0016], [0.0028, 0.0026], [0, 0.0029]], '#fbfaf4', 20);
      c.rond('laque', 0.1137, 0.0183, 0.0012, 'z', [[0.0029, 0.0004], [0.0024, 0.0014], [0, 0.0019]], '#0c0d0f', 14);
      c.grain('lumineux', 0.1146, 0.0196, 0.0031, 0.0011, 0.0011, 0.0003, '#ffffff');
      c.bloc('laque', 0.1115, 0.0232, 0.0002, 0.0135, 0.0022, 0.0024, '#3b5163', 0.0006, { rz: -0.3 });
      for (let i = 0; i < 4; i += 1) c.grain('mat', 0.0838 + i * 0.0052, 0.0158 + i * 0.0006, 0.0001, 0.0014, 0.0225 - i * 0.003, 0.0003, '#22303c', { rz: 0.16 });
      c.forme('laque', plaque([[-0.0015, -0.0478], [-0.0245, -0.0482], [-0.0445, -0.0655], [-0.0345, -0.0662], [-0.0145, -0.0605]], 0.0032, { biseau: 0.0009 }), 0, 0, -0.0012, { teinte: PEAU });
      // Quelques vagues au loin
      if (k.leger < 2) for (const [x, y] of [[-0.118, -0.0555], [0.139, -0.047], [0.139, 0.0515], [-0.105, 0.0578]]) c.cable('plastique', Array.from({ length: 5 }, (_, i) => [x - 0.012 + i * 0.006, y + (i % 2 ? 0.0018 : -0.0012), -0.0082]), 0.0007, '#62b7e0', { segments: 14, cotes: 4 });
      c.fin(() => { for (const x of [-0.155, 0.155]) for (const y of [-0.0585, 0.0585]) if (x > 0 || y < 0) c.vis(x, y, -0.0085, 'z', 0.0022, ACIER, { segments: 8 }); });
    });
    // L'aileron : des ailettes de radiateur, taillées et serrées
    const lames = [9, 6, 4][k.leger];
    for (let i = 0; i < lames; i += 1) {
      const t = i / (lames - 1);
      const rec = 0.004 * Math.abs(t - 0.5) * 2;
      k.facade([[-0.052 + rec, 0.05], [0.0005 - rec, 0.05], [-0.0075 - rec, 0.0625], [-0.0245, 0.0745 - rec], [-0.0465, 0.0795 - rec], [-0.0405, 0.067]], 0.0125 + t * 0.0345, 0.0011, i % 2 ? '#86a0b2' : '#a5bac8', { matiere: 'metal', biseau: 0.0003 });
    }
    c.bloc('laque', -0.1, yPcb - 0.0152, p / 2 - 0.0042, 0.0885, 0.0124, 0.0074, PEAU, 0.0014);
    k.nommer(-0.1, yPcb - 0.0092, { h: 0.0088, z: -0.0002 });
    k.dos(coupe(l - 0.003, p - 0.004, 0.007), PEAU, { matiere: 'grain', jours: [0, 1, 2, 3, 4].map((i) => [[0.092 + i * 0.0105, -0.028], [0.0958 + i * 0.0105, -0.028], [0.1005 + i * 0.0105, 0.028], [0.0967 + i * 0.0105, 0.028]]) });
    if (k.entiere) k.dessus(() => {
      c.decalquer('requin', { l: 0.15 }, -0.071, 0.004, 0.0002, { teinte: '#eef2f4' });
      c.decalquer('logo-Requin 90', { h: 0.0135 }, 0.0525, -0.0455, 0.0002, { teinte: '#eef2f4' });
      c.decalquer('detail-Requin 90', { h: 0.0054 }, 0.0525, 0.0475, 0.0002, { teinte: '#dfe7ec' });
    });
    k.maintien(0.046, '#a5bac8');
  },
};

const ORAGE = '#39434e';
/** Quatre ventilateurs : trois dessous, et un au dos qui aspire à travers la carte. */
const tornade = {
  l: 0.346, e: 0.063, p: 0.141, broches: [6, 2, 2],
  coque: '#20262d', second: ORAGE, accent: '#aab6c0', pale: '#4a5661', lueur: '#4fb4ff',
  fans: [[-0.1125, 0, 0.0532], [0, 0, 0.0532], [0.1125, 0, 0.0532]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const r = 0.0532;
    const xs = [-0.1125, 0, 0.1125];
    k.socle({ circuit: { x1: l * 0.17 }, ailettes: { tubes: 6 }, tole: { teinte: '#2f3740' } });
    k.facade(silhouette(l, p, 0.012, [-0.05625, 0.05625], 0.004), 0.0076, 0.0058, '#20262d', { biseau: 0.0013, trous: xs.map((x) => [x, 0, r]) });
    for (const x of xs) k.ventilo(x, 0, r, { jonc: this.lueur, matiere: 'lumineux', moyeu: 'moyeu-sombre', pales: 13, vitesse: x ? 13 : -13 });
    k.dessous(() => {
      // Des déflecteurs courbes, comme un vent qui tourne
      const n = [9, 7, 4][k.leger];
      for (const [f, x] of xs.entries()) for (const s of [-1, 1]) for (let i = 0; i < n; i += 1) {
        const a = s * DEMI + ((i - (n - 1) / 2) / n) * 1.75;
        const sens = f === 1 ? -1 : 1;
        const q = r + 0.0094;
        const [px, py] = [x + Math.cos(a) * q, Math.sin(a) * q];
        if (Math.abs(py) > p / 2 - 0.004 || Math.abs(px) > l / 2 - 0.012) continue;
        c.grain('brosse', px, py, 0, 0.0152, 0.0018, 0.0034, i % 2 ? '#8e9ba6' : '#6b7884', { rz: a + sens * 0.95 });
      }
      for (const [x, y, s] of [[-0.157, 0.055, 1], [0.157, -0.055, 1], [0.05625, 0.0455, -1], [-0.05625, -0.0455, -1]]) c.decalquer('eclair', { h: 0.0225 }, x, y, 0.0001, { neon: true, teinte: this.lueur, rz: s * 0.2 });
      c.fin(() => { for (const x of [-0.162, 0.162]) for (const s of [-1, 1]) if (x * s < 0) c.vis(x, s * 0.056, -0.0018, 'z', 0.0022, this.accent, { segments: 9 }); });
    });
    for (const s of [-1, 1]) for (const [a, b] of [[-l / 2 + 0.012, -0.078], [-0.0345, 0.0345], [0.078, l / 2 - 0.012]]) {
      c.tirer('grain', 'x', [[s * (p / 2 - 0.0056), -h + 0.0022], [s * (p / 2 - 0.0012), -h + 0.0062], [s * p / 2, -h + 0.0085], [s * p / 2, -h + 0.0265], [s * (p / 2 - 0.0026), -h + 0.0265], [s * (p / 2 - 0.0026), -h + 0.0098]], a, b, ORAGE);
      if (k.leger < 2) for (let i = 0; i < 3; i += 1) c.grain('mat', (a + b) / 2 + i * 0.006, -h + 0.0122 + i * 0.0045, s * (p / 2 + 0.0001), (b - a) * 0.72, 0.0014, 0.0003, '#141a20');
    }
    c.bloc('grain', -0.058, yPcb - 0.0156, p / 2 - 0.0046, 0.172, 0.0126, 0.0078, '#171c22', 0.0013);
    k.nommer(-0.1055, yPcb - 0.0093, { h: 0.0098, z: -0.0004, teinte: this.lueur, neon: true });
    c.decalquer('vent', { h: 0.0056 }, -0.014, yPcb - 0.0093, p / 2 - 0.0004, { teinte: '#c3ccd4' });
    c.grain('lumineux', -0.058, yPcb - 0.0166, p / 2 - 0.0016, 0.17, 0.0009, 0.0012, this.lueur);
    // Le quatrième ventilateur, visible d'en haut
    const xd = 0.1125;
    const rd = 0.0515;
    const jours = [0, 1, 2, 3].map((i) => [[-0.018 + i * 0.0098, -0.034], [-0.0142 + i * 0.0098, -0.034], [-0.0082 + i * 0.0098, 0.034], [-0.012 + i * 0.0098, 0.034]]);
    k.dos(silhouette(l - 0.003, p - 0.004, 0.011, [-0.05625, 0.05625], 0.0035), '#2b333c', { jours: [...jours, [xd, 0, rd]] });
    if (k.entiere) {
      c.rond('grain', xd, h - 0.0012, 0, 'y', [[rd + 0.001, 0], [rd, -0.0012], [rd, -0.0108]].reverse(), '#15191e', 40);
      c.rond('lumineux', xd, h - 0.0002, 0, 'y', [[rd + 0.0022, 0], [rd + 0.0018, 0.0008], [rd + 0.0006, 0.0008], [rd, 0]], this.lueur, 46);
      k.tourner(rotor(rd * 0.985, { nombre: 13, corde: 0.8, hauteur: 0.2, moyeu: 0.29, teinte: this.pale, balayage: 0.72, anneau: true }), xd, h - 0.0088, 0, -13, { rx: -DEMI });
      c.imprimer('moyeu-sombre', { h: rd * 0.52 }, xd, h - 0.0088 + rd * 0.17 + 0.0003, 0, { rx: -DEMI });
      k.dessus(() => {
        c.decalquer('tourbillon', { h: 0.086 }, -0.122, 0.006, 0.0002, { teinte: '#6b7884' });
        c.decalquer('logo-Tornade 95', { h: 0.0165 }, -0.106, -0.0505, 0.0003);
        c.decalquer('detail-Tornade 95', { h: 0.0056 }, -0.1, 0.0555, 0.0003, { teinte: '#c3ccd4' });
        for (const [x, y] of [[-0.16, 0.058], [0.16, 0.058], [-0.16, -0.058], [0.16, -0.058]]) c.fin(() => c.vis(x, y, -0.0002, 'z', 0.0024, ACIER, { segments: 9 }));
      });
    }
    k.maintien(-0.052, this.accent);
  },
};

export const VEDETTES = { 'Ciné 85': cine, 'Requin 90': requin, 'Tornade 95': tornade };
