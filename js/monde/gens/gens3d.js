import {
  CanvasTexture, Color, DataTexture, Euler, FloatType, Frustum, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, PlaneGeometry,
  Quaternion, RGBAFormat, Sphere, Vector3,
} from '../../lib/three.js';
import { corps, OPTIONS, OS, PARENTS, PIVOTS, TEINTES } from './corps.js';

/**
 * Les habitants de la ville. Tout le monde est dessiné d'un seul coup : une table donne, pour chaque personne,
 * la position de ses os, ses couleurs et ce qu'elle porte. Le reste se passe dans la carte graphique.
 */

const PLACES = 34;
const COLONNES = 48;
const COULEURS = OS.length * 3;
const MASQUE = COLONNES - 1;
/** Au-delà, on ne dessine plus personne ; plus on est loin, plus la forme est simple. */
const LOIN = 70;
/** Finesse des formes, plus petit détail gardé, jusqu'à quelle distance, et pour combien de personnes au plus. */
const FINESSES = [[0.72, 0, 5, 2], [0.42, 0.03, 11, 4], [0.1, 0.083, LOIN, PLACES]];
/** On trie nous-mêmes ce qui se voit. Ce volume, qui couvre la ville et le port, évite seulement que la passe des ombres dessine tout le monde une seconde fois. */
const QUARTIER = new Sphere(new Vector3(180, 0, 0), 480);

const TRANSFORMER = /* glsl */`
attribute float aOs; attribute float aTeinte; attribute float aOption; uniform highp sampler2D uPoses; uniform int uDepart;
mat4 osDe() {
  int k = int( aOs + 0.5 ) * 3; int l = gl_InstanceID + uDepart;
  return transpose( mat4( texelFetch( uPoses, ivec2( k, l ), 0 ), texelFetch( uPoses, ivec2( k + 1, l ), 0 ), texelFetch( uPoses, ivec2( k + 2, l ), 0 ), vec4( 0.0, 0.0, 0.0, 1.0 ) ) );
}`;

const m = new Matrix4();
const r = new Matrix4();
const t = new Matrix4();
const euler = new Euler();
const q = new Quaternion();
const un = new Vector3(1, 1, 1);
const point = new Vector3();
const couleur = new Color();

/** Angles des os (x, y, z) pour chaque attitude, dans l'ordre de OS. Non cité : 0. */
const ATTITUDES = {
  debout: { brasG: [0.04, 0, 0.07], brasD: [0.04, 0, -0.07], avantG: [-0.16, 0, -0.04], avantD: [-0.16, 0, 0.04] },
  comptoir: { buste: [0.05, 0, 0], brasG: [-0.4, 0, 0.2], brasD: [-0.4, 0, -0.2], avantG: [-1.0, 0, -0.5], avantD: [-1.0, 0, 0.5] },
  tendre: { buste: [0.1, 0.12, 0], brasD: [-0.98, 0, -0.06], avantD: [-0.5, 0, 0.1], brasG: [-0.3, 0, 0.16], avantG: [-1.0, 0, -0.5] },
  saluer: { brasD: [-0.25, 0, -2.35], avantD: [-0.2, 0, -0.35], brasG: [0.04, 0, 0.07], avantG: [-0.2, 0, -0.04] },
  assis: { buste: [0.03, 0, 0], brasG: [-0.34, 0, 0.12], brasD: [-0.34, 0, -0.12], avantG: [-0.78, 0, -0.34], avantD: [-0.78, 0, 0.34], cuisseG: [-1.52, 0.1, 0], cuisseD: [-1.52, -0.1, 0], jambeG: [1.5, 0, 0], jambeD: [1.5, 0, 0] },
  parler: { buste: [0.05, 0, 0], brasG: [-0.42, 0, 0.2], brasD: [-0.55, 0, -0.2], avantG: [-1.15, 0, -0.42], avantD: [-1.25, 0, 0.18] },
  petrir: { buste: [0.22, 0, 0], brasG: [-0.62, 0, 0.12], brasD: [-0.62, 0, -0.12], avantG: [-0.6, 0, -0.32], avantD: [-0.6, 0, 0.32], tete: [0.3, 0, 0] },
  boire: { brasD: [-0.95, 0, -0.1], avantD: [-1.85, 0, 0.5], brasG: [0.04, 0, 0.07], avantG: [-0.16, 0, -0.04], tete: [-0.08, 0, 0] },
  applaudir: { buste: [0.06, 0, 0], brasG: [-0.72, 0, 0.12], brasD: [-0.72, 0, -0.12], avantG: [-1.0, 0, -0.52], avantD: [-1.0, 0, 0.52] },
  /** Le poing levé, l'autre sur la hanche. */
  raler: { buste: [0.05, 0.1, 0], brasG: [0.3, 0, 0.62], avantG: [-0.5, 0, -1.35], brasD: [-2.35, 0, -0.3], avantD: [-0.9, 0, 0.2] },
  /** Penché pour poser un colis par terre. */
  poser: { buste: [0.82, 0, 0], tete: [-0.35, 0, 0], brasG: [-1.25, 0, 0.1], brasD: [-1.25, 0, -0.1], avantG: [-0.35, 0, -0.16], avantD: [-0.35, 0, 0.16], cuisseG: [-1.0, 0.06, 0], cuisseD: [-0.86, -0.06, 0], jambeG: [1.36, 0, 0], jambeD: [1.3, 0, 0] },
  sonner: { buste: [0.05, -0.1, 0], brasG: [-1.18, 0, -0.1], avantG: [-0.42, 0, -0.12], brasD: [0.04, 0, -0.07], avantD: [-0.2, 0, 0.04] },
  /** La bagarre : en garde, le bras qui s'arme, puis la claque qui part. */
  garde: { buste: [0.14, -0.3, 0], tete: [0.05, 0.25, 0], brasG: [-1.0, 0, 0.2], avantG: [-1.7, 0, -0.35], brasD: [-0.72, 0, -0.22], avantD: [-1.95, 0, 0.35], cuisseG: [-0.36, 0, 0.08], jambeG: [0.42, 0, 0], cuisseD: [0.12, 0, -0.1], jambeD: [0.34, 0, 0] },
  armer: { buste: [0.02, -0.85, 0], tete: [0.05, 0.6, 0], brasG: [-1.0, 0, 0.3], avantG: [-1.6, 0, -0.35], brasD: [-0.5, 0, -1.5], avantD: [-0.75, 0, 0.1], cuisseG: [-0.42, 0, 0.08], jambeG: [0.4, 0, 0], cuisseD: [0.2, 0, -0.1], jambeD: [0.42, 0, 0] },
  claquer: { buste: [0.2, 0.8, 0], tete: [0, -0.4, 0], brasG: [-0.35, 0, 0.5], avantG: [-1.1, 0, -0.3], brasD: [-1.52, 0, 0.42], avantD: [-0.2, 0, 0.3], cuisseG: [-0.3, 0, 0.08], jambeG: [0.32, 0, 0], cuisseD: [0.24, 0, -0.1], jambeD: [0.2, 0, 0] },
  accroupi: { buste: [0.62, 0, 0], tete: [-0.3, 0, 0], brasG: [-0.7, 0, 0.2], brasD: [-0.7, 0, -0.2], avantG: [-0.5, 0, -0.2], avantD: [-0.5, 0, 0.2], cuisseG: [-1.3, 0.1, 0], cuisseD: [-1.12, -0.1, 0], jambeG: [1.72, 0, 0], jambeD: [1.62, 0, 0] },
  /** Une main sur la tête : ça tourne un peu. */
  sonne: { buste: [0.12, 0, 0.05], tete: [0.16, 0, 0.12], brasD: [-1.5, 0, -0.62], avantD: [-2.0, 0, 0.75], brasG: [-0.1, 0, 0.28], avantG: [-0.5, 0, -0.1] },
  /** Assis par terre, les jambes devant : il s'avoue vaincu. */
  vaincu: { buste: [-0.1, 0, 0], tete: [0.2, 0, 0], brasG: [0.6, 0, 0.35], brasD: [-0.25, 0, -2.45], avantG: [-0.12, 0, 0], avantD: [-0.3, 0, -0.2], cuisseG: [-1.5, 0.16, 0], cuisseD: [-1.42, -0.16, 0], jambeG: [0.14, 0, 0], jambeD: [0.5, 0, 0] },
  victoire: { buste: [-0.1, 0, 0], tete: [-0.2, 0, 0], brasG: [-0.15, 0, 2.6], brasD: [-0.15, 0, -2.6], avantG: [-0.35, 0, 0.1], avantD: [-0.35, 0, -0.1] },
  /** Il s'enfuit, les bras en l'air. */
  peur: { buste: [-0.08, 0, 0], tete: [-0.05, 0, 0], brasG: [-0.2, 0, 2.5], brasD: [-0.2, 0, -2.5], avantG: [-0.5, 0, 0.1], avantD: [-0.5, 0, -0.1] },
  table: { buste: [0.08, 0, 0], brasG: [-0.6, 0, 0.18], brasD: [-0.6, 0, -0.18], avantG: [-0.95, 0, -0.55], avantD: [-0.95, 0, 0.55], cuisseG: [-1.52, 0.1, 0], cuisseD: [-1.52, -0.1, 0], jambeG: [1.42, 0, 0], jambeD: [1.42, 0, 0] },
};
/** Les bras de qui porte un colis, ou pousse un diable. */
const PORTER = {
  bras: { brasG: [-0.44, 0, 0.1], brasD: [-0.44, 0, -0.1], avantG: [-1.16, 0, -0.18], avantD: [-1.16, 0, 0.18] },
  diable: { brasG: [-0.42, 0, 0.12], brasD: [-0.42, 0, -0.12], avantG: [-0.72, 0, -0.12], avantD: [-0.72, 0, 0.12] },
};
const rangOs = Object.fromEntries(OS.map((nom, i) => [nom, i]));
const attitude = (nom) => {
  const a = new Float32Array(OS.length * 3);
  for (const [os, angles] of Object.entries(ATTITUDES[nom])) a.set(angles, rangOs[os] * 3);
  return a;
};
const POSES = Object.fromEntries(Object.keys(ATTITUDES).map((nom) => [nom, attitude(nom)]));
/** De combien le bassin descend, assis ou accroupi. */
const ASSISE = -0.4;
const BAISSES = { assis: ASSISE, table: ASSISE, poser: -0.22, accroupi: -0.32, vaincu: -0.76, garde: -0.035, armer: -0.04, claquer: -0.03 };

/** Attitudes dont les bras tiennent même en marchant. */
const BRAS = new Set(['garde', 'peur']);

/** Les yeux plissés de colère, ou grands ouverts. */
const REGARDS = { garde: 0.58, armer: 0.5, claquer: 0.5, peur: 1.25, sonne: 0.45, vaincu: 0.7 };

/** Une personne. x, y, z : ses pieds (assise : le sol sous elle). cap : vers où elle regarde, 0 vers +z. */
class Personne {
  constructor({ tenue = [], couleurs = {}, taille = 1 }, graine) {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.cap = 0;
    this.taille = taille;
    this.visible = true;
    this.attitude = 'debout';
    /** Vitesse de marche, en m/s : les jambes suivent. */
    this.allure = 0;
    this.pas = graine;
    this.temps = graine * 7;
    /** Sur un escalier : 1 en montant, -1 en descendant. */
    this.pente = 0;
    /** Ce que font ses bras quand elle porte quelque chose : 'bras', 'diable' ou null. */
    this.porte = null;
    this.tenue = 0;
    /** Elle parle : ses mains et sa tête accompagnent. */
    this.parle = false;
    /** De 0 à 1 : éclairée par sa pièce, quand on la voit du dehors la nuit. */
    this.eclat = 0;
    /** Sa chute (voir chute.js), pour ceux qu'on peut faire tomber. */
    this.chute = null;
    /** Point que la personne regarde, ou null. */
    this.regarde = null;
    this.tete = { cap: 0, tangage: 0 };
    this.clin = 1 + (graine % 3);
    this.angles = POSES.debout.slice();
    this.masque = tenue.reduce((s, nom) => s + 2 ** OPTIONS.indexOf(nom), 0);
    this.habiller(couleurs);
  }

  get assis() {
    return this.attitude === 'assis' || this.attitude === 'table';
  }

  habiller({ peau = '#e8b48f', haut = '#4d6f8c', manche = haut, bas = '#2e3440', jambe = bas, cheveux = '#3a2a20', chaussures = '#2a2c31', accent = '#c8553d' }) {
    this.couleurs = { fixe: '#ffffff', peau, haut, manche, bas, jambe, cheveux, chaussures, accent };
  }

  #marcher(dt) {
    // Un cycle fait deux pas ; plus on va vite, plus ils sont longs.
    const foulee = 1.02 + this.allure * 0.3;
    this.pas += (dt * this.allure * Math.PI * 2) / foulee;
    const f = this.pas;
    const k = Math.min(1, this.allure / 0.9);
    const a = this.angles;
    const poser = (os, x, y = 0, z = 0) => { a[rangOs[os] * 3] = x; a[rangOs[os] * 3 + 1] = y; a[rangOs[os] * 3 + 2] = z; };
    const s = Math.sin(f);
    const ampl = (0.3 + 0.16 * this.allure) * k;
    const genou = (p) => 0.05 + (0.62 + 0.2 * this.allure) * k * Math.max(0, Math.cos(p + 0.4)) ** 1.6;
    // En montant, le pied d'attaque se pose une marche plus haut ; en descendant, la jambe d'appui plie.
    const [monte, descend] = [0.62 * Math.max(0, this.pente), 0.5 * Math.max(0, -this.pente)];
    const [g, d] = [Math.max(0, s), Math.max(0, -s)];
    poser('cuisseG', -ampl * s - 0.05 * k - monte * g - descend * d * 0.6);
    poser('cuisseD', ampl * s - 0.05 * k - monte * d - descend * g * 0.6);
    poser('jambeG', genou(f) + monte * g * 1.55 + descend * d * 1.5);
    poser('jambeD', genou(f + Math.PI) + monte * d * 1.55 + descend * g * 1.5);
    const bras = (0.24 + 0.17 * this.allure) * k;
    poser('brasG', bras * s, 0, 0.07);
    poser('brasD', -bras * s, 0, -0.07);
    poser('avantG', -0.2 - bras * 0.7 * Math.max(0, -s));
    poser('avantD', -0.2 - bras * 0.7 * Math.max(0, s));
    poser('buste', 0.03 + 0.025 * this.allure, -0.07 * s * k, 0.015 * Math.cos(f) * k);
    // En garde ou affolé, il avance sans baisser les bras.
    if (BRAS.has(this.attitude)) for (const os of ['brasG', 'avantG', 'brasD', 'avantD']) for (let i = rangOs[os] * 3, j = i; i < j + 3; i += 1) a[i] = POSES[this.attitude][i];
    this.saut = -0.016 * k + 0.026 * k * Math.abs(Math.cos(f));
  }

  avancer(dt) {
    this.temps += dt;
    if (this.allure > 0.05) this.#marcher(dt);
    else {
      const vise = POSES[this.attitude];
      const suivi = 1 - Math.exp(-dt * 7);
      for (let i = 0; i < vise.length; i += 1) this.angles[i] += (vise[i] - this.angles[i]) * suivi;
      this.saut = (this.saut ?? 0) * (1 - suivi) + (BAISSES[this.attitude] ?? 0) * suivi;
    }
    // Les mains prises, les bras ne se balancent plus.
    this.tenue += ((this.porte && this.attitude !== 'poser' ? 1 : 0) - this.tenue) * (1 - Math.exp(-dt * 10));
    if (this.tenue > 0.01) for (const [os, angles] of Object.entries(PORTER[this.porte ?? 'bras'])) angles.forEach((a, i) => {
      const k = rangOs[os] * 3 + i;
      this.angles[k] += (a - this.angles[k]) * this.tenue;
    });
    // Le regard suit doucement, sans jamais se tordre le cou.
    let [cap, tangage] = [0.24 * Math.sin(this.temps * 0.31) * Math.sin(this.temps * 0.17), 0];
    if (this.regarde) {
      const dx = this.regarde.x - this.x;
      const dz = this.regarde.z - this.z;
      const ecart = ((Math.atan2(dx, dz) - this.cap + Math.PI * 5) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(ecart) < 2.1) {
        cap = Math.max(-1.05, Math.min(1.05, ecart));
        tangage = Math.max(-0.4, Math.min(0.45, -Math.atan2(this.regarde.y - this.y - (1.55 + (this.assis ? ASSISE : 0)) * this.taille, Math.hypot(dx, dz))));
      }
    }
    const suivi = 1 - Math.exp(-dt * 5);
    this.tete.cap += (cap - this.tete.cap) * suivi;
    this.tete.tangage += (tangage - this.tete.tangage) * suivi;
    this.clin -= dt;
    if (this.clin < 0) this.clin = 1.8 + ((this.temps * 7.7) % 3.4);
  }

  /** Écrit la personne sur une ligne de la table. */
  ecrire(table, ligne) {
    const depart = ligne * COLONNES * 4;
    const vie = this.temps;
    const matrices = this.matrices ??= OS.map(() => new Matrix4());
    OS.forEach((nom, i) => {
      let [x, y, z] = [this.angles[i * 3], this.angles[i * 3 + 1], this.angles[i * 3 + 2]];
      const [px, py, pz] = PIVOTS[i];
      let [ex, ey, ez] = [1, 1, 1];
      if (nom === 'buste') {
        // La respiration
        ez = 1 + 0.014 * Math.sin(vie * 1.5);
        ex = 1 + 0.006 * Math.sin(vie * 1.5);
        z += 0.01 * Math.sin(vie * 0.6);
      } else if (nom === 'tete') {
        y += this.tete.cap;
        x += this.tete.tangage + (this.parle || this.attitude === 'parler' ? 0.05 * Math.sin(vie * 3.1) : 0);
      } else if (this.attitude === 'applaudir' && this.allure <= 0.05 && (nom === 'avantD' || nom === 'avantG')) z += (nom === 'avantD' ? 0.2 : -0.2) * Math.sin(vie * 21);
      else if (this.attitude === 'raler' && this.allure <= 0.05 && nom === 'brasD') x += 0.3 * Math.sin(vie * 10);
      else if (nom === 'avantD') {
        if (this.attitude === 'saluer' && this.allure <= 0.05) z += 0.4 * Math.sin(vie * 9);
        if (this.parle || this.attitude === 'parler') x += 0.24 * Math.sin(vie * 2.3) * Math.sin(vie * 0.7);
      } else if (nom === 'avantG' && (this.parle || this.attitude === 'parler')) x += 0.2 * Math.sin(vie * 1.9 + 2);
      else if ((nom === 'brasG' || nom === 'brasD') && this.attitude === 'petrir') x += 0.16 * Math.sin(vie * 4.2 + (nom === 'brasG' ? 0 : 0.5));
      else if ((nom === 'brasG' || nom === 'brasD') && this.attitude === 'peur') z += 0.22 * Math.sin(vie * 17 + (nom === 'brasG' ? 0 : 1.3));
      else if (nom === 'yeux') ey = this.chute?.etat === 'tombe' ? 0.12 : (REGARDS[this.attitude] ?? 1) * (this.clin < 0.14 ? 0.12 + 0.88 * Math.abs(this.clin / 0.07 - 1) : 1);
      r.compose(point.set(px, py, pz), q.setFromEuler(euler.set(x, y, z)), un.set(ex, ey, ez));
      t.makeTranslation(-px, -py, -pz);
      if (PARENTS[i] < 0) {
        matrices[i].compose(point.set(this.x, this.y + this.saut * this.taille, this.z), q.setFromEuler(euler.set(0, this.cap, 0)), un.setScalar(this.taille)).multiply(r).multiply(t);
      } else matrices[i].multiplyMatrices(matrices[PARENTS[i]], m.multiplyMatrices(r, t));
    });
    if (this.chute?.etat) this.chute.ecrire(matrices);
    matrices.forEach((matrice, i) => {
      const e = matrice.elements;
      const d = depart + i * 12;
      for (let k = 0; k < 3; k += 1) for (let j = 0; j < 4; j += 1) table[d + k * 4 + j] = e[j * 4 + k];
    });
    TEINTES.forEach((nom, i) => {
      couleur.set(this.couleurs[nom]).toArray(table, depart + (COULEURS + i) * 4);
    });
    table[depart + MASQUE * 4] = this.masque;
    table[depart + MASQUE * 4 + 1] = this.eclat;
  }

  /** Point du monde où se trouve sa main droite. */
  main(sortie = new Vector3()) {
    if (!this.matrices) return sortie.set(this.x, this.y + 1.1, this.z);
    return sortie.set(-0.236, 0.75, 0.03).applyMatrix4(this.matrices[rangOs.avantD]);
  }
}

function matiereOmbre() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const x = c.getContext('2d');
  const d = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  d.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
  d.addColorStop(0.5, 'rgba(0, 0, 0, 0.32)');
  d.addColorStop(1, 'rgba(0, 0, 0, 0)');
  x.fillStyle = d;
  x.fillRect(0, 0, 64, 64);
  const matiere = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  matiere.userData.sansOmbre = true;
  return matiere;
}

export class Gens3D {
  constructor(scene) {
    this.table = new Float32Array(COLONNES * PLACES * 4);
    this.texture = new DataTexture(this.table, COLONNES, PLACES, RGBAFormat, FloatType);
    this.texture.minFilter = NearestFilter;
    this.texture.magFilter = NearestFilter;
    this.texture.needsUpdate = true;
    this.niveaux = FINESSES.map(([finesse, detail, portee, places]) => {
      const depart = { value: 0 };
      const maillage = new InstancedMesh(corps(finesse, detail), this.#matiere(depart), PLACES);
      maillage.boundingSphere = QUARTIER;
      maillage.receiveShadow = true;
      maillage.count = 0;
      scene.add(maillage);
      return { portee, places, depart, maillage };
    });
    this.ombres = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), matiereOmbre(), PLACES);
    this.ombres.boundingSphere = QUARTIER;
    this.ombres.count = 0;
    scene.add(this.ombres);
    this.personnes = [];
    this.champ = new Frustum();
    this.vue = new Matrix4();
    this.boule = new Sphere();
  }

  #matiere(depart) {
    const matiere = new MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
    matiere.onBeforeCompile = (programme) => {
      programme.uniforms.uPoses = { value: this.texture };
      programme.uniforms.uDepart = depart;
      programme.fragmentShader = programme.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vEclat;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.86, 0.68 ) * vEclat;');
      programme.vertexShader = programme.vertexShader
        .replace('#include <common>', `#include <common>${TRANSFORMER}\nvarying float vEclat;`)
        .replace('#include <color_vertex>', `#include <color_vertex>\nvColor.rgb *= texelFetch( uPoses, ivec2( ${COULEURS} + int( aTeinte + 0.5 ), gl_InstanceID + uDepart ), 0 ).rgb;`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nmat4 sonOs = osDe();\nobjectNormal = normalize( mat3( sonOs ) * objectNormal );')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvEclat = texelFetch( uPoses, ivec2( ${MASQUE}, gl_InstanceID + uDepart ), 0 ).y;\ntransformed = ( sonOs * vec4( transformed, 1.0 ) ).xyz;`)
        // Un vêtement qu'elle ne porte pas : tous ses sommets partent au même point, hors de l'image.
        .replace('#include <project_vertex>', `#include <project_vertex>\nif ( aOption > 0.5 && mod( floor( texelFetch( uPoses, ivec2( ${MASQUE}, gl_InstanceID + uDepart ), 0 ).x / exp2( aOption - 1.0 ) ), 2.0 ) < 0.5 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );`);
    };
    return matiere;
  }

  ajouter(modele) {
    const p = new Personne(modele, this.personnes.length * 1.7 + 0.6);
    this.personnes.push(p);
    return p;
  }

  avancer(dt, camera) {
    this.champ.setFromProjectionMatrix(this.vue.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const vus = [];
    for (const p of this.personnes) {
      if (!p.visible) continue;
      p.avancer(dt);
      const d = Math.hypot(p.x - camera.position.x, p.z - camera.position.z);
      this.boule.center.set(p.x, p.y + 0.9, p.z);
      this.boule.radius = 1.2;
      if (d < LOIN && this.champ.intersectsSphere(this.boule)) vus.push([d, p]);
    }
    vus.sort((a, b) => a[0] - b[0]);
    const n = Math.min(PLACES, vus.length);
    for (let i = 0; i < n; i += 1) {
      const p = vus[i][1];
      p.ecrire(this.table, i);
      const e = 0.62 * p.taille;
      m.compose(point.set(p.x, p.y + 0.012, p.z), q.setFromEuler(euler.set(0, p.cap, 0)), un.set(e, 1, e * 0.82));
      this.ombres.setMatrixAt(i, m);
    }
    let debut = 0;
    for (const { portee, places, depart, maillage } of this.niveaux) {
      let fin = debut;
      while (fin < n && fin - debut < places && vus[fin][0] < portee) fin += 1;
      depart.value = debut;
      maillage.count = fin - debut;
      maillage.visible = fin > debut;
      debut = fin;
    }
    this.ombres.count = n;
    this.ombres.visible = n > 0;
    if (!n) return;
    this.texture.needsUpdate = true;
    this.ombres.instanceMatrix.needsUpdate = true;
  }
}
