import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, Path, PlaneGeometry, Shape, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from '../../lib/three.js';
import { Constructeur } from '../constructeur.js';

/**
 * Outils de modelage des pièces : arêtes cassées, vis, condensateurs, puces, connecteurs, câbles.
 * Unités en mètres. Repère d'une pièce : x à droite, y en haut, z vers le joueur.
 */

export const NOIR = '#17191d';
export const ACIER = '#c4c9ce';
export const OR = '#e2b455';
export const CUIVRE = '#c77b4a';

let matieres = null;
let gravures = null;
let planche = null;
let decalques = null;

/** À appeler avant tout modelage : les matières du monde, la planche des gravures, celle des étiquettes et celle des décalcomanies. */
export function preparerAtelier(m, g, e, d) {
  matieres = m;
  gravures = g;
  planche = e;
  decalques = d;
}

const TAU = Math.PI * 2;

/** Rotation qui amène l'axe +y vers une direction. */
const AXES = {
  y: {}, '-y': { rx: Math.PI }, z: { rx: Math.PI / 2 }, '-z': { rx: -Math.PI / 2 }, x: { rz: -Math.PI / 2 }, '-x': { rz: Math.PI / 2 },
};
const VERS = { y: [0, 1, 0], '-y': [0, -1, 0], z: [0, 0, 1], '-z': [0, 0, -1], x: [1, 0, 0], '-x': [-1, 0, 0] };

/** Boîte aux arêtes cassées : un filet de lumière sur chaque bord, pour 44 triangles. */
export function biseau(l, h, p, b) {
  const [X, Y, Z] = [l / 2, h / 2, p / 2];
  const k = Math.min(b, X * 0.9, Y * 0.9, Z * 0.9);
  const positions = [];
  const normales = [];
  const uv = [];
  const indices = [];
  const face = (points, n) => {
    const d = positions.length / 3;
    const long = Math.hypot(...n);
    for (const q of points) {
      positions.push(...q);
      normales.push(n[0] / long, n[1] / long, n[2] / long);
      uv.push(0, 0);
    }
    // Sens des points corrigé pour que la face regarde dehors.
    const [a, e, f] = points;
    const u = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
    const v = [f[0] - a[0], f[1] - a[1], f[2] - a[2]];
    const s = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    for (let i = 1; i < points.length - 1; i += 1) indices.push(d, d + (s > 0 ? i : i + 1), d + (s > 0 ? i + 1 : i));
  };
  const signes = [-1, 1];
  for (const s of signes) {
    face([[s * X, -Y + k, -Z + k], [s * X, Y - k, -Z + k], [s * X, Y - k, Z - k], [s * X, -Y + k, Z - k]], [s, 0, 0]);
    face([[-X + k, s * Y, -Z + k], [X - k, s * Y, -Z + k], [X - k, s * Y, Z - k], [-X + k, s * Y, Z - k]], [0, s, 0]);
    face([[-X + k, -Y + k, s * Z], [X - k, -Y + k, s * Z], [X - k, Y - k, s * Z], [-X + k, Y - k, s * Z]], [0, 0, s]);
    for (const t of signes) {
      face([[s * X, t * (Y - k), -Z + k], [s * X, t * (Y - k), Z - k], [s * (X - k), t * Y, Z - k], [s * (X - k), t * Y, -Z + k]], [s, t, 0]);
      face([[s * X, -Y + k, t * (Z - k)], [s * X, Y - k, t * (Z - k)], [s * (X - k), Y - k, t * Z], [s * (X - k), -Y + k, t * Z]], [s, 0, t]);
      face([[-X + k, s * Y, t * (Z - k)], [X - k, s * Y, t * (Z - k)], [X - k, s * (Y - k), t * Z], [-X + k, s * (Y - k), t * Z]], [0, s, t]);
      for (const u of signes) face([[s * X, t * (Y - k), u * (Z - k)], [s * (X - k), t * Y, u * (Z - k)], [s * (X - k), t * (Y - k), u * Z]], [s, t, u]);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

/** Les deux grandes faces d'une boîte très mince. */
function feuillet(l, h, p) {
  const axe = [l, h, p].indexOf(Math.min(l, h, p));
  const d = [l / 2, h / 2, p / 2];
  const [u, v] = [(axe + 1) % 3, (axe + 2) % 3];
  const positions = [];
  const normales = [];
  for (const s of [-1, 1]) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const q = [0, 0, 0];
      const n = [0, 0, 0];
      q[axe] = s * d[axe];
      q[u] = a * d[u];
      q[v] = b * d[v];
      n[axe] = s;
      positions.push(...q);
      normales.push(...n);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
  return g;
}

/** Contour fermé à partir d'une liste de points. */
export const contour = (points) => new Shape(points.map(([x, y]) => new Vector2(x, y)));

/** Plaque découpée dans une tôle : contour, trous ronds [x, y, r] ou polygones, bords cassés. */
export function plaque(points, epaisseur, { biseau: b = 0.0006, trous = [], segments = 30 } = {}) {
  const forme = points instanceof Shape ? points : contour(points);
  for (const t of trous) {
    const trou = new Path();
    const [cx, cy, r] = t;
    // Un trou de vis se contente de dix côtés.
    if (typeof cx === 'number' && r < 0.007) for (let i = 0; i < 10; i += 1) trou[i ? 'lineTo' : 'moveTo'](cx + r * Math.cos((-i * TAU) / 10), cy + r * Math.sin((-i * TAU) / 10));
    else if (typeof cx === 'number') trou.absarc(cx, cy, r, 0, TAU, true);
    else t.forEach(([x, y], i) => (i ? trou.lineTo(x, y) : trou.moveTo(x, y)));
    forme.holes.push(trou);
  }
  const g = new ExtrudeGeometry(forme, { depth: Math.max(0.0001, epaisseur - b * 2), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: segments });
  g.translate(0, 0, b);
  return g;
}

/** Rectangle aux coins coupés (droits) de k. */
export const coupe = (l, h, k, cx = 0, cy = 0) => {
  const [x, y] = [l / 2, h / 2];
  return [[-x + k, -y], [x - k, -y], [x, -y + k], [x, y - k], [x - k, y], [-x + k, y], [-x, y - k], [-x, -y + k]].map(([a, b]) => [a + cx, b + cy]);
};

/** Couleur d'arc-en-ciel, pour la vraie lumière RGB des pièces de joueur. */
export const teinteRGB = (t) => new Color().setHSL(((t % 1) + 1) % 1, 0.95, 0.56);

/** Barre lumineuse dont la couleur glisse de « de » à « a » le long d'un axe. */
export function barreRGB(l, h, p, axe, de = 0, a = 1) {
  const n = 20;
  const g = new BoxGeometry(l, h, p, axe === 'x' ? n : 1, axe === 'y' ? n : 1, axe === 'z' ? n : 1);
  const { position } = g.attributes;
  const long = { x: l, y: h, z: p }[axe];
  const lire = { x: 'getX', y: 'getY', z: 'getZ' }[axe];
  const couleurs = [];
  for (let i = 0; i < position.count; i += 1) {
    const c = teinteRGB(de + (a - de) * (position[lire](i) / long + 0.5));
    couleurs.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  return g;
}

/** Anneau lumineux dont la couleur tourne autour du cercle. */
export function anneauRGB(rayon, epais, tours = 1, segments = 42) {
  const g = new TorusGeometry(rayon, epais, 4, segments);
  const { position } = g.attributes;
  const couleurs = [];
  for (let i = 0; i < position.count; i += 1) {
    const c = teinteRGB((Math.atan2(position.getY(i), position.getX(i)) / TAU) * tours);
    couleurs.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  return g;
}

export class Atelier extends Constructeur {
  /** Détails minuscules : rangés à part, on ne les dessine que de près. */
  fin(modeler) {
    const { zone } = this;
    this.dans('fin');
    modeler(this);
    return this.dans(zone);
  }

  /** Imprime une gravure (voir gravures.js), face vers +z avant rotation. taille : { l } ou { h }. */
  imprimer(cle, taille, x, y, z, { neon = false, ...o } = {}) {
    return this.forme(neon ? 'gravureNeon' : 'gravure', gravures.plan(cle, taille), x, y, z, { uvMonde: false, ...o });
  }

  /** Colle une étiquette de la planche commune (voir imprimes-tours.js), face vers +z avant rotation. « neon » : elle éclaire. */
  etiqueter(cle, taille, x, y, z, { neon = false, ...o } = {}) {
    return this.forme(neon ? 'neon' : 'etiquette', planche.plan(cle, taille), x, y, z, { uvMonde: false, ...o });
  }

  /** Pose une décalcomanie (voir cartes/imprimes.js), face vers +z avant rotation. « neon » : elle éclaire. */
  decalquer(cle, taille, x, y, z, { neon = false, ...o } = {}) {
    return this.forme(neon ? 'decalqueNeon' : 'decalque', decalques.plan(cle, taille), x, y, z, { uvMonde: false, ...o });
  }

  /** L'écran vivant de la Ciné 85 (voir cartes/ecran.js), face vers +z avant rotation. taille : { l, h }. */
  afficher({ l, h }, x, y, z, o = {}) {
    return this.forme('ecranCarte', new PlaneGeometry(l, h), x, y, z, { uvMonde: false, ...o });
  }

  /** Bloc posé sur y, arêtes cassées. */
  bloc(matiere, x, y, z, l, h, p, teinte, b = 0.0007, o = {}) {
    return this.forme(matiere, biseau(l, h, p, b), x, y + h / 2, z, { teinte, ...o });
  }

  /** Boîte simple, centrée, sans arrondi : pour les détails minuscules. Une décalcomanie ne garde que ses deux grandes faces. */
  grain(matiere, x, y, z, l, h, p, teinte, o = {}) {
    if (Math.min(l, h, p) <= 0.0004) return this.forme(matiere, feuillet(l, h, p), x, y, z, { teinte, ...o });
    return this.boite(matiere, x, y - h / 2, z, l, h, p, { teinte, solide: false, ...o });
  }

  /** Forme de révolution posée en (x, y, z), axe au choix. profil : [rayon, hauteur]. */
  rond(matiere, x, y, z, axe, profil, teinte, segments = 20, o = {}) {
    return this.forme(matiere, new LatheGeometry(profil.map(([r, h]) => new Vector2(r, h)), segments), x, y, z, { teinte, ...AXES[axe], ...o });
  }

  /** Petit disque plein, face vers l'axe. */
  pastille(matiere, x, y, z, axe, r, e, teinte, segments = 18) {
    return this.rond(matiere, x, y, z, axe, [[0, e], [r * 0.9, e], [r, e * 0.6], [r, 0]].reverse(), teinte, segments);
  }

  /** Tête de vis bombée avec son empreinte cruciforme. */
  vis(x, y, z, axe, r, teinte = '#cdd2d6', { rondelle = false, segments = 14 } = {}) {
    const h = r * 0.62;
    if (rondelle) this.rond('metal', x, y, z, axe, [[r * 1.6, 0], [r * 1.6, r * 0.14], [r * 0.9, r * 0.2]], '#aeb4b9', segments);
    this.rond('metal', x, y, z, axe, [[r, 0], [r, h * 0.45], [r * 0.8, h * 0.88], [r * 0.5, h], [0, h]], teinte, segments);
    const [ax, ay, az] = VERS[axe];
    const d = h * 1.015;
    for (const t of [0.55, 0.55 + Math.PI / 2]) {
      const [cx, cy, cz] = [x + ax * d, y + ay * d, z + az * d];
      const long = r * 1.05;
      const fin = r * 0.24;
      const e = r * 0.05;
      if (ay) this.boite('mat', cx, cy - e / 2, cz, long, e, fin, { teinte: '#101113', solide: false, ry: t });
      else if (az) this.boite('mat', cx, cy - fin / 2, cz, long, fin, e, { teinte: '#101113', solide: false, rz: t });
      else this.boite('mat', cx, cy - fin / 2, cz, e, fin, long, { teinte: '#101113', solide: false, rx: t });
    }
    return this;
  }

  /** Condensateur chimique : manchon serti, dessus en aluminium fendu, repère de polarité. */
  condensateur(x, y, z, axe, r, h, { manchon = '#1b1d21', repere = '#c9a45a' } = {}) {
    this.rond('plastique', x, y, z, axe, [[r, 0], [r, h * 0.14], [r * 0.89, h * 0.18], [r, h * 0.23], [r, h * 0.95], [r * 0.9, h]], manchon, 11);
    const [ax, ay, az] = VERS[axe];
    this.rond('metal', x + ax * h * 0.985, y + ay * h * 0.985, z + az * h * 0.985, axe, [[r * 0.9, h * 0.016], [0, h * 0.016]], '#c3c8cc', 11);
    if (az) {
      this.grain('mat', x, y, z + h * 1.008, r * 1.3, r * 0.07, h * 0.004, '#5b6167');
      this.grain('mat', x, y, z + h * 1.008, r * 0.07, r * 1.3, h * 0.004, '#5b6167');
      this.grain('mat', x + r * 0.56, y, z + h * 1.01, r * 0.42, r * 0.9, h * 0.003, repere);
    }
    return this;
  }

  /** Puce noire avec ses pattes. cotes : 2 ou 4 rangées. Face vers +z. */
  puce(x, y, z, l, h, e, { pattes = 8, cotes = 2, textes = 2, teinte = '#15171a' } = {}) {
    this.bloc('plastique', x, y - h / 2, z + e / 2, l, h, e, teinte, e * 0.22);
    const pas = (h * 0.86) / Math.max(1, pattes - 1);
    for (let i = 0; i < pattes; i += 1) {
      const d = -h * 0.43 + i * pas;
      for (const s of [-1, 1]) this.grain('metal', x + s * (l / 2 + 0.0004), y + d, z + e * 0.22, 0.0011, pas * 0.45, e * 0.4, '#c9ced2');
    }
    if (cotes === 4) {
      const n = Math.max(2, Math.round((pattes * l) / h));
      const q = (l * 0.86) / (n - 1);
      for (let i = 0; i < n; i += 1) for (const s of [-1, 1]) this.grain('metal', x - l * 0.43 + i * q, y + s * (h / 2 + 0.0004), z + e * 0.22, q * 0.45, 0.0011, e * 0.4, '#c9ced2');
    }
    for (let i = 0; i < textes; i += 1) this.grain('mat', x + l * 0.04 * (i % 2), y + h * (0.14 - i * 0.2), z + e + 0.00006, l * (0.62 - i * 0.12), h * 0.055, 0.0001, '#8b9198');
    this.pastille('mat', x - l * 0.36, y + h * 0.36, z + e, 'z', Math.min(l, h) * 0.055, 0.0001, '#6b7178', 8);
    return this;
  }

  /** Composant de surface : corps et deux bouts étamés. */
  cms(x, y, z, l, h, teinte = '#8a6a4a', e = 0.0007) {
    this.grain('mat', x, y, z + e / 2, l * 0.62, h, e, teinte);
    for (const s of [-1, 1]) this.grain('metal', x + s * l * 0.4, y, z + e / 2, l * 0.2, h, e * 1.04, '#cfd3d6');
    return this;
  }

  /** Connecteur à alvéoles carrées, ouverture vers +z. */
  alveoles(x, y, z, colonnes, rangs, pas, profondeur, { teinte = '#121417', fond = '#050506', broche = OR, bord = 0.0009 } = {}) {
    const l = colonnes * pas + bord * 2;
    const h = rangs * pas + bord * 2;
    this.bloc('plastique', x, y - h / 2, z + profondeur / 2, l, h, profondeur, teinte, 0.0005);
    for (let i = 0; i < colonnes; i += 1) {
      for (let j = 0; j < rangs; j += 1) {
        const cx = x + (i - (colonnes - 1) / 2) * pas;
        const cy = y + (j - (rangs - 1) / 2) * pas;
        this.grain('mat', cx, cy, z + profondeur + 0.00006, pas * 0.74, pas * 0.74, 0.0002, fond);
        if (broche) this.grain('metal', cx, cy, z + profondeur + 0.0002, pas * 0.26, pas * 0.26, 0.0003, broche);
      }
    }
    return this;
  }

  /** Câble : tube lisse le long de points, avec la longueur dans la texture. */
  cable(matiere, points, rayon, teinte, { segments = 28, cotes = 8, trame = 0 } = {}) {
    const courbe = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
    const g = new TubeGeometry(courbe, segments, rayon, cotes);
    if (trame) {
      const { uv } = g.attributes;
      const long = courbe.getLength();
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * long) / trame, uv.getY(i) * Math.max(1, Math.round((TAU * rayon) / trame)));
    }
    return this.forme(matiere, g, 0, 0, 0, { teinte, uvMonde: !trame });
  }

  /** Profilé tiré le long d'un axe : « x » avec des points [z, y], « y » avec des points [x, z]. de, a : début et fin. */
  tirer(matiere, axe, points, de, a, teinte, { biseau: b = 0.0006, ...o } = {}) {
    if (axe === 'x') return this.forme(matiere, plaque(points.map(([z, y]) => [-z, y]), a - de, { biseau: b }), de, 0, 0, { ry: Math.PI / 2, teinte, ...o });
    return this.forme(matiere, plaque(points.map(([x, z]) => [x, -z]), a - de, { biseau: b }), 0, de, 0, { rx: -Math.PI / 2, teinte, ...o });
  }

  /** Rangée de lames fines, espacées le long d'un axe. */
  lames(matiere, axe, debut, fin, nombre, [x, y, z], [l, h, p], teinte) {
    for (let i = 0; i < nombre; i += 1) {
      const d = debut + ((fin - debut) * i) / Math.max(1, nombre - 1);
      this.grain(matiere, axe === 'x' ? d : x, axe === 'y' ? d : y, axe === 'z' ? d : z, l, h, p, teinte);
    }
    return this;
  }
}

export const atelier = () => new Atelier(matieres);

export function finir(c) {
  const groupe = new Group();
  for (const [zone, maillages] of Object.entries(c.terminer())) {
    for (const m of maillages) {
      m.userData.fin = zone === 'fin';
      groupe.add(m);
    }
  }
  return groupe;
}

export const libre = (o) => ({ solide: false, ...o });
