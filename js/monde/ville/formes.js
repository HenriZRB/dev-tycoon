import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Path, Shape, Vector2 } from '../../lib/three.js';

/** Formes de voirie : dalles découpées, bordures et rubans qui suivent un tracé. Les tracés sont des listes [x, z]. */

/** Points d'un arc de cercle autour de (cx, cz). Angles en degrés, 0 vers l'est, 90 vers le nord. */
export function arc(cx, cz, rayon, de, a, n = Math.max(2, Math.ceil(Math.abs(a - de) / 6))) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ((de + ((a - de) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(t) * rayon, cz - Math.sin(t) * rayon];
  });
}

/** Dalle horizontale au contour quelconque, dessus en y = 0, sur « epais » mètres. trous : autres contours à retirer. */
export function dalle(contour, epais = 0.14, trous = []) {
  const versPlan = ([x, z]) => new Vector2(x, -z);
  const forme = new Shape(contour.map(versPlan));
  for (const t of trous) forme.holes.push(new Path(t.map(versPlan)));
  return new ExtrudeGeometry(forme, { depth: epais, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -epais, 0);
}

/**
 * Profil tiré le long d'un tracé. profil : [écart, y], l'écart compté vers la droite du sens de marche.
 * Chaque facette du profil garde son arête. ferme : le tracé se referme.
 */
export function ruban(trace, profil, { ferme = false } = {}) {
  const [positions, normales, uv, indices] = [[], [], [], []];
  const n = trace.length;
  const cotes = trace.map((p, i) => {
    const avant = trace[ferme ? (i + n - 1) % n : Math.max(0, i - 1)];
    const apres = trace[ferme ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const [ax, az] = [p[0] - avant[0], p[1] - avant[1]];
    const [bx, bz] = [apres[0] - p[0], apres[1] - p[1]];
    const [la, lb] = [Math.hypot(ax, az) || 1, Math.hypot(bx, bz) || 1];
    const debut = !ferme && i === 0;
    const fin = !ferme && i === n - 1;
    const u = debut ? [bx / lb, bz / lb] : [ax / la, az / la];
    const v = fin ? u : [bx / lb, bz / lb];
    // Bissectrice, allongée dans les angles pour garder la largeur.
    let [tx, tz] = [u[0] + v[0], u[1] + v[1]];
    const l = Math.hypot(tx, tz) || 1;
    [tx, tz] = [tx / l, tz / l];
    const k = 1 / Math.max(0.35, tx * u[0] + tz * u[1]);
    // La droite du sens de marche, vue de dessus (x à l'est, z au sud).
    return [-tz * k, tx * k];
  });
  const rangs = ferme ? n + 1 : n;
  for (let j = 0; j < profil.length - 1; j += 1) {
    const [[e0, y0], [e1, y1]] = [profil[j], profil[j + 1]];
    const l = Math.hypot(e1 - e0, y1 - y0) || 1;
    const [ne, ny] = [-(y1 - y0) / l, (e1 - e0) / l];
    const base = positions.length / 3;
    let long = 0;
    for (let i = 0; i < rangs; i += 1) {
      const [x, z] = trace[i % n];
      const [cx, cz] = cotes[i % n];
      if (i) long += Math.hypot(x - trace[(i - 1) % n][0], z - trace[(i - 1) % n][1]);
      const c = Math.hypot(cx, cz) || 1;
      for (const [e, y] of [[e0, y0], [e1, y1]]) {
        positions.push(x + cx * e, y, z + cz * e);
        normales.push((cx / c) * ne, ny, (cz / c) * ne);
        uv.push(long, e + y);
      }
    }
    for (let i = 0; i < rangs - 1; i += 1) {
      const a = base + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  // Les faces regardent du côté de leur normale, quel que soit le sens du profil.
  const [a, b, c] = [0, 1, 2].map((i) => [0, 1, 2].map((k) => positions[indices[i] * 3 + k]));
  const [p, q] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
  const nn = [0, 1, 2].map((k) => normales[indices[0] * 3 + k]);
  const s = (p[1] * q[2] - p[2] * q[1]) * nn[0] + (p[2] * q[0] - p[0] * q[2]) * nn[1] + (p[0] * q[1] - p[1] * q[0]) * nn[2];
  if (s < 0) for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  if (s < 0) g.setIndex(indices);
  return g;
}

/** Marche un sol au contour rond ou courbe : des tranches de « pas » mètres, dessus en y. dedans(x, z) dit si le point en fait partie. */
export function solEnTranches(c, [x0, x1], [z0, z1], y, dedans, pas = 0.5, fond = 0.3) {
  for (let x = x0; x < x1 - 1e-6; x += pas) {
    let debut = null;
    const milieu = x + pas / 2;
    for (let z = z0; z <= z1 + 1e-6; z += 0.1) {
      const la = z < z1 && dedans(milieu, z + 0.05);
      if (la && debut === null) debut = z;
      else if (!la && debut !== null) {
        c.mur(milieu, y - fond, (debut + z) / 2, pas + 0.001, fond, z - debut);
        debut = null;
      }
    }
    if (debut !== null) c.mur(milieu, y - fond, (debut + z1) / 2, pas + 0.001, fond, z1 - debut);
  }
}
