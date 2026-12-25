import { Box3, CanvasTexture, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from '../lib/three.js';
import { jeter } from './fusion.js';
import { DE_PRES, ECHELLE_PC, pcEntier } from './machines3d.js';
import { CONFIG } from '../config.js';
import { boisson, FORMES } from './maison/boissons.js';
import { modeleDeco } from './maison/deco3d.js';
import { CAISSE, caisse } from './maison/felins.js';
import { colis as modeleColis, modele } from './objets.js';
import { rouleau } from './pieces/cables.js';
import { quartierDe } from './plan.js';
import { caisseRobot } from './robots/caisse.js';
import { BOUCHEES, GOURMANDISES, modeleGourmandise, tailleGourmandise } from './ville/gourmandises.js';

/**
 * Colis et pièces posés dans le monde, et ce que le joueur tient en main.
 * Rien n'apparaît par magie : ce qu'on prend vole de sa place à la main, ce qu'on pose vole de la main à sa place.
 */

/** Durée d'un vol, en secondes. */
const VOL = 0.3;

const lisse = (t) => t * t * (3 - 2 * t);

/** Tenue en main : position devant la caméra, rotation, échelle. */
const TENUES = {
  boisson: [0.12, -0.21, -0.38, 0.12, 0.35, 0.06, 1.1],
  boitier: [0.3, -0.52, -0.86, 0.16, -0.62, 0, 0.8],
  carteMere: [0.13, -0.17, -0.5, -0.35, -0.45, 0.08, 1],
  processeur: [0.11, -0.1, -0.3, -0.45, -0.35, 0.1, 1.5],
  ventirad: [0.15, -0.16, -0.46, -0.2, -0.9, 0.1, 1],
  'ventirad-2': [0.05, -0.25, -0.5, -0.95, 0.18, -0.04, 0.72],
  'ventirad-3': [0.05, -0.25, -0.5, -0.95, 0.18, -0.04, 0.72],
  memoire: [0.13, -0.13, -0.4, -0.1, -1.0, 0.25, 1.15],
  carteGraphique: [0.14, -0.15, -0.48, -1.15, 0.3, 0.12, 1.05],
  alimentation: [0.15, -0.21, -0.52, 0.45, -0.5, 0, 1],
  ventilateurs: [0.15, -0.17, -0.5, -0.1, -0.45, 0.05, 1.05],
  colis: [0, -0.6, -0.86, 0.14, 0.12, 0, 0.8],
  cable: [0.13, -0.1, -0.44, -0.1, -0.5, 0.2, 1],
  tour: [0.3, -0.62, -0.95, 0.12, -0.55, 0, 0.32],
  palette: [0.14, -0.36, -0.75, 0.42, -0.4, 0, 0.5],
  colisLourd: [0, -0.62, -0.95, 0.14, 0.12, 0, 0.6],
  caisseRobot: [0, -0.68, -0.98, 0.16, 0.16, 0, 0.6],
  repas: [0.12, -0.15, -0.36, 0.42, 0.55, 0.1, 1.15],
  'repas-baguette': [0.13, -0.17, -0.42, 0.25, 0.85, 0.5, 0.9],
  'repas-campagne': [0.13, -0.2, -0.46, 0.5, 0.5, 0.1, 0.95],
  'repas-macaron': [0.1, -0.12, -0.3, 0.5, 0.5, 0.12, 1.6],
  'repas-pomme': [0.11, -0.165, -0.36, 0.3, 0.55, 0.08, 1.2],
  'repas-banane': [0.11, -0.17, -0.38, 0.35, 0.6, 0.12, 1.05],
  'repas-fraises': [0.1, -0.18, -0.38, 0.55, 0.4, 0.04, 1],
  ...Object.fromEntries(['crepeSucre', 'crepeChocolat', 'crepeFraises'].map((nom) => [`repas-${nom}`, [0.1, -0.15, -0.38, -0.12, 0.35 - Math.PI / 2, 0.1 - Math.PI / 2, 0.95]])),
};

/** Orientation d'une pièce posée, pour bien la montrer. */
const PRESENTATION = {
  boitier: [0, 0, 0], carteMere: [-0.35, 0, 0], processeur: [-0.5, 0, 0], ventirad: [-0.2, 0.5, 0], memoire: [0, 0.7, 0.3],
  carteGraphique: [-1.1, 0, 0], alimentation: [0.35, 0.4, 0], ventilateurs: [0, 0.3, 0], tour: [0, 0, 0], palette: [0, 0, 0],
};
// Les toutes petites pièces sont montrées plus grandes, pour les voir et les toucher sur un téléphone.
const GROSSIS = { processeur: 1.8, memoire: 1.3 };
// Les pièces posées flottent à cette hauteur ; les grosses touchent le sol.
const HAUTEURS = { boitier: 0.02, tour: 0, palette: 0.01 };
const LOURDS = ['boitier', 'tour', 'palette'];
// Décalage entre deux exemplaires d'un même lot, au moins : un module de data center est plus épais qu'une carte
const PILES = { palette: [0, 0.43, 0], carteGraphique: [0.012, 0.062, 0.02], memoire: [0.05, 0, 0] };

/** Encombrement d'un colis. nu : un PC ou un croissant posé sans carton. */
export const tailleColis = (articles, nu = false) => {
  if (nu && articles[0].repas) return tailleGourmandise(articles[0].repas);
  if (nu) return [0.56, 0.56, 0.28];
  if (articles[0]?.chat) return CAISSE;
  if (articles[0]?.robot) return CONFIG.robots.caisse;
  const deco = articles[0]?.deco && CONFIG.deco[articles[0].deco];
  // Une affiche arrive à plat, un meuble en gros carton.
  if (deco) return deco.pose === 'mur' ? [0.7, 0.16, 0.5] : deco.pose === 'sol' ? [0.7, 0.56, 0.56] : [0.32, 0.26, 0.28];
  if (articles.some((a) => a.type === 'tour')) return [1.1, 0.8, 0.85];
  if (articles.some((a) => a.type === 'palette')) return [1.0, 0.55, 0.7];
  const gros = articles.some((a) => a.pc || a.type === 'boitier' || a.type === 'tour');
  if (gros) return [0.66, 0.5, 0.46];
  return articles.length > 2 ? [0.46, 0.34, 0.36] : [0.36, 0.22, 0.28];
};
/** Le colis lui-même : un carton, un paquet cadeau, la caisse d'un chat ou celle d'un robot. */
export const carton = (articles) => (articles[0]?.chat ? caisse() : articles[0]?.robot ? caisseRobot(articles[0].robot) : modeleColis(...tailleColis(articles), Boolean(CONFIG.deco[articles[0]?.deco]?.saison)));

/** Une pièce, ou une petite pile si elle vient par lot. */
function pile(type, niveau, qte = 1) {
  const n = PILES[type] ? Math.min(4, qte) : 1;
  const premiere = modele(type, niveau);
  if (n === 1) return premiere;
  const pas = new Vector3().fromArray(PILES[type]);
  if (type === 'carteGraphique') pas.y = Math.max(pas.y, new Box3().setFromObject(premiere).getSize(new Vector3()).y);
  const g = new Group();
  g.add(premiere);
  for (let i = 1; i < n; i += 1) {
    const o = modele(type, niveau);
    o.position.copy(pas).multiplyScalar(i);
    g.add(o);
  }
  return g;
}

/** Une pièce telle qu'on la voit par terre : tournée pour la reconnaître, un peu grossie si elle est minuscule. */
export function presenter({ type, niveau, qte }) {
  const objet = pile(type, niveau, qte);
  objet.rotation.set(...(PRESENTATION[type] ?? [0, 0, 0]));
  objet.scale.multiplyScalar(GROSSIS[type] ?? 1);
  return objet;
}

function objetDe(chose, matieres) {
  if (chose.cable) return rouleau(chose.cable);
  if (chose.boisson) return boisson(chose.boisson);
  if (chose.repas) return modeleGourmandise(chose.repas);
  if (chose.deco) return modeleDeco(chose.deco);
  if (chose.colis) return carton(chose.colis);
  if (chose.pc) return pcEntier(chose.pc, matieres);
  return pile(chose.type, chose.niveau, chose.type === 'palette' ? 1 : chose.qte);
}

const typeDe = (chose) => {
  if (chose.cable) return 'cable';
  if (chose.boisson) return 'boisson';
  if (chose.repas) return 'repas';
  if (chose.deco) return 'deco';
  if (chose.colis?.[0]?.robot) return 'caisseRobot';
  if (chose.colis) return tailleColis(chose.colis)[0] > 0.9 ? 'colisLourd' : 'colis';
  return chose.pc ? 'boitier' : chose.type;
};

/** Une déco tenue en main est montrée en petit, en bas à droite : c'est son aperçu blanc qui compte. */
function poseDeco(nom, camera) {
  const [l, h, p] = CONFIG.deco[nom].taille;
  const e = Math.min(1, 0.2 / Math.max(l, h, p));
  // Téléphone debout : l'image est étroite, l'objet se rapproche du milieu.
  const bord = 0.52 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
  return [Math.min(0.21, bord - 0.09), -0.125 - (h * e) / 2, -0.52, CONFIG.deco[nom].plat ? 0.9 : 0.12, -0.45, 0, e];
}

export class Portables3D {
  constructor(scene, camera, partie, matieres) {
    this.scene = scene;
    this.matieres = matieres;
    this.camera = camera;
    this.partie = partie;
    this.vues = new Map();
    this.temps = 0;
    this.main = new Group();
    camera.add(this.main);
    this.arrivee = 0;
    /** D'où vient ce qui arrive en main : { position, quaternion, echelle } dans le monde, ou null. */
    this.origine = null;
    /** Ce qui vient de quitter la main, pour le faire voler jusqu'à sa place. */
    this.lache = null;

    // Sous chaque pièce : une ombre douce et un cercle fin, comme le repère de la consigne.
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const x = c.getContext('2d');
    const d = x.createRadialGradient(128, 128, 0, 128, 128, 96);
    d.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    d.addColorStop(1, 'rgba(0, 0, 0, 0)');
    x.fillStyle = d;
    x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(128, 128, 120, 0, 7);
    x.stroke();
    this.halo = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false });
    this.halo.map.anisotropy = 8;
    this.plan = new PlaneGeometry(0.36, 0.36);
    this.plan.rotateX(-Math.PI / 2);
    // Le même cercle montre où l'on va poser.
    this.repere = new Mesh(this.plan, this.halo);
    this.repere.visible = false;
    scene.add(this.repere);

    partie.sur('colis', ({ colis }) => this.#ajouter(`c${colis.id}`, colis, true));
    partie.sur('piece-posee', ({ piece }) => this.#ajouter(`p${piece.id}`, piece, false));
    partie.sur('main', () => this.#rafraichirMain());
    partie.sur('nouvelle-partie', () => this.synchroniser());
    this.synchroniser();
  }

  synchroniser() {
    for (const cle of [...this.vues.keys()]) this.#retirer(cle);
    this.origine = null;
    this.lache = null;
    for (const colis of this.partie.etat.colis) this.#ajouter(`c${colis.id}`, colis, true);
    for (const piece of this.partie.etat.pieces) this.#ajouter(`p${piece.id}`, piece, false);
    this.#rafraichirMain();
  }

  #ajouter(cle, chose, estColis) {
    const groupe = new Group();
    const { repas, pc } = (chose.nu && chose.articles[0]) || {};
    const objet = !estColis ? presenter(chose) : repas ? modeleGourmandise(repas) : pc ? pcEntier(pc, this.matieres) : carton(chose.articles);
    if (pc) objet.scale.setScalar(ECHELLE_PC);
    const pivot = new Group();
    pivot.add(objet);
    if (!estColis) {
      const halo = new Mesh(this.plan, this.halo);
      halo.position.y = 0.03;
      groupe.add(halo);
    }
    objet.traverse((o) => { if (o.isMesh) o.castShadow = estColis; });
    groupe.add(pivot);
    groupe.position.set(chose.x, chose.y, chose.z);
    groupe.rotation.y = chose.cap ?? 0;
    this.scene.add(groupe);
    const base = estColis ? 0 : HAUTEURS[chose.type] ?? 0.36;
    const fins = [];
    objet.traverse((o) => { if (o.userData.fin) fins.push(o); });
    const vue = { groupe, pivot, objet, chose, estColis, base, fins, age: 0, vol: null, quartier: quartierDe(chose) };
    // Vient-il tout juste de quitter la main ? Alors il en part. D'un colis ouvert sortent toutes les pièces.
    const { lache } = this;
    if (lache && lache.temps === this.temps && (lache.colis || lache.type === (estColis ? 'colis' : chose.type))) {
      groupe.updateMatrixWorld(true);
      const sorti = lache.colis && !estColis;
      const q = new Quaternion();
      if (!sorti) q.copy(groupe.quaternion).invert().multiply(lache.quaternion).multiply(new Quaternion().setFromEuler(objet.rotation).invert());
      vue.vol = { t: 0, p: groupe.worldToLocal(lache.position.clone()), q, e: sorti ? 0.15 : lache.echelle / objet.scale.x };
    }
    this.vues.set(cle, vue);
  }

  #retirer(cle) {
    const vue = this.vues.get(cle);
    if (vue?.chose.nu && vue.chose.articles[0].pc) jeter(vue.objet);
    vue?.groupe.removeFromParent();
    this.vues.delete(cle);
  }

  /** Position d'un objet dans le monde, au format des vols. */
  #ou(objet) {
    objet.updateWorldMatrix(true, false);
    return { position: objet.getWorldPosition(new Vector3()), quaternion: objet.getWorldQuaternion(new Quaternion()), echelle: objet.getWorldScale(new Vector3()).x };
  }

  /** Ce qui n'est plus par terre disparaît tout de suite : la pièce passe du sol à la main. */
  #ramasser() {
    const poses = new Set([...this.partie.etat.colis.map((c) => `c${c.id}`), ...this.partie.etat.pieces.map((p) => `p${p.id}`)]);
    for (const [cle, vue] of [...this.vues]) {
      if (poses.has(cle)) continue;
      if (this.partie.etat.main) this.origine ??= this.#ou(vue.objet);
      this.#retirer(cle);
    }
  }

  /** Quelqu'un d'autre prend cette chose : elle quitte le sol tout de suite. Renvoie d'où elle part, ou null. */
  ceder(cle) {
    const vue = this.vues.get(cle);
    if (!vue) return null;
    const ou = this.#ou(vue.objet);
    this.#retirer(cle);
    return ou;
  }

  /** Point à viser et taille d'un objet posé. */
  cibles() {
    this.#ramasser();
    return [...this.vues.values()].filter((v) => v.groupe.visible).map(({ groupe, chose, estColis, base }) => {
      const h = estColis ? tailleColis(chose.articles, chose.nu)[1] / 2 : { boitier: 0.24, tour: 1.2, palette: 0.25 }[chose.type] ?? 0;
      const rayon = { tour: 0.7, palette: 0.45 }[chose.type] ?? (estColis || chose.type === 'boitier' ? 0.3 : 0.2);
      return { chose, estColis, point: new Vector3(groupe.position.x, groupe.position.y + base + h, groupe.position.z), rayon };
    });
  }

  /** Montre (ou cache) l'endroit où l'on va poser ce qu'on tient. */
  viserPose(point) {
    this.repere.visible = Boolean(point);
    if (point) this.repere.position.set(point.x, point.y + 0.012, point.z);
  }

  #rafraichirMain() {
    this.#ramasser();
    if (this.objetMain) this.lache = { ...this.depart(), temps: this.temps, type: this.typeMain, colis: this.typeMain === 'colis' && !this.nuMain };
    if (this.jetable) jeter(this.objetMain);
    this.main.clear();
    this.geste = null;
    this.vol = null;
    const { main } = this.partie.etat;
    this.objetMain = null;
    const { origine } = this;
    this.origine = null;
    if (!main) return;
    this.typeMain = main.colis || main.pc || main.deco || main.repas ? 'colis' : main.type;
    this.nuMain = Boolean(main.pc || main.repas);
    this.jetable = Boolean(main.pc);
    const type = typeDe(main);
    const [x, y, z, rx, ry, rz, e] = type === 'deco' ? poseDeco(main.deco, this.camera) : TENUES[`${type}-${main.repas ?? main.niveau}`] ?? TENUES[type];
    const objet = objetDe(main, this.matieres);
    // Horloge, écran, aquarium : une première image, pour ne pas tenir un objet vide.
    if (main.deco) objet.traverse((o) => o.userData.animer?.({ temps: this.temps, dt: 9, heure: this.partie.etat.heure, partie: this.partie, pres: 0 }));
    const support = new Group();
    support.position.set(x, y, z);
    objet.rotation.set(rx, ry, rz);
    objet.scale.multiplyScalar(e);
    support.add(objet);
    support.traverse((o) => {
      o.layers.set(1);
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    this.main.add(support);
    this.support = support;
    this.objetMain = objet;
    this.poseMain = { x, y, z, rx, ry, rz, e };
    this.arrivee = 0;
    if (!origine) return;
    // Le départ, vu depuis la main.
    this.main.updateWorldMatrix(true, false);
    const versMain = new Matrix4().copy(this.main.matrixWorld).invert();
    this.vol = {
      t: 0,
      p: origine.position.clone().applyMatrix4(versMain),
      q: this.camera.getWorldQuaternion(new Quaternion()).invert().multiply(origine.quaternion),
      e: origine.echelle,
      arriveeQ: new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
      arriveeE: objet.scale.x,
    };
    this.arrivee = 1;
  }

  get tient() {
    return this.objetMain !== null;
  }

  /**
   * Boire ce qu'on tient : on ouvre, on porte à la bouche, on penche, puis on jette.
   * surTemps(nom) prévient à chaque temps fort : 'ouvre', 'gorgee', 'fini'.
   */
  boire(surTemps) {
    const { boisson: genre } = this.partie.etat.main ?? {};
    if (!genre || this.geste) return false;
    this.geste = { t: 0, forme: FORMES[genre], surTemps, temps: [[0.42, 'ouvre'], [1.3, 'gorgee'], [1.72, 'gorgee'], [2.14, 'gorgee'], [2.56, 'gorgee'], [3.35, 'fini']] };
    return true;
  }

  /**
   * Manger ce qu'on tient : on le porte à la bouche, une bouchée après l'autre, et il raccourcit.
   * surTemps(nom, reste) : 'bouchee' à chaque fois, puis 'fini'.
   */
  manger(surTemps) {
    const { repas } = this.etatMain ?? {};
    if (!repas || this.geste) return false;
    this.geste = { t: 0, repas, bouchees: 0, surTemps };
    return true;
  }

  get etatMain() {
    return this.partie.etat.main;
  }

  #poserRepas(dt) {
    const { geste, poseMain: p, objetMain } = this;
    geste.t += dt;
    const { t, repas } = geste;
    const [long, h] = tailleGourmandise(repas);
    const { part = long > 0.4 ? 0.5 : 0.92, haut = h, bouche = [0, Math.PI / 2, 0] } = GOURMANDISES[repas];
    // Un temps par bouchée : on approche, on croque, on éloigne en mâchant.
    const [depart, cadence] = [0.34, 0.62];
    const k = Math.floor((t - depart) / cadence + 0.5);
    if (t > depart && k >= geste.bouchees && geste.bouchees < BOUCHEES) {
      geste.bouchees += 1;
      geste.surTemps('bouchee', geste.bouchees);
      if (geste.bouchees < BOUCHEES) objetMain.children[0].geometry = modeleGourmandise(repas, geste.bouchees).children[0].geometry;
      else objetMain.visible = false;
    }
    if (t > depart + cadence * BOUCHEES - 0.1) {
      this.geste = null;
      geste.surTemps('fini');
      return;
    }
    const venir = lisse(Math.min(1, t / depart));
    // Le côté entamé reste devant la bouche : l'objet avance d'autant qu'il raccourcit.
    const mange = (geste.bouchees / BOUCHEES) * long * part;
    const croque = Math.cos(((t - depart) / cadence) * Math.PI * 2) * 0.5 + 0.5;
    const e = p.e;
    const z = -0.15 - (long / 2 - mange) * e - (1 - croque) * 0.05;
    const y = -0.056 - (haut * e) / 2 - (1 - croque) * 0.02;
    this.support.position.set(p.x * (1 - venir), p.y + (y - p.y) * venir, p.z + (z - p.z) * venir);
    objetMain.rotation.set(...[p.rx, p.ry, p.rz].map((a, i) => a + (bouche[i] - a) * venir));
  }

  /** De combien la tête se penche en arrière pour boire. */
  get tete() {
    if (!this.geste?.forme) return 0;
    const { t, forme } = this.geste;
    const k = lisse(Math.min(1, Math.max(0, (t - 0.85) / 0.6))) * (1 - lisse(Math.min(1, Math.max(0, (t - 2.75) / 0.45))));
    return k * (forme.incline ? 0.3 : 0.05);
  }

  /** Pose de l'objet à un instant du geste. */
  #poserGeste(dt) {
    const { geste, poseMain: p, objetMain } = this;
    geste.t += dt;
    const { t, forme } = geste;
    while (geste.temps.length && geste.temps[0][0] <= t) {
      const [, nom] = geste.temps.shift();
      geste.surTemps(nom);
      if (this.geste !== geste) return;
    }
    const repos = [p.x, p.y, p.z, p.rx, p.ry, p.rz];
    // On regarde le dessus en ouvrant.
    const ouvrir = [0.015, -0.135, -0.33, 0.62, -0.15, 0];
    const gorgee = Math.max(0, Math.sin((t - 1.05) * 7.5)) * 0.004;
    const bouche = (angle) => {
      // À la paille : la brique reste devant soi, un peu penchée.
      if (!forme.incline) return [-0.016, -0.208 + gorgee, -0.236 - angle * 0.02, 0.34, -0.12, 0];
      const l = forme.h * p.e;
      return [0, -0.078 + l * Math.sin(angle) + gorgee, -0.098 - l * Math.cos(angle), Math.PI / 2 + angle, 0.25, 0];
    };
    const jeter = [0.2, -0.55, -0.4, 0.9, 0.5, 0.6];
    const etapes = [[0, repos], [0.34, ouvrir], [0.72, ouvrir], [1.2, bouche(0.06)], [2.7, bouche(0.78)], [3.0, ouvrir], [3.35, jeter]];
    let i = 0;
    while (i < etapes.length - 2 && etapes[i + 1][0] < t) i += 1;
    const [[t0, a], [t1, b]] = [etapes[i], etapes[i + 1]];
    const k = lisse(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));
    const pose = a.map((v, n) => v + (b[n] - v) * k);
    this.support.position.set(pose[0], pose[1], pose[2]);
    objetMain.rotation.set(pose[3], pose[4], pose[5]);
  }

  /** Repère monde de l'objet tenu, point de départ des vols. */
  depart() {
    if (!this.objetMain) {
      const position = this.camera.localToWorld(new Vector3(0.12, -0.15, -0.5));
      return { position, quaternion: this.camera.getWorldQuaternion(new Quaternion()), echelle: ECHELLE_PC };
    }
    this.objetMain.updateWorldMatrix(true, false);
    return {
      position: this.objetMain.getWorldPosition(new Vector3()),
      quaternion: this.objetMain.getWorldQuaternion(new Quaternion()),
      echelle: this.objetMain.scale.x,
    };
  }

  /** quartier : celui où l'on est. Ce qui traîne ailleurs ne se dessine pas. */
  avancer(dt, joueur, quartier = 'centre') {
    this.temps += dt;
    for (const vue of this.vues.values()) {
      vue.age += dt;
      vue.groupe.visible = vue.quartier === quartier;
      if (!vue.groupe.visible) continue;
      const pres = this.camera.position.distanceTo(vue.groupe.position) < DE_PRES;
      for (const m of vue.fins) m.visible = pres;
      // Le colis du dessous est parti : celui-ci descend.
      if (vue.estColis) vue.groupe.position.y += (vue.chose.y - vue.groupe.position.y) * Math.min(1, dt * 12);
      if (vue.vol) {
        const { vol, pivot } = vue;
        vol.t = Math.min(1, vol.t + dt / VOL);
        const k = lisse(vol.t);
        const y = vue.estColis ? 0 : vue.base;
        pivot.position.set(vol.p.x * (1 - k), vol.p.y + (y - vol.p.y) * k + Math.sin(k * Math.PI) * 0.06, vol.p.z * (1 - k));
        pivot.quaternion.copy(vol.q).slerp(new Quaternion(), k);
        pivot.scale.setScalar(vol.e + (1 - vol.e) * k);
        if (vol.t === 1) {
          vue.vol = null;
          vue.age = 9;
        }
        continue;
      }
      if (vue.estColis && vue.chose.nu) continue;
      if (vue.estColis) {
        // Petit rebond à la livraison
        const t = Math.min(1, vue.age / 0.5);
        vue.pivot.position.y = Math.abs(Math.cos(t * Math.PI * 1.5)) * (1 - t) * 0.35;
        continue;
      }
      const t = Math.min(1, vue.age / 0.35);
      vue.pivot.scale.setScalar(0.2 + 0.8 * (1 - (1 - t) ** 3));
      if (LOURDS.includes(vue.chose.type)) {
        vue.pivot.position.y = vue.base;
      } else {
        vue.pivot.position.y = vue.base + Math.sin(this.temps * 1.8 + vue.chose.id) * 0.025;
        vue.pivot.rotation.y += dt * 0.7;
      }
    }
    if (this.support && this.geste?.repas) {
      this.#poserRepas(dt);
    } else if (this.support && this.geste) {
      this.#poserGeste(dt);
    } else if (this.support) {
      this.arrivee = Math.min(1, this.arrivee + dt * 5);
      const k = 1 - (1 - this.arrivee) ** 3;
      const { x, y, z } = this.poseMain;
      const b = joueur.balance ?? 0;
      const p = joueur.pas * Math.PI * 2;
      this.support.position.set(x + Math.sin(p) * 0.012 * b, y - (1 - k) * 0.3 + Math.abs(Math.cos(p)) * 0.012 * b, z);
      const { vol } = this;
      if (vol) {
        vol.t = Math.min(1, vol.t + dt / VOL);
        const t = lisse(vol.t);
        this.support.position.lerp(vol.p, 1 - t);
        this.objetMain.quaternion.slerpQuaternions(vol.q, vol.arriveeQ, t);
        this.objetMain.scale.setScalar(vol.e + (vol.arriveeE - vol.e) * t);
        if (vol.t === 1) this.vol = null;
      }
    }
  }
}
