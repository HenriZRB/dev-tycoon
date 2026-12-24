import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute } from '../../lib/three.js';
import { biseau } from '../pieces/atelier.js';
import { entre, lisse, mixer } from '../surfaces.js';

/**
 * Maçonnerie : pierres taillées une à une, arches appareillées, murs de briques patinés.
 * Repère d'un mur : x vers la droite quand on le regarde, y vers le haut, z vers celui qui regarde.
 */

/** Une silhouette trop petite pour faire de l'ombre : le mur entier s'en charge. */
export const SANS_OMBRE = new BoxGeometry(0.01, 0.01, 0.01);

/** Ce que « construire » pose ne fait pas d'ombre pièce par pièce. volume : [l, h, p, x, y, z] d'un bloc qui en fait une pour le tout. */
export function sansOmbres(c, construire, ...volumes) {
  const { ombres } = c;
  c.ombres = new Map();
  construire();
  c.ombres = ombres;
  for (const [l, h, p, x, y, z] of volumes) c.forme('mat', SANS_OMBRE, x, y + h / 2, z, { silhouette: new BoxGeometry(l, h, p) });
}

/** Bruit doux, toujours le même, de 0 à 1. */
const tirage = (n) => {
  const s = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return s - Math.floor(s);
};
export function bruit(x) {
  const i = Math.floor(x);
  return mixer(tirage(i), tirage(i + 1), lisse(x - i));
}

/** Teinte d'une pierre parmi d'autres : jamais deux tout à fait pareilles. */
export function nuance(teinte, n, ecart = 0.09) {
  const c = new Color(teinte).multiplyScalar(1 - ecart + tirage(n) * ecart * 2);
  c.b *= 0.97 + tirage(n + 0.5) * 0.06;
  return c;
}

function geometrie(positions, normales, indices, { uv = null, couleurs = null } = {}) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv ?? new Float32Array((positions.length / 3) * 2), 2));
  if (couleurs) g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  return g;
}

/** Ne garde que les facettes dont la normale convient : garder(x, y, z). Rien à dessiner contre un mur. */
export function elaguer(g, garder) {
  const { position, normal, uv } = g.attributes;
  const [positions, normales, uvs, indices, places] = [[], [], [], [], new Map()];
  for (let i = 0; i < g.index.count; i += 3) {
    const k = g.index.getX(i);
    if (!garder(normal.getX(k), normal.getY(k), normal.getZ(k))) continue;
    for (let j = 0; j < 3; j += 1) {
      const n = g.index.getX(i + j);
      if (!places.has(n)) {
        places.set(n, positions.length / 3);
        positions.push(position.getX(n), position.getY(n), position.getZ(n));
        normales.push(normal.getX(n), normal.getY(n), normal.getZ(n));
        uvs.push(uv.getX(n), uv.getY(n));
      }
      indices.push(places.get(n));
    }
  }
  return geometrie(positions, normales, indices, { uv: uvs });
}

/** Bloc d'une assise, vu de face et sur ses flancs. Le dos touche une autre pierre, et le plus souvent le dessus et le dessous aussi. */
export const assise = (l, h, p, b, { dessus = false, dessous = false } = {}) => elaguer(biseau(l, h, p, b), (x, y, z) => z > -0.1 && (dessus || y < 0.99) && (dessous || y > -0.99));

/** Contour rentré de b. Points dans le sens contraire des aiguilles d'une montre. */
function rentrer(contour, b) {
  const n = contour.length;
  const vers = ([x0, y0], [x1, y1]) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    return [(y0 - y1) / l, (x1 - x0) / l];
  };
  return contour.map((p, i) => {
    const [u, v] = [vers(contour[(i + n - 1) % n], p), vers(p, contour[(i + 1) % n])];
    const k = b / (1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
}

/**
 * Pierre taillée, arêtes cassées de b. contour : [x, y] vus de face, dans le sens contraire des aiguilles d'une montre.
 * De la profondeur « fond » au parement « face ». flancs : numéros des côtés qui se voient, tous par défaut.
 */
export function pierre(contour, fond, face, b = 0.014, flancs = null) {
  const [positions, normales, indices] = [[], [], []];
  const facette = (...points) => {
    const [a, q, r] = points;
    const u = q.map((v, k) => v - a[k]);
    const w = r.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n);
    const base = positions.length / 3;
    for (const p of points) {
      positions.push(...p);
      normales.push(n[0] / l, n[1] / l, n[2] / l);
    }
    for (let i = 1; i < points.length - 1; i += 1) indices.push(base, base + i, base + i + 1);
  };
  const devant = rentrer(contour, b);
  facette(...devant.map((p) => [...p, face]));
  contour.forEach((p, i) => {
    const j = (i + 1) % contour.length;
    const q = contour[j];
    facette([...p, face - b], [...q, face - b], [...devant[j], face], [...devant[i], face]);
    if (!flancs || flancs.includes(i)) facette([...p, fond], [...q, fond], [...q, face - b], [...p, face - b]);
  });
  return geometrie(positions, normales, indices);
}

export const rectangle = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Demi-ellipse posée en (x, y) : demi-largeur a, montée b. L'angle va de 0, à droite, à PI, à gauche. */
export class Arc {
  constructor({ x = 0, y, a, b = a }) {
    Object.assign(this, { x, y, a, b });
  }

  /** Point de l'arc, écarté de e vers le dehors. */
  point(t, e = 0) {
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const l = Math.hypot(c / this.a, s / this.b);
    return [this.x + c * this.a + ((c / this.a) * e) / l, this.y + s * this.b + ((s / this.b) * e) / l];
  }

  /** Angles qui partagent l'arc en n longueurs égales. Celle du milieu est « clef » fois plus grande. */
  joints(n, clef = 1) {
    const pas = 480;
    const cumul = [0];
    for (let i = 1; i <= pas; i += 1) {
      const [p, q] = [this.point(((i - 1) / pas) * Math.PI), this.point((i / pas) * Math.PI)];
      cumul.push(cumul[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
    }
    const part = cumul[pas] / (n - 1 + clef);
    const sortie = [];
    for (let i = 0, k = 0; i <= n; i += 1) {
      const vise = part * (i + (i > (n - 1) / 2 ? clef - 1 : 0));
      while (k < pas - 1 && cumul[k + 1] < vise) k += 1;
      sortie.push(((k + entre(vise, cumul[k], cumul[k + 1])) / pas) * Math.PI);
    }
    return sortie;
  }

  /** Les points de l'arc, de droite à gauche. */
  trace(n, e = 0) {
    return Array.from({ length: n + 1 }, (_, i) => this.point((i / n) * Math.PI, e));
  }
}

/** Bandeau d'arche tout simple, pour ce qui se voit de loin : la face et le dessous. */
export function bandeau(arc, large, fond, face, n = 10) {
  const [positions, normales, indices] = [[], [], []];
  for (let i = 0; i <= n; i += 1) {
    const t = (i / n) * Math.PI;
    const [[x0, y0], [x1, y1]] = [arc.point(t), arc.point(t, large)];
    positions.push(x0, y0, face, x1, y1, face, x0, y0, face, x0, y0, fond);
    const [nx, ny] = [(x0 - x1) / large, (y0 - y1) / large];
    normales.push(0, 0, 1, 0, 0, 1, nx, ny, 0, nx, ny, 0);
    if (i) for (const [a, b] of [[0, 1], [3, 2]]) {
      const [p, q] = [(i - 1) * 4, i * 4];
      indices.push(p + a, p + b, q + b, p + a, q + b, q + a);
    }
  }
  return geometrie(positions, normales, indices);
}

/** Pose les voussoirs d'une arche, longs et courts en alternance, et sa clef. Du fond au parement, en z. */
export function appareiller(c, arc, { n, court, long, clef, fond, face, teinte, graine = 0, force = 1 }) {
  const t = arc.joints(n, 1.4);
  const milieu = (n - 1) / 2;
  for (let i = 0; i < n; i += 1) {
    const tete = i === milieu;
    const e = tete ? clef : (i + milieu) % 2 ? long : court;
    const bas = tete ? -0.07 : 0;
    const contour = [arc.point(t[i], bas), arc.point(t[i], e), arc.point(t[i + 1], e), arc.point(t[i + 1], bas)];
    c.forme('beton', pierre(contour, fond, face + (tete ? 0.1 : 0), 0.014, e > court ? null : [1, 3]), 0, 0, 0, { teinte: nuance(teinte, graine + i), force, silhouette: SANS_OMBRE });
  }
}

/** Mur de briques par bandes verticales, chaque point avec sa propre teinte : les coulures et l'humidité. */
export class Briquetage {
  /** salir(x, y) : ce qui reste de la couleur, [rouge, vert, bleu] de 0 à 1. */
  constructor(teinte, salir) {
    this.teinte = new Color(teinte);
    this.salir = salir;
    Object.assign(this, { positions: [], normales: [], uv: [], couleurs: [], indices: [] });
  }

  /** De x0 à x1, le bas suit [bas0, bas1], le haut est droit. */
  bande(x0, bas0, x1, bas1, haut, z = 0, rangs = 3) {
    const base = this.positions.length / 3;
    for (let j = 0; j <= rangs; j += 1) for (const [x, bas] of [[x0, bas0], [x1, bas1]]) {
      const y = mixer(bas, haut, j / rangs);
      const [r, v, b] = this.salir(x, y);
      this.positions.push(x, y, z);
      this.normales.push(0, 0, 1);
      this.uv.push(x, y);
      this.couleurs.push(this.teinte.r * r, this.teinte.g * v, this.teinte.b * b);
    }
    for (let j = 0; j < rangs; j += 1) {
      const a = base + j * 2;
      this.indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    return this;
  }

  /** Au-dessus d'une arche : le bas suit l'arc, caché derrière les voussoirs. */
  surArche(arc, haut, { n = 16, e = 0.12, z = 0, rangs = 3 } = {}) {
    const points = arc.trace(n, e).reverse();
    for (let i = 0; i < n; i += 1) this.bande(...points[i], ...points[i + 1], haut, z, rangs);
    return this;
  }

  geometrie() {
    return geometrie(this.positions, this.normales, this.indices, this);
  }
}

/** Lierre qui grimpe le long d'un mur : des tiges qui serpentent, garnies de bouquets de feuilles. */
export function lierre(c, x, haut, graine, large = 1) {
  const [positions, normales, uv, couleurs, indices] = [[], [], [], [], []];
  const teinte = new Color();
  let n = graine;
  const r = () => tirage((n += 1));
  for (let tige = 0; tige < 4; tige += 1) {
    const sommet = haut * (0.5 + r() * 0.5);
    let px = x + (r() - 0.5) * large;
    for (let y = 0.12; y < sommet; y += 0.2 + r() * 0.1) {
      px += (r() - 0.5) * 0.3;
      const t = (0.36 - (0.16 * y) / haut) * (0.8 + r() * 0.5);
      const [penche, tourne, roule] = [(r() - 0.5) * 0.9, (r() - 0.5) * 0.9, r() * 7];
      const [cr, sr] = [Math.cos(roule) * t, Math.sin(roule) * t];
      const base = positions.length / 3;
      teinte.set(['#4b7539', '#3d6632', '#5f8a45', '#6f9650'][Math.floor(r() * 4)]).multiplyScalar(0.75 + r() * 0.4);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [u, v] = [a * cr - b * sr, a * sr + b * cr];
        positions.push(px + u, y + v, 0.2 + u * tourne * 0.5 + v * penche * 0.5);
        normales.push(-tourne * 0.4, 0.35 - penche * 0.3, 0.85);
        uv.push((a + 1) / 2, (b + 1) / 2);
        couleurs.push(teinte.r, teinte.g, teinte.b);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  c.forme('feuillage', geometrie(positions, normales, indices, { uv, couleurs }), 0, 0, 0, { uvMonde: false, couleurs: true });
}
