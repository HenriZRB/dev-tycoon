import { atelier, finir, OR } from './atelier.js';

/** Câbles du joueur : rouleaux accrochés au mur ou tenus en main, et branchements derrière les PC. */

const DEMI = Math.PI / 2;
const TEINTES = { courant: '#1d2024', reseau: '#2f7de0' };

/** Arrondit les coins d'un trajet fait de lignes droites, et garde les longues portions bien tendues. */
function adoucir(points, r) {
  const sortie = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    for (const j of [i - 1, i + 1]) {
      const d = points[j].map((v, k) => v - points[i][k]);
      const long = Math.hypot(...d);
      const t = Math.min(0.45, r / long);
      sortie.push(points[i].map((v, k) => v + d[k] * t));
    }
  }
  sortie.push(points.at(-1));
  const tendu = [sortie[0]];
  for (let i = 1; i < sortie.length; i += 1) {
    const [a, b] = [sortie[i - 1], sortie[i]];
    const n = Math.ceil(Math.hypot(...a.map((v, k) => b[k] - v)) / (r * 2.4));
    for (let k = 1; k <= n; k += 1) tendu.push(a.map((v, q) => v + ((b[q] - v) * k) / n));
  }
  return tendu;
}

/** Fiche secteur côté PC, broches vers +x : corps cranté et manchon souple. */
function ficheSecteur(c, x, y, z, k = 1) {
  c.bloc('grain', x - 0.011 * k, y - 0.0082 * k, z, 0.022 * k, 0.0164 * k, 0.0235 * k, '#17191c', 0.0022 * k);
  c.bloc('grain', x - 0.024 * k, y - 0.0068 * k, z, 0.006 * k, 0.0136 * k, 0.0195 * k, '#1d2024', 0.0016 * k);
  for (let i = 0; i < 4; i += 1) c.rond('mat', x - (0.0275 + i * 0.0036) * k, y, z, '-x', [[0.0058 * k, 0], [0.0052 * k, 0.0022 * k], [0.0036 * k, 0.0022 * k]], '#15171a', 12);
}

/** Fiche murale ronde, broches vers -z. */
function ficheMurale(c, x, y, z) {
  c.rond('grain', x, y, z, 'z', [[0.0185, 0], [0.0195, 0.0022], [0.0195, 0.0125], [0.0165, 0.0182], [0.0105, 0.021], [0.0072, 0.0262], [0.0058, 0.0345], [0, 0.0345]], '#1d2024', 22);
}

/** Fiche Ethernet, embout vers +x : prise transparente, contacts dorés, languette et manchon. */
function ficheReseau(c, x, y, z, teinte, k = 1) {
  c.bloc('verreFume', x - 0.0095 * k, y - 0.004 * k, z, 0.021 * k, 0.008 * k, 0.0117 * k, '#ffffff', 0.0004);
  for (let i = 0; i < 8; i += 1) c.grain('metal', x - 0.0025 * k, y - 0.0036 * k, z + (i - 3.5) * 0.00105 * k, 0.0062 * k, 0.0006 * k, 0.0006 * k, OR);
  c.bloc('plastique', x - 0.0105 * k, y + 0.0038 * k, z, 0.0165 * k, 0.0011 * k, 0.0046 * k, '#dfe6ec', 0.0003, { rz: -0.16 });
  c.bloc('grain', x - 0.0265 * k, y - 0.0052 * k, z, 0.0175 * k, 0.0104 * k, 0.0132 * k, teinte, 0.0018 * k);
}

/** Rouleau de câble avec ses deux fiches, posé dans le plan xy. genre : 'courant' ou 'reseau'. */
export function rouleau(genre) {
  const c = atelier();
  const teinte = TEINTES[genre];
  const r = genre === 'courant' ? 0.0046 : 0.0033;
  const tours = genre === 'courant' ? 4 : 6;
  const points = [[-0.016, -0.128, 0.012], [-0.03, -0.108, 0.01]];
  const n = tours * 14;
  for (let i = 0; i <= n; i += 1) {
    const a = -2.0 - (i / 14) * Math.PI * 2;
    const jeu = Math.sin(i * 2.4) * 0.0022 + ((i / 14) % 2) * 0.0036;
    points.push([Math.cos(a) * (0.069 + jeu), Math.sin(a) * (0.081 + jeu), (i / n - 0.5) * tours * r * 1.5 + Math.sin(i * 1.7) * 0.0012]);
  }
  points.push([-0.004, -0.099, 0.014], [0.026, -0.122, 0.014], [0.036, -0.139, 0.012]);
  c.cable(genre === 'courant' ? 'tresse' : 'grain', points, r, teinte, { segments: n * 2, cotes: 7, trame: genre === 'courant' ? 0.006 : 0 });
  // Lien autogrippant qui serre les spires
  for (const dx of [-0.0014, 0.0014]) c.forme('mat', bague(0.0165, 0.0125), dx, 0.081, 0, { ry: DEMI, teinte: '#101214' });
  c.bloc('mat', 0, 0.0965, 0, 0.0086, 0.014, 0.0022, '#101214', 0.0005);
  if (genre === 'courant') {
    ficheSecteurDebout(c, -0.012, -0.138);
    c.rond('grain', 0.041, -0.148, 0.012, '-y', [[0.0062, 0], [0.0075, 0.006], [0.0125, 0.0105], [0.0178, 0.0145], [0.0178, 0.0262], [0.0162, 0.0275], [0, 0.0275]], '#1d2024', 22);
    for (const s of [-1, 1]) c.rond('metal', 0.041 + s * 0.0062, -0.1755, 0.012, '-y', [[0.0021, 0], [0.0021, 0.0135], [0.0014, 0.0145], [0, 0.0145]], '#d5dadd', 9);
  } else {
    ficheReseauDebout(c, -0.012, -0.14, teinte);
    ficheReseauDebout(c, 0.039, -0.152, teinte);
  }
  return finir(c);
}

/** Anneau plat autour d'un paquet de câbles. */
function bague(a, b) {
  const g = atelier();
  g.rond('mat', 0, 0, 0, 'z', [[a, -0.0045], [a + 0.0012, -0.0045], [a + 0.0012, 0.0045], [a, 0.0045]], '#ffffff', 18, { sz: b / a });
  return g.terminer().monde[0].geometry;
}

/** Les mêmes fiches, pendues vers le bas au bout du rouleau. */
function ficheSecteurDebout(c, x, y) {
  for (let i = 0; i < 4; i += 1) c.rond('mat', x, y + 0.004 - i * 0.0036, 0.012, 'y', [[0.0058, 0], [0.0052, 0.0022], [0.0036, 0.0022]], '#15171a', 12);
  c.bloc('grain', x, y - 0.0165, 0.012, 0.0195, 0.0075, 0.0136, '#1d2024', 0.0016);
  c.bloc('grain', x, y - 0.0395, 0.012, 0.0235, 0.0235, 0.0164, '#17191c', 0.0022);
  for (const dx of [-0.0062, 0, 0.0062]) c.grain('mat', x + dx, y - 0.0397, 0.012, 0.0022, 0.0006, 0.0055, '#030304');
}

function ficheReseauDebout(c, x, y, teinte) {
  c.bloc('grain', x, y - 0.0145, 0.012, 0.0132, 0.0175, 0.0104, teinte, 0.0018);
  c.bloc('verreFume', x, y - 0.0325, 0.012, 0.0117, 0.0195, 0.008, '#ffffff', 0.0004);
  for (let i = 0; i < 8; i += 1) c.grain('metal', x + (i - 3.5) * 0.00105, y - 0.0288, 0.0157, 0.0006, 0.0062, 0.0006, OR);
  c.bloc('plastique', x, y - 0.0305, 0.0072, 0.0046, 0.0155, 0.0011, '#dfe6ec', 0.0003, { rx: 0.14 });
}

/**
 * Branchements d'un PC posé sur l'établi. Tout est en mètres dans le monde.
 * dos : { x, courant: [y, z], reseau: [y, z] }. prise : [x, y, z] sur le bloc mural. box : [x, y, z]. rail : hauteur sous l'étagère.
 */
export function branchements({ dos, prise, box, rail, mur, courant, reseau, echelle }) {
  const c = atelier();
  if (courant) {
    const [y, z] = dos.courant;
    const [px, py, pz] = prise;
    ficheSecteur(c, dos.x + 0.002, y, z, echelle);
    ficheMurale(c, px, py, pz);
    c.cable('tresse', adoucir([[dos.x - 0.034, y, z], [dos.x - 0.075, y - 0.004, z], [dos.x - 0.09, y - 0.045, z - 0.05], [px - 0.01, py - 0.01, pz + 0.085], [px, py, pz + 0.032]], 0.03), 0.0044, TEINTES.courant, { segments: 46, cotes: 7, trame: 0.006 });
  }
  if (reseau) {
    const [y, z] = dos.reseau;
    const xm = dos.x - 0.07;
    ficheReseau(c, dos.x + 0.004, y, z, TEINTES.reseau, echelle);
    c.cable('grain', adoucir([[dos.x - 0.03, y, z], [xm + 0.01, y, z], [xm, y + 0.055, mur + 0.03], [xm, y + 0.16, mur + 0.006], [xm, rail, mur + 0.006], [box[0], rail, mur + 0.006], [box[0], box[1] - 0.04, mur + 0.006], [box[0], box[1], box[2] - 0.012], box], 0.045), 0.0034, TEINTES.reseau, { segments: 120, cotes: 6 });
    // Petites attaches clouées au mur
    for (let k = 0; k < 3; k += 1) c.bloc('plastique', xm, y + 0.24 + k * ((rail - y - 0.3) / 2.4), mur + 0.006, 0.014, 0.007, 0.011, '#f2f3f4', 0.0014);
    for (let q = xm + 0.22; q < box[0] - 0.1; q += 0.42) c.bloc('plastique', q, rail - 0.0065, mur + 0.006, 0.007, 0.0135, 0.011, '#f2f3f4', 0.0014);
  }
  return finir(c);
}
