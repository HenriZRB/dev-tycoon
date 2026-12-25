import { ACIER, CUIVRE, OR, plaque } from '../atelier.js';

/**
 * Ce que toutes les cartes graphiques ont en commun : circuit et connecteur, radiateur, équerre, prises, croix de maintien.
 * Longueur selon x, ventilateurs vers le bas (-y), connecteur vers l'arrière (-z), tranche vers le joueur (+z), sorties vidéo à gauche (-x).
 */

export const DEMI = Math.PI / 2;

/** Distance entre l'équerre et le milieu du connecteur, identique sur toutes les cartes. */
const VERS_CONNECTEUR = 0.088;
/** Du dessus de la carte au circuit imprimé : c'est là que passe le connecteur de la carte mère. */
export const SOUS_DOS = 0.0052;

/** Pose une plaque dessinée dans le plan (x, z), épaisseur vers le bas depuis y. */
export const aPlat = (c, matiere, geometrie, y, teinte, o = {}) => c.forme(matiere, geometrie, o.x ?? 0, y, o.z ?? 0, { rx: DEMI, teinte, ...o });

/** teinte et force : la gravure est presque noire, « force » l'éclaircit pour un vernis de couleur. garni : composants le long de la tranche. */
export function circuitImprime(c, l, p, y, { x0 = -l / 2 + 0.002, x1 = l / 2 - 0.004, teinte = '#ffffff', force = 1, garni = true } = {}) {
  const f = -l / 2 + VERS_CONNECTEUR;
  const z0 = -p / 2 + 0.004;
  const bord = z0 - 0.0125;
  // Le peigne du connecteur, avec son détrompeur et son crochet
  const points = [[x0, z0], [f - 0.0445, z0], [f - 0.0445, bord + 0.001], [f - 0.0435, bord], [f - 0.0335, bord], [f - 0.0325, bord + 0.001], [f - 0.0325, z0 - 0.002], [f - 0.0306, z0 - 0.002], [f - 0.0306, bord + 0.001], [f - 0.0296, bord],
    [f + 0.0435, bord], [f + 0.0445, bord + 0.001], [f + 0.0445, z0], [f + 0.0475, z0], [f + 0.0475, bord + 0.004], [f + 0.052, bord + 0.004], [f + 0.052, z0], [x1, z0], [x1, p / 2 - 0.007], [x0, p / 2 - 0.007]];
  aPlat(c, 'circuit', plaque(points, 0.0016, { biseau: 0 }), y, teinte, { force });
  c.fin(() => {
    for (let i = 0; i < 40; i += 1) {
      const x = f - 0.0425 + i * 0.00217;
      if (x > f - 0.0335 && x < f - 0.0295) continue;
      for (const dy of [0.00006, -0.00166]) c.grain('metal', x, y + dy, bord + 0.0046, 0.0014, 0.0001, 0.0078, OR);
    }
    // Rangée de composants le long de la tranche
    for (let i = 0; i < 9 && garni; i += 1) {
      const x = x0 + 0.03 + (i / 9) * (x1 - x0 - 0.05);
      c.bloc('plastique', x, y - 0.0068, p / 2 - 0.0165, 0.0094, 0.0052, 0.0094, '#33383e', 0.0008);
      c.rond('metal', x + 0.0085, y - 0.0017, p / 2 - 0.0165, '-y', [[0.0026, 0], [0.0026, 0.0058], [0.0022, 0.0064], [0, 0.0064]], '#b5bcc2', 9);
    }
  });
}

/** Ailettes serrées, semelle et caloducs coudés qui ressortent au bout. */
export function radiateur(c, l, p, bas, haut, { leger = false, pas = leger ? 0.0036 : 0.0021, tubes = 3, teinte = '#a9b1b8', cuivre = CUIVRE, x0 = -l / 2 + 0.012, x1 = l / 2 - 0.012 } = {}) {
  const n = Math.round((x1 - x0) / pas);
  c.lames('metal', 'x', x0, x1, n, [0, (bas + haut) / 2, 0], [leger ? 0.0004 : 0.0005, haut - bas, p - 0.012], teinte);
  c.grain('metal', (x0 + x1) / 2, haut - 0.0012, 0, x1 - x0, 0.0016, p - 0.03, teinte);
  c.grain('brosse', -l * 0.06, haut + 0.0012, 0, 0.056, 0.0024, 0.056, CUIVRE);
  // Tubes couchés dans les ailettes, visibles sur la tranche
  const y = haut - 0.0058;
  for (let i = 0; i < tubes; i += 1) {
    const z = (p - 0.034) * ((i + 0.5) / tubes - 0.5);
    const z2 = z + ((p - 0.034) / tubes) * 0.5;
    c.cable('metal', [[x1 - 0.03, y, z], [x1 - 0.002, y, z], [x1 + 0.0048, y, (z + z2) / 2], [x1 - 0.002, y - 0.001, z2], [x1 - 0.03, y - 0.001, z2]], 0.0029, cuivre, leger ? { segments: 7, cotes: 5 } : { segments: 14, cotes: 8 });
  }
  for (const s of [1, -1]) c.rond('metal', x0 + 0.004, y - 0.0005, s * (p / 2 - 0.0085), 'x', [[0, 0], [0.0029, 0], [0.0029, (x1 - x0) * 0.8], [0, (x1 - x0) * 0.8 + 0.002]], cuivre, 10);
}

/** Largeur et genre de chaque sortie vidéo. */
const SORTIES = [[0.0165, 'dp'], [0.0165, 'dp'], [0.0165, 'dp'], [0.0152, 'hdmi']];

/** Équerre en acier avec de vraies sorties vidéo et ses fentes d'aération. */
export function equerre(c, l, e, p, { fentes = 11, rangs = 2, teinte = ACIER, ports = SORTIES } = {}) {
  const x = -l / 2;
  const h = e / 2;
  const z1 = p / 2 + 0.0085;
  const z0 = -p / 2 - 0.013;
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
export function silhouette(l, p, coin, crans = [], creux = 0.003) {
  const [x, z] = [l / 2, p / 2];
  const haut = [[-x + coin, z]];
  for (const k of crans) haut.push([k - 0.022, z], [k - 0.017, z - creux], [k + 0.017, z - creux], [k + 0.022, z]);
  haut.push([x - coin, z]);
  const bas = haut.map(([a, b]) => [a, -b]).reverse();
  return [...haut, [x, z - coin], [x, -z + coin], ...bas, [-x, -z + coin], [-x, z - coin]];
}

/** Pièce décorative qui épouse les cercles des ventilateurs de part et d'autre. */
export function entreCercles(gauche, droite, r, demi, bout) {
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

/** Prises d'alimentation, toujours à la même place : le câblage du boîtier les retrouve. broches : colonnes, rangées, nombre de prises. */
export function prises(c, { l, e, p, broches }, teinte = '#121417') {
  const y = e / 2 - SOUS_DOS;
  for (let i = 0; i < broches[2]; i += 1) {
    const x = l * 0.27 + i * (broches[0] * 0.0038 + 0.0032);
    c.alveoles(x, y - 0.0068, p / 2 - 0.0155, broches[0], broches[1], 0.0038, 0.0125, { teinte });
    c.bloc('plastique', x, y - 0.0028, p / 2 - 0.009, 0.0052, 0.0019, 0.009, teinte, 0.0004);
  }
}

/** Croix de maintien du processeur graphique, sur ses quatre vis à ressort. (x, z) : son milieu, y : la surface où elle est posée. */
export function croix(c, x, y, z, teinte) {
  const bras = [];
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + k * DEMI;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    bras.push([x + Math.cos(a - DEMI / 2) * 0.0098, z + Math.sin(a - DEMI / 2) * 0.0098], [x + u * 0.0285 + v * 0.0042, z + v * 0.0285 - u * 0.0042], [x + u * 0.0285 - v * 0.0042, z + v * 0.0285 + u * 0.0042]);
  }
  aPlat(c, 'brosse', plaque(bras, 0.0014, { biseau: 0.0003, trous: [[x, z, 0.0055]] }), y + 0.0015, teinte);
  for (let k = 0; k < 4; k += 1) {
    const a = Math.PI / 4 + k * DEMI;
    c.vis(x + Math.cos(a) * 0.0262, y + 0.0015, z + Math.sin(a) * 0.0262, 'y', 0.0025, '#d8dcdf', { segments: 10 });
  }
}
