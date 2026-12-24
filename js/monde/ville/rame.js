import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, DoubleSide, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Vector3,
} from '../../lib/three.js';
import { Constructeur } from '../constructeur.js';
import { AMBIANCE } from '../matieres.js';
import { biseau } from '../pieces/atelier.js';
import { courbe, entre, mixer, surface } from '../surfaces.js';
import { BLANC, dansImage, FLANC, livree, NEZ } from './rame-livree.js';

/**
 * La rame du métro : deux motrices et deux voitures, à la caisse bombée.
 * Repère d'une voiture : z vers l'avant (le nez d'une motrice), y vers le haut à partir du rail. Unités en mètres.
 * Chaque genre se dessine d'un coup : une même matière sert à la peinture, aux vitres et aux feux.
 */

/** Demi-longueur d'une caisse, et distance d'une voiture à la suivante. */
const DEMI = 6.75;
export const PAS = 14.05;
/** Bogies de toute la rame, comptés depuis son milieu. */
export const ESSIEUX = [-1.5, -0.5, 0.5, 1.5].flatMap((rang) => [rang * PAS - 4.5, rang * PAS + 4.5]);
/** Section de la caisse, du bas de caisse au milieu du toit : demi-largeur et hauteur. Puis le nez : sa pointe, et la profondeur de ses angles. */
const LARGE = [0.98, 1.1, 1.17, 1.2, 1.195, 1.165, 1.11, 1.0, 0.78, 0.42, 0];
const HAUT = [0.42, 0.62, 0.95, 1.45, 1.9, 2.35, 2.7, 2.95, 3.14, 3.25, 3.28];
const POINTE = [6.3, 6.5, 6.66, 6.7, 6.6, 6.42, 6.2, 5.95, 5.6, 5.15, 4.5];
const ANGLE = [1.2, 1.32, 1.44, 1.5, 1.5, 1.48, 1.42, 1.35, 1.25, 1.1, 0.8];
/** Carrure du nez vu de dessus : 2 serait rond, 4 presque carré. */
const CARRURE = 3;

const section = (t) => ({ w: Math.max(0, courbe(LARGE, t)), y: courbe(HAUT, t), pointe: courbe(POINTE, t), angle: courbe(ANGLE, t) });
/** Où le flanc peint laisse place au toit. */
const CIEL = (() => {
  let [a, b] = [0, 1];
  for (let i = 0; i < 30; i += 1) {
    const m = (a + b) / 2;
    if (section(m).y < FLANC.haut) a = m;
    else b = m;
  }
  return a;
})();
const RANGS_FLANC = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.57, 0.63, CIEL];
const RANGS_TOIT = [CIEL, 0.75, 0.82, 0.9, 1];

/** Un point du nez. a : de 0 (flanc +x) à PI (flanc -x). */
function pointNez(a, t, s) {
  const { w, y, pointe, angle } = section(t);
  const c = Math.cos(a);
  return s.set(Math.sign(c) * Math.abs(c) ** (2 / CARRURE) * w, y, pointe - angle + angle * Math.max(0, Math.sin(a)) ** (2 / CARRURE));
}

/** Le nez déroulé : distance parcourue, à hauteur de ceinture, pour chaque angle. */
const DEROULE = (() => {
  const n = 240;
  const [p, q] = [new Vector3(), new Vector3()];
  const cumul = [0];
  for (let i = 1; i <= n; i += 1) cumul.push(cumul[i - 1] + pointNez(((i - 1) / n) * Math.PI, 0.3, p).distanceTo(pointNez((i / n) * Math.PI, 0.3, q)));
  return cumul;
})();
/** Angle à la distance s du milieu, en mètres, positive vers +x. */
function angleA(s) {
  const n = DEROULE.length - 1;
  const vise = DEROULE[n] / 2 - s;
  let i = 0;
  while (i < n - 1 && DEROULE[i + 1] < vise) i += 1;
  return ((i + entre(vise, DEROULE[i], DEROULE[i + 1])) / n) * Math.PI;
}

/** Habille une surface d'un dessin de la livrée : image(u, v) donne le point de l'image. */
function habiller(g, image) {
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ...image(uv.getX(i), uv.getY(i)));
  return g;
}
const hauteurImage = (t) => (section(t).y - FLANC.bas) / (FLANC.haut - FLANC.bas);

/** Flancs et toit entre z0 et le début du nez (ou z1). */
function caisse(c, nom, avecNez) {
  const fin = (t) => (avecNez ? section(t).pointe - section(t).angle : DEMI);
  for (const s of [-1, 1]) {
    const cote = (u, t, p) => p.set(s * section(t).w, section(t).y, mixer(-DEMI, fin(t), u));
    const flanc = surface(cote, 2, 0, { ferme: false, rangs: RANGS_FLANC, envers: s > 0 });
    c.forme('livree', habiller(flanc, (u, t) => dansImage(nom, (mixer(-DEMI, fin(t), u) + DEMI) / (DEMI * 2), hauteurImage(t))), 0, 0, 0, { uvMonde: false });
    c.forme('toit', surface(cote, 2, 0, { ferme: false, rangs: RANGS_TOIT, envers: s > 0 }), 0, 0, 0, { teinte: '#a9aeac' });
  }
  if (!avecNez) return;
  const demi = DEROULE.at(-1) / 2;
  const devant = (u, t, p) => pointNez(angleA(mixer(-demi, demi, u)), t, p);
  c.forme('livree', habiller(surface(devant, 18, 0, { ferme: false, rangs: RANGS_FLANC }), (u, t) => dansImage('nez', 0.5 + (mixer(-demi, demi, u)) / NEZ, hauteurImage(t))), 0, 0, 0, { uvMonde: false });
  c.forme('toit', surface(devant, 18, 0, { ferme: false, rangs: RANGS_TOIT }), 0, 0, 0, { teinte: '#a9aeac' });
}

/** Bout plat : la tôle, et la moitié du soufflet qui relie à la voiture suivante. */
function bout(c, s) {
  c.forme('sombre', surface((u, t, p) => p.set((u * 2 - 1) * section(t).w, section(t).y, s * DEMI), 2, 0, { ferme: false, rangs: [0, 0.2, 0.5, 0.7, 0.8, 0.9, 1], envers: s < 0 }), 0, 0, 0, { teinte: '#2f4a4d' });
  c.boite('sombre', 0, 0.62, s * (DEMI + 0.14), 1.72, 2.2, 0.28, { teinte: '#23272a' });
  for (const d of [0.07, 0.2]) c.boite('sombre', 0, 0.56, s * (DEMI + d), 1.84, 2.32, 0.05, { teinte: '#31373a' });
}

function bogie(c, z) {
  for (const s of [-1, 1]) {
    c.forme('sombre', biseau(0.12, 0.2, 2.5, 0.03), s * 0.98, 0.38, z, { teinte: '#3a4043' });
    for (const d of [-0.9, 0.9]) {
      c.cylindre('acier', s * 0.74, 0.31, z + d, 0.37, 0.12, { teinte: '#8a8f92', rz: Math.PI / 2, segments: 16 });
      c.boite('sombre', s * 0.98, 0.24, z + d, 0.2, 0.26, 0.3, { teinte: '#2a2f32' });
    }
    // Le frotteur du troisième rail
    c.boite('sombre', s * 1.12, 0.3, z, 0.22, 0.05, 0.4, { teinte: '#7a5a34' });
  }
}

function voiture(nom) {
  const c = new Constructeur({});
  const motrice = nom === 'motrice';
  caisse(c, nom, motrice);
  bout(c, -1);
  if (!motrice) bout(c, 1);
  bogie(c, -4.5);
  bogie(c, motrice ? 4.2 : 4.5);
  c.boite('sombre', 0, 0.2, 0, 1.9, 0.36, 5, { teinte: '#262b2e' });
  // Climatisation sur le toit
  for (const z of [-3.6, 1.6]) c.forme('toit', biseau(1.2, 0.3, 2.6, 0.09), 0, 3.24, z, { teinte: '#8f9695' });
  // Le numéro de la ligne, de chaque côté
  for (const s of [-1, 1]) c.forme('livree', habiller(new CircleGeometry(0.19, 20), (u, v) => dansImage('numero', u, v)), s * 1.192, 1.0, motrice ? 4.05 : 2.2, { ry: (s * Math.PI) / 2, rx: 0, uvMonde: false });
  if (motrice) {
    const [p, a, b] = [new Vector3(), new Vector3(), new Vector3()];
    const t = 0.21;
    for (const s of [-1, 1]) for (const [d, rayon, matiere, teinte] of [[0.86, 0.13, 'sombre', '#15181a'], [0.86, 0.1, 'phare', '#fff4dc'], [0.6, 0.095, 'sombre', '#15181a'], [0.6, 0.068, 'rouge', '#ff2a1c']]) {
      const angle = angleA(s * d);
      pointNez(angle, t, p);
      const n = pointNez(angle - 0.02, t, a).sub(pointNez(angle + 0.02, t, b)).cross(pointNez(angle, t - 0.02, b).sub(pointNez(angle, t + 0.02, new Vector3()))).normalize();
      if (n.z < 0) n.negate();
      const saillie = matiere === 'sombre' ? 0.012 : 0.02;
      c.forme(matiere, new CircleGeometry(rayon, 18), p.x + n.x * saillie, p.y + n.y * saillie, p.z + n.z * saillie, { ry: Math.asin(n.x), rx: Math.atan2(-n.y, n.z), teinte });
    }
  }
  return c;
}

/** Rugosité, métal, et feu : 1 un phare, 2 un feu rouge. */
const MATIERES = { livree: [0.3, 0.12, 0], toit: [0.55, 0.1, 0], sombre: [0.8, 0.05, 0], acier: [0.42, 0.8, 0], phare: [0.2, 0, 1], rouge: [0.2, 0, 2] };

/** Tout dans un seul maillage : chaque point porte sa couleur et sa matière. */
function fondre(c) {
  const lots = [...c.lots.values()];
  const n = lots.reduce((s, l) => s + l.sommets, 0);
  const [position, normal, uv, color, matiere] = [3, 3, 2, 3, 3].map((k) => new Float32Array(n * k));
  const indices = [];
  let base = 0;
  for (const l of lots) {
    position.set(l.positions, base * 3);
    normal.set(l.normales, base * 3);
    color.set(l.couleurs, base * 3);
    for (let i = 0; i < l.sommets; i += 1) {
      uv.set(l.matiere === 'livree' ? [l.uv[i * 2], l.uv[i * 2 + 1]] : BLANC, (base + i) * 2);
      matiere.set(MATIERES[l.matiere], (base + i) * 3);
    }
    for (const i of l.indices) indices.push(base + i);
    base += l.sommets;
  }
  const g = new BufferGeometry();
  for (const [nom, valeurs, k] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3], ['aMatiere', matiere, 3]]) g.setAttribute(nom, new BufferAttribute(valeurs, k));
  g.setIndex(new BufferAttribute(new Uint16Array(indices), 1));
  return g;
}

/** Vitres sombres le jour, éclairées la nuit. Le nez de tête a ses phares, celui de queue ses feux rouges. */
function matiereRame() {
  const m = new MeshStandardMaterial({ map: livree(), vertexColors: true });
  m.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aMatiere; attribute float aTete; varying vec3 vMatiere;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMatiere = vec3( aMatiere.xy, aMatiere.z > 1.5 ? 0.05 + 3.0 * step( 0.5, - aTete ) : aMatiere.z > 0.5 ? 0.08 + 3.6 * step( 0.5, aTete ) : 0.0 );');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMatiere; uniform float uNuit;')
      .replace('#include <map_fragment>', `vec4 image = texture2D( map, vMapUv );
        float verre = clamp( ( 1.0 - image.a ) * 2.0, 0.0, 1.0 );
        diffuseColor.rgb *= mix( image.rgb, image.rgb * 0.16 + vec3( 0.006, 0.01, 0.013 ), verre );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( vMatiere.x, 0.06, verre );')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMatiere.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += image.rgb * vec3( 1.0, 0.87, 0.68 ) * verre * mix( 0.06, 1.0, uNuit ) + diffuseColor.rgb * vMatiere.z;');
  };
  return m;
}

export class Rame3D {
  /** x, y : le milieu de la voie, sur le dessus du rail. */
  constructor(scene, { x, y }) {
    const matiere = matiereRame();
    const invisible = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: DoubleSide });
    const lot = (geometrie, m, places) => {
      const maille = new InstancedMesh(geometrie, m, places.length);
      // Une voiture tournée d'un demi-tour regarde vers le nord.
      places.forEach(([, tour], i) => maille.instanceMatrix.array.set([tour, 0, 0, 0, 0, 1, 0, 0, 0, 0, tour, 0, x, y, 0, 1], i * 16));
      maille.frustumCulled = false;
      maille.visible = false;
      scene.add(maille);
      return { maille, places };
    };
    const avecTete = (nom) => {
      const g = fondre(voiture(nom));
      g.setAttribute('aTete', new InstancedBufferAttribute(new Float32Array(2), 1));
      return g;
    };
    // [rang dans la rame, du nord au sud, et sens de la caisse]
    this.motrices = lot(avecTete('motrice'), matiere, [[0, -1], [3, 1]]);
    this.lots = [this.motrices, lot(avecTete('voiture'), matiere, [[1, -1], [2, 1]])];
    for (const { maille } of this.lots) maille.receiveShadow = true;
    // Sa silhouette, pour l'ombre qui glisse sur la rue
    this.ombre = lot(new BoxGeometry(2.3, 2.7, DEMI * 2 + 0.4).translate(0, 1.85, 0), invisible, [[0, 1], [1, 1], [2, 1], [3, 1]]);
    this.ombre.maille.castShadow = true;
    this.ombre.maille.layers.set(2);
    this.sens = 0;
  }

  montrer(rame, ombre) {
    for (const { maille } of this.lots) maille.visible = rame;
    this.ombre.maille.visible = ombre;
  }

  /** z : le milieu de la rame. sens : 1 quand elle roule vers le sud, -1 vers le nord. */
  poser(z, sens) {
    for (const { maille, places } of [...this.lots, this.ombre]) {
      places.forEach(([rang], i) => { maille.instanceMatrix.array[i * 16 + 14] = z + (rang - 1.5) * PAS; });
      maille.instanceMatrix.needsUpdate = true;
    }
    if (sens === this.sens) return;
    this.sens = sens;
    const tete = this.motrices.maille.geometry.attributes.aTete;
    tete.array.set([-sens, sens]);
    tete.needsUpdate = true;
  }
}
