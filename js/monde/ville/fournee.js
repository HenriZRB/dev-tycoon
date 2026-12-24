import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from '../../lib/three.js';

/** Pâte à modeler de tout ce qui se mange : des formes assemblées en une seule, peintes sommet par sommet. */

const c1 = new Color();
const c2 = new Color();
/** Entre deux couleurs. Le résultat est réutilisé d'un appel à l'autre. */
export const melange = (a, b, t) => c1.set(a).lerp(c2.set(b), Math.min(1, Math.max(0, t)));

/** Petit bruit doux et toujours pareil. */
export const bruit = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 1.7 + y * 2.3 + Math.sin(z * 1.9)) + 0.25 * Math.sin(y * 3.1 - x * 1.3 + z * 2.7 + Math.sin(x * 2.1));

export class Fournee {
  constructor() {
    Object.assign(this, { positions: [], normales: [], couleurs: [], uv: [], indices: [] });
  }

  /** peindre(point, normale, u, v) rend la couleur d'un sommet ; une simple teinte convient aussi. matrice : où poser la forme. */
  ajouter(g, peindre, matrice = null) {
    const base = this.positions.length / 3;
    const { position, normal, uv } = g.attributes;
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      const c = typeof peindre === 'function' ? peindre(p, n, uv?.getX(i) ?? 0, uv?.getY(i) ?? 0) : c1.set(peindre);
      this.couleurs.push(c.r, c.g, c.b);
      if (matrice) {
        p.applyMatrix4(matrice);
        n.transformDirection(matrice);
      }
      this.positions.push(p.x, p.y, p.z);
      this.normales.push(n.x, n.y, n.z);
      // La texture de croûte se pose à plat sur l'objet, à l'échelle du monde.
      this.uv.push((p.x + p.y * 0.7) * 14, (p.z + p.y * 0.7) * 14);
    }
    for (const i of g.index.array) this.indices.push(base + i);
    return this;
  }

  /** Au bout d'un fruit, un triangle sur deux est aplati (deux coins confondus) : inutile de le dessiner. */
  #utiles() {
    const { positions, indices } = this;
    const confondus = (a, b) => [0, 1, 2].every((k) => Math.abs(positions[a * 3 + k] - positions[b * 3 + k]) < 3e-5);
    const utiles = [];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
      if (!confondus(a, b) && !confondus(b, c) && !confondus(c, a)) utiles.push(a, b, c);
    }
    return utiles;
  }

  finir() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normales, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.couleurs, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.#utiles());
    return g;
  }
}

/**
 * Entame une forme : « bouchees » coups de dents du côté -x. Chaque sommet pris dans une bouchée est repoussé
 * au fond du creux, et prend la couleur du dedans.
 */
export function mordre(g, bouchees, { mie, dents }) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const { position, normal, color } = g.attributes;
  const p = new Vector3();
  const centre = new Vector3();
  const dedans = new Color(mie);
  const long = max.x - min.x;
  for (let b = 0; b < bouchees; b += 1) {
    // Trois arcs de dents côte à côte par bouchée
    const x = min.x + long * [0.04, 0.27, 0.5, 0.74][b] * (long > 0.4 ? 0.55 : 1);
    for (const dz of [-1, 0, 1]) {
      const r = dents * (dz ? 0.82 : 1);
      const large = Math.min(max.z, dents * 1.1);
      centre.set(x - (dz ? dents * 0.3 : 0), (min.y + max.y) / 2, dz * large * 0.72);
      for (let i = 0; i < position.count; i += 1) {
        p.fromBufferAttribute(position, i);
        const avant = p.x < centre.x + r && Math.abs(p.z - centre.z) < r && Math.abs(p.y - centre.y) < r * 1.6;
        if (!avant) continue;
        // Fond du creux : la surface de la sphère, côté gourmandise. Tout ce qui est plus loin devant y revient.
        const h2 = (p.z - centre.z) ** 2 + ((p.y - centre.y) * 0.55) ** 2;
        if (h2 >= r * r) continue;
        const fond = centre.x + Math.sqrt(r * r - h2);
        if (p.x >= fond) continue;
        position.setX(i, fond);
        normal.setXYZ(i, -0.86, 0.38, -(p.z - centre.z) / r * 0.4);
        const k = 0.9 + 0.2 * bruit(p.y * 900, p.z * 900, i);
        color.setXYZ(i, dedans.r * k, dedans.g * k, dedans.b * k);
      }
    }
    // Ce qui restait devant les dents disparaît avec la bouchée.
    for (let i = 0; i < position.count; i += 1) if (position.getX(i) < x) {
      position.setX(i, x + dents * 0.55);
      normal.setXYZ(i, -1, 0.2, 0);
      color.setXYZ(i, dedans.r, dedans.g, dedans.b);
    }
  }
  return g;
}
