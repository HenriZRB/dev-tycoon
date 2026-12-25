import { ACIER, coupe, CUIVRE, OR, plaque } from '../atelier.js';
import { carre, rotor } from '../ventilateurs.js';
import { circuitImprime, DEMI, equerre } from './chassis.js';
import { turbine } from './helices.js';

/** Les petites cartes, pour débuter : un seul emplacement, sans ventilateur, d'un autre siècle ou hautes en couleur. */

const TAU = Math.PI * 2;
const BEIGE = '#d8ceb2';

/** Trapèze d'une prise d'écran d'autrefois, large de l. */
const dsub = (l, h) => [[-l / 2, h / 2], [l / 2, h / 2], [l / 2 - 0.0018, -h / 2], [-l / 2 + 0.0018, -h / 2]].reverse();

/** Résistance couchée le long de x, avec ses anneaux de couleur. */
function resistance(c, x, y, bandes) {
  c.rond('plastique', x - 0.0032, y, 0.0014, 'x', [[0, 0], [0.0012, 0], [0.0013, 0.0008], [0.001, 0.0014], [0.001, 0.005], [0.0013, 0.0056], [0.0012, 0.0064], [0, 0.0064]], '#cdb58a', 7);
  bandes.forEach((t, i) => c.rond('plastique', x - 0.0016 + i * 0.0012, y, 0.0014, 'x', [[0.00108, 0], [0.00108, 0.0005]], t, 7));
  c.grain('metal', x, y, 0.0013, 0.0104, 0.0004, 0.0004, ACIER);
}

const mini = {
  l: 0.148, e: 0.019, p: 0.069, broches: [4, 2, 0],
  coque: '#2a6b4d', second: '#33805d', accent: '#c3c9ce', pale: '#24282d',
  fans: [[-0.004, 0, 0.0188]],
  batir(k) {
    const { c, l, e, p, yPcb } = k;
    const [[x0]] = this.fans;
    const sol = yPcb - 0.0016;
    if (k.entiere) circuitImprime(c, l, p, yPcb, { teinte: '#46b883', force: 9, garni: false });
    else c.bloc('plastique', 0, sol, 0, l - 0.006, 0.0018, p - 0.01, this.coque, 0.0004);
    // La carte est courte, mais l'équerre garde sa taille : elle doit fermer le boîtier.
    if (k.entiere || k.exposee) c.dansRepere({ z: 0.021 }, () => equerre(c, l, e, 0.111, { rangs: 0, ports: [[0.0165, 'dp'], [0.0152, 'hdmi']] }));
    k.dessous(() => {
      // Radiateur en étoile, le petit ventilateur au milieu
      c.rond('metal', x0, 0, 0.0006, 'z', [[0.0272, 0], [0.0272, 0.0014], [0.0198, 0.0024], [0, 0.0024]], this.accent, 36);
      const n = [34, 26, 14][k.leger];
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU;
        c.grain('metal', x0 + Math.cos(a) * 0.0236, Math.sin(a) * 0.0236, 0.0062, 0.0074, 0.0009, 0.0088, this.accent, { rz: a });
      }
      c.rond('plastique', x0, 0, 0.0094, 'z', [[0.0192, 0], [0.0206, 0], [0.0206, 0.0014], [0.0192, 0.0014], [0.0192, 0]], '#17191d', 34);
      for (const a of [0.785, 2.356, 3.927, 5.498]) c.vis(x0 + Math.cos(a) * 0.0236, Math.sin(a) * 0.0236, 0.0105, 'z', 0.0019, '#dfe3e6', { segments: 9 });
      c.cable('plastique', [[x0 + 0.018, 0.004, 0.008], [x0 + 0.029, 0.009, 0.006], [0.036, 0.0215, 0.004], [0.041, 0.0245, 0.0025]], 0.0008, '#c4392c', { segments: 9, cotes: 5 });
      c.cable('plastique', [[x0 + 0.018, 0.0024, 0.008], [x0 + 0.03, 0.007, 0.0052], [0.0375, 0.0195, 0.0034], [0.0425, 0.0225, 0.0025]], 0.0008, '#17191c', { segments: 9, cotes: 5 });
      c.bloc('plastique', 0.0435, 0.0222, 0.0016, 0.0062, 0.0042, 0.0032, '#f1f1ec', 0.0003);
      if (k.leger > 1) return;
      // Mémoire, condensateurs, bobines
      for (const [x, y] of [[0.05, -0.006], [-0.051, 0.0185], [-0.051, -0.004]]) c.puce(x, y, 0, 0.0125, 0.0105, 0.0014, { pattes: 8 });
      for (const [x, y] of [[0.052, 0.0095], [0.0615, 0.0095], [0.0615, 0.0195]]) c.condensateur(x, y, 0, 'z', 0.0035, 0.0074, { manchon: '#26306b', repere: '#d9dfe6' });
      c.bloc('plastique', 0.0325, -0.0205, 0.0021, 0.0085, 0.0085, 0.0042, '#3d434a', 0.0008);
      c.imprimer('r47', { h: 0.0034 }, 0.0325, -0.0163, 0.00425);
      c.bloc('metal', -0.0345, -0.022, 0.0014, 0.0092, 0.0036, 0.0028, ACIER, 0.0009);
      c.decalquer('logo-Mini 10', { h: 0.0078 }, 0.0485, -0.0215, 0.0001);
      c.fin(() => { for (let i = 0; i < 20; i += 1) c.cms(-0.06 + ((i * 37) % 118) / 1000, (i % 2 ? 1 : -1) * (0.0268 - ((i * 13) % 5) / 1000), 0, 0.0026, 0.0014, ['#8a6a4a', '#1c1f23', '#b08a5a'][i % 3]); });
    }, sol);
    k.dessus(() => {
      c.decalquer('logo-Mini 10', { h: 0.0125 }, 0.012, 0.003, 0.0001);
      c.decalquer('detail-Mini 10', { h: 0.0046 }, 0.012, -0.0085, 0.0001);
      c.fin(() => { for (let i = 0; i < 34; i += 1) c.grain('metal', -0.052 + ((i * 29) % 109) / 1000, 0.024 - ((i * 17) % 47) / 1000, 0.0002, 0.0012, 0.0012, 0.0003, '#c9ced2'); });
    }, yPcb);
    k.tourner(rotor(0.0184, { nombre: 7, corde: 0.8, hauteur: 0.3, moyeu: 0.42, teinte: this.pale, ...(k.entiere ? {} : { finesse: 2, segments: 10 }) }), x0, sol - 0.0072, 0, 15);
    c.imprimer('moyeu-acier', { h: 0.0128 }, x0, sol - 0.0107, 0, { rx: DEMI });
  },
};

const retro = {
  l: 0.232, e: 0.034, p: 0.112, broches: [4, 2, 0],
  coque: BEIGE, second: '#c9bd9c', accent: '#8e866f', pale: '#b9ae90',
  fans: [[-0.036, 0, 0.027]],
  batir(k) {
    const { c, l, e, p, h, yPcb } = k;
    const [[xf, , r]] = this.fans;
    if (k.entiere) circuitImprime(c, l, p, yPcb, { teinte: '#3f9f5c', force: 4.5, garni: false });
    else c.bloc('plastique', 0, yPcb - 0.0016, 0, l - 0.006, 0.002, p - 0.01, '#2f6b3e', 0.0004);
    if (k.entiere || k.exposee) {
      equerre(c, l, e, p, { rangs: 0, ports: [] });
      // Une vieille prise d'écran bleue, et une prise ronde
      c.dansRepere({ x: -l / 2, ry: -DEMI }, () => {
        c.forme('metal', plaque(dsub(0.0262, 0.0104), 0.0042, { biseau: 0.0006 }), -0.006, 0.0008, 0, { teinte: '#d2d6d9' });
        c.forme('plastique', plaque(dsub(0.0228, 0.0076), 0.0044, { biseau: 0.0002 }), -0.006, 0.0008, 0.0002, { teinte: '#2c5fb8' });
        for (let j = 0; j < 3; j += 1) for (let i = 0; i < 5; i += 1) c.grain('mat', -0.0128 + i * 0.0033 + (j % 2) * 0.0012, 0.0028 - j * 0.0021, 0.0047, 0.0012, 0.0012, 0.0002, '#08090b');
        for (const s of [-1, 1]) c.rond('metal', -0.006 + s * 0.0158, 0.0008, 0, 'z', [[0.0027, 0], [0.0027, 0.0036], [0.0014, 0.0036], [0.0014, 0.001]], '#c3c8cc', 6);
        c.rond('metal', 0.0265, 0.0008, 0, 'z', [[0.0056, 0], [0.0056, 0.003], [0.0046, 0.003], [0.0044, 0.0008], [0, 0.0008]], '#d2d6d9', 20);
      });
    }
    // Capot de plastique beige : une façade percée et quatre côtés
    const [xa, xb] = [-0.109, 0.03];
    const xm = (xa + xb) / 2;
    k.facade(coupe(xb - xa, 0.102, 0.004, xm, 0.0005), 0.0052, 0.0052, BEIGE, { biseau: 0.0012, trous: [[xf, 0, r]] });
    for (const s of [-1, 1]) c.bloc('grain', xm, -h + 0.004, 0.0005 + s * 0.0494, xb - xa - 0.004, 0.0205, 0.003, BEIGE, 0.0006);
    for (const x of [xa + 0.0016, xb - 0.0016]) c.bloc('grain', x, -h + 0.004, 0.0005, 0.003, 0.0205, 0.098, BEIGE, 0.0006);
    c.grain('mat', xf, 0.004, 0, 0.066, 0.004, 0.066, '#17191c');
    k.dessous(() => {
      // Grille en fil de fer
      for (const q of [0.0095, 0.0165, 0.0235]) c.rond('metal', xf, 0, 0.0002, 'z', [[q + 0.001, 0], [q + 0.0005, 0.0007], [q, 0], [q + 0.0005, -0.0004], [q + 0.001, 0]], '#b9bfc4', k.leger ? 14 : 26);
      for (const rz of [0.785, -0.785]) c.grain('metal', xf, 0, 0, r * 2.06, 0.001, 0.0009, '#aeb4b9', { rz });
      for (let i = 0; i < 6; i += 1) c.grain('mat', -0.1005 + i * 0.0052, 0.0, 0.0001, 0.0019, 0.07, 0.0002, '#8f866c');
      // Bande arc-en-ciel, comme sur les ordinateurs de l'époque
      ['#d8432f', '#ee8c2b', '#f1c232', '#4f9a4a', '#2f6fb5'].forEach((t, i) => c.grain('plastique', xm, -0.0368 - i * 0.0021, 0.0002, xb - xa - 0.009, 0.0021, 0.0003, t));
      c.bloc('metal', -0.0785, 0.0388, 0.0004, 0.045, 0.0105, 0.0009, '#c9c3b2', 0.0003);
      c.decalquer('logo-Rétro 95', { h: 0.0082 }, -0.0785, 0.044, 0.001, { teinte: '#3b372c' });
      // Bouton turbo et son compteur
      c.bloc('grain', 0.0118, -0.0262, 0.0004, 0.027, 0.0165, 0.0014, '#2a2822', 0.0005);
      c.decalquer('retro-95', { h: 0.0128 }, 0.0118, -0.018, 0.0012, { neon: true });
      c.bloc('plastique', 0.0118, 0.0062, 0.0012, 0.0135, 0.0105, 0.0032, '#c9452c', 0.0011);
      c.decalquer('retro-turbo', { h: 0.0036 }, 0.0118, 0.0022, 0.0001);
      c.grain('lumineux', 0.0118, 0.0232, 0.0004, 0.0052, 0.0022, 0.0012, '#ffb12e');
      for (const [x, y] of [[xa + 0.006, 0.0455], [xb - 0.006, 0.0455], [xa + 0.006, -0.0445], [xb - 0.006, -0.0445]]) c.fin(() => c.vis(x, y, 0, 'z', 0.0021, '#a9a28d', { segments: 9 }));
    });
    if (k.leger < 2) k.dessous(() => {
      // La partie à l'air : pistes, grosses puces à pattes, chimiques, cavaliers
      c.decalquer('retro-circuit', { l: 0.079, h: 0.1 }, 0.0725, -0.0015, 0.0001);
      c.dansRepere({ x: 0.0645, y: 0.0165, rz: DEMI }, () => c.puce(0, 0, 0.0012, 0.0128, 0.045, 0.0044, { pattes: 14 }));
      c.dansRepere({ x: 0.0605, y: -0.0055, rz: DEMI }, () => c.puce(0, 0, 0.0012, 0.0094, 0.0285, 0.0036, { pattes: 9, textes: 1 }));
      c.dansRepere({ x: 0.0605, y: -0.0225, rz: DEMI }, () => c.puce(0, 0, 0.0012, 0.0094, 0.0285, 0.0036, { pattes: 9, textes: 1 }));
      for (const [x, y, t] of [[0.0915, -0.004, '#2f4f9c'], [0.0915, -0.0165, '#2f4f9c'], [0.104, -0.0165, '#c97a2c']]) c.condensateur(x, y, 0, 'z', 0.0044, 0.0125, { manchon: t, repere: '#e9e6da' });
      c.bloc('metal', 0.0975, 0.0105, 0.002, 0.0128, 0.0058, 0.004, '#c9ced2', 0.0018);
      [['#8a3b1c', '#17191c', '#e0b33a'], ['#d8a23a', '#6a3ca0', '#17191c'], ['#c4392c', '#c4392c', '#8a3b1c']].forEach((b, i) => resistance(c, 0.0985, 0.0265 + i * 0.0046, b));
      c.fin(() => {
        for (let i = 0; i < 5; i += 1) for (const y of [-0.0335, -0.0362]) c.grain('metal', 0.0885 + i * 0.0046, y, 0.0032, 0.0008, 0.0008, 0.0064, OR);
        for (const [i, t] of [[0, '#f0c52f'], [2, '#d8432f'], [3, '#2f6fb5']]) c.bloc('plastique', 0.0885 + i * 0.0046, -0.0378, 0.0052, 0.0032, 0.0058, 0.0058, t, 0.0004);
        for (let i = 0; i < 13; i += 1) c.grain('metal', 0.0425 + i * 0.0048, 0.0445, 0.0002, 0.0026, 0.0068, 0.0002, OR);
      });
    }, yPcb - 0.0016);
    k.dessus(() => {
      c.decalquer('retro-circuit', { l: 0.21, h: 0.092 }, 0.004, -0.002, 0.0001);
      c.decalquer('retro-note', { h: 0.034 }, 0.052, 0.006, 0.0003);
      c.fin(() => { for (let i = 0; i < 60; i += 1) c.grain('metal', -0.098 + ((i * 53) % 197) / 1000, 0.038 - ((i * 31) % 79) / 1000, 0.0004, 0.0015, 0.0015, 0.0003, '#d5dadd'); });
    }, yPcb);
    k.tourner(rotor(r * 0.95, { nombre: 5, corde: 0.72, hauteur: 0.36, moyeu: 0.42, balayage: 0.25, teinte: this.pale, ...(k.entiere ? {} : { finesse: 2, segments: 10 }) }), xf, -h + 0.0088, 0, 9);
  },
};

const silence = {
  l: 0.206, e: 0.0405, p: 0.128, broches: [4, 2, 0],
  coque: '#2c3239', second: '#3f6385', accent: '#c77b4a', pale: '#2c3239',
  fans: [], lames: true,
  batir(k) {
    const { c, l, e, h, yPcb } = k;
    // Le circuit est moins large que le radiateur, qui déborde par-dessus la tranche.
    if (k.entiere) c.dansRepere({ z: -0.0135 }, () => circuitImprime(c, l, 0.101, yPcb));
    if (k.entiere || k.exposee) equerre(c, l, e, 0.111, { rangs: 2 });
    const n = [27, 21, 14][k.leger];
    const [x0, x1] = [-l / 2 + 0.0135, l / 2 - 0.004];
    for (let i = 0; i < n; i += 1) {
      const x = x0 + ((x1 - x0) * i) / (n - 1);
      // Chaque ailette est un peu plus haute que sa voisine : vu de biais, le bloc ondule.
      const bas = -h + 0.0022 + 0.0022 * (1 + Math.cos((i / (n - 1)) * TAU)) * 0.5;
      const profil = [[-0.0555, bas + 0.005], [-0.051, bas], [0.0595, bas], [0.064, bas + 0.005], [0.064, h - 0.0046], [0.0602, h - 0.0006], [0.0432, h - 0.0006], [0.0432, yPcb - 0.0042], [-0.0555, yPcb - 0.0042]];
      c.tirer('metal', 'x', profil, x - 0.0004, x + 0.0004, i % 2 ? '#474f58' : '#2f363d', { biseau: 0 });
    }
    // Quatre caloducs traversent tout et reviennent sur eux-mêmes
    const y = -0.0025;
    for (const [i, z] of [-0.042, -0.0145, 0.013, 0.0405].entries()) {
      const z2 = z + 0.0135;
      const fin = l / 2 + 0.0036;
      c.cable('metal', [[x0 - 0.004, y, z], [0, y, z], [fin - 0.009, y, z], [fin - 0.001, y, z + 0.0026], [fin, y, (z + z2) / 2], [fin - 0.001, y, z2 - 0.0026], [fin - 0.009, y, z2], [0, y, z2], [x0 - 0.004, y, z2]], 0.0033, i % 2 ? '#c77b4a' : '#d18a58', { segments: [34, 20, 12][k.leger], cotes: [8, 6, 5][k.leger] });
    }
    if (k.entiere) c.bloc('metal', -0.006, yPcb - 0.0068, -0.006, 0.052, 0.0052, 0.052, CUIVRE, 0.0008);
    // Un simple pont posé sur les ailettes, à la place des ventilateurs
    k.facade([[-0.079, -0.0085], [-0.071, -0.0165], [0.071, -0.0165], [0.079, -0.0085], [0.079, 0.0085], [0.071, 0.0165], [-0.071, 0.0165], [-0.079, 0.0085]], 0.0032, 0.0032, this.second, { matiere: 'brosse', biseau: 0.0009 });
    k.dessous(() => {
      c.decalquer('logo-Silence 20', { h: 0.0155 }, -0.019, 0, 0.0002);
      c.decalquer('silence', { h: 0.0185 }, 0.0565, 0, 0.0002);
      for (const s of [-1, 1]) c.grain('metal', 0, s * 0.0138, 0.0002, 0.138, 0.0006, 0.0003, '#b9c9d8');
      for (const x of [-0.0735, 0.0735]) c.fin(() => c.vis(x, 0, 0, 'z', 0.0025, '#dfe3e6', { segments: 6 }));
      // Deux traverses tiennent les ailettes
      for (const s of [-1, 1]) c.bloc('brosse', 0, s * 0.0405 - 0.0022, -0.0022, l - 0.026, 0.0044, 0.0026, '#59626b', 0.0006);
    });
    k.maintien(-0.006, '#8d959c', -0.006, yPcb);
    if (k.entiere) c.dansRepere({ z: -0.0135 }, () => k.dessus(() => {
      c.decalquer('logo-Silence 20', { h: 0.0125 }, 0.058, 0.013, 0.0002);
      c.decalquer('detail-Silence 20', { h: 0.0052 }, 0.058, 0.001, 0.0002);
    }, yPcb));
  },
};

const plume = {
  l: 0.21, e: 0.0186, p: 0.111, broches: [4, 2, 0],
  coque: '#e6eaec', second: '#d3d9dd', accent: '#c9a96a', pale: '#f3f5f6', blanc: true,
  fans: [[0.0575, 0, 0.0335]],
  batir(k) {
    const { c, l, p, h, yPcb } = k;
    const [[xt, , r]] = this.fans;
    k.socle({ ailettes: false, tole: { teinte: '#dfe3e6' } });
    const fentes = [];
    for (let i = 0; i < 6; i += 1) fentes.push([[-0.0955 + i * 0.0062, -0.0345], [-0.0921 + i * 0.0062, -0.0345], [-0.0851 + i * 0.0062, 0.0345], [-0.0885 + i * 0.0062, 0.0345]]);
    k.facade(coupe(l - 0.004, p - 0.003, 0.004), 0.0018, 0.0018, this.coque, { matiere: 'brosse', biseau: 0.0005, trous: [[xt, 0, r], ...fentes] });
    // Les ailettes, juste derrière les ouïes
    c.lames('metal', 'z', -0.048, 0.048, [40, 26, 12][k.leger], [-0.03, -0.0028, 0], [0.13, 0.0072, 0.0004], '#b3bac0');
    c.grain('mat', 0, yPcb - 0.0022, 0, l - 0.008, 0.0008, p - 0.01, '#22262b');
    for (const s of [-1, 1]) c.bloc('grain', 0, -h + 0.0014, s * (p / 2 - 0.0024), l - 0.007, 0.0102, 0.0018, '#f4f6f7', 0.0005);
    c.bloc('grain', l / 2 - 0.003, -h + 0.0014, 0, 0.0018, 0.0102, p - 0.008, '#f4f6f7', 0.0005);
    c.rond('metal', xt, -h + 0.0004, 0, '-y', [[r + 0.0026, 0], [r + 0.002, 0.0007], [r + 0.0002, 0.0007], [r - 0.0004, -0.001]], this.accent, k.n);
    k.dessous(() => {
      c.decalquer('plume', { l: 0.08 }, -0.0165, 0.002, 0.00012, { teinte: '#8a98a3' });
      c.decalquer('logo-Plume 35', { h: 0.0078 }, -0.0205, -0.0385, 0.0002, { teinte: '#59646d' });
      c.grain('metal', -0.0265, 0.0455, 0.0001, 0.118, 0.0005, 0.0003, this.accent);
      for (const [x, y] of [[-0.099, 0.047], [0.099, 0.047], [-0.099, -0.047], [0.099, -0.047], [0.0155, 0.047], [0.0155, -0.047]]) c.fin(() => c.vis(x, y, -0.0002, 'z', 0.0018, '#c9ced2', { segments: 8 }));
    });
    k.dos(coupe(l - 0.004, p - 0.004, 0.004), '#eef1f2', { jours: [coupe(0.052, 0.0028, 0.0013, 0.062, -0.026).reverse(), coupe(0.052, 0.0028, 0.0013, 0.062, -0.019).reverse(), coupe(0.052, 0.0028, 0.0013, 0.062, -0.012).reverse()] });
    if (k.entiere) k.dessus(() => {
      c.decalquer('plume', { l: 0.116 }, -0.018, 0.004, 0.0002, { teinte: '#a9b6c0' });
      c.decalquer('logo-Plume 35', { h: 0.0105 }, -0.058, -0.035, 0.0002, { teinte: '#4c5259' });
      c.decalquer('detail-Plume 35', { h: 0.0048 }, 0.052, -0.0365, 0.0002, { teinte: '#4c5259' });
    });
    k.maintien(0.002, '#c3cace');
    k.nommer(-0.028, 0.0002, { h: 0.0058, teinte: '#59646d' });
    k.tourner(turbine(r * 0.95, { teinte: this.pale, coeur: '#dfe5e8', haut: 0.0062, aubes: [33, 24, 14][k.leger] }), xt, -h + 0.0052, 0, 12);
    c.imprimer('moyeu-clair', { h: 0.017 }, xt, -h + 0.0018, 0, { rx: DEMI });
  },
};

const pop = {
  l: 0.21, e: 0.042, p: 0.121, broches: [4, 2, 1],
  coque: '#ff6a52', second: '#25b8aa', accent: '#ffd049', pale: '#f6f3ea',
  fans: [[-0.0385, 0, 0.0495], [0.0605, -0.0195, 0.0305]],
  batir(k) {
    const { c, l, p, h } = k;
    const [[xa, za, ra], [xb, zb, rb]] = this.fans;
    k.socle({ ailettes: { tubes: 2, teinte: '#c3cace' }, tole: { teinte: '#dfe3e6' }, prise: '#1f8f85' });
    // Coque de jouet, toute ronde
    const rond = carre(l - 0.001, 0.026, p - 0.001);
    k.facade(rond, 0.0078, 0.0078, this.coque, { matiere: 'laque', biseau: 0.0026, trous: [[xa, za, ra], [xb, zb, rb]] });
    k.facade(rond, 0.0208, 0.0136, this.coque, { matiere: 'laque', biseau: 0.0004, trous: [carre(l - 0.0065, 0.0235, p - 0.0065).reverse()] });
    k.ventilo(xa, za, ra, { teinte: '#f6f3ea', moyeu: null, pales: 7, corde: 0.86, enfonce: 0.0092 });
    k.ventilo(xb, zb, rb, { teinte: this.accent, moyeu: null, pales: 7, corde: 0.86, enfonce: 0.0092, vitesse: -15 });
    k.dessous(() => {
      // Deux gros boudins de couleur, et les moyeux assortis
      for (const [x, y, r, t] of [[xa, za, ra, this.accent], [xb, zb, rb, this.second]]) {
        c.rond('laque', x, y, 0, 'z', [[r + 0.0066, -0.0014], [r + 0.0062, 0.0008], [r + 0.0044, 0.0021], [r + 0.0018, 0.0019], [r + 0.0002, 0.0004], [r - 0.0004, -0.004]], t, k.n);
        c.rond('laque', x, y, -0.0092 + r * 0.168, 'z', [[r * 0.27, 0], [r * 0.25, 0.0014], [r * 0.14, 0.0026], [0, 0.003]], t, 22);
      }
      c.forme('laque', plaque(carre(0.056, 0.0085, 0.0175), 0.0022, { biseau: 0.0007 }), 0.0625, 0.034, -0.0004, { teinte: this.second });
      c.decalquer('logo-Pop 45', { h: 0.0108 }, 0.0625, 0.034, 0.0019);
      // Pois qui rapetissent
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) {
        const r = 0.0021 - i * 0.00036;
        c.pastille('laque', 0.0325 + i * 0.0068 + (j % 2) * 0.0034, 0.0205 - j * 0.0056, -0.0002, 'z', r, 0.0007, j % 2 ? this.accent : '#fff4e6', 10);
      }
    });
    k.dos(carre(l - 0.002, 0.025, p - 0.004), this.second, { matiere: 'laque', jours: [0, 1, 2, 3, 4].map((i) => [0.052 + i * 0.0102, 0.026, 0.0034]) });
    if (k.entiere) k.dessus(() => {
      c.decalquer('logo-Pop 45', { h: 0.027 }, -0.03, 0.006, 0.0002, { teinte: '#ffffff' });
      c.decalquer('detail-Pop 45', { h: 0.006 }, -0.03, -0.0165, 0.0002, { teinte: '#e6fffb' });
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 5; j += 1) c.pastille('laque', 0.047 + j * 0.0112, 0.031 - i * 0.0112, -0.0002, 'z', 0.0034 - (i + j) * 0.0003, 0.0007, (i + j) % 2 ? this.accent : this.coque, 12);
    });
    k.nommer(-0.03, -0.004, { h: 0.0092 });
  },
};

const NACRE = '#f3f1ea';
const EBENE = '#141518';
const domino = {
  l: 0.256, e: 0.0435, p: 0.125, broches: [4, 2, 1],
  coque: EBENE, second: NACRE, accent: '#c9a05a', pale: '#d9d8d2', moitie: NACRE,
  fans: [[-0.0633, 0, 0.0475], [0.0633, 0, 0.0475]],
  batir(k) {
    const { c, l, p, h } = k;
    k.socle({ ailettes: { tubes: 3 } });
    const demi = l / 2 - 0.0014;
    const face = (s, q = 0, bord = 0.007) => coupe(demi - q, p - q, bord, s * (demi / 2 + 0.0012), 0);
    for (const [i, s] of [-1, 1].entries()) {
      const [fond, point] = i ? [EBENE, NACRE] : [NACRE, EBENE];
      const [x, z, r] = this.fans[i];
      k.facade(face(s), 0.0072, 0.0072, fond, { matiere: 'laque', biseau: 0.002, trous: [[x, z, r]] });
      for (const cote of [-1, 1]) c.tirer('laque', 'x', [[cote * (p / 2 - 0.0052), -h + 0.0064], [cote * (p / 2 - 0.0006), -h + 0.0068], [cote * (p / 2 - 0.0002), -h + 0.0085], [cote * (p / 2 - 0.0002), -h + 0.0215], [cote * (p / 2 - 0.0026), -h + 0.0215], [cote * (p / 2 - 0.0026), -h + 0.0098]], s < 0 ? -demi - 0.001 : 0.0014, s < 0 ? -0.0014 : demi + 0.001, fond, { biseau: 0.0003 });
      k.ventilo(x, z, r, { puits: fond, jonc: this.accent, teinte: i ? '#2b2e33' : '#d9d8d2', moyeu: null, vitesse: i ? -11 : 11 });
      // Un cinq de domino : quatre points aux coins, et le moyeu fait le cinquième
      k.dessous(() => {
        const rond = [[0.0078, -0.0004], [0.0074, 0.0004], [0.0056, 0.0011], [0, 0.0014]];
        for (const dx of [-1, 1]) for (const dy of [-1, 1]) c.rond('laque', x + dx * 0.0485, dy * 0.0482, 0, 'z', rond, point, [22, 14, 9][k.leger]);
        c.rond('laque', x, z, -0.0088 + r * 0.168, 'z', [[r * 0.29, 0], [r * 0.27, 0.0012], [r * 0.18, 0.0022], [0, 0.0026]], point, 24);
      });
    }
    // Le trait du milieu et son clou de laiton
    c.bloc('brosse', 0, -h + 0.0002, 0, 0.0022, 0.006, p - 0.016, this.accent, 0.0004);
    k.dessous(() => c.rond('metal', 0, 0, 0, 'z', [[0.0062, -0.001], [0.006, 0.0012], [0.0042, 0.0026], [0, 0.0032]], this.accent, 22));
    // Vu d'en haut, dans le PC, c'est aussi un domino
    if (!k.entiere) k.dos(null, EBENE);
    else {
      for (const s of [-1, 1]) k.dos(face(s, 0.003, 0.006), s < 0 ? NACRE : EBENE, { matiere: 'laque' });
      k.dessus(() => {
        for (const s of [-1, 1]) for (const [dx, dy] of [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]]) c.rond('laque', s * 0.0633 + dx * 0.036, dy * 0.0365, 0, 'z', [[0.0102, -0.0004], [0.0098, 0.0004], [0.0076, 0.001], [0, 0.0012]], s < 0 ? EBENE : NACRE, 24);
        c.rond('metal', 0, 0, 0, 'z', [[0.0052, -0.001], [0.005, 0.0008], [0.0034, 0.0018], [0, 0.0022]], this.accent, 20);
        c.grain('brosse', 0, 0, -0.0004, 0.0018, p - 0.02, 0.0014, this.accent);
      });
    }
    c.bloc('laque', -0.05, 0.0006, p / 2 - 0.0046, 0.098, 0.0122, 0.0074, EBENE, 0.0012);
    k.nommer(-0.05, 0.0067, { h: 0.0088, z: -0.0007, teinte: NACRE });
  },
};

export const DEBUTER = { 'Mini 10': mini, 'Rétro 95': retro, 'Silence 20': silence, 'Plume 35': plume, 'Pop 45': pop, 'Domino 55': domino };
