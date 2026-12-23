import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from '../lib/three.js';
import { DE_PRES, ECHELLE_PC } from './machines3d.js';
import { boisson, FORMES } from './maison/boissons.js';
import { colis as modeleColis, modele } from './objets.js';
import { rouleau } from './pieces/cables.js';

/** Colis et pièces posés dans le monde, et ce que le joueur tient en main. */

const lisse = (t) => t * t * (3 - 2 * t);

/** Tenue en main : position devant la caméra, rotation, échelle. */
const TENUES = {
  boisson: [0.12, -0.21, -0.38, 0.12, 0.35, 0.06, 1.1],
  boitier: [0.3, -0.52, -0.86, 0.16, -0.62, 0, 0.8],
  carteMere: [0.13, -0.17, -0.5, -0.35, -0.45, 0.08, 1],
  processeur: [0.11, -0.1, -0.3, -0.45, -0.35, 0.1, 1.5],
  ventirad: [0.15, -0.16, -0.46, -0.2, -0.9, 0.1, 1],
  'ventirad-2': [0.05, -0.25, -0.5, -0.95, 0.18, -0.04, 0.72],
  memoire: [0.13, -0.13, -0.4, -0.1, -1.0, 0.25, 1.15],
  carteGraphique: [0.14, -0.15, -0.48, -1.15, 0.3, 0.12, 1.05],
  alimentation: [0.15, -0.21, -0.52, 0.45, -0.5, 0, 1],
  ventilateurs: [0.15, -0.17, -0.5, -0.1, -0.45, 0.05, 1.05],
  colis: [0, -0.6, -0.86, 0.14, 0.12, 0, 0.8],
  cable: [0.13, -0.1, -0.44, -0.1, -0.5, 0.2, 1],
  tour: [0.3, -0.62, -0.95, 0.12, -0.55, 0, 0.32],
  palette: [0.14, -0.36, -0.75, 0.42, -0.4, 0, 0.5],
  colisLourd: [0, -0.62, -0.95, 0.14, 0.12, 0, 0.6],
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
// Décalage entre deux exemplaires d'un même lot
const PILES = { palette: [0, 0.43, 0], carteGraphique: [0.012, 0.062, 0.02], memoire: [0.05, 0, 0] };

export const tailleColis = (articles) => {
  if (articles.some((a) => a.type === 'tour')) return [1.1, 0.8, 0.85];
  if (articles.some((a) => a.type === 'palette')) return [1.0, 0.55, 0.7];
  const gros = articles.some((a) => a.pc || a.type === 'boitier' || a.type === 'tour');
  if (gros) return [0.66, 0.5, 0.46];
  return articles.length > 2 ? [0.46, 0.34, 0.36] : [0.36, 0.22, 0.28];
};

/** Une pièce, ou une petite pile si elle vient par lot. */
function pile(type, niveau, qte = 1) {
  const n = PILES[type] ? Math.min(4, qte) : 1;
  if (n === 1) return modele(type, niveau);
  const g = new Group();
  for (let i = 0; i < n; i += 1) {
    const o = modele(type, niveau);
    o.position.fromArray(PILES[type]).multiplyScalar(i);
    g.add(o);
  }
  return g;
}

function objetDe(chose) {
  if (chose.cable) return rouleau(chose.cable);
  if (chose.boisson) return boisson(chose.boisson);
  if (chose.colis) return modeleColis(...tailleColis(chose.colis));
  if (chose.pc) return modele('boitier', chose.pc.pieces.boitier);
  return pile(chose.type, chose.niveau, chose.type === 'palette' ? 1 : chose.qte);
}

const typeDe = (chose) => {
  if (chose.cable) return 'cable';
  if (chose.boisson) return 'boisson';
  if (chose.colis) return tailleColis(chose.colis)[0] > 0.9 ? 'colisLourd' : 'colis';
  return chose.pc ? 'boitier' : chose.type;
};

export class Portables3D {
  constructor(scene, camera, partie) {
    this.scene = scene;
    this.camera = camera;
    this.partie = partie;
    this.vues = new Map();
    this.temps = 0;
    this.main = new Group();
    camera.add(this.main);
    this.arrivee = 0;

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

    partie.sur('colis', ({ colis }) => this.#ajouter(`c${colis.id}`, colis, true));
    partie.sur('piece-posee', ({ piece }) => this.#ajouter(`p${piece.id}`, piece, false));
    partie.sur('main', () => this.#rafraichirMain());
    partie.sur('nouvelle-partie', () => this.synchroniser());
    this.synchroniser();
  }

  synchroniser() {
    for (const cle of [...this.vues.keys()]) this.#retirer(cle);
    for (const colis of this.partie.etat.colis) this.#ajouter(`c${colis.id}`, colis, true);
    for (const piece of this.partie.etat.pieces) this.#ajouter(`p${piece.id}`, piece, false);
    this.#rafraichirMain();
  }

  #ajouter(cle, chose, estColis) {
    const groupe = new Group();
    const objet = estColis ? modeleColis(...tailleColis(chose.articles)) : pile(chose.type, chose.niveau, chose.qte);
    const pivot = new Group();
    pivot.add(objet);
    if (!estColis) {
      const [rx, ry, rz] = PRESENTATION[chose.type] ?? [0, 0, 0];
      objet.rotation.set(rx, ry, rz);
      objet.scale.multiplyScalar(GROSSIS[chose.type] ?? 1);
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
    this.vues.set(cle, { groupe, pivot, chose, estColis, base, fins, age: 0, vitesse: 0 });
  }

  #retirer(cle) {
    this.vues.get(cle)?.groupe.removeFromParent();
    this.vues.delete(cle);
  }

  /** Ce qui n'est plus par terre disparaît tout de suite : la pièce passe du sol à la main. */
  #ramasser() {
    const poses = new Set([...this.partie.etat.colis.map((c) => `c${c.id}`), ...this.partie.etat.pieces.map((p) => `p${p.id}`)]);
    for (const cle of [...this.vues.keys()]) if (!poses.has(cle)) this.#retirer(cle);
  }

  /** Point à viser et taille d'un objet posé. */
  cibles() {
    this.#ramasser();
    return [...this.vues.values()].map(({ groupe, chose, estColis, base }) => {
      const h = estColis ? tailleColis(chose.articles)[1] / 2 : { boitier: 0.24, tour: 1.2, palette: 0.25 }[chose.type] ?? 0;
      const rayon = { tour: 0.7, palette: 0.45 }[chose.type] ?? (estColis || chose.type === 'boitier' ? 0.3 : 0.2);
      return { chose, estColis, point: new Vector3(groupe.position.x, groupe.position.y + base + h, groupe.position.z), rayon };
    });
  }

  #rafraichirMain() {
    this.#ramasser();
    this.main.clear();
    this.geste = null;
    const { main } = this.partie.etat;
    this.objetMain = null;
    if (!main) return;
    const type = typeDe(main);
    const [x, y, z, rx, ry, rz, e] = TENUES[`${type}-${main.niveau}`] ?? TENUES[type];
    const objet = objetDe(main);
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

  /** De combien la tête se penche en arrière pour boire. */
  get tete() {
    if (!this.geste) return 0;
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

  avancer(dt, joueur) {
    this.temps += dt;
    for (const vue of this.vues.values()) {
      vue.age += dt;
      const pres = this.camera.position.distanceTo(vue.groupe.position) < DE_PRES;
      for (const m of vue.fins) m.visible = pres;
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
    if (this.support && this.geste) {
      this.#poserGeste(dt);
    } else if (this.support) {
      this.arrivee = Math.min(1, this.arrivee + dt * 5);
      const k = 1 - (1 - this.arrivee) ** 3;
      const { x, y, z } = this.poseMain;
      const b = joueur.balance ?? 0;
      const p = joueur.pas * Math.PI * 2;
      this.support.position.set(x + Math.sin(p) * 0.012 * b, y - (1 - k) * 0.3 + Math.abs(Math.cos(p)) * 0.012 * b, z);
    }
  }
}
