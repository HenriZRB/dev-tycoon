import { BufferAttribute, BufferGeometry, Color, Group, Matrix3, Matrix4, Mesh, Vector3 } from '../lib/three.js';

/**
 * Réduit un objet détaillé (des dizaines de maillages) à un maillage par matière,
 * plus un maillage par hélice. Indispensable pour rester fluide sur téléphone.
 */

const v = new Vector3();
const n = new Matrix3();

function fondre(morceaux) {
  let sommets = 0;
  let indices = 0;
  for (const { geometrie } of morceaux) {
    sommets += geometrie.attributes.position.count;
    indices += geometrie.index.count;
  }
  const positions = new Float32Array(sommets * 3);
  const normales = new Float32Array(sommets * 3);
  const uv = new Float32Array(sommets * 2);
  const couleurs = new Float32Array(sommets * 3);
  const index = sommets > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  let s = 0;
  let k = 0;
  for (const { geometrie, matrice } of morceaux) {
    const p = geometrie.attributes.position;
    const nn = geometrie.attributes.normal;
    const u = geometrie.attributes.uv;
    const c = geometrie.attributes.color;
    n.getNormalMatrix(matrice);
    for (let i = 0; i < p.count; i += 1) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrice).toArray(positions, (s + i) * 3);
      v.fromBufferAttribute(nn, i).applyMatrix3(n).normalize().toArray(normales, (s + i) * 3);
    }
    uv.set(u.array, s * 2);
    couleurs.set(c.array, s * 3);
    const g = geometrie.index.array;
    for (let i = 0; i < g.length; i += 1) index[k + i] = g[i] + s;
    s += p.count;
    k += g.length;
  }
  const sortie = new BufferGeometry();
  sortie.setAttribute('position', new BufferAttribute(positions, 3));
  sortie.setAttribute('normal', new BufferAttribute(normales, 3));
  sortie.setAttribute('uv', new BufferAttribute(uv, 2));
  sortie.setAttribute('color', new BufferAttribute(couleurs, 3));
  sortie.setIndex(new BufferAttribute(index, 1));
  return sortie;
}

const rotors = new Map();

/** « remplacer(matiere) » permet de changer une matière, par exemple éteindre les lumières. */
export function fusionner(groupe, { matierePale, remplacer = (m) => m, ombre = false } = {}) {
  groupe.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(groupe.matrixWorld).invert();
  const lots = new Map();
  const sortie = new Group();
  sortie.userData.rotors = [];
  const visiter = (objet) => {
    if (objet.userData.tourne && matierePale) {
      const cle = objet.children.map((c) => c.geometry?.uuid).join();
      if (!rotors.has(cle)) {
        objet.updateMatrixWorld(true);
        const local = new Matrix4().copy(objet.matrixWorld).invert();
        rotors.set(cle, fondre(objet.children.filter((c) => c.isMesh).map((c) => ({ geometrie: c.geometry, matrice: new Matrix4().multiplyMatrices(local, c.matrixWorld) }))));
      }
      const helice = new Mesh(rotors.get(cle), matierePale);
      new Matrix4().multiplyMatrices(inverse, objet.matrixWorld).decompose(helice.position, helice.quaternion, helice.scale);
      helice.userData.vitesse = objet.userData.vitesse ?? 8;
      sortie.userData.rotors.push(helice);
      sortie.add(helice);
      return;
    }
    if (objet.isMesh) {
      const matiere = remplacer(objet.material);
      if (!lots.has(matiere)) lots.set(matiere, []);
      lots.get(matiere).push({ geometrie: objet.geometry, matrice: new Matrix4().multiplyMatrices(inverse, objet.matrixWorld) });
    }
    objet.children.forEach(visiter);
  };
  visiter(groupe);
  for (const [matiere, morceaux] of lots) {
    const maillage = new Mesh(fondre(morceaux), matiere);
    maillage.userData.jetable = true;
    maillage.castShadow = ombre && !matiere.userData.sansOmbre;
    maillage.receiveShadow = !matiere.userData.sansOmbre;
    sortie.add(maillage);
  }
  return sortie;
}

/** Libère les géométries fabriquées pour cet objet. */
export function jeter(objet) {
  objet?.traverse((o) => { if (o.userData.jetable) o.geometry.dispose(); });
  objet?.removeFromParent();
}

export const teinter = (couleur, force) => new Color(couleur).multiplyScalar(force);
