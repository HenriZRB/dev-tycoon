import { Matrix4, Quaternion, Euler, Vector3 } from '../../lib/three.js';
import { OS, PARENTS, PIEDS, PIVOTS, rang } from './corps.js';

/**
 * De la pose aux os. Une pose est une petite liste de nombres (hauteur du bassin, place des pieds, courbe du dos…) :
 * passer d'une pose à l'autre revient à glisser d'une liste à l'autre, et les pattes suivent, pieds au sol.
 */

export const PATTES = ['avantG', 'avantD', 'arriereG', 'arriereD'];
const NOMS = [
  // Bassin : hauteur, avance, bascule, roulis. Puis le dos, de l'arrière vers l'avant, et sa courbe de côté.
  'y', 'z', 'bassin', 'roulis', 'ventre', 'torse', 'courbe',
  'couX', 'couY', 'couZ', 'teteX', 'teteY', 'teteZ',
  // Pieds : écart de côté, hauteur, avance par rapport à la place naturelle, bascule
  ...PATTES.flatMap((p) => ['X', 'Y', 'Z', 'P'].map((k) => p + k)),
  // Queue : la pente de chaque morceau (0 : au repos), et vers où elle tourne en tout, à la base et au bout. Le corps n'y change rien.
  'q1', 'q2', 'q3', 'q4', 'q5', 'qCote', 'qBout',
  // Paupières (0 ouvertes, 1 fermées) et oreilles (1 couchées, tournées de côté)
  'paupieres', 'oreilles', 'oreillesCote', 'pattesLibres',
];
export const N = Object.fromEntries(NOMS.map((nom, i) => [nom, i]));
export const TAILLE = NOMS.length;

const DEBOUT_Y = PIVOTS[0][1];
/** Une pose à partir de ce qui change par rapport à « debout ». */
export function pose(valeurs = {}) {
  const p = new Float32Array(TAILLE);
  p[N.y] = DEBOUT_Y;
  for (const [nom, v] of Object.entries(valeurs)) {
    if (nom === 'queue') v.forEach((a, i) => { p[N.q1 + i] = a; });
    else if (Array.isArray(v)) v.forEach((a, i) => { p[N[`${nom}X`] + i] = a; });
    else p[N[nom]] = v;
  }
  return p;
}

const MEMBRES = {
  avantG: ['epauleG', 'avantG', 'patteG', PIEDS.avant], avantD: ['epauleD', 'avantD', 'patteD', PIEDS.avant],
  arriereG: ['cuisseG', 'tibiaG', 'piedG', PIEDS.arriere], arriereD: ['cuisseD', 'tibiaD', 'piedD', PIEDS.arriere],
};
/** Angle, dans le plan du corps, d'un segment allant de a vers b (0 : vers le bas ; positif : vers l'arrière). */
const angleDe = (y, z) => Math.atan2(-z, -y);
const infos = PATTES.map((nom) => {
  const [haut, milieu, bas, pied] = MEMBRES[nom];
  const [h, m, b] = [haut, milieu, bas].map((n) => PIVOTS[rang[n]]);
  const s1 = [m[1] - h[1], m[2] - h[2]];
  const s2 = [b[1] - m[1], b[2] - m[2]];
  return {
    i: PATTES.indexOf(nom), avant: nom.startsWith('avant'),
    os: [rang[haut], rang[milieu], rang[bas]],
    pivot: h, pied, l1: Math.hypot(...s1), l2: Math.hypot(...s2), a1: angleDe(...s1), a2: angleDe(...s2),
    /** Où le pied touche le sol, debout. */
    sol: [b[0] + pied[0], b[1] + pied[1], b[2] + pied[2]],
    // Le coude plie vers l'arrière, le genou vers l'avant.
    sens: nom.startsWith('avant') ? 1 : -1,
  };
});

const angles = new Float32Array(OS.length * 3);
const mondes = OS.map(() => new Matrix4());
const euler = new Euler(0, 0, 0, 'YXZ');
const q = new Quaternion();
const p0 = new Vector3();
const un = new Vector3(1, 1, 1);
const local = new Matrix4();
const retour = new Matrix4();

const tourner = (y, z, a) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];

/** Écrit les os (trois Vector4 par os) pour une pose. */
export function ossature(p, sortie) {
  angles.fill(0);
  const poser = (nom, x, y = 0, z = 0) => { const i = rang[nom] * 3; angles[i] = x; angles[i + 1] = y; angles[i + 2] = z; };
  const c = p[N.courbe];
  poser('bassin', p[N.bassin], 0, p[N.roulis]);
  poser('ventre', p[N.ventre], c * 0.4);
  poser('torse', p[N.torse], c * 0.4);
  poser('cou', p[N.couX], p[N.couY] + c * 0.2, p[N.couZ]);
  poser('tete', p[N.teteX], p[N.teteY], p[N.teteZ]);
  poser('paupieres', -0.95 + p[N.paupieres] * 1.75);
  const [o, cote] = [p[N.oreilles], p[N.oreillesCote]];
  poser('oreilleG', -0.55 * o, 0.7 * o + 0.35 * cote, -0.5 * o);
  poser('oreilleD', -0.55 * o, -0.7 * o + 0.35 * cote, 0.5 * o);

  // Où sont les épaules et les hanches, dans le plan du corps
  const [by, bz] = [p[N.y], PIVOTS[0][2] + p[N.z]];
  const basculeTorse = p[N.bassin] + p[N.ventre] + p[N.torse];
  const suivre = (depuis, vers, y, z, a) => {
    const [dy, dz] = tourner(PIVOTS[vers][1] - PIVOTS[depuis][1], PIVOTS[vers][2] - PIVOTS[depuis][2], a);
    return [y + dy, z + dz];
  };
  const [vy, vz] = suivre(0, 1, by, bz, p[N.bassin]);
  const [ty, tz] = suivre(1, 2, vy, vz, p[N.bassin] + p[N.ventre]);
  for (const m of infos) {
    const k = N.avantGX + m.i * 4;
    const [ox, oy, oz, bascule] = [p[k], p[k + 1], p[k + 2], p[k + 3]];
    const parent = m.avant ? basculeTorse : p[N.bassin];
    const libre = p[N.pattesLibres];
    // L'attache de la patte, puis la cheville demandée
    const [ay, az] = tourner(m.pivot[1] - PIVOTS[m.avant ? 2 : 0][1], m.pivot[2] - PIVOTS[m.avant ? 2 : 0][2], parent);
    const [hy, hz] = m.avant ? [ty + ay, tz + az] : [by + ay, bz + az];
    const [py, pz] = tourner(m.pied[1], m.pied[2], bascule);
    // « Libres » : les pieds suivent le corps (en l'air, couché sur le côté) au lieu de rester au sol.
    let cy = m.sol[1] + oy - py;
    let cz = m.sol[2] + oz - pz;
    if (libre) {
      cy += (by - DEBOUT_Y) * libre;
      cz += p[N.z] * libre;
    }
    let [dy, dz] = [cy - hy, cz - hz];
    const long = Math.hypot(dy, dz);
    const max = (m.l1 + m.l2) * 0.995;
    const min = Math.abs(m.l1 - m.l2) + 0.006;
    const d = Math.min(max, Math.max(min, long));
    const direction = angleDe(dy, dz);
    const a = Math.acos(Math.min(1, Math.max(-1, (m.l1 ** 2 + d ** 2 - m.l2 ** 2) / (2 * m.l1 * d))));
    const b = Math.acos(Math.min(1, Math.max(-1, (m.l2 ** 2 + d ** 2 - m.l1 ** 2) / (2 * m.l2 * d))));
    const total1 = direction + a * m.sens - m.a1;
    const total2 = direction - b * m.sens - m.a2;
    const [i1, i2, i3] = m.os;
    angles[i1 * 3] = total1 - parent;
    angles[i1 * 3 + 2] = Math.atan2(ox, 0.15) + (m.avant ? 0 : 0) - p[N.roulis] * (1 - libre);
    angles[i2 * 3] = total2 - total1;
    angles[i3 * 3] = bascule - total2;
  }

  for (let k = 0; k < OS.length; k += 1) {
    const parent = PARENTS[k];
    const pivot = PIVOTS[k];
    const morceau = k - rang.queue1;
    if (parent < 0) p0.set(pivot[0], by, bz);
    else p0.set(pivot[0] - PIVOTS[parent][0], pivot[1] - PIVOTS[parent][1], pivot[2] - PIVOTS[parent][2]);
    if (morceau >= 0) {
      const t = (morceau + 1) / 5;
      q.setFromEuler(euler.set(p[N.q1 + morceau], p[N.qCote] * t + p[N.qBout] * t * t, 0));
      mondes[k].compose(p0.applyMatrix4(mondes[parent]), q, un);
    } else {
      q.setFromEuler(euler.set(angles[k * 3], angles[k * 3 + 1], angles[k * 3 + 2]));
      local.compose(p0, q, un);
      if (parent < 0) mondes[k].copy(local);
      else mondes[k].multiplyMatrices(mondes[parent], local);
    }
    const e = retour.makeTranslation(-pivot[0], -pivot[1], -pivot[2]).premultiply(mondes[k]).elements;
    sortie[k * 3].set(e[0], e[4], e[8], e[12]);
    sortie[k * 3 + 1].set(e[1], e[5], e[9], e[13]);
    sortie[k * 3 + 2].set(e[2], e[6], e[10], e[14]);
  }
}

/** Place d'un os dans le repère du chat, après ossature(). */
export function placeOs(nom, sortie) {
  return sortie.setFromMatrixPosition(mondes[rang[nom]]);
}
