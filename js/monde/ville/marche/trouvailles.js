import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace } from '../../../lib/three.js';
import { CONFIG } from '../../../config.js';
import { euros } from '../../../ui/dom.js';
import { modeleDeco } from '../../maison/deco3d.js';
import { sousAmpoules } from '../matieres.js';
import { ETALS, TABLE_BROCANTE as T } from './plan.js';

/** Les trois trouvailles du jour chez le brocanteur : de vraies décos, chacune avec son étiquette. Vendue, sa place reste vide. */

const { x: X, z: Z, ry, point, produits } = ETALS.brocante;
const POLICE = 'Barlow, sans-serif';
/** Plus loin, les décos qui bougent s'arrêtent ; et les toutes petites vis ne se voient plus. */
const [ANIMEES, DE_PRES] = [8, 3];
/** Les meubles les plus larges sont montrés un peu plus petits, pour tenir sur le tapis. */
const LARGE = 1.12;
/** Étiquettes, dans le repère de l'étal : [u, v, y, inclinaison]. */
const ETIQUETTES = [[0.95, -0.525, 0.72, 0], [1.74, 0.84, 0.1, -0.35], [T.socle.u, T.v + T.p / 2 + 0.03, T.y - 0.1, -0.06]];
const [L, H] = [256, 128];

export class Trouvailles {
  constructor(scene, partie) {
    this.partie = partie;
    this.temps = 0;
    this.vues = [null, null, null];
    this.clones = new Map();
    this.groupe = new Group();
    this.groupe.visible = false;
    scene.add(this.groupe);
    const toile = document.createElement('canvas');
    [toile.width, toile.height] = [L, H * 3];
    this.x = toile.getContext('2d');
    this.texture = new CanvasTexture(toile);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
    const matiere = new MeshBasicMaterial({ map: this.texture });
    ETIQUETTES.forEach(([u, v, y, rx], i) => {
      const g = new PlaneGeometry(0.27, 0.135);
      const { uv } = g.attributes;
      for (let k = 0; k < uv.count; k += 1) uv.setY(k, (2 - i + uv.getY(k)) / 3);
      const m = new Mesh(g, matiere);
      m.position.copy(point(u, v, y));
      m.rotation.set(rx, ry, 0, 'YXZ');
      this.groupe.add(m);
    });
    /** Quelque chose a changé depuis la dernière fois qu'on a vu l'étal. */
    this.perime = true;
    for (const signal of ['brocante', 'nouvelle-partie', 'achat-marche']) partie.sur(signal, () => { this.perime = true; });
  }

  /** De quoi préparer au chargement les matières éclairées : rien n'accroche en découvrant l'étal. */
  echantillons(forme, matieres) {
    return Object.values(matieres).filter((m) => this.#eclairer(m) !== m).map((m) => new Mesh(forme, this.clones.get(m)));
  }

  /** Met en place ce qui est à vendre aujourd'hui : un objet par image, pour que rien ne saccade. */
  #deballer() {
    const lots = this.partie.etat.brocante?.lots ?? [];
    const attendu = this.vues.map((_, i) => (lots[i] && !lots[i].vendu ? lots[i].modele : null));
    const rang = this.vues.findIndex((vue, i) => (vue?.nom ?? null) !== attendu[i]);
    if (rang < 0) {
      this.perime = false;
      return;
    }
    if (this.vues[rang]) this.#ranger(this.vues[rang]);
    this.vues[rang] = attendu[rang] && this.#exposer(attendu[rang], rang);
    lots.forEach((lot, i) => this.#etiqueter(lot, i));
    this.texture.needsUpdate = true;
  }

  /** La même matière, éclairée la nuit par les ampoules. Celles qui brillent déjà n'en ont pas besoin. */
  #eclairer(m) {
    if (!m.isMeshStandardMaterial || Object.hasOwn(m, 'onBeforeCompile')) return m;
    if (!this.clones.has(m)) this.clones.set(m, sousAmpoules(m.clone()));
    return this.clones.get(m);
  }

  #exposer(nom, rang) {
    const [l, h, p] = CONFIG.deco[nom].taille;
    const objet = modeleDeco(nom);
    const { x, y, z } = produits[rang];
    objet.position.set(x, [y - h / 2, 0.012, T.y + T.socle.h][rang], z);
    objet.rotation.y = ry;
    if (rang === 1) objet.scale.setScalar(Math.min(1, LARGE / Math.max(l, p)));
    const vue = { nom, objet, vivants: [], fins: [] };
    objet.traverse((o) => {
      if (o.isMesh) o.material = this.#eclairer(o.material);
      if (o.userData.vivant) vue.vivants.push(o);
      if (o.userData.fin) vue.fins.push(o);
    });
    this.groupe.add(objet);
    this.#animer(vue, 9, 0);
    return vue;
  }

  #ranger({ objet }) {
    objet.traverse((o) => {
      o.geometry?.dispose();
      // Un écran a sa propre image ; les autres matières servent à tout le jeu.
      if (!o.userData.ecran) return;
      o.material.map.dispose();
      o.material.dispose();
    });
    objet.removeFromParent();
  }

  #animer({ vivants }, dt, pres) {
    const { partie, temps } = this;
    for (const v of vivants) v.userData.animer({ temps, dt, heure: partie.etat.heure, partie, pres, clair: true });
  }

  #etiqueter({ modele, vendu }, rang) {
    const { x } = this;
    const y = rang * H;
    const { nom, prix } = CONFIG.deco[modele];
    const ecrire = (mots, cx, dy, graisse, taille, large) => {
      x.font = `${graisse} ${taille}px ${POLICE}`;
      x.fillText(mots, cx, y + dy, large);
    };
    x.fillStyle = '#f3e6c6';
    x.fillRect(0, y, L, H);
    x.strokeStyle = '#a5743c';
    x.lineWidth = 5;
    x.strokeRect(6, y + 6, L - 12, H - 12);
    x.textAlign = 'center';
    x.fillStyle = '#3d2a1a';
    ecrire(vendu ? 'Vendu' : nom, L / 2, 44, 600, 31, L - 30);
    if (vendu) {
      ecrire('Autre chose demain', L / 2, 90, 500, 25, L - 30);
      return;
    }
    // L'ancien prix, barré, puis le vrai
    const avant = euros(prix);
    ecrire(avant, 72, 97, 500, 28);
    const large = x.measureText(avant).width;
    x.fillRect(72 - large / 2 - 4, y + 86, large + 8, 3);
    x.fillStyle = '#b8391f';
    ecrire(euros(this.partie.prixTrouvaille(rang)), 176, 104, 700, 50, 126);
  }

  /** D'où part la trouvaille qu'on achète, pour voler jusqu'à la main. */
  depart(rang) {
    const objet = this.vues[rang]?.objet;
    return objet ? { position: objet.position.clone(), quaternion: new Quaternion().copy(objet.quaternion), echelle: objet.scale.x } : null;
  }

  avancer(dt, camera, visible) {
    this.groupe.visible = visible;
    if (!visible) return;
    this.temps += dt;
    if (this.perime) this.#deballer();
    const pres = Math.hypot(camera.position.x - X, camera.position.z - Z);
    for (const vue of this.vues) {
      if (!vue) continue;
      for (const m of vue.fins) m.visible = pres < DE_PRES;
      if (pres < ANIMEES) this.#animer(vue, dt, pres);
    }
  }
}
