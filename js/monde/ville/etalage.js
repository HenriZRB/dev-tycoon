import { Box3, CanvasTexture, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { nomPiece, nouveauPC } from '../../logique/machines.js';
import { euros } from '../../ui/dom.js';
import { fusionner, jeter } from '../fusion.js';
import { ECHELLE_PC, pcAllume } from '../machines3d.js';
import { modele } from '../objets.js';
import { MODULES } from '../pieces/cartes/fiches.js';
import { COMMERCES } from '../plan.js';

/**
 * Ce qui se vend chez composants.shop : les vraies pièces du jeu, sur leurs présentoirs. Tout tient en un maillage par matière.
 * À part : l'occasion du jour qui tourne sur son socle, la carte géante de la vitrine et les écrans de démonstration.
 */

const K = COMMERCES.composants;
const DEMI = Math.PI / 2;
const POLICE = 'Barlow, sans-serif';
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) };
/** Rotations d'une pièce qui regarde vers +z, de la dernière à la première. */
const POSES = {
  carteGraphique: [['x', -DEMI - 0.24]],
  // Un module de data center tient debout tout seul.
  module: [['x', -DEMI]],
  carteMere: [['x', -0.2]],
  processeur: [['x', -1.05]],
  memoire: [['x', -0.95], ['z', -DEMI], ['y', -DEMI]],
  ventirad: [['y', 0.42]],
  boitier: [['y', -0.34]],
  alimentation: [['y', -0.42]],
  ventilateurs: [['y', -0.3]],
};
/** Vues de l'autre bout du magasin, les petites pièces gagnent à être un peu plus grandes. */
const GROSSIS = { carteGraphique: 1.62, carteMere: 1.3, processeur: 2.3, memoire: 1.5, ventirad: 1.4, alimentation: 1.7, ventilateurs: 1.6, boitier: ECHELLE_PC, pc: ECHELLE_PC };
/** La carte géante pendue dans la vitrine. */
const GEANTE = { niveau: 11, x: -14.6, y: 1.96, z: 8.2, echelle: 4 };

const pose = new Matrix4();

const tourner = (cap, etapes) => etapes.reduce((q, [axe, a]) => q.multiply(new Quaternion().setFromAxisAngle(AXES[axe], a)), new Quaternion().setFromAxisAngle(AXES.y, cap));

/** Oriente un objet, le met à l'échelle, et le pose sur « sol », centré en x et z. */
function installer(objet, { x, z, sol, cap }, type, echelle = GROSSIS[type] ?? 1) {
  objet.quaternion.copy(tourner(cap, POSES[type] ?? []));
  objet.scale.setScalar(echelle);
  objet.position.set(0, 0, 0);
  objet.updateMatrixWorld(true);
  const { min, max } = new Box3().setFromObject(objet);
  objet.position.set(x - (min.x + max.x) / 2, sol - min.y, z - (min.z + max.z) / 2);
  return objet;
}

/** Une petite toile qui sert d'image à un ou plusieurs plans. */
function ecran(l, h) {
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const texture = new CanvasTexture(toile);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return { x: toile.getContext('2d'), texture, matiere: new MeshBasicMaterial({ map: texture }) };
}

export class Etalage {
  constructor(scene, partie, matieres) {
    Object.assign(this, { partie, matieres });
    this.temps = 0;
    this.clones = new Map();
    this.departs = new Map();
    this.rotors = [];
    this.promo = null;
    this.groupe = new Group();
    this.groupe.visible = false;
    scene.add(this.groupe);

    this.#exposer();
    this.fiche = ecran(512, 256);
    const plaque = new Mesh(new PlaneGeometry(0.44, 0.22), this.fiche.matiere);
    const { x, z } = K.produits.find((p) => p.occasion);
    plaque.position.set(x, 0.72, z - 0.343);
    plaque.rotation.y = Math.PI;
    this.demo = ecran(512, 304);
    this.demo.attente = 0;
    this.groupe.add(plaque, ...K.produits.filter((p) => p.pack !== undefined).map((p) => {
      const m = new Mesh(new PlaneGeometry(0.616, 0.362), this.demo.matiere);
      m.position.set(p.x - 0.62, 1.123, p.z + 0.1865);
      m.rotation.y = Math.PI;
      return m;
    }));
    this.#promouvoir();
    partie.sur('occasion', () => this.#promouvoir());
    partie.sur('nouvelle-partie', () => this.#promouvoir());
    partie.sur('achat-boutique', ({ occasion }) => { if (occasion) this.#promouvoir(); });
  }

  /** Mêmes matières, mais avec les reflets du magasin : de la rue, la nuit, les pièces restent dans la lumière des rayons. */
  #matiere = (m) => {
    if (!m.isMeshStandardMaterial) return m;
    if (!this.clones.has(m)) this.clones.set(m, m.clone());
    return this.clones.get(m);
  };

  /** Nouvelle photo du magasin, prise en son milieu. */
  eclairer(texture) {
    for (const m of this.clones.values()) m.envMap = texture;
  }

  #exposer() {
    // Un lot par rayon : ceux qu'on a dans le dos ne se dessinent pas. Et dans chaque rayon, deux moitiés : de la rue,
    // on ne distingue que les cartes, les boîtiers et les PC allumés. Le reste ne se dessine que de près.
    const tout = new Group();
    const rayons = Object.fromEntries(['fond', 'ouest', 'salle'].map((nom) => [nom, { gros: new Group(), petit: new Group() }]));
    for (const r of Object.values(rayons)) tout.add(r.gros, r.petit);
    const rayonDe = ({ x, z }) => rayons[z > 13 ? 'fond' : x < -16 ? 'ouest' : 'salle'];
    const vivants = [];
    for (const p of K.produits) {
      if (p.occasion) continue;
      let objet;
      if (p.piece) objet = installer(modele(p.piece === 'carteGraphique' ? 'carteExposee' : p.piece, p.niveau), p, p.piece);
      else {
        const { pieces } = CONFIG.packs[p.pack];
        const pc = nouveauPC(pieces.boitier);
        for (const [type, niveau] of Object.entries(pieces)) {
          if (type === 'carteGraphique') pc.gpu.push(niveau);
          else pc.pieces[type] = niveau;
        }
        objet = installer(pcAllume(pc, this.matieres), p, 'pc');
        vivants.push(objet);
        const dedans = new Group();
        for (const o of objet.userData.dedans) if (!objet.userData.rotors.includes(o)) dedans.add(o);
        dedans.applyMatrix4(objet.matrix.compose(objet.position, objet.quaternion, objet.scale));
        rayons.salle.petit.add(dedans);
      }
      this.departs.set(p, { position: objet.position.clone(), quaternion: objet.quaternion.clone(), echelle: objet.scale.x });
      rayonDe(p)[p.pack !== undefined || ['carteGraphique', 'boitier'].includes(p.piece) ? 'gros' : 'petit'].add(objet);
    }
    const geante = fusionner(modele('carteGraphique', GEANTE.niveau), { matierePale: this.matieres.pale });
    installer(geante, { ...GEANTE, sol: GEANTE.y - 0.29, cap: Math.PI }, 'carteGraphique', GEANTE.echelle);
    vivants.push(geante);
    rayons.salle.gros.add(geante);
    // Les hélices qui tournent sortent du lot. Celles qui se ressemblent se dessinent en une fois.
    tout.updateMatrixWorld(true);
    const formes = new Map();
    for (const objet of vivants) {
      const { rotors } = objet.userData;
      for (const h of rotors) {
        if (!formes.has(h.geometry)) formes.set(h.geometry, { matiere: h.material, geante: objet.scale.x > 2, poses: [] });
        formes.get(h.geometry).poses.push({ matrice: h.matrixWorld.clone(), vitesse: h.userData.vitesse });
        h.removeFromParent();
      }
    }
    this.rotors = [...formes].map(([geometrie, { matiere, geante, poses }]) => {
      const lot = new InstancedMesh(geometrie, this.#matiere(matiere), poses.length);
      lot.frustumCulled = false;
      return Object.assign(lot, { geante, poses });
    });
    this.details = Object.values(rayons).map(({ petit }) => fusionner(petit, { remplacer: this.#matiere, sansFin: true }));
    this.groupe.add(...Object.values(rayons).map(({ gros }) => fusionner(gros, { remplacer: this.#matiere, sansFin: true })), ...this.details, ...this.rotors);
    this.groupe.traverse((o) => { o.receiveShadow = false; });
  }

  /** L'occasion du jour monte sur son socle ; vendue, il reste vide jusqu'au lendemain. */
  #promouvoir() {
    const { occasion } = this.partie.etat;
    jeter(this.promo);
    this.promo = null;
    if (occasion && !occasion.vendue) {
      const { type, niveau } = occasion;
      const place = K.produits.find((p) => p.occasion);
      const tenue = type === 'carteGraphique' && MODULES[nomPiece(type, niveau)] ? 'module' : type;
      const objet = installer(modele(type === 'carteGraphique' ? 'carteExposee' : type, niveau), { x: 0, z: 0, sol: 0, cap: 0 }, tenue, GROSSIS[type] * (type === 'boitier' ? 0.75 : 1.1));
      const pivot = new Group();
      pivot.add(objet);
      this.promo = fusionner(pivot, { remplacer: this.#matiere });
      this.promo.position.set(place.x, place.sol, place.z);
      this.groupe.add(this.promo);
    }
    const { x, texture } = this.fiche;
    x.fillStyle = '#17191c';
    x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#ffffff';
    x.font = `600 58px ${POLICE}`;
    if (this.promo) {
      x.fillText(nomPiece(occasion.type, occasion.niveau), 28, 78, 456);
      const avant = euros(CONFIG.pieces[occasion.type].modeles[occasion.niveau].prix);
      x.fillStyle = 'rgba(255, 255, 255, 0.6)';
      x.font = `400 44px ${POLICE}`;
      x.fillText(avant, 28, 138);
      x.fillRect(24, 122, x.measureText(avant).width + 8, 3);
      x.fillStyle = '#ff9b78';
      x.font = `600 86px ${POLICE}`;
      x.fillText(euros(this.partie.prixOccasion()), 26, 222, 460);
    } else {
      x.fillText('Vendue !', 28, 118);
      x.fillStyle = 'rgba(255, 255, 255, 0.7)';
      x.font = `400 42px ${POLICE}`;
      x.fillText('Une autre demain.', 28, 178);
    }
    texture.needsUpdate = true;
  }

  /** D'où part ce qu'on vient d'acheter, pour voler jusqu'à la main. */
  depart(produit) {
    if (!produit.occasion) return this.departs.get(produit);
    return { position: new Vector3(produit.x, produit.y, produit.z), quaternion: new Quaternion(), echelle: 1 };
  }

  /** Test de cartes en boucle sur les trois écrans : des crêtes qui défilent. */
  #peindreDemo() {
    const { x, texture } = this.demo;
    const t = this.temps;
    x.fillStyle = '#07090d';
    x.fillRect(0, 0, 512, 304);
    for (let k = 0; k < 15; k += 1) {
      const y = 92 + k * 14.5;
      const force = 12 + k * 2.6;
      x.beginPath();
      for (let i = 0; i <= 64; i += 1) {
        const u = i / 64;
        const bosse = Math.max(0, 1 - Math.abs(u - 0.5) * 2.3);
        const v = Math.sin(u * 17 + t * 1.3 + k * 0.9) + Math.sin(u * 31 - t * 1.9 + k * 1.7) * 0.6 + Math.sin(u * 7 + t * 0.6 + k) * 0.8;
        x.lineTo(u * 512, y - Math.max(0, v) * force * bosse);
      }
      x.lineTo(512, 304);
      x.lineTo(0, 304);
      x.fillStyle = '#07090d';
      x.fill();
      x.strokeStyle = `hsl(${(330 - k * 9 + t * 6) % 360}, 90%, ${46 + k * 1.6}%)`;
      x.lineWidth = 2;
      x.stroke();
    }
    x.fillStyle = '#ffffff';
    x.font = `500 21px ${POLICE}`;
    x.textAlign = 'left';
    x.fillText('Test en cours', 20, 38);
    x.textAlign = 'right';
    x.font = `600 30px ${POLICE}`;
    x.fillText(`${Math.round(164 + Math.sin(t * 0.7) * 9 + Math.sin(t * 2.3) * 4)} i/s`, 492, 41);
    texture.needsUpdate = true;
  }

  /** visible : on voit l'intérieur du magasin. dedans : on y est. distance : de la caméra à la devanture. */
  avancer(dt, { visible, dedans, distance }) {
    this.groupe.visible = visible && (dedans || distance < 19);
    if (!this.groupe.visible) return;
    this.temps += dt;
    if (this.promo) this.promo.rotation.y = this.temps * 0.45;
    const pres = dedans || distance < 5;
    for (const d of this.details) d.visible = pres;
    for (const lot of this.rotors) {
      lot.visible = pres || lot.geante;
      if (!lot.visible) continue;
      lot.poses.forEach(({ matrice, vitesse }, i) => lot.setMatrixAt(i, pose.makeRotationZ(this.temps * vitesse * (lot.geante ? 0.25 : 1)).premultiply(matrice)));
      lot.instanceMatrix.needsUpdate = true;
    }
    this.demo.attente -= dt;
    if (this.demo.attente > 0) return;
    this.demo.attente = pres ? 0.08 : 0.5;
    this.#peindreDemo();
  }
}
