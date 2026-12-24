import { BufferGeometry, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from '../../../lib/three.js';
import { courbe, mixer, surface } from '../../surfaces.js';

/** Formes de base du marché : fruits tournés, tiges, étoiles de feuilles. */

export const TAU = Math.PI * 2;

/** Matrice d'un petit objet posé là, tourné et mis à l'échelle. */
export const poser = (x, y, z, { rx = 0, ry = 0, rz = 0, k = 1, kx = k, ky = k, kz = k } = {}) => new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(kx, ky, kz));

/** Matrice qui amène l'axe +y d'un objet vers une direction, et le tourne sur lui-même. */
export function dresser(x, y, z, direction, tourne = 0, k = 1) {
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...direction).normalize());
  return new Matrix4().compose(new Vector3(x, y, z), q.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), tourne)), new Vector3(k, k, k));
}

/** Fruit tourné : profil [rayon, hauteur] du dessous au dessus, adouci. « de » saute le dessous, caché dans un cageot. */
export function tourner(profil, { cotes = 32, rangs = 22, de = 0, moduler = () => 1 } = {}) {
  const [rayons, hauteurs] = [0, 1].map((k) => profil.map((p) => p[k]));
  return surface((u, v, s) => {
    const t = mixer(de, 1, v);
    const a = u * TAU;
    const r = Math.max(1e-5, courbe(rayons, t)) * moduler(a, t);
    return s.set(Math.sin(a) * r, courbe(hauteurs, t), Math.cos(a) * r);
  }, cotes, rangs);
}

const geometrie = (positions, normales, uv, indices) => {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
};

/**
 * Tube fin le long d'une ligne brisée : tiges, ficelles, anses. rayon : un nombre, ou un par point.
 * Avec trois ou quatre faces, il coûte bien moins qu'un vrai cylindre. uv.y va de 0 à 1 le long du tube.
 */
export function brin(points, rayon, cotes = 4) {
  const p = points.map((q) => new Vector3(...q));
  const [positions, normales, uv, indices] = [[], [], [], []];
  const sens = new Vector3();
  const cote = new Vector3();
  const autre = new Vector3();
  p.forEach((q, i) => {
    sens.subVectors(p[Math.min(p.length - 1, i + 1)], p[Math.max(0, i - 1)]).normalize();
    // Le même côté d'un point à l'autre : le tube ne se vrille pas.
    if (!i) cote.set(Math.abs(sens.y) > 0.9 ? 1 : 0, Math.abs(sens.y) > 0.9 ? 0 : 1, 0);
    cote.addScaledVector(sens, -cote.dot(sens)).normalize();
    autre.crossVectors(sens, cote);
    const r = Array.isArray(rayon) ? rayon[i] : rayon;
    for (let k = 0; k <= cotes; k += 1) {
      const a = (k / cotes) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const n = [cote.x * c + autre.x * s, cote.y * c + autre.y * s, cote.z * c + autre.z * s];
      positions.push(q.x + n[0] * r, q.y + n[1] * r, q.z + n[2] * r);
      normales.push(...n);
      uv.push(k / cotes, i / (p.length - 1));
      if (i && k) {
        const [b, d] = [i * (cotes + 1) + k, (i - 1) * (cotes + 1) + k];
        indices.push(d - 1, d, b - 1, d, b, b - 1);
      }
    }
  });
  return geometrie(positions, normales, uv, indices);
}

/**
 * Feuille en losange allongé, posée au départ de sa tige : elle part vers +z et retombe de « tombe ».
 * plis : combien de morceaux dans la longueur, deux au moins. creux : la nervure descend au milieu.
 */
export function feuille(long, large, { tombe = 0.3, leve = 0, plis = 3, creux = 0.18, bout = 1.6 } = {}) {
  const [positions, normales, uv, indices] = [[], [], [], []];
  const ligne = (t) => [leve * long * t - tombe * long * t * t, long * t];
  for (let i = 0; i <= plis; i += 1) {
    const t = i / plis;
    const [y, z] = ligne(t);
    const [ya, za] = ligne(Math.max(0, t - 0.01));
    const [yb, zb] = ligne(Math.min(1, t + 0.01));
    const l = Math.hypot(yb - ya, zb - za);
    const [ny, nz] = [(zb - za) / l, -(yb - ya) / l];
    const w = (large / 2) * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94) ** (1 / bout)) * (i === plis ? 0 : 1) + 0.0004;
    for (const c of [-1, 0, 1]) {
      positions.push(c * w, y + Math.abs(c) * w * creux * 2, z);
      const n = [-c * creux * 2, ny, nz];
      const m = Math.hypot(...n);
      normales.push(n[0] / m, n[1] / m, n[2] / m);
      uv.push((c + 1) / 2, t);
    }
    if (i) for (const c of [0, 1]) {
      const [a, b] = [(i - 1) * 3 + c, i * 3 + c];
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return geometrie(positions, normales, uv, indices);
}

/** Couronne de sépales : « n » pointes plates autour d'un centre, qui retombent puis se relèvent au bout. */
export function etoile(n, r, { large = 0.34, creux = 0.25, releve = 0.1 } = {}) {
  const [positions, normales, uv, indices] = [[0, 0, 0], [0, 1, 0], [0.5, 0], []];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    const b = positions.length / 3;
    for (const [da, d, y] of [[-large, 0.45, -creux * 0.45], [large, 0.45, -creux * 0.45], [0, 1, releve - creux]]) {
      positions.push(Math.sin(a + da) * r * d, y * r, Math.cos(a + da) * r * d);
      const m = Math.hypot(creux * 0.6, 1);
      normales.push((Math.sin(a) * creux * 0.6) / m, 1 / m, (Math.cos(a) * creux * 0.6) / m);
      uv.push(0.5, d);
    }
    indices.push(0, b, b + 1, b, b + 2, b + 1);
  }
  return geometrie(positions, normales, uv, indices);
}

/** Plume : une nervure vers +z, qui retombe, bordée de barbes pointues. Fanes, fougères, persil : beaucoup d'effet pour peu de triangles. */
export function plume(long, large, barbes, { tombe = 0.35, leve = 0, tourne = 0 } = {}) {
  const creux = tourne < 0 ? -1.2 : 1.2;
  const [positions, normales, uv, indices] = [[], [], [], []];
  const ou = (t) => [leve * long * t - tombe * long * t * t, long * t];
  const point = (x, t, dy = 0) => {
    const [y, z] = ou(t);
    positions.push(x, y + dy, z);
    const l = Math.hypot(x * creux, 1, 0.25);
    normales.push((x * creux) / l, 1 / l, 0.25 / l);
    uv.push(0.5 + x / large, t);
  };
  for (let i = 0; i < barbes; i += 1) for (const s of [-1, 1]) {
    const t = (i + (s > 0 ? 0.5 : 0)) / barbes;
    const l = (large / 2) * Math.sin(Math.PI * (0.16 + t * 0.8)) ** 0.8;
    const b = positions.length / 3;
    const pas = 0.62 / barbes;
    point(0, t);
    point(0, Math.min(1, t + pas));
    point(s * l, Math.min(1.05, t + pas * 0.5 + l / long * 0.55), l * 0.16 * Math.sin(i * 2.6 + tourne));
    if (s > 0) indices.push(b, b + 1, b + 2);
    else indices.push(b, b + 2, b + 1);
  }
  const b = positions.length / 3;
  point(-large * 0.05, 0.93);
  point(large * 0.05, 0.93);
  point(0, 1.05);
  indices.push(b, b + 2, b + 1);
  return geometrie(positions, normales, uv, indices);
}
