import { Euler, Matrix4, Quaternion, Vector3 } from '../../lib/three.js';
import { OS, PARENTS, PIVOTS, rang } from './corps.js';

/**
 * De la pose aux os. Une pose est une courte liste de nombres ; les jambes se plient toutes seules pour garder les pieds où on les met.
 * Angles en radians : x positif penche vers l'avant pour le corps, et ramène un bras ou une jambe vers l'arrière.
 */

const NOMS = [
  // Bassin : hauteur, avance, bascule, lacet, roulis. Buste et tête : bascule, lacet, roulis.
  'y', 'z', 'bassinX', 'bassinY', 'bassinZ', 'busteX', 'busteY', 'busteZ', 'teteX', 'teteY', 'teteZ',
  // Bras : devant (négatif), écart, rotation, pli du coude ; et poignet
  ...['G', 'D'].flatMap((c) => ['X', 'Z', 'Y', 'C', 'P'].map((k) => `bras${c}${k}`)),
  // Pieds : écart, hauteur, avance, bascule
  ...['G', 'D'].flatMap((c) => ['X', 'Y', 'Z', 'P'].map((k) => `pied${c}${k}`)),
  'antenneX', 'antenneZ', 'clef',
];
export const N = Object.fromEntries(NOMS.map((nom, i) => [nom, i]));
export const TAILLE = NOMS.length;
const DEBOUT_Y = PIVOTS[0][1];

/** Une pose à partir de ce qui change par rapport à « debout ». bras: [devant, écart, rotation, coude, poignet] ; pied: [écart, hauteur, avance, bascule]. */
export function pose(valeurs = {}) {
  const p = new Float32Array(TAILLE);
  p[N.y] = DEBOUT_Y;
  const debut = { bassin: N.bassinX, buste: N.busteX, tete: N.teteX, brasG: N.brasGX, brasD: N.brasDX, piedG: N.piedGX, piedD: N.piedDX };
  for (const [nom, v] of Object.entries(valeurs)) {
    if (nom === 'bras') for (const [c, s] of [['G', 1], ['D', -1]]) v.forEach((a, i) => { p[N[`bras${c}X`] + i] = i === 1 || i === 2 ? a * s : a; });
    else if (Array.isArray(v)) v.forEach((a, i) => { p[debut[nom] + i] = a; });
    else p[N[nom]] = v;
  }
  return p;
}

const angles = new Float32Array(OS.length * 3);
const euler = new Euler(0, 0, 0, 'YXZ');
const q = new Quaternion();
const p0 = new Vector3();
const un = new Vector3(1, 1, 1);
const local = new Matrix4();
const retour = new Matrix4();
/** Angle d'un segment dans le plan du corps, de a vers b. 0 : vers le bas ; positif : vers l'arrière. */
const angleDe = (y, z) => Math.atan2(-z, -y);

const JAMBES = ['G', 'D'].map((c) => {
  const [h, k, a] = [`cuisse${c}`, `jambe${c}`, `pied${c}`].map((n) => PIVOTS[rang[n]]);
  return {
    c, os: [`cuisse${c}`, `jambe${c}`, `pied${c}`].map((n) => rang[n]), h, a,
    l1: Math.hypot(k[1] - h[1], k[2] - h[2]), l2: Math.hypot(a[1] - k[1], a[2] - k[2]), a1: angleDe(k[1] - h[1], k[2] - h[2]), a2: angleDe(a[1] - k[1], a[2] - k[2]),
  };
});

/** Écrit dans « mondes » (une Matrix4 par os) la place de chaque os, dans le repère du robot. */
export function ossature(p, mondes) {
  angles.fill(0);
  const poser = (nom, x, y = 0, z = 0) => { const i = rang[nom] * 3; angles[i] = x; angles[i + 1] = y; angles[i + 2] = z; };
  poser('bassin', p[N.bassinX], p[N.bassinY], p[N.bassinZ]);
  poser('buste', p[N.busteX], p[N.busteY], p[N.busteZ]);
  poser('tete', p[N.teteX], p[N.teteY], p[N.teteZ]);
  poser('antenne', p[N.antenneX], 0, p[N.antenneZ]);
  poser('clef', 0, 0, p[N.clef]);
  for (const c of ['G', 'D']) {
    const b = N[`bras${c}X`];
    poser(`bras${c}`, p[b], p[b + 2], p[b + 1]);
    poser(`avant${c}`, p[b + 3]);
    poser(`main${c}`, p[b + 4]);
  }
  const [by, bz, bascule] = [p[N.y], p[N.z], p[N.bassinX]];
  for (const j of JAMBES) {
    const k = N[`pied${j.c}X`];
    const [ex, ey, ez, plat] = [p[k], p[k + 1], p[k + 2], p[k + 3]];
    // La hanche suit le bassin, la cheville est là où on la demande.
    const [dy, dz] = [j.h[1] - PIVOTS[0][1], j.h[2] - PIVOTS[0][2]];
    const [hy, hz] = [by + dy * Math.cos(bascule) - dz * Math.sin(bascule), bz + dy * Math.sin(bascule) + dz * Math.cos(bascule)];
    const [cy, cz] = [j.a[1] + ey - hy, j.a[2] + ez - hz];
    const d = Math.min((j.l1 + j.l2) * 0.999, Math.max(Math.abs(j.l1 - j.l2) + 0.01, Math.hypot(cy, cz)));
    const direction = angleDe(cy, cz);
    const a = Math.acos(Math.min(1, Math.max(-1, (j.l1 ** 2 + d ** 2 - j.l2 ** 2) / (2 * j.l1 * d))));
    const b = Math.acos(Math.min(1, Math.max(-1, (j.l2 ** 2 + d ** 2 - j.l1 ** 2) / (2 * j.l2 * d))));
    // Le genou plie vers l'avant.
    const [t1, t2] = [direction - a - j.a1, direction + b - j.a2];
    const [i1, i2, i3] = j.os;
    angles[i1 * 3] = t1 - bascule;
    angles[i1 * 3 + 2] = Math.atan2(ex, 0.5) - p[N.bassinZ];
    angles[i2 * 3] = t2 - t1;
    angles[i3 * 3] = plat - t2;
    angles[i3 * 3 + 2] = -Math.atan2(ex, 0.5);
  }
  for (let k = 0; k < OS.length; k += 1) {
    const parent = PARENTS[k];
    const pivot = PIVOTS[k];
    q.setFromEuler(euler.set(angles[k * 3], angles[k * 3 + 1], angles[k * 3 + 2]));
    if (parent < 0) p0.set(pivot[0], by, bz);
    else p0.set(pivot[0] - PIVOTS[parent][0], pivot[1] - PIVOTS[parent][1], pivot[2] - PIVOTS[parent][2]);
    local.compose(p0, q, un);
    if (parent < 0) mondes[k].copy(local);
    else mondes[k].multiplyMatrices(mondes[parent], local);
  }
  return mondes;
}

export const nouveauxOs = () => OS.map(() => new Matrix4());

/** Des places des os à ce que lit la carte graphique. */
export function envoyer(mondes, sortie) {
  for (let k = 0; k < OS.length; k += 1) {
    const [x, y, z] = PIVOTS[k];
    const e = retour.makeTranslation(-x, -y, -z).premultiply(mondes[k]).elements;
    sortie[k * 3].set(e[0], e[4], e[8], e[12]);
    sortie[k * 3 + 1].set(e[1], e[5], e[9], e[13]);
    sortie[k * 3 + 2].set(e[2], e[6], e[10], e[14]);
  }
}
