import { CanvasTexture, CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TubeGeometry, Vector3 } from '../../lib/three.js';
import { contour, plaque } from '../pieces/atelier.js';
import { imprimes } from './planche.js';

/** Outils partagés par les décorations. */

export const DEMI = Math.PI / 2;
export const TAU = Math.PI * 2;

/** Suite de nombres toujours la même, de 0 à 1. */
export function hasard(graine) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
}

/** Rectangle aux coins ronds. */
export function arrondi(l, h, r, cx = 0, cy = 0, n = 7) {
  const points = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= n; i += 1) {
      const a = (a0 + i / n) * (Math.PI / 2);
      points.push([cx + sx * (l / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r]);
    }
  }
  return points;
}

/** Partie animée : « animer » reçoit { temps, dt, heure, partie, pres } à chaque image. */
export function vivant(objet, animer) {
  objet.userData.vivant = true;
  objet.userData.animer = animer;
  return objet;
}

/** Arrondit les angles d'une ligne brisée. */
export function adoucir(points, r, ferme = false) {
  const n = points.length;
  const sortie = [];
  points.forEach((p, i) => {
    if (!ferme && (i === 0 || i === n - 1)) {
      sortie.push(p);
      return;
    }
    const avant = points[(i + n - 1) % n];
    const apres = points[(i + 1) % n];
    const vers = (q) => {
      const d = q.map((v, k) => v - p[k]);
      const long = Math.hypot(...d);
      return d.map((v) => (v / long) * Math.min(r, long * 0.45));
    };
    const [a, b] = [vers(avant), vers(apres)];
    for (let k = 0; k <= 5; k += 1) {
      const t = k / 5;
      sortie.push(p.map((v, q) => v + a[q] * (1 - t) ** 2 + b[q] * t ** 2));
    }
  });
  return sortie;
}

/** Tube lumineux le long d'un tracé [x, y], comme un vrai néon souple. */
export function neon(c, trace, teinte, { ferme = false, r = 0.0062, z = 0.031, rond = 0.018, force = 1.7, lisse = false } = {}) {
  const points = (lisse ? trace : adoucir(trace, rond, ferme)).map(([x, y]) => new Vector3(x, y, z));
  const courbe = new CatmullRomCurve3(points, ferme, 'centripetal');
  const long = courbe.getLength();
  c.forme('lumineux', new TubeGeometry(courbe, Math.max(8, Math.round(long / 0.011)), r, 8, ferme), 0, 0, 0, { teinte, force, uvMonde: false });
  // Bouts arrondis, avec leur embout de silicone
  if (!ferme) for (const p of [points[0], points.at(-1)]) c.sphere('lumineux', p.x, p.y, z, r, { teinte, force, segments: 8 });
  return c;
}

export const cercle = (cx, cy, r, n = 24) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * TAU) * r, cy + Math.sin((i / n) * TAU) * r]);

/** Lueur douce, à plat. */
export const lueur = (c, x, y, z, l, h, teinte, force, o = {}) => c.forme('halo', new PlaneGeometry(l, h), x, y, z, { uvMonde: false, teinte, force, ...o });

/** Plaque transparente d'une enseigne, tenue au mur par quatre entretoises. */
export function support(c, l, h, y, points) {
  c.forme('verreClair', plaque(contour(points), 0.005, { biseau: 0.001 }), 0, y, 0.018, { uvMonde: false, teinte: '#dfeaf2' });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) c.rond('metal', sx * (l / 2 - 0.022), y + sy * (h / 2 - 0.022), 0.001, 'z', [[0.0085, 0], [0.0085, 0.022], [0.0075, 0.0255], [0, 0.0255]], '#d5dadd', 18);
}

/** Écran peint : une toile, et le plan qui la montre. */
export function ecran(l, h, px, py, net = false) {
  const toile = document.createElement('canvas');
  toile.width = px;
  toile.height = py;
  const texture = new CanvasTexture(toile);
  texture.colorSpace = SRGBColorSpace;
  if (net) {
    // Gros pixels bien nets
    texture.magFilter = 1003;
    texture.generateMipmaps = false;
    texture.minFilter = 1006;
  }
  const plan = new Mesh(new PlaneGeometry(l, h), new MeshBasicMaterial({ map: texture }));
  plan.userData.ecran = true;
  return { toile, texture, plan };
}

/** Colle une image sur une forme découpée, face vers +z. */
export function decoupe(c, cle, points, x, y, z, o = {}) {
  const g = plaque(contour(points), 0.0006, { biseau: 0 });
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const { position, uv } = g.attributes;
  const r = imprimes().rects.get(cle);
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, r.u0 + ((position.getX(i) - x0) / (x1 - x0)) * (r.u1 - r.u0), r.v0 + ((position.getY(i) - y0) / (y1 - y0)) * (r.v1 - r.v0));
  return c.forme('imprime', g, x, y, z, { uvMonde: false, ...o });
}

export const groupe = (...enfants) => {
  const g = new Group();
  g.add(...enfants);
  return g;
};
