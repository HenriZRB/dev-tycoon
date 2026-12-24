import { CatmullRomCurve3, Vector3 } from '../lib/three.js';
import { biseau } from './pieces/atelier.js';
import { membre } from './surfaces.js';

/** Paquet cadeau posé en y = 0 : papier, ruban croisé et nœud. matieres : celles du papier et du ruban. */
export function paquet(c, l, h, p, papier, ruban, [mat, brillant] = ['peint', 'laque']) {
  const b = 0.004;
  c.forme(mat, biseau(l, h, p, 0.008), 0, h / 2, 0, { teinte: papier });
  const w = Math.min(l, p) * 0.13;
  c.forme(brillant, biseau(w, h + b, p + b, 0.001), 0, h / 2, 0, { teinte: ruban });
  c.forme(brillant, biseau(l + b, h + b, w, 0.001), 0, h / 2, 0, { teinte: ruban });
  for (const s of [-1, 1]) {
    const boucle = new CatmullRomCurve3([[0, 0, 0], [s * 0.55, 0.42, 0.12], [s * 1.0, 0.3, 0], [s * 0.6, 0.06, -0.1], [0, 0, 0]].map(([x, y, z]) => new Vector3(x, y, z).multiplyScalar(w * 2.3)));
    const points = boucle.getPoints(9);
    for (let i = 0; i < 9; i += 1) c.forme(brillant, membre(points[i].toArray(), points[i + 1].toArray(), [w * 0.24, w * 0.24], { cotes: 6, rangs: 1, aplat: 0.45 }), 0, h, 0, { teinte: ruban });
  }
  c.forme(brillant, biseau(w * 0.9, w * 0.6, w * 0.9, w * 0.15), 0, h + w * 0.25, 0, { teinte: ruban });
}
