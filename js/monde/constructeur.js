import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, LatheGeometry, Matrix4, Mesh, PlaneGeometry,
  Quaternion, RoundedBoxGeometry, SphereGeometry, Vector2, Vector3,
} from '../lib/three.js';

/**
 * Assemble des formes simples en quelques gros maillages, un par matière et par zone.
 * Chaque sommet porte sa couleur : une seule matière peinte sert à presque tous les objets.
 * Les formes solides alimentent aussi la liste des collisions (boîtes alignées sur les axes).
 */

const blanc = new Color(1, 1, 1);
const matrice = new Matrix4();
const rotation = new Quaternion();
const euler = new Euler();
const echelle = new Vector3(1, 1, 1);
const point = new Vector3();
const normale = new Vector3();
const couleur = new Color();

export class Constructeur {
  constructor(matieres) {
    this.matieres = matieres;
    this.lots = new Map();
    this.collisions = [];
    this.zone = 'monde';
  }

  /** Les formes suivantes vont dans cette zone. */
  dans(zone) {
    this.zone = zone;
    return this;
  }

  #lot(matiere) {
    const cle = `${this.zone}|${matiere}`;
    if (!this.lots.has(cle)) {
      this.lots.set(cle, { zone: this.zone, matiere, positions: [], normales: [], uv: [], couleurs: [], indices: [], sommets: 0 });
    }
    return this.lots.get(cle);
  }

  /** Ajoute une géométrie quelconque. Les UV de texture suivent le monde, en mètres. */
  forme(matiere, geometrie, x, y, z, { rx = 0, ry = 0, rz = 0, teinte, uvMonde = true, uvEchelle = 1, sx = 1, sy = 1, sz = 1 } = {}) {
    const lot = this.#lot(matiere);
    const { position, normal, uv } = geometrie.attributes;
    rotation.setFromEuler(euler.set(rx, ry, rz));
    matrice.compose(point.set(x, y, z), rotation, echelle.set(sx, sy, sz));
    couleur.copy(teinte === undefined ? blanc : new Color(teinte));
    const v = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i);
      const local = { x: v.x * sx, y: v.y * sy, z: v.z * sz };
      normale.fromBufferAttribute(normal, i);
      const ax = Math.abs(normale.x);
      const ay = Math.abs(normale.y);
      const az = Math.abs(normale.z);
      v.applyMatrix4(matrice);
      lot.positions.push(v.x, v.y, v.z);
      if (uvMonde) {
        // Projection selon la face dominante, dans le repère de l'objet décalé vers le monde.
        const px = local.x + x;
        const py = local.y + y;
        const pz = local.z + z;
        if (ay >= ax && ay >= az) lot.uv.push(px * uvEchelle, pz * uvEchelle);
        else if (ax >= az) lot.uv.push(pz * uvEchelle, py * uvEchelle);
        else lot.uv.push(px * uvEchelle, py * uvEchelle);
      } else {
        lot.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      }
      normale.divide(echelle).applyQuaternion(rotation).normalize();
      lot.normales.push(normale.x, normale.y, normale.z);
      lot.couleurs.push(couleur.r, couleur.g, couleur.b);
    }
    const base = lot.sommets;
    if (geometrie.index) for (let i = 0; i < geometrie.index.count; i += 1) lot.indices.push(base + geometrie.index.getX(i));
    else for (let i = 0; i < position.count; i += 1) lot.indices.push(base + i);
    lot.sommets += position.count;
    return this;
  }

  /**
   * Boîte posée sur y, centrée en x et z. l, h, p = largeur (x), hauteur (y), profondeur (z).
   * « arrondi » adoucit les arêtes, « solide » bloque le joueur.
   */
  boite(matiere, x, y, z, l, h, p, options = {}) {
    const { arrondi = 0, solide = true, ry = 0, segments = 2 } = options;
    const rayon = Math.min(arrondi, l / 2.02, h / 2.02, p / 2.02);
    const geometrie = rayon > 0 ? new RoundedBoxGeometry(l, h, p, segments, rayon) : new BoxGeometry(l, h, p);
    this.forme(matiere, geometrie, x, y + h / 2, z, options);
    if (solide) this.mur(x, y, z, l, h, p, ry);
    return this;
  }

  /** Collision seule, sans rien dessiner. */
  mur(x, y, z, l, h, p, ry = 0) {
    const c = Math.abs(Math.cos(ry));
    const s = Math.abs(Math.sin(ry));
    const dx = (l * c + p * s) / 2;
    const dz = (l * s + p * c) / 2;
    this.collisions.push({ x0: x - dx, x1: x + dx, y0: y, y1: y + h, z0: z - dz, z1: z + dz });
    return this;
  }

  cylindre(matiere, x, y, z, rayon, h, options = {}) {
    const { haut = rayon, segments = 20, solide = true } = options;
    this.forme(matiere, new CylinderGeometry(haut, rayon, h, segments), x, y + h / 2, z, options);
    if (solide) this.mur(x, y, z, Math.max(rayon, haut) * 1.8, h, Math.max(rayon, haut) * 1.8);
    return this;
  }

  sphere(matiere, x, y, z, rayon, options = {}) {
    const { segments = 16 } = options;
    this.forme(matiere, new SphereGeometry(rayon, segments, Math.round(segments * 0.7)), x, y, z, options);
    return this;
  }

  /** Forme tournée au tour à partir d'un profil [rayon, hauteur]. */
  tour(matiere, x, y, z, profil, options = {}) {
    const { segments = 20 } = options;
    this.forme(matiere, new LatheGeometry(profil.map(([r, h]) => new Vector2(r, h)), segments), x, y, z, options);
    return this;
  }

  /** Panneau plat, face vers +z avant rotation. */
  panneau(matiere, x, y, z, l, h, options = {}) {
    this.forme(matiere, new PlaneGeometry(l, h), x, y, z, options);
    return this;
  }

  /**
   * Mur droit percé d'ouvertures. « axe » : 'x' si le mur s'étend selon x, 'z' sinon.
   * ouvertures : [{ de, a, bas, haut }] le long de l'axe, hauteurs relatives au pied du mur.
   */
  murPerce(matiere, axe, debut, fin, fixe, y, h, epaisseur, ouvertures = [], options = {}) {
    const morceau = (de, a, bas, haut) => {
      if (a - de < 0.001 || haut - bas < 0.001) return;
      const milieu = (de + a) / 2;
      if (axe === 'x') this.boite(matiere, milieu, y + bas, fixe, a - de, haut - bas, epaisseur, options);
      else this.boite(matiere, fixe, y + bas, milieu, epaisseur, haut - bas, a - de, options);
    };
    let position = debut;
    for (const o of [...ouvertures].sort((a, b) => a.de - b.de)) {
      morceau(position, o.de, 0, h);
      morceau(o.de, o.a, 0, o.bas);
      morceau(o.de, o.a, o.haut, h);
      position = o.a;
    }
    morceau(position, fin, 0, h);
    return this;
  }

  /** Construit les maillages. Renvoie { zone: [Mesh] }. */
  terminer() {
    const zones = {};
    for (const lot of this.lots.values()) {
      const geometrie = new BufferGeometry();
      geometrie.setAttribute('position', new BufferAttribute(new Float32Array(lot.positions), 3));
      geometrie.setAttribute('normal', new BufferAttribute(new Float32Array(lot.normales), 3));
      geometrie.setAttribute('uv', new BufferAttribute(new Float32Array(lot.uv), 2));
      geometrie.setAttribute('color', new BufferAttribute(new Float32Array(lot.couleurs), 3));
      geometrie.setIndex(lot.sommets > 65535 ? new BufferAttribute(new Uint32Array(lot.indices), 1) : new BufferAttribute(new Uint16Array(lot.indices), 1));
      const matiere = this.matieres[lot.matiere];
      if (!matiere) throw new Error(`Matière inconnue : ${lot.matiere}`);
      const maillage = new Mesh(geometrie, matiere);
      maillage.name = `${lot.zone}/${lot.matiere}`;
      maillage.castShadow = !matiere.transparent && !matiere.userData.sansOmbre;
      maillage.receiveShadow = !matiere.userData.sansOmbre;
      maillage.matrixAutoUpdate = false;
      (zones[lot.zone] ??= []).push(maillage);
    }
    return zones;
  }
}
