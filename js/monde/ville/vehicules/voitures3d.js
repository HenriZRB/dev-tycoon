import {
  AdditiveBlending, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Euler, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, Sphere, Vector3,
} from '../../../lib/three.js';
import { AMBIANCE } from '../../matieres.js';
import { morceaux } from '../../pouvoirs/carcasse.js';
import { LAMPADAIRES } from '../carte.js';
import { conducteur } from './conducteur.js';
import { PAS_PLAQUE, PLAQUES, planche } from './imprimes.js';
import { carrosserie, enseigne, MODELES, ombre } from './modeles.js';
import { roue } from './roues.js';

/**
 * Toutes les voitures de la ville. Celles d'un même modèle se dessinent d'un coup, à trois finesses selon la distance.
 * La même matière sert à tout : chaque point sait s'il est peint, chromé ou lumineux.
 */

const PLACES = 20;
/** Autant de morceaux de chaque sorte quand une voiture se défait (voir pouvoirs/). */
const MORCEAUX = 10;
/** Finesse, jusqu'à quelle distance, et pour combien de voitures au plus : les plus proches passent d'abord. */
const FINESSES = [[2, 7, 2], [1, 24, 4], [0, 130, PLACES]];
/** Jusqu'où l'on voit l'ombre d'une voiture et la tache sous sa caisse. */
const [OMBRE, TACHE] = [32, 60];
/** On trie nous-mêmes ce qui se voit. Le quartier entier sert de volume, pour que la passe des ombres n'y passe pas une seconde fois. */
const QUARTIER = new Sphere(new Vector3(-10, 0, 0), 220);
/** Où l'on pose la lanterne d'un taxi, sur le toit. */
const LANTERNE = -0.25;

const [matrice, base, locale] = [new Matrix4(), new Matrix4(), new Matrix4()];
const [point, taille] = [new Vector3(), new Vector3()];
const [tour, angles] = [new Quaternion(), new Euler()];
const poser = (m, x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => m.compose(point.set(x, y, z), tour.setFromEuler(angles.set(rx, ry, rz)), taille.set(sx, sy, sz));

/** Une voiture. cap : vers où regarde l'avant, 0 vers +z. */
class Voiture {
  constructor({ modele, teinte, plaque = 0, x = 0, z = 0, cap = 0, y = -0.12, habit = null }) {
    Object.assign(this, { x, y, z, cap });
    this.visible = true;
    /** Sa place exacte quand elle quitte la route, sens dessus dessous : une matrice, ou null. */
    this.libre = null;
    /** Angle des roues avant (vers la gauche), distance parcourue, et caisse qui plonge ou penche. */
    this.braquage = 0;
    this.distance = 0;
    this.tangage = 0;
    this.roulis = 0;
    /** De 0 à 1 : les roues de droite sur le trottoir. */
    this.devers = 0;
    /** Elle monte (positif) ou descend : tout entière, roues comprises. */
    this.pente = 0;
    /** Feux : 0 éteints, 0,5 feux de jour, 1 phares. frein : 0 ou 1. cligno : 1 à droite, -1 à gauche, 2 des deux côtés. */
    this.feux = 0;
    this.frein = 0;
    this.cligno = 0;
    this.eclat = 0;
    this.loin = 0;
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

  /** Pour que ses paroles s'affichent juste au-dessus du toit (voir auDessus dans commerces3d.js). */
  get taille() {
    return (this.m.serre.toit.haut[1][1] + 0.4) / 1.86;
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
// Sous un lampadaire, une lueur chaude qui tombe d'en haut (négative : voir la matière).
float force = aEtat.w * -0.34 * ( 0.3 + 0.7 * max( 0.0, normal.y ) );
if ( feu > 5.5 ) force = mix( 0.3, 1.5, uNuit );
else if ( feu > 4.5 ) force = step( 0.5, max( aEtat.z * sign( position.z ), aEtat.z - 1.0 ) ) * step( 0.5, fract( uTemps * 1.4 ) ) * 3.2 + 0.06;
else if ( feu > 3.5 ) force = aEtat.y * 3.4 + phares * 0.35 + 0.05;
else if ( feu > 2.5 ) force = phares * 2.1 + aEtat.y * 1.6 + 0.08;
else if ( feu > 1.5 ) force = step( 0.25, aEtat.x ) * mix( 1.1, 2.6, uNuit );
else if ( feu > 0.5 ) force = phares * 5.0;
vMatiere = vec3( aSurface.xy, force );`;

function matiereCaisse() {
  const m = new MeshStandardMaterial({ vertexColors: true, map: planche() });
  m.onBeforeCompile = (programme) => {
    Object.assign(programme.uniforms, { uNuit: AMBIANCE.uNuit, uTemps: AMBIANCE.uTemps, uNeige: AMBIANCE.uNeige });
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', `#include <common>${DECLARER}`)
      .replace('#include <color_vertex>', `#include <color_vertex>${ALLUMER}`)
      // Chaque voiture lit sa propre plaque d'immatriculation.
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nif ( uv.x > 0.01 && uv.x < 0.33 && uv.y > ${(1 - 84 / 512).toFixed(4)} && uv.y < 0.98 ) vMapUv.y -= aTeinte.w * ${PAS_PLAQUE.toFixed(6)};`);
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMatiere; uniform float uNeige;')
      // Un peu de neige reste sur le toit et le capot.
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float neige = uNeige * smoothstep( 0.8, 0.95, inverseTransformDirection( normal, viewMatrix ).y ) * step( vMatiere.z, 0.01 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.83, 0.9 ), neige );
        roughnessFactor = mix( roughnessFactor, 0.78, neige );
        metalnessFactor = mix( metalnessFactor, 0.0, neige );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMatiere.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMatiere.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * ( vMatiere.z < 0.0 ? vec3( 1.0, 0.84, 0.62 ) * -vMatiere.z : vec3( vMatiere.z ) );');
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
    image.data[(j * 128 + i) * 4 + 3] = Math.round(255 * 0.62 * a * a * (3 - 2 * a));
  }
  x.putImageData(image, 0, 0);
  const m = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.userData.sansOmbre = true;
  return m;
}

/** Les phares sur la route : deux lobes qui s'élargissent et se rejoignent. */
function matiereFaisceau() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  const image = x.createImageData(128, 64);
  for (let j = 0; j < 64; j += 1) for (let i = 0; i < 128; i += 1) {
    const [u, v] = [(i + 0.5) / 128, (j + 0.5) / 32 - 1];
    const lobe = (d) => Math.exp(-(((v - d) / (0.2 + u * 0.36)) ** 2));
    const g = Math.min(1, (lobe(-0.3) + lobe(0.3)) * 0.8 * Math.min(1, u * 5) ** 1.5 * (1 - u) ** 1.5 * (1 - v ** 4));
    image.data.set([255 * g, 240 * g, 208 * g, 255], (j * 128 + i) * 4);
  }
  x.putImageData(image, 0, 0);
  const m = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  m.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.fragmentShader = programme.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNuit;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= uNuit * 0.3;');
  };
  m.userData.sansOmbre = true;
  return m;
}

export class Voitures3D {
  constructor(scene) {
    this.scene = scene;
    this.liste = [];
    /** Les mêmes, de la plus proche à la plus lointaine. */
    this.rangees = [];
    this.lots = new Map();
    /** Morceaux détachés, dessinés comme le reste : { cle, matrice, visible, couleur, plaque, feux, frein, cligno, eclat }. */
    this.pieces = [];
    this.mesures = {};
    const caisse = matiereCaisse();
    const glace = new MeshStandardMaterial({ color: '#1b2226', roughness: 0.05, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.4 });
    const silhouette = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: DoubleSide });
    // Un taxi est une berline avec sa lanterne : une forme de moins à dessiner.
    for (const modele of Object.keys(MODELES).filter((nom) => nom !== 'taxi')) {
      for (const [n] of FINESSES) {
        const pieces = carrosserie(modele, n);
        this.#lot(`${modele}-${n}`, pieces.corps, caisse);
        if (pieces.glace) this.#lot(`${modele}-${n}-glace`, pieces.glace, glace, 3);
      }
      for (const [nom, { geometrie, place, demi }] of Object.entries(morceaux(modele))) {
        this.#lot(`${modele}-${nom}`, geometrie, caisse, 0, MORCEAUX);
        this.mesures[`${modele}-${nom}`] = { place, demi };
      }
      const { maille } = this.#lot(`${modele}-ombre`, ombre(modele), silhouette);
      Object.assign(maille, { castShadow: true, receiveShadow: false });
      maille.layers.set(2);
      // Une ombre sans taille, le temps du chargement : la carte graphique prépare son programme dès maintenant.
      Object.assign(maille, { count: 1, visible: true });
    }
    // De loin, les roues font partie de la caisse.
    for (const style of new Set(Object.values(MODELES).map((m) => m.roues.style))) for (const n of [1, 2]) this.#lot(`roue-${style}-${n}`, roue(style, n), caisse, 0, 20);
    this.#lot('conducteur', conducteur(), caisse);
    this.#lot('lanterne', enseigne(LANTERNE), caisse);
    const plan = () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.#lot('tache', plan(), matiereOmbre(), 1);
    this.#lot('faisceau', plan(), matiereFaisceau(), 2);
    this.champ = new Frustum();
    this.vue = new Matrix4();
    this.boule = new Sphere();
  }

  #lot(cle, geometrie, matiere, ordre = 0, places = PLACES) {
    const teinte = new InstancedBufferAttribute(new Float32Array(places * 4), 4);
    const etat = new InstancedBufferAttribute(new Float32Array(places * 4), 4);
    geometrie.setAttribute('aTeinte', teinte);
    geometrie.setAttribute('aEtat', etat);
    const maille = new InstancedMesh(geometrie, matiere, places);
    for (const a of [maille.instanceMatrix, teinte, etat]) a.setUsage(DynamicDrawUsage);
    maille.name = `voitures/${cle}`;
    maille.count = 0;
    maille.visible = false;
    maille.boundingSphere = QUARTIER;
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
    this.rangees.push(v);
    return v;
  }

  #ecrire(cle, m, v, couleur = v.couleur) {
    const lot = this.lots.get(cle);
    if (!lot || lot.n >= lot.places) return;
    const i = lot.n;
    lot.n += 1;
    lot.maille.setMatrixAt(i, m);
    const [t, e] = [lot.teinte.array, lot.etat.array];
    const k = i * 4;
    t[k] = couleur.r;
    t[k + 1] = couleur.g;
    t[k + 2] = couleur.b;
    t[k + 3] = v.plaque;
    e[k] = v.feux;
    e[k + 1] = v.frein;
    e[k + 2] = v.cligno;
    e[k + 3] = v.eclat;
  }

  /** dehors : quelqu'un voit-il la rue ? */
  avancer(camera, { nuit, dehors }) {
    for (const lot of this.lots.values()) lot.n = 0;
    if (dehors) {
      this.#trier(camera, nuit);
      for (const piece of this.pieces) if (piece.visible) this.#ecrire(piece.cle, piece.matrice, piece);
    }
    for (const { maille, teinte, etat, n } of this.lots.values()) {
      maille.count = n;
      maille.visible = n > 0;
      if (!n) continue;
      maille.instanceMatrix.needsUpdate = true;
      teinte.needsUpdate = true;
      etat.needsUpdate = true;
    }
  }

  /** Les plus proches reçoivent les formes les plus fines, sans jamais en dessiner trop. */
  #trier(camera, nuit) {
    const { x, z } = camera.position;
    this.champ.setFromProjectionMatrix(this.vue.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const v of this.rangees) v.loin = Math.hypot(v.x - x, v.z - z);
    this.rangees.sort((a, b) => a.loin - b.loin);
    let k = 0;
    let places = FINESSES[0][2];
    for (const v of this.rangees) {
      if (!v.visible) continue;
      if (v.libre) base.copy(v.libre);
      else poser(base, v.x, v.y, v.z, 0, v.cap - Math.PI / 2, 0);
      if (v.pente) base.multiply(poser(locale, 0, 0, 0, 0, 0, v.pente));
      if (v.devers) base.multiply(poser(locale, 0, 0.06 * v.devers, 0, -0.073 * v.devers, 0, 0));
      const modele = v.modele === 'taxi' ? 'berline' : v.modele;
      // Son ombre peut se voir sans elle.
      if (v.loin < OMBRE) this.#ecrire(`${modele}-ombre`, base, v);
      this.boule.center.set(v.x, v.y + 0.8, v.z);
      this.boule.radius = 2.9;
      if (!this.champ.intersectsSphere(this.boule)) continue;
      while (k < FINESSES.length && (v.loin > FINESSES[k][1] || places < 1)) {
        k += 1;
        places = FINESSES[k]?.[2] ?? 0;
      }
      if (k === FINESSES.length) return;
      places -= 1;
      this.#dessiner(v, modele, FINESSES[k][0], camera, nuit);
    }
  }

  #dessiner(v, modele, n, camera, nuit) {
    const { m } = v;
    const [av, ar] = m.long;
    // La nuit, la lumière des lampadaires glisse sur la voiture.
    v.eclat = 0;
    if (nuit > 0) {
      for (const [lx, lz] of LAMPADAIRES) v.eclat += Math.exp(-((v.x - lx) ** 2 + (v.z - lz) ** 2) / 26);
      v.eclat = Math.min(1, v.eclat) * nuit;
    }
    if (v.loin < TACHE && !v.libre) this.#ecrire('tache', matrice.multiplyMatrices(base, poser(locale, (av - ar) / 2, 0.014, 0, 0, 0, 0, av + ar + 0.7, 1, m.large * 2 + 0.75)), v);
    if (v.feux > 0.75 && nuit > 0.05 && !v.libre) this.#ecrire('faisceau', matrice.multiplyMatrices(base, poser(locale, av + 3.9, 0.03, 0, 0, 0, 0, 7.6, 1, 4.6)), v);
    const { x: essieux, r, voie, large, style } = m.roues;
    if (n) {
      // De quel côté regarde-t-on la voiture ? Les roues de l'autre côté se devinent à peine.
      const visible = Math.sign((camera.position.x - v.x) * Math.cos(v.cap) - (camera.position.z - v.z) * Math.sin(v.cap)) * -1;
      for (const xr of essieux) for (const s of [-1, 1]) {
        const angle = xr > 0 ? v.braquage : 0;
        matrice.multiplyMatrices(base, poser(locale, xr, r, s * voie, 0, angle + (s < 0 ? Math.PI : 0), 0));
        matrice.multiply(poser(locale, 0, 0, 0, 0, 0, (-s * v.distance) / r, r, r, large));
        this.#ecrire(`roue-${style}-${s === visible ? n : 1}`, matrice, v);
      }
    }
    const caisse = v.tangage || v.roulis ? matrice.multiplyMatrices(base, poser(locale, 0, 0, 0, v.roulis, 0, v.tangage)) : matrice.copy(base);
    this.#ecrire(`${modele}-${n}`, caisse, v);
    if (v.modele === 'taxi') this.#ecrire('lanterne', caisse, v);
    if (!n) return;
    this.#ecrire(`${modele}-${n}-glace`, caisse, v);
    if (!v.conduite) return;
    const { avant, plancher } = m.habitacle;
    this.#ecrire('conducteur', matrice.multiply(poser(locale, avant + 0.02, plancher + 0.18, -0.37, 0, 0, 0, 0.86)), v, v.habit);
  }
}
