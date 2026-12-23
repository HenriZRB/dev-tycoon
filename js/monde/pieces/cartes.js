import { Group } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { ACIER, anneauRGB, atelier, barreRGB, coupe, CUIVRE, finir, OR, plaque } from './atelier.js';
import { rotor } from './ventilateurs.js';

/**
 * Cartes graphiques. Longueur selon x, ventilateurs vers le bas (-y), connecteur vers l'arrière (-z),
 * tranche avec le logo et l'alimentation vers le joueur (+z), sorties vidéo à gauche (-x).
 */

const DEMI = Math.PI / 2;

/** l, e, p : longueur, épaisseur, largeur. Les tours de data center s'en servent aussi. */
export const GX = [
  { l: 0.2, e: 0.038, p: 0.112, ventilos: 1, coque: '#23272c', second: '#30353b', accent: '#878f97', moyeu: 'moyeu-sombre', pale: '#32373d' },
  { l: 0.238, e: 0.04, p: 0.116, ventilos: 2, coque: '#1f2328', second: '#4a5159', accent: '#98a1a9', moyeu: 'moyeu-acier', pale: '#31363c' },
  { l: 0.27, e: 0.046, p: 0.124, ventilos: 2, coque: '#24282d', second: '#7d868e', accent: '#b8c0c7', lueur: '#6fe3ff', moyeu: 'moyeu-sombre', pale: '#363c43' },
  { l: 0.305, e: 0.054, p: 0.132, ventilos: 3, coque: '#1b1e22', second: '#59616a', accent: '#cfd5da', lueur: '#ff6a3c', moyeu: 'moyeu-cuivre', pale: '#2c3137' },
  { l: 0.335, e: 0.062, p: 0.138, ventilos: 3, coque: '#eceeef', second: '#c3cace', accent: '#aeb6bc', lueur: '#b98cff', moyeu: 'moyeu-clair', pale: '#cdd4d9', rgb: true },
];

/** Distance entre l'équerre et le milieu du connecteur, identique sur toutes les cartes. */
const VERS_CONNECTEUR = 0.088;

/** Pose une plaque dessinée dans le plan (x, z), épaisseur vers le bas depuis y. */
const aPlat = (c, matiere, geometrie, y, teinte, o = {}) => c.forme(matiere, geometrie, o.x ?? 0, y, o.z ?? 0, { rx: DEMI, teinte, ...o });

/** Bande extrudée le long de x : la forme est dessinée dans le plan (z, y). */
function profile(c, matiere, points, x0, x1, teinte, b = 0.0006) {
  const g = plaque(points.map(([z, y]) => [-z, y]), x1 - x0, { biseau: b });
  c.forme(matiere, g, x0, 0, 0, { ry: DEMI, teinte });
}

function circuitImprime(c, l, p, y, { x0 = -l / 2 + 0.002, x1 = l / 2 - 0.004 } = {}) {
  const f = -l / 2 + VERS_CONNECTEUR;
  const z0 = -p / 2 + 0.004;
  const bord = z0 - 0.0125;
  // Le peigne du connecteur, avec son détrompeur et son crochet
  const points = [[x0, z0], [f - 0.0445, z0], [f - 0.0445, bord + 0.001], [f - 0.0435, bord], [f - 0.0335, bord], [f - 0.0325, bord + 0.001], [f - 0.0325, z0 - 0.002], [f - 0.0306, z0 - 0.002], [f - 0.0306, bord + 0.001], [f - 0.0296, bord],
    [f + 0.0435, bord], [f + 0.0445, bord + 0.001], [f + 0.0445, z0], [f + 0.0475, z0], [f + 0.0475, bord + 0.004], [f + 0.052, bord + 0.004], [f + 0.052, z0], [x1, z0], [x1, p / 2 - 0.007], [x0, p / 2 - 0.007]];
  aPlat(c, 'circuit', plaque(points, 0.0016, { biseau: 0 }), y, '#ffffff');
  c.fin(() => {
    for (let i = 0; i < 40; i += 1) {
      const x = f - 0.0425 + i * 0.00217;
      if (x > f - 0.0335 && x < f - 0.0295) continue;
      for (const dy of [0.00006, -0.00166]) c.grain('metal', x, y + dy, bord + 0.0046, 0.0014, 0.0001, 0.0078, OR);
    }
    // Rangée de composants le long de la tranche
    for (let i = 0; i < 9; i += 1) {
      const x = x0 + 0.03 + (i / 9) * (x1 - x0 - 0.05);
      c.bloc('plastique', x, y - 0.0068, p / 2 - 0.0165, 0.0094, 0.0052, 0.0094, '#33383e', 0.0008);
      c.rond('metal', x + 0.0085, y - 0.0017, p / 2 - 0.0165, '-y', [[0.0026, 0], [0.0026, 0.0058], [0.0022, 0.0064], [0, 0.0064]], '#b5bcc2', 9);
    }
  });
}

/** Ailettes serrées, semelle et caloducs coudés qui ressortent au bout. */
function radiateur(c, l, p, bas, haut, { pas = 0.0021, tubes = 3, teinte = '#a9b1b8', cuivre = CUIVRE, x0 = -l / 2 + 0.012, x1 = l / 2 - 0.012 } = {}) {
  const n = Math.round((x1 - x0) / pas);
  c.lames('metal', 'x', x0, x1, n, [0, (bas + haut) / 2, 0], [0.0005, haut - bas, p - 0.012], teinte);
  c.grain('metal', (x0 + x1) / 2, haut - 0.0012, 0, x1 - x0, 0.0016, p - 0.03, teinte);
  c.grain('brosse', -l * 0.06, haut + 0.0012, 0, 0.056, 0.0024, 0.056, CUIVRE);
  // Tubes couchés dans les ailettes, visibles sur la tranche
  const y = haut - 0.0058;
  for (let i = 0; i < tubes; i += 1) {
    const z = (p - 0.034) * ((i + 0.5) / tubes - 0.5);
    const z2 = z + ((p - 0.034) / tubes) * 0.5;
    c.cable('metal', [[x1 - 0.03, y, z], [x1 - 0.002, y, z], [x1 + 0.0048, y, (z + z2) / 2], [x1 - 0.002, y - 0.001, z2], [x1 - 0.03, y - 0.001, z2]], 0.0029, cuivre, { segments: 14, cotes: 8 });
  }
  for (const s of [1, -1]) c.rond('metal', x0 + 0.004, y - 0.0005, s * (p / 2 - 0.0085), 'x', [[0, 0], [0.0029, 0], [0.0029, (x1 - x0) * 0.8], [0, (x1 - x0) * 0.8 + 0.002]], cuivre, 10);
}

/** Équerre en acier avec de vraies sorties vidéo et ses fentes d'aération. */
function equerre(c, l, e, p, { fentes = 11, rangs = 2, teinte = ACIER } = {}) {
  const x = -l / 2;
  const h = e / 2;
  const z1 = p / 2 + 0.0085;
  const z0 = -p / 2 - 0.013;
  const ports = [[0.0165, 'dp'], [0.0165, 'dp'], [0.0165, 'dp'], [0.0152, 'hdmi']];
  // Plan (z, y) : la plaque est percée puis tournée face à -x.
  const trous = [];
  const yp = h - 0.0145;
  ports.forEach(([large], i) => {
    const z = -p * 0.3 + i * 0.0215;
    trous.push([[z - large / 2, yp - 0.0032], [z + large / 2, yp - 0.0032], [z + large / 2, yp + 0.0032], [z - large / 2, yp + 0.0032]]);
  });
  const bas = -h + 0.004;
  const libre = yp - 0.0065 - bas;
  for (let j = 0; j < rangs; j += 1) {
    const y0 = bas + (j * libre) / rangs + 0.001;
    const y1 = y0 + libre / rangs - 0.0026;
    for (let i = 0; i < fentes; i += 1) {
      const z = z0 + 0.018 + (i * (z1 - z0 - 0.036)) / (fentes - 1);
      const d = (y1 - y0) * 0.35;
      trous.push([[z - 0.0022, y0], [z + 0.0022, y0], [z + 0.0022 + d, y1], [z - 0.0022 + d, y1]]);
    }
  }
  const tole = plaque([[z0 + 0.004, -h], [z1, -h], [z1, h - 0.002], [z0 + 0.004, h - 0.002], [z0, h - 0.006], [z0, -h + 0.004]], 0.0011, { biseau: 0.0002, trous });
  c.forme('brosse', tole, x, 0, 0, { ry: -DEMI, teinte });
  // Retour plié, avec l'encoche de la vis
  const pli = plaque([[-h, 0], [h - 0.002, 0], [h - 0.002, 0.0118], [h - 0.0075, 0.0118], [h - 0.0085, 0.0062], [h - 0.0125, 0.0062], [h - 0.0135, 0.0118], [-h + 0.004, 0.0118], [-h, 0.008]], 0.0011, { biseau: 0.0002 });
  c.forme('brosse', pli, x - 0.0002, 0, z1 - 0.0011, { rz: DEMI, teinte });
  // Prises : cage métallique, fond noir, langue centrale
  ports.forEach(([large, genre], i) => {
    const z = -p * 0.3 + i * 0.0215;
    c.grain('mat', x + 0.0058, yp, z, 0.0004, 0.0064, large, '#050506');
    for (const s of [-1, 1]) {
      c.grain('metal', x + 0.0028, yp + s * 0.00345, z, 0.0072, 0.0005, large + 0.001, '#c9ced2');
      c.grain('metal', x + 0.0028, yp, z + s * (large / 2 + 0.0002), 0.0072, 0.0068, 0.0005, '#c9ced2');
    }
    c.fin(() => {
      c.grain('plastique', x + 0.0024, yp - 0.0004, z, 0.0062, genre === 'dp' ? 0.0017 : 0.0014, large * 0.74, '#15171a');
      for (let k = 0; k < 7; k += 1) c.grain('metal', x + 0.0022, yp + 0.0006, z + (k - 3) * large * 0.1, 0.0056, 0.0002, large * 0.045, OR);
    });
  });
}

/** Contour de coque : coins coupés, et un léger resserrement entre les ventilateurs. */
function silhouette(l, p, coin, crans = [], creux = 0.003) {
  const [x, z] = [l / 2, p / 2];
  const haut = [[-x + coin, z]];
  for (const k of crans) haut.push([k - 0.022, z], [k - 0.017, z - creux], [k + 0.017, z - creux], [k + 0.022, z]);
  haut.push([x - coin, z]);
  const bas = haut.map(([a, b]) => [a, -b]).reverse();
  return [...haut, [x, z - coin], [x, -z + coin], ...bas, [-x, -z + coin], [-x, z - coin]];
}

/** Pièce décorative qui épouse les cercles des ventilateurs de part et d'autre. */
function entreCercles(gauche, droite, r, demi, bout) {
  const arc = (cx, sens) => {
    const t = Math.asin(Math.min(0.999, demi / r));
    return Array.from({ length: 13 }, (_, i) => {
      const a = -t + (2 * t * i) / 12;
      return [cx + sens * r * Math.cos(a), r * Math.sin(a)];
    });
  };
  const g = gauche === null ? [[bout, -demi + 0.007], [bout, demi - 0.007], [bout + 0.007, demi]] : arc(gauche, 1);
  const d = droite === null ? [[bout, -demi + 0.007], [bout, demi - 0.007], [bout - 0.007, demi]] : arc(droite, -1);
  if (gauche === null) g.unshift([bout + 0.007, -demi]);
  if (droite === null) d.unshift([bout - 0.007, -demi]);
  return [...g, ...d.reverse()];
}

function gamer(niveau) {
  const { nom } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const g = GX[niveau];
  const { l, e, p, ventilos } = g;
  const c = atelier();
  const h = e / 2;
  const yPcb = h - 0.0052;
  const haute = niveau >= 2;
  const blanc = niveau === 4;

  circuitImprime(c, l, p, yPcb, { x1: niveau === 4 ? l * 0.22 : l / 2 - 0.004 });
  radiateur(c, l, p, -h + 0.0085, yPcb - 0.0125, { tubes: [2, 3, 3, 4, 5][niveau], cuivre: blanc ? '#d5dade' : CUIVRE, teinte: blanc ? '#c9cfd4' : '#a4acb3' });
  equerre(c, l, e, p, { rangs: e > 0.05 ? 3 : 2, teinte: niveau === 3 ? '#3a4047' : ACIER });

  /* Coque : une plaque percée autour des hélices, des puits ronds, des pièces rapportées */
  const pas = (l - 0.012) / ventilos;
  const r = Math.min(pas * 0.468, p * 0.445);
  const centres = Array.from({ length: ventilos }, (_, i) => -l / 2 + 0.006 + pas * (i + 0.5));
  const crans = haute ? centres.slice(1).map((x) => x - pas / 2) : [];
  const face = -h + 0.0068;
  aPlat(c, 'grain', plaque(silhouette(l, p, haute ? 0.009 : 0.006, crans), 0.0052, { biseau: 0.0011, trous: centres.map((x) => [x, 0, r]), segments: 26 }), face, g.coque);
  for (const x of centres) c.rond('grain', x, -h + 0.0026, 0, 'y', [[r + 0.0012, 0], [r + 0.0004, 0.0012], [r + 0.0004, 0.0105]], blanc ? '#d4d9dd' : '#15171a', 44);
  // Pièces entre les ventilateurs et aux deux bouts
  const habit = haute ? 'brosse' : 'grain';
  const demi = p / 2 - (haute ? 0.0075 : 0.005);
  const jeu = r + 0.0034;
  const morceaux = [];
  for (let i = 0; i + 1 < ventilos; i += 1) morceaux.push(entreCercles(centres[i], centres[i + 1], jeu, demi));
  morceaux.push(entreCercles(null, centres[0], jeu, demi, -l / 2 + 0.0055), entreCercles(centres.at(-1), null, jeu, demi, l / 2 - 0.0055));
  morceaux.forEach((points, i) => {
    const milieu = i < ventilos - 1;
    aPlat(c, habit, plaque(points, 0.0021, { biseau: 0.0005 }), -h + 0.0021, milieu || !haute ? g.second : g.accent);
  });
  // Rainures fines et vis sur les pièces rapportées
  c.fin(() => {
    for (const x of crans) {
      for (const s of [-1, 1]) {
        c.vis(x, -h, s * (demi - 0.0055), '-y', 0.0021, '#dfe3e6', { segments: 9 });
        for (let k = 0; k < 3; k += 1) c.grain('mat', x, -h - 0.00005, s * (demi * 0.44 + k * 0.0032), 0.011 + k * 0.006, 0.0002, 0.0007, '#0d0f11');
      }
    }
    for (const sx of [-1, 1]) for (const s of [-1, 1]) c.vis(sx * (l / 2 - 0.0125), -h, s * (demi - 0.0085), '-y', 0.0021, '#cfd4d8', { segments: 9 });
  });
  // Cercles des ventilateurs : jonc de métal, ou lumière
  for (const [i, x] of centres.entries()) {
    if (g.rgb) c.forme('lumineux', anneauRGB(r + 0.0014, 0.0011, 1), x, -h + 0.0012, 0, { rx: DEMI, rz: i * 0.6, couleurs: true });
    else if (niveau) c.rond('metal', x, -h + 0.0016, 0, '-y', [[r + 0.0028, 0], [r + 0.0024, 0.001], [r + 0.0006, 0.001], [r + 0.0002, 0]], g.accent, 48);
    c.imprimer(g.moyeu, { h: r * 0.52 }, x, -h + 0.0088 - r * 0.99 * 0.17 - 0.0003, 0, { rx: DEMI });
  }

  /* Jupes : la coque se replie sur les tranches, découpée pour laisser voir les ailettes */
  const monte = e * 0.36;
  const jupe = (s) => [[s * (p / 2 - 0.0056), -h + 0.0022], [s * (p / 2 - 0.0012), -h + 0.0062], [s * p / 2, -h + 0.0085], [s * p / 2, -h + monte + 0.003], [s * (p / 2 - 0.0026), -h + monte + 0.003], [s * (p / 2 - 0.0026), -h + 0.0098]];
  const decoupes = haute ? [[-l / 2 + 0.009, -l * 0.17], [-l * 0.13, l * 0.13], [l * 0.17, l / 2 - 0.009]] : [[-l / 2 + 0.006, l / 2 - 0.006]];
  for (const s of [-1, 1]) for (const [a, b] of decoupes) profile(c, 'grain', jupe(s), a, b, g.coque);
  if (haute) for (const x of [-l * 0.15, l * 0.15]) for (const s of [-1, 1]) c.bloc('brosse', x, -h + 0.0066, s * (p / 2 - 0.0019), l * 0.036, monte - 0.0046, 0.0024, g.accent, 0.0006);
  // Bouts : à droite une grille ouverte, à gauche contre l'équerre
  for (const [x, large] of [[l / 2 - 0.0024, p - 0.02], [-l / 2 + 0.0042, p - 0.012]]) c.bloc('grain', x, -h + 0.005, 0, 0.0034, monte * 0.86, large, g.coque, 0.0008);

  /* Tranche côté joueur : barrette avec le logo, alimentation */
  const zt = p / 2;
  const yBarre = yPcb - 0.0148;
  const xLogo = -l * 0.12;
  c.bloc('grain', xLogo, yBarre, zt - 0.0048, l * 0.44, 0.0118, 0.0078, blanc ? '#f4f5f6' : '#17191d', 0.0012);
  if (g.lueur) {
    c.imprimer(`logo-${nom}`, { h: 0.0098 }, xLogo - l * 0.11, yBarre + 0.0059, zt - 0.0007, { neon: true, teinte: blanc ? '#8f63e8' : g.lueur });
    if (g.rgb) c.forme('lumineux', barreRGB(l * 0.19, 0.0022, 0.0006, 'x', 0.55, 1.5), xLogo + l * 0.11, yBarre + 0.0059, zt - 0.0008, { couleurs: true });
    else c.grain('lumineux', xLogo + l * 0.1, yBarre + 0.0059, zt - 0.0008, l * 0.17, 0.0012, 0.0006, g.lueur);
  } else {
    c.imprimer(`logo-${nom}`, { h: 0.0088 }, xLogo - l * 0.08, yBarre + 0.0059, zt - 0.0007, { teinte: niveau ? '#ffffff' : '#c3c9ce' });
  }
  const broches = [[4, 2, 1], [4, 2, 1], [4, 2, 2], [6, 2, 1], [6, 2, 2]][niveau];
  for (let i = 0; i < broches[2]; i += 1) {
    const x = l * 0.27 + i * (broches[0] * 0.0038 + 0.0032);
    c.alveoles(x, yPcb - 0.0068, zt - 0.0155, broches[0], broches[1], 0.0038, 0.0125, { teinte: '#121417' });
    c.bloc('plastique', x, yPcb - 0.0028, zt - 0.009, 0.0052, 0.0019, 0.009, '#121417', 0.0004);
  }
  if (g.lueur && !g.rgb) c.grain('lumineux', 0, -h + monte + 0.0036, zt - 0.0013, l * 0.8, 0.0008, 0.0012, g.lueur);

  /* Dos */
  if (niveau === 0) {
    // Entrée de gamme : circuit nu, soudures et croix de maintien
    c.fin(() => {
      const r2 = (k) => ((Math.sin(k * 127.1) * 43758.5453) % 1 + 1) % 1;
      for (let i = 0; i < 46; i += 1) c.cms(-l * 0.44 + r2(i) * l * 0.86, yPcb + 0.0008, -p * 0.4 + r2(i + 90) * p * 0.74, 0.0026, 0.0014, ['#8a6a4a', '#1c1f23', '#3d434a'][i % 3], 0.0009, { rx: 0 });
    });
    c.imprimer(`dos-${nom}`, { h: 0.024 }, l * 0.24, yPcb + 0.0001, 0.026, { rx: -DEMI, rz: Math.PI, teinte: '#dfe5e9' });
  } else {
    const fentes = [];
    const n = niveau === 1 ? 7 : 11;
    const de = niveau === 4 ? l * 0.235 : l * 0.2;
    for (let i = 0; i < n; i += 1) {
      const x = de + i * ((l / 2 - 0.014 - de) / (n - 1));
      const q = p * (niveau === 4 ? 0.4 : 0.32);
      fentes.push([[x - 0.0019, -q], [x + 0.0019, -q], [x + 0.0019, q], [x - 0.0019, q]]);
    }
    aPlat(c, haute ? 'brosse' : 'grain', plaque(silhouette(l - 0.003, p - 0.004, haute ? 0.0085 : 0.005, crans, 0.0025), 0.0019, { biseau: 0.0005, trous: fentes }), h, blanc ? '#e7eaec' : niveau === 3 ? '#4b525a' : '#33383e');
    c.imprimer(`dos-${nom}`, { h: 0.034 }, -l * 0.24, h + 0.0002, 0.004, { rx: -DEMI, rz: Math.PI, teinte: blanc ? '#4c5259' : '#f1f4f6' });
    c.fin(() => {
      for (const [x, z] of [[-l * 0.46, -p * 0.42], [-l * 0.46, p * 0.4], [l * 0.46, -p * 0.42], [l * 0.46, p * 0.4], [0.0, -p * 0.44], [0.0, p * 0.42]]) c.vis(x, h - 0.0003, z, 'y', 0.0022, '#cfd4d8', { segments: 9 });
      if (haute) for (const s of [-1, 1]) c.grain('metal', -l * 0.02, h + 0.00005, s * p * 0.33, l * 0.36, 0.0002, 0.0008, g.accent);
    });
  }
  // Croix de maintien du processeur graphique, sur ses quatre vis à ressort
  const xc = -l * 0.06 + (niveau === 0 ? -0.012 : 0.028);
  const yc = niveau === 0 ? yPcb : h;
  const bras = [];
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + k * DEMI;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    bras.push([xc + Math.cos(a - DEMI / 2) * 0.0098, Math.sin(a - DEMI / 2) * 0.0098], [xc + u * 0.0285 + v * 0.0042, v * 0.0285 - u * 0.0042], [xc + u * 0.0285 - v * 0.0042, v * 0.0285 + u * 0.0042]);
  }
  aPlat(c, 'brosse', plaque(bras, 0.0014, { biseau: 0.0003, trous: [[xc, 0, 0.0055]] }), yc + 0.0015, haute ? g.accent : '#8d959c');
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + k * DEMI;
    c.vis(xc + Math.cos(a) * 0.0262, yc + 0.0015, Math.sin(a) * 0.0262, 'y', 0.0025, '#d8dcdf', { segments: 10 });
  }

  const groupe = finir(c);
  centres.forEach((x, i) => {
    const hel = rotor(r * 0.99, { nombre: niveau >= 3 ? 11 : 9, corde: 0.8, hauteur: 0.2, moyeu: 0.29, teinte: g.pale, balayage: 0.72, anneau: true });
    hel.rotation.x = DEMI;
    hel.position.set(x, -h + 0.0088, 0);
    hel.userData.vitesse = i === 1 ? -11 : 11;
    const pivot = new Group();
    pivot.add(hel);
    groupe.add(pivot);
  });
  return groupe;
}

/* Modules professionnels : de longs blocs de métal sans ventilateur, faits pour les palettes. */

export const STYLE_PRO = [
  { coque: '#dcc08a', bord: '#8f7848', sombre: '#6d5a34', texte: '#4a3b1f', lueur: '#ffd27a' },
  { coque: '#2b3036', bord: '#d9b45f', sombre: '#16181c', texte: '#f0d798', lueur: '#ffc857' },
  { coque: '#dfe4e7', bord: '#33b583', sombre: '#7d868e', texte: '#1c2a26', lueur: '#5dffc0' },
];

function pro(niveau) {
  const { nom } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const s = STYLE_PRO[niveau - 5];
  const l = 0.27;
  const e = 0.04;
  const p = 0.115;
  const h = e / 2;
  const c = atelier();
  const yPcb = h - 0.0052;
  circuitImprime(c, l, p, yPcb);
  equerre(c, l, e, p, { teinte: niveau === 6 ? '#3a4047' : ACIER });
  // Ailettes de bout en bout, visibles aux deux extrémités et par les fentes
  c.lames('metal', 'z', -p / 2 + 0.006, p / 2 - 0.006, 46, [0, -0.0025, 0], [l - 0.012, e - 0.019, 0.0006], '#b3bac0');
  // Carter : un profil plié, plus court que les ailettes
  const [a, b] = [-l / 2 + 0.03, l / 2 - 0.022];
  const tole = [[-p / 2, yPcb - 0.006], [-p / 2, -h + 0.004], [-p / 2 + 0.004, -h], [p / 2 - 0.004, -h], [p / 2, -h + 0.004], [p / 2, yPcb - 0.006], [p / 2 - 0.0018, yPcb - 0.006], [p / 2 - 0.0018, -h + 0.0048], [p / 2 - 0.0048, -h + 0.0018], [-p / 2 + 0.0048, -h + 0.0018], [-p / 2 + 0.0018, -h + 0.0048], [-p / 2 + 0.0018, yPcb - 0.006]];
  profile(c, 'brosse', tole, a, b, s.coque, 0.0004);
  // Grande plaque avec un motif de rainures en biais, encadrée d'un filet
  const xm = (a + b) / 2;
  const L = b - a;
  aPlat(c, 'brosse', plaque(coupe(L - 0.012, p - 0.014, 0.008, xm), 0.0016, { biseau: 0.0005 }), -h + 0.0002, s.coque);
  aPlat(c, 'metal', plaque(coupe(L - 0.017, p - 0.019, 0.007, xm), 0.0004, { biseau: 0, trous: [coupe(L - 0.0186, p - 0.0206, 0.0066, xm).reverse()] }), -h - 0.0013, s.bord);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) {
      const x = xm + sx * (0.041 + i * 0.0064);
      const q = p / 2 - 0.0185;
      aPlat(c, 'metalSombre', plaque([[x - 0.0016, -q], [x + 0.0016, -q], [x + 0.0016 + sx * 0.012, q], [x - 0.0016 + sx * 0.012, q]], 0.0005, { biseau: 0 }), -h - 0.0012, i % 3 === 1 ? s.bord : s.sombre);
    }
  }
  c.imprimer(`logo-${nom}`, { h: 0.024 }, xm, -h - 0.0016, 0, { rx: DEMI, teinte: s.texte });
  c.fin(() => { for (const x of [a + 0.011, b - 0.011]) for (const z of [-1, 1]) c.vis(x, -h - 0.0013, z * (p / 2 - 0.0125), '-y', 0.0026, s.bord, { segments: 6 }); });
  // Tranche : nom gravé, ligne de lumière, prise d'alimentation
  c.imprimer(`logo-${nom}`, { h: 0.0125 }, a + 0.026, -0.003, p / 2 + 0.0002, { teinte: s.texte });
  c.grain('lumineux', xm + 0.022, -0.0032, p / 2 + 0.0002, L * 0.56, 0.0014, 0.0008, s.lueur);
  for (let i = 0; i < 12; i += 1) c.grain('mat', xm + 0.012 - L * 0.2 + i * 0.0095, -h + 0.0098, p / 2 + 0.00005, 0.0062, 0.0022, 0.0002, '#0c0d0f');
  c.alveoles(l / 2 - 0.011, yPcb - 0.0068, p / 2 - 0.013, 4, 2, 0.0038, 0.0115, {});
  // Dos : plaque lisse, vis et étiquette
  aPlat(c, 'brosse', plaque(coupe(l - 0.006, p - 0.004, 0.006), 0.0018, { biseau: 0.0005 }), h, niveau === 7 ? '#d5dade' : '#2b2f35');
  c.imprimer(`dos-${nom}`, { h: 0.034 }, -l * 0.16, h + 0.0002, 0.0, { rx: -DEMI, rz: Math.PI, teinte: niveau === 7 ? '#3c4248' : '#eef1f3' });
  c.imprimer('serie-2', { h: 0.014 }, l * 0.33, h + 0.0002, p * 0.24, { rx: -DEMI, rz: Math.PI });
  c.fin(() => { for (const x of [-0.46, -0.16, 0.16, 0.46]) for (const z of [-0.42, 0.42]) c.vis(l * x, h - 0.0003, p * z, 'y', 0.0022, '#cfd4d8', { segments: 9 }); });
  return finir(c);
}

/** « monte » : équerre et connecteur calés sur ceux du boîtier, quelle que soit la taille de la carte. */
export function carteGraphique(niveau, monte = false) {
  const estPro = CONFIG.pieces.carteGraphique.modeles[niveau].pro;
  const carte = estPro ? pro(niveau) : gamer(niveau);
  if (!monte) return carte;
  const { l, e, p } = estPro ? { l: 0.27, e: 0.04, p: 0.115 } : GX[niveau];
  carte.position.set(-0.174 + l / 2, 0.021 - (e / 2 - 0.0052), p / 2 + 0.0085 - 0.0675);
  const groupe = new Group();
  groupe.add(carte);
  return groupe;
}
