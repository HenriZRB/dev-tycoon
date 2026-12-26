/** Jusqu'où va le regard : le premier obstacle du décor sur une ligne, et par quel côté on l'a touché. Rien n'est alloué. */

const TRONCON = 5;
const boites = [];

/** o : départ ; d : direction de longueur 1. sortie : { t, axe, boite } ; axe est 'x', 'y', 'z', ou null si rien n'arrête la ligne avant « portee » mètres. */
export function lancerRayon(collisions, o, d, portee, sortie) {
  Object.assign(sortie, { t: portee, axe: null, boite: null });
  for (let s = 0; s < sortie.t; s += TRONCON) {
    const e = s + TRONCON;
    const [xa, xb, za, zb] = [o.x + d.x * s, o.x + d.x * e, o.z + d.z * s, o.z + d.z * e];
    collisions.relever(Math.min(xa, xb), Math.max(xa, xb), Math.min(za, zb), Math.max(za, zb), boites);
    for (const b of boites) {
      // Les gens ne sont pas des obstacles : rien ne les touche.
      if (b.doux) continue;
      let [t0, t1, axe] = [0, sortie.t, null];
      for (const k of ['x', 'y', 'z']) {
        const [min, max] = [b[`${k}0`], b[`${k}1`]];
        if (Math.abs(d[k]) < 1e-7) {
          if (o[k] < min || o[k] > max) t1 = -1;
          continue;
        }
        const [u, v] = [(min - o[k]) / d[k], (max - o[k]) / d[k]];
        if (Math.min(u, v) > t0) [t0, axe] = [Math.min(u, v), k];
        t1 = Math.min(t1, Math.max(u, v));
      }
      if (t0 < t1 && axe && t0 < sortie.t) Object.assign(sortie, { t: t0, axe, boite: b });
    }
  }
  return sortie;
}
