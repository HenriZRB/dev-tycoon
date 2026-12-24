import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, Euler, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, Quaternion, Sphere, Vector3,
} from '../../../lib/three.js';
import { AMBIANCE } from '../../matieres.js';
import { LAMPADAIRES } from '../../plan.js';
import { conducteur } from './conducteur.js';
import { PAS_PLAQUE, PLAQUES, planche } from './imprimes.js';
import { carrosserie, MODELES } from './modeles.js';
import { roue } from './roues.js';

/**
 * Toutes les voitures de la ville. Celles d'un même modèle se dessinent d'un coup, à trois finesses selon la distance.
 * La même matière sert à tout : chaque point sait s'il est peint, chromé ou lumineux.
 */

const PLACES = 12;
/** Finesse, et jusqu'à quelle distance. */
const PORTEES = [[2, 11], [1, 34], [0, 130]];

const [matrice, base, locale] = [new Matrix4(), new Matrix4(), new Matrix4()];
const [point, taille] = [new Vector3(), new Vector3()];
const [tour, angles] = [new Quaternion(), new Euler()];
const poser = (m, x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => m.compose(point.set(x, y, z), tour.setFromEuler(angles.set(rx, ry, rz)), taille.set(sx, sy, sz));

/** Une voiture. cap : vers où regarde l'avant, 0 vers +z. */
class Voiture {
  constructor({ modele, teinte, plaque = 0, x = 0, z = 0, cap = 0, y = -0.12, habit = null }) {
    Object.assign(this, { x, y, z, cap });
    this.visible = true;
    /** Angle des roues avant, distance parcourue, et caisse qui plonge ou penche. */
    this.braquage = 0;
    this.distance = 0;
    this.tangage = 0;
    this.roulis = 0;
    /** Feux : 0 éteints, 0,5 feux de jour, 1 phares. frein : 0 ou 1. cligno : -1 à gauche, 1 à droite. */
    this.feux = 0;
    this.frein = 0;
    this.cligno = 0;
    this.eclat = 0;
    this.couleur = new Color();
    this.habit = new Color();
    this.habiller({ modele, teinte, plaque, habit });
  }

  /** Change de voiture, par exemple quand elle est sortie du quartier. habit : couleur du conducteur, null s'il n'y a personne. */
  habiller({ modele, teinte, plaque, habit = null }) {
    this.modele = modele;
    this.m = MODELES[modele];
    this.couleur.set(teinte);
    this.plaque = plaque % PLAQUES.length;
    this.conduite = habit !== null;
    if (habit) this.habit.set(habit);
  }
}

const DECLARER = /* glsl */`
attribute vec4 aSurface; attribute vec4 aTeinte; attribute vec4 aEtat;
varying vec3 vMatiere; uniform float uNuit; uniform float uTemps;`;

/** Ce que chaque feu donne, selon l'état de la voiture (voir FEUX dans fondre.js). */
const ALLUMER = /* glsl */`
vColor.rgb *= mix( vec3( 1.0 ), aTeinte.rgb, aSurface.z );
float feu = floor( aSurface.w * 15.9375 + 0.5 );
float phares = step( 0.75, aEtat.x );
float force = aEtat.w * 0.55;
if ( feu > 5.5 ) force = mix( 0.3, 1.5, uNuit );
else if ( feu > 4.5 ) force = step( 0.5, aEtat.z * sign( position.z ) ) * step( 0.5, fract( uTemps * 1.4 ) ) * 3.2 + 0.06;
else if ( feu > 3.5 ) force = aEtat.y * 3.4 + phares * 0.35 + 0.05;
else if ( feu > 2.5 ) force = phares * 2.1 + aEtat.y * 1.6 + 0.08;
else if ( feu > 1.5 ) force = step( 0.25, aEtat.x ) * mix( 1.1, 2.6, uNuit );
else if ( feu > 0.5 ) force = phares * 5.0;
vMatiere = vec3( aSurface.xy, force );`;

function matiereCaisse() {
  const m = new MeshStandardMaterial({ vertexColors: true, map: planche() });
  m.onBeforeCompile = (programme) => {
    Object.assign(programme.uniforms, { uNuit: AMBIANCE.uNuit, uTemps: AMBIANCE.uTemps });
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', `#include <common>${DECLARER}`)
      .replace('#include <color_vertex>', `#include <color_vertex>${ALLUMER}`)
      // Chaque voiture lit sa propre plaque d'immatriculation.
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nif ( uv.x > 0.01 && uv.x < 0.33 && uv.y > ${(1 - 84 / 512).toFixed(4)} && uv.y < 0.98 ) vMapUv.y -= aTeinte.w * ${PAS_PLAQUE.toFixed(6)};`);
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMatiere;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMatiere.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMatiere.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vMatiere.z;');
  };
  return m;
}

/** Tache douce sous la caisse. */
function matiereOmbre() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  const image = x.createImageData(128, 64);
  for (let j = 0; j < 64; j += 1) for (let i = 0; i < 128; i += 1) {
    const [u, v] = [Math.abs((i + 0.5) / 64 - 1), Math.abs((j + 0.5) / 32 - 1)];
    const bord = (t, d) => Math.min(1, Math.max(0, (1 - t) / d));
    const a = bord(u, 0.16) * bord(v, 0.34);
    image.data[(j * 128 + i) * 4 + 3] = Math.round(255 * 0.78 * a * a * (3 - 2 * a));
  }
  x.putImageData(image, 0, 0);
  const m = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.userData.sansOmbre = true;
  return m;
}

/** Les phares sur la route : deux lobes qui s'élargissent. */
function matiereFaisceau() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  const image = x.createImageData(128, 64);
  for (let j = 0; j < 64; j += 1) for (let i = 0; i < 128; i += 1) {
    const [u, v] = [(i + 0.5) / 128, (j + 0.5) / 32 - 1];
    const lobe = (d) => Math.exp(-(((v - d * (0.8 + u * 0.5)) / (0.13 + u * 0.36)) ** 2));
    const g = Math.min(1, (lobe(-0.36) + lobe(0.36)) * Math.min(1, u * 9) * (1 - u) ** 1.7 * (1 - Math.abs(v) ** 6));
    image.data.set([255 * g, 246 * g, 224 * g, 255], (j * 128 + i) * 4);
  }
  x.putImageData(image, 0, 0);
  const m = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNuit;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= uNuit * 0.5;');
  };
  m.userData.sansOmbre = true;
  return m;
}

export class Voitures3D {
  constructor(scene) {
    this.scene = scene;
    this.liste = [];
    this.lots = new Map();
    const caisse = matiereCaisse();
    const glace = new MeshStandardMaterial({ color: '#1b2226', roughness: 0.05, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.4 });
    const silhouette = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: DoubleSide });
    for (const modele of Object.keys(MODELES)) {
      for (const [n] of PORTEES) {
        const pieces = carrosserie(modele, n);
        this.#lot(`${modele}-${n}`, pieces.corps, caisse);
        if (pieces.glace) this.#lot(`${modele}-${n}-glace`, pieces.glace, glace, 3);
      }
      const ombre = this.#lot(`${modele}-ombre`, carrosserie(modele, 0).corps, silhouette);
      ombre.maille.castShadow = true;
      ombre.maille.receiveShadow = false;
      ombre.maille.layers.set(2);
    }
    for (const style of new Set(Object.values(MODELES).map((m) => m.roues.style))) for (const [n] of PORTEES) this.#lot(`roue-${style}-${n}`, roue(style, n), caisse, 0, PLACES * 4);
    this.#lot('conducteur', conducteur(), caisse);
    const plan = () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.#lot('tache', plan(), matiereOmbre(), 1, PLACES * 3);
    this.#lot('faisceau', plan(), matiereFaisceau(), 2);
    this.champ = new Frustum();
    this.vue = new Matrix4();
    this.boule = new Sphere();
  }

  #lot(cle, geometrie, matiere, ordre = 0, places = PLACES) {
    const g = geometrie.clone();
    const teinte = new InstancedBufferAttribute(new Float32Array(places * 4), 4);
    const etat = new InstancedBufferAttribute(new Float32Array(places * 4), 4);
    g.setAttribute('aTeinte', teinte);
    g.setAttribute('aEtat', etat);
    const maille = new InstancedMesh(g, matiere, places);
    maille.count = 0;
    maille.visible = false;
    maille.frustumCulled = false;
    maille.receiveShadow = !matiere.transparent;
    maille.renderOrder = ordre;
    this.scene.add(maille);
    const lot = { maille, teinte, etat, n: 0, places };
    this.lots.set(cle, lot);
    return lot;
  }

  ajouter(options) {
    const v = new Voiture(options);
    this.liste.push(v);
    return v;
  }

  #ecrire(cle, m, v, couleur = v.couleur) {
    const lot = this.lots.get(cle);
    if (!lot || lot.n >= lot.places) return;
    const i = lot.n;
    lot.n += 1;
    lot.maille.setMatrixAt(i, m);
    lot.teinte.array.set([couleur.r, couleur.g, couleur.b, v.plaque], i * 4);
    lot.etat.array.set([v.feux, v.frein, v.cligno, v.eclat], i * 4);
  }

  /** dehors : quelqu'un voit-il la rue ? */
  avancer(camera, { nuit, dehors }) {
    this.champ.setFromProjectionMatrix(this.vue.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const lot of this.lots.values()) lot.n = 0;
    if (dehors) for (const v of this.liste) if (v.visible) this.#dessiner(v, camera, nuit);
    for (const { maille, teinte, etat, n } of this.lots.values()) {
      maille.count = n;
      maille.visible = n > 0;
      if (!n) continue;
      maille.instanceMatrix.needsUpdate = true;
      teinte.needsUpdate = true;
      etat.needsUpdate = true;
    }
  }

  #dessiner(v, camera, nuit) {
    const { m, modele } = v;
    const { x: cx, z: cz } = camera.position;
    const d = Math.hypot(v.x - cx, v.z - cz);
    const [av, ar] = m.long;
    const lacet = v.cap - Math.PI / 2;
    poser(base, v.x, v.y, v.z, 0, lacet, 0);
    // Son ombre peut se voir sans elle.
    if (d < 36) this.#ecrire(`${modele}-ombre`, base, v);
    this.boule.center.set(v.x, v.y + 0.8, v.z);
    this.boule.radius = 3.1;
    const portee = PORTEES.find(([, loin]) => d < loin);
    if (!portee || !this.champ.intersectsSphere(this.boule)) return;
    const [n] = portee;
    // La nuit, la lumière des lampadaires glisse sur la voiture.
    v.eclat = 0;
    if (nuit > 0) for (const [lx, lz] of LAMPADAIRES) v.eclat += Math.exp(-((v.x - lx) ** 2 + (v.z - lz) ** 2) / 26);
    v.eclat = Math.min(1, v.eclat) * nuit;
    const caisse = v.tangage || v.roulis ? matrice.multiplyMatrices(base, poser(locale, 0, 0, 0, v.roulis, 0, v.tangage)) : matrice.copy(base);
    this.#ecrire(`${modele}-${n}`, caisse, v);
    if (n) {
      this.#ecrire(`${modele}-${n}-glace`, caisse, v);
      if (v.conduite) {
        const { avant, plancher } = m.habitacle;
        this.#ecrire('conducteur', matrice.multiply(poser(locale, avant + 0.02, plancher + 0.26, -0.37, 0, 0, 0)), v, v.habit);
      }
    }
    const { x: essieux, r, voie, large, style } = m.roues;
    const spin = v.distance / r;
    for (const xr of essieux) for (const s of [-1, 1]) {
      const angle = xr > 0 ? v.braquage : 0;
      matrice.multiplyMatrices(base, poser(locale, xr, r, s * voie, 0, angle + (s < 0 ? Math.PI : 0), 0));
      matrice.multiply(poser(locale, 0, 0, 0, 0, 0, -s * spin, r, r, large));
      this.#ecrire(`roue-${style}-${n}`, matrice, v);
    }
    const milieu = (av - ar) / 2;
    this.#ecrire('tache', matrice.multiplyMatrices(base, poser(locale, milieu, 0.014, 0, 0, 0, 0, av + ar + 0.7, 1, m.large * 2 + 0.75)), v);
    if (v.feux > 0.75 && nuit > 0.05) this.#ecrire('faisceau', matrice.multiplyMatrices(base, poser(locale, av + 3.4, 0.03, 0, 0, 0, 0, 6.6, 1, 4.2)), v);
  }
}

/** Volumes qui arrêtent le joueur autour d'une voiture garée : la caisse, puis la cabine. */
export function volumes({ modele, x, z, cap, y = -0.12 }) {
  const { long: [av, ar], large, serre } = MODELES[modele];
  const [s, c] = [Math.sin(cap), Math.cos(cap)];
  const boite = (x0, x1, w, y1) => {
    const milieu = (x0 + x1) / 2;
    const [dx, dz] = [Math.abs(s) * ((x1 - x0) / 2) + Math.abs(c) * w, Math.abs(c) * ((x1 - x0) / 2) + Math.abs(s) * w];
    const [px, pz] = [x + s * milieu, z + c * milieu];
    return { x0: px - dx, x1: px + dx, y0: y, y1: y + y1, z0: pz - dz, z1: pz + dz };
  };
  const h = MODELES[modele].haut;
  return [boite(-ar, av, large, h[Math.floor(h.length / 2)][1]), boite(serre.arriere, serre.avant - 0.3, large - 0.1, Math.max(...serre.toit.haut.map((q) => q[1])))];
}
