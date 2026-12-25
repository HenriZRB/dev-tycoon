import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from '../../../lib/three.js';
import { plaque } from '../atelier.js';

/** Formes à facettes et bulles, pour les coques qui ne sont pas de simples plaques. */

const TAU = Math.PI * 2;

/** Triangles à plat : chaque facette prend la lumière à sa façon. points : [[x, y, z] × 3, …], à la suite. */
function facettes(triangles) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(triangles.flat(2), 3));
  g.computeVertexNormals();
  return g;
}

/** Une forme lisse dont on veut voir les arêtes. */
export function facetter(geometrie) {
  const g = geometrie.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** Cristal debout sur y : un prisme et sa pointe. */
export const cristal = (r, h, pointe = r * 1.5, cotes = 6) => facetter(new LatheGeometry([[r * 0.82, 0], [r, h * 0.12], [r * 0.94, h], [0, h + pointe]].map(([a, b]) => new Vector2(a, b)), cotes));

/** Plaque en pointe de diamant : le milieu d'un contour, dessiné dans le plan xy, monte de « haut » vers +z. « bord » : hauteur du contour. */
export function pyramide(points, haut, { bord = 0.0008, cx = null, cy = null } = {}) {
  const n = points.length;
  const x = cx ?? points.reduce((s, q) => s + q[0], 0) / n;
  const y = cy ?? points.reduce((s, q) => s + q[1], 0) / n;
  const aire = points.reduce((s, [a, b], i) => { const [c, d] = points[(i + 1) % n]; return s + a * d - c * b; }, 0);
  const tour = aire > 0 ? points : [...points].reverse();
  return facettes(tour.flatMap(([a, b], i) => {
    const [c, d] = tour[(i + 1) % n];
    return [[[a, b, bord], [c, d, bord], [x, y, haut]], [[a, b, 0], [c, d, 0], [c, d, bord]], [[a, b, 0], [c, d, bord], [a, b, bord]]];
  }));
}

/** Nappe froissée de l × p dans le plan xy : une grille dont les nœuds montent plus ou moins vers +z. alea : de 0 à 1, toujours le même. */
export function nappe(l, p, nx, ny, haut, alea) {
  const noeuds = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: ny + 1 }, (__, j) => {
    const bord = i === 0 || j === 0 || i === nx || j === ny;
    const [dx, dy] = bord ? [0, 0] : [(alea() - 0.5) * (l / nx) * 0.7, (alea() - 0.5) * (p / ny) * 0.6];
    return [(i / nx - 0.5) * l + dx, (j / ny - 0.5) * p + dy, bord ? 0 : haut * (0.25 + 0.75 * alea())];
  }));
  const triangles = [];
  for (let i = 0; i < nx; i += 1) for (let j = 0; j < ny; j += 1) {
    const [a, b, c, d] = [noeuds[i][j], noeuds[i + 1][j], noeuds[i + 1][j + 1], noeuds[i][j + 1]];
    if ((i + j) % 2) triangles.push([a, b, c], [a, c, d]); else triangles.push([a, b, d], [b, c, d]);
  }
  return facettes(triangles);
}

/** Points d'un arc de cercle, de l'angle a à l'angle b. */
export const arc = (x, y, r, a, b, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });

/** Demi-bulle posée à plat, bombée vers +y. */
export const bulle = (r, points = 12) => new SphereGeometry(r, points, Math.max(3, Math.round(points * 0.4)), 0, TAU, 0, Math.PI / 2);

/** Anneau rond : grand rayon, rayon du tube, points du tour et du tube. Son axe est z. */
export const tore = (R, r, tour = 40, tube = 7) => new TorusGeometry(R, r, tube, tour);

/** Boule à facettes, faite de triangles. finesse 0 : 20 facettes, 1 : 80. */
export const boule = (r, finesse = 1) => new IcosahedronGeometry(r, finesse);

/** Prisme plat à n côtés, face vers +z, en quelques triangles. */
export const jeton = (r, e, n = 6) => plaque(Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r]), e, { biseau: 0 });

/** Peint une forme sommet par sommet : couleur(x, y, z) donne [teinte, force]. À poser avec { couleurs: true }. */
export function peindre(geometrie, couleur) {
  const { position } = geometrie.attributes;
  const c = new Color();
  const couleurs = [];
  for (let i = 0; i < position.count; i += 1) {
    const [teinte, force = 1] = couleur(position.getX(i), position.getY(i), position.getZ(i), i);
    c.set(teinte).multiplyScalar(force);
    couleurs.push(c.r, c.g, c.b);
  }
  geometrie.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  return geometrie;
}

/** Disque troué, visible des deux côtés, dans le plan xy : « rangs » cercles entre les rayons r0 et r1. */
export function galette(r0, r1, tour, rangs) {
  const [positions, normales, indices] = [[], [], []];
  for (const s of [1, -1]) {
    const base = positions.length / 3;
    for (let i = 0; i <= tour; i += 1) for (let j = 0; j <= rangs; j += 1) {
      const [a, r] = [(i / tour) * TAU, r0 + ((r1 - r0) * j) / rangs];
      positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      normales.push(0, 0, s);
    }
    for (let i = 0; i < tour; i += 1) for (let j = 0; j < rangs; j += 1) {
      const a = base + i * (rangs + 1) + j;
      const [b, c, d] = [a + 1, a + rangs + 1, a + rangs + 2];
      if (s > 0) indices.push(a, b, c, b, d, c); else indices.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setIndex(indices);
  return g;
}
