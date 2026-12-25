import { BufferGeometry, Color, Float32BufferAttribute } from '../../lib/three.js';

/** De la roche et des cristaux : des formes à facettes, toujours les mêmes d'une partie à l'autre. */

const { cos, floor, hypot, max, PI, sin } = Math;
const sel = (i, j, k) => {
  const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return s - floor(s);
};
const doux = (t) => t * t * (3 - 2 * t);
const mixer = (a, b, t) => a + (b - a) * t;

/** Un relief doux, de 0 à 1, avec une bosse par mètre environ. */
export function bruit(x, y, z) {
  const [i, j, k] = [floor(x), floor(y), floor(z)];
  const [a, b, c] = [doux(x - i), doux(y - j), doux(z - k)];
  const rang = (dy, dz) => mixer(sel(i, j + dy, k + dz), sel(i + 1, j + dy, k + dz), a);
  return mixer(mixer(rang(0, 0), rang(1, 0), b), mixer(rang(0, 1), rang(1, 1), b), c);
}

/** Des triangles à plat, chacun sa teinte : [[a, b, c, Color], …]. */
export function facettes(triangles) {
  const [positions, normales, couleurs] = [[], [], []];
  for (const [a, b, c, t] of triangles) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = hypot(...n) || 1;
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i += 1) {
      normales.push(n[0] / l, n[1] / l, n[2] / l);
      couleurs.push(t.r, t.g, t.b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  return g;
}

/**
 * Une paroi : f(s, t) donne [x, y, z], s et t de 0 à 1, en n × m cases. relief : hauteur des bosses. taille : leur largeur.
 * teintes : du creux à la bosse. envers : on la regarde de l'autre côté. garder(x, y, z) : faux pour y laisser un trou.
 */
export function paroi(f, n, m, { relief = 0.3, taille = 1.8, teintes = ['#554d46', '#91867a'], envers = false, garder = () => true } = {}) {
  const [creux, bosse] = teintes.map((t) => new Color(t));
  const e = 1e-3;
  const grille = [];
  for (let i = 0; i <= n; i += 1) for (let j = 0; j <= m; j += 1) {
    const [s, t] = [i / n, j / m];
    const p = f(s, t);
    const [a, b, c, d] = [f(max(0, s - e), t), f(s + e, t), f(s, max(0, t - e)), f(s, t + e)];
    const [u, v] = [b.map((x, k) => x - a[k]), d.map((x, k) => x - c[k])];
    const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = (hypot(...N) || 1) * (envers ? -1 : 1);
    const h = bruit(p[0] / taille, p[1] / taille, p[2] / taille) * 0.68 + bruit((p[0] * 2.7) / taille, (p[1] * 2.7) / taille, (p[2] * 2.7) / taille) * 0.32;
    grille.push([p.map((x, k) => x + (N[k] / l) * (h - 0.5) * 2 * relief), h]);
  }
  const triangles = [];
  for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) {
    const [a, b, c, d] = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(([x, y]) => grille[x * (m + 1) + y]);
    // La diagonale change de sens d'une case à l'autre : on ne voit pas la grille.
    const paires = (i + j) % 2 ? [[a, b, c], [b, d, c]] : [[a, b, d], [a, d, c]];
    for (const [p, q, r] of paires) {
      const milieu = [0, 1, 2].map((k) => (p[0][k] + q[0][k] + r[0][k]) / 3);
      if (!garder(...milieu)) continue;
      const k = ((p[1] + q[1] + r[1]) / 3 - 0.22) / 0.56 + (sel(i, j, p === a ? 1 : 2) - 0.5) * 0.36;
      const teinte = new Color().lerpColors(creux, bosse, Math.min(1, max(0, k)));
      triangles.push(envers ? [p[0], r[0], q[0], teinte] : [p[0], q[0], r[0], teinte]);
    }
  }
  return facettes(triangles);
}

/** Un cristal debout, pied en (0, 0, 0) : un prisme à six pans et sa pointe. Il s'éclaire lui-même : plus sombre au pied, un ton par facette. */
export function cristal(rayon, haut, teinte, { cotes = 6, pointe = 0.32, graine = 1 } = {}) {
  const base = new Color(teinte);
  const blanc = new Color(1, 1, 1);
  const y1 = haut * (1 - pointe);
  const anneau = (y, r) => Array.from({ length: cotes }, (_, i) => { const a = (i / cotes) * PI * 2 + graine; return [cos(a) * r, y, sin(a) * r]; });
  const [bas, milieu, col] = [anneau(0, rayon * 0.82), anneau(y1 * 0.5, rayon), anneau(y1, rayon * 0.94)];
  const sommet = [rayon * 0.2 * (sel(graine, 1, 2) - 0.5), haut, rayon * 0.2 * (sel(graine, 3, 4) - 0.5)];
  const triangles = [];
  for (let i = 0; i < cotes; i += 1) {
    const j = (i + 1) % cotes;
    const pan = 0.42 + 0.62 * sel(i, graine * 7, 5);
    const ton = (k, clair) => base.clone().multiplyScalar(pan * k).lerp(blanc, clair);
    triangles.push([bas[i], milieu[i], milieu[j], ton(0.5, 0)], [bas[i], milieu[j], bas[j], ton(0.44, 0)]);
    triangles.push([milieu[i], col[i], col[j], ton(0.95, 0.03)], [milieu[i], col[j], milieu[j], ton(0.86, 0.02)]);
    triangles.push([col[i], sommet, col[j], ton(1.35, 0.14)]);
  }
  return facettes(triangles);
}
