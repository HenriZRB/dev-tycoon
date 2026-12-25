import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry,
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

/** Matières qui reçoivent la lumière calculée d'avance (voir lumiere.js). */
export const CUITES = new Set(['parquet', 'briques', 'beton', 'betonPoli', 'bitume', 'trottoir', 'enduit', 'bois', 'tissu', 'bardage', 'carton',
  'peint', 'mat', 'plastique', 'laque', 'metal', 'metalSombre', 'feuille', 'feuillage', 'voilage', 'grille', 'carreaux', 'faience', 'osier', 'marbre', 'gourmand', 'paves', 'gazon']);

/** Les arrondis plus petits que ce rayon sont ignorés : une boîte aux arêtes vives a vingt-cinq fois moins de triangles. */
let plusPetitArrondi = 0;
/** Pour un décor qu'on ne regarde pas de tout près : les arrondis de moins de « rayon » mètres restent des angles. */
export function avecAnglesVifs(rayon, construire) {
  plusPetitArrondi = rayon;
  try {
    return construire();
  } finally {
    plusPetitArrondi = 0;
  }
}

/**
 * Découpe les triangles plus longs que la maille : la lumière cuite est rangée
 * dans les sommets, il en faut assez pour dessiner les dégradés.
 */
function decouper(geometrie, maille, sx, sy, sz) {
  const position = Array.from(geometrie.attributes.position.array);
  const normal = Array.from(geometrie.attributes.normal.array);
  const uv = geometrie.attributes.uv ? Array.from(geometrie.attributes.uv.array) : null;
  let index = geometrie.index ? Array.from(geometrie.index.array) : Array.from({ length: position.length / 3 }, (_, i) => i);
  const max = maille * maille;
  const grande = (a, b) => ((position[a * 3] - position[b * 3]) * sx) ** 2 + ((position[a * 3 + 1] - position[b * 3 + 1]) * sy) ** 2 + ((position[a * 3 + 2] - position[b * 3 + 2]) * sz) ** 2 > max;
  let touche = false;
  for (let tour = 0; tour < 10; tour += 1) {
    const milieux = new Map();
    const milieu = (a, b) => {
      const cle = a < b ? a * 4194304 + b : b * 4194304 + a;
      if (!milieux.has(cle)) {
        const i = position.length / 3;
        for (let k = 0; k < 3; k += 1) {
          position.push((position[a * 3 + k] + position[b * 3 + k]) / 2);
          normal.push((normal[a * 3 + k] + normal[b * 3 + k]) / 2);
        }
        if (uv) for (let k = 0; k < 2; k += 1) uv.push((uv[a * 2 + k] + uv[b * 2 + k]) / 2);
        milieux.set(cle, i);
      }
      return milieux.get(cle);
    };
    const suite = [];
    for (let i = 0; i < index.length; i += 3) {
      let [a, b, c] = [index[i], index[i + 1], index[i + 2]];
      let [ab, bc, ca] = [grande(a, b), grande(b, c), grande(c, a)];
      const n = ab + bc + ca;
      if (n === 0) {
        suite.push(a, b, c);
      } else if (n === 3) {
        const [m1, m2, m3] = [milieu(a, b), milieu(b, c), milieu(c, a)];
        suite.push(a, m1, m3, m1, b, m2, m3, m2, c, m1, m2, m3);
      } else {
        // On tourne le triangle pour que « ab » soit toujours à couper, et « ca » jamais seul.
        while (!ab || (n === 2 && !bc)) {
          [a, b, c] = [b, c, a];
          [ab, bc, ca] = [bc, ca, ab];
        }
        const m1 = milieu(a, b);
        if (n === 1) {
          suite.push(a, m1, c, m1, b, c);
        } else {
          const m2 = milieu(b, c);
          suite.push(m1, b, m2, a, m1, m2, a, m2, c);
        }
      }
    }
    if (!milieux.size) break;
    touche = true;
    index = suite;
  }
  if (!touche) return geometrie;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  if (uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

export class Constructeur {
  constructor(matieres) {
    this.matieres = matieres;
    this.lots = new Map();
    // Silhouettes simplifiées, une par zone, qui ne servent qu'à projeter les ombres
    this.ombres = new Map();
    this.collisions = [];
    this.zone = 'monde';
    // Taille maximale des triangles, 0 pour ne rien découper
    this.maille = 0;
    // Repère où poser les formes suivantes, null pour celui du monde
    this.repere = null;
    // Pour la lumière calculée sur place : les boîtes opaques posées dans chaque zone (voir quartiers/eclairage.js). null : on ne les relève pas.
    this.blocs = null;
  }

  /**
   * Tout ce que « construire » pose est tourné d'un angle autour du point (x, z), puis amené là.
   * Pour les collisions, un quart de tour garde des boîtes exactes ; un autre angle les élargit. rx et rz (un cageot penché…) n'y changent rien.
   */
  dansRepere({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }, construire) {
    const avant = this.repere;
    const q = new Quaternion().setFromEuler(new Euler(rx, ry, rz));
    const m = new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(1, 1, 1));
    this.repere = avant ? { m: avant.m.clone().multiply(m), q: avant.q.clone().multiply(q), ry: avant.ry + ry } : { m, q, ry };
    construire(this);
    this.repere = avant;
    return this;
  }

  /** Les formes suivantes vont dans cette zone. */
  dans(zone, maille = this.maille) {
    this.zone = zone;
    this.maille = maille;
    return this;
  }

  #lot(matiere) {
    const cle = `${this.zone}|${matiere}`;
    if (!this.lots.has(cle)) {
      this.lots.set(cle, { zone: this.zone, matiere, positions: [], normales: [], uv: [], couleurs: [], indices: [], sommets: 0 });
    }
    return this.lots.get(cle);
  }

  /** Taille de triangle utile pour un objet : les choses fines n'ont pas besoin d'autant de points. */
  #finesse(l, h, p, matiere) {
    const moyen = [l, h, p].sort((a, b) => b - a)[1];
    // Les tissus sont déjà arrondis : moins de points suffisent.
    const souple = matiere === 'tissu' ? 1.8 : 1;
    return this.maille * souple * (moyen < 0.06 ? 9 : moyen < 0.3 ? 3.5 : 1);
  }

  /** Ajoute la silhouette d'une forme à l'ombre de la zone. Les petits objets n'en projettent pas. */
  #ombre(matiere, geometrie) {
    const m = this.matieres[matiere];
    if (!m || m.transparent || m.userData.sansOmbre || matiere === 'feuillage' || matiere === 'grille') return;
    geometrie.computeBoundingBox();
    const { min, max } = geometrie.boundingBox;
    const cotes = [(max.x - min.x) * echelle.x, (max.y - min.y) * echelle.y, (max.z - min.z) * echelle.z].sort((a, b) => b - a);
    if (cotes[0] < 0.2 || cotes[1] < 0.028) return;
    if (!this.ombres.has(this.zone)) this.ombres.set(this.zone, { positions: [], indices: [] });
    const { positions, indices } = this.ombres.get(this.zone);
    const { position } = geometrie.attributes;
    const base = positions.length / 3;
    const v = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrice);
      positions.push(v.x, v.y, v.z);
    }
    if (geometrie.index) for (let i = 0; i < geometrie.index.count; i += 1) indices.push(base + geometrie.index.getX(i));
    else for (let i = 0; i < position.count; i += 1) indices.push(base + i);
  }

  /** Ajoute une géométrie quelconque. Les UV de texture suivent le monde, en mètres. « silhouette » : forme plus simple pour l'ombre. « coupee » : déjà à la bonne maille. */
  forme(matiere, geometrie, x, y, z, { rx = 0, ry = 0, rz = 0, teinte, force = 1, couleurs = false, uvMonde = true, uvEchelle = 1, sx = 1, sy = 1, sz = 1, silhouette = geometrie, coupee = false } = {}) {
    const lot = this.#lot(matiere);
    rotation.setFromEuler(euler.set(rx, ry, rz));
    matrice.compose(point.set(x, y, z), rotation, echelle.set(sx, sy, sz));
    if (this.repere) matrice.premultiply(this.repere.m);
    this.#ombre(matiere, silhouette);
    if (this.maille > 0 && CUITES.has(matiere) && !couleurs && !coupee) {
      geometrie.computeBoundingBox();
      const { min, max } = geometrie.boundingBox;
      const maille = this.#finesse((max.x - min.x) * sx, (max.y - min.y) * sy, (max.z - min.z) * sz, matiere);
      geometrie = decouper(geometrie, maille, sx, sy, sz);
    }
    const { position, normal, uv } = geometrie.attributes;
    couleur.copy(teinte === undefined ? blanc : new Color(teinte)).multiplyScalar(force);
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
      if (this.repere) normale.applyQuaternion(this.repere.q);
      lot.normales.push(normale.x, normale.y, normale.z);
      // « couleurs » : la géométrie apporte ses propres couleurs de sommet.
      if (couleurs) lot.couleurs.push(geometrie.attributes.color.getX(i), geometrie.attributes.color.getY(i), geometrie.attributes.color.getZ(i));
      else lot.couleurs.push(couleur.r, couleur.g, couleur.b);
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
    const rayon = arrondi < plusPetitArrondi ? 0 : Math.min(arrondi, l / 2.02, h / 2.02, p / 2.02);
    const maille = this.maille > 0 && CUITES.has(matiere) ? this.#finesse(l, h, p, matiere) : Infinity;
    const parts = (d) => Math.max(1, Math.ceil(d / maille - 0.01));
    const geometrie = rayon > 0 ? new RoundedBoxGeometry(l, h, p, segments, rayon) : new BoxGeometry(l, h, p, parts(l), parts(h), parts(p));
    this.forme(matiere, geometrie, x, y + h / 2, z, { ...options, silhouette: new BoxGeometry(l, h, p), coupee: plusPetitArrondi > 0 && rayon <= 0 });
    if (solide) this.mur(x, y, z, l, h, p, ry);
    if (this.blocs) this.#relever(matiere, x, y, z, l, h, p, options);
    return this;
  }

  /** Note une boîte qui fait de l'ombre : opaque, droite, et ni petite ni fine. gros : elle cache une lampe. */
  #relever(matiere, x, y, z, l, h, p, { ry = 0, rx = 0, rz = 0, gros = false, sansOmbre = false }) {
    const m = this.matieres[matiere];
    const [a, b] = [l, h, p].sort((u, v) => v - u);
    if (sansOmbre || !m || m.transparent || m.userData.sansOmbre || a < 0.35 || b < 0.24 || rx || rz) return;
    let q = ry;
    if (this.repere) {
      q += this.repere.ry;
      point.set(x, y, z).applyMatrix4(this.repere.m);
      ({ x, y, z } = point);
    }
    if (Math.abs(Math.sin(2 * q)) > 0.02) return;
    const [dx, dz] = Math.abs(Math.sin(q)) > 0.7 ? [p / 2, l / 2] : [l / 2, p / 2];
    (this.blocs[this.zone] ??= []).push({ x0: x - dx, x1: x + dx, y0: y, y1: y + h, z0: z - dz, z1: z + dz, gros });
  }

  /** Collision seule, sans rien dessiner. */
  mur(x, y, z, l, h, p, ry = 0) {
    if (this.repere) {
      ry += this.repere.ry;
      point.set(x, y, z).applyMatrix4(this.repere.m);
      ({ x, y, z } = point);
    }
    const c = Math.abs(Math.cos(ry));
    const s = Math.abs(Math.sin(ry));
    const dx = (l * c + p * s) / 2;
    const dz = (l * s + p * c) / 2;
    this.collisions.push({ x0: x - dx, x1: x + dx, y0: y, y1: y + h, z0: z - dz, z1: z + dz });
    return this;
  }

  /**
   * En combien de tranches couper d'avance un long cylindre : ses triangles longs et fins se multiplieraient au découpage.
   * Au centre-ville, aucune : sa lumière est cuite pour les formes d'origine.
   */
  tranches(long) {
    return plusPetitArrondi && this.maille ? Math.max(1, Math.ceil(long / this.maille - 0.01)) : 1;
  }

  cylindre(matiere, x, y, z, rayon, h, options = {}) {
    const { haut = rayon, segments = 20, solide = true } = options;
    this.forme(matiere, new CylinderGeometry(haut, rayon, h, segments, this.tranches(h)), x, y + h / 2, z, options);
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

  /** Maillages d'ombre, un par zone : positions seules, sans découpe ni arrondis. */
  terminerOmbres() {
    return [...this.ombres].map(([zone, { positions, indices }]) => {
      const geometrie = new BufferGeometry();
      geometrie.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
      geometrie.setIndex(positions.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(indices), 1) : new BufferAttribute(new Uint16Array(indices), 1));
      const maillage = new Mesh(geometrie, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      maillage.name = `ombre/${zone}`;
      maillage.castShadow = true;
      maillage.matrixAutoUpdate = false;
      return maillage;
    });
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
