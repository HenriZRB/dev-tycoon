import { CanvasTexture, Group, MeshBasicMaterial, PlaneGeometry } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { fusionner, jeter } from '../fusion.js';
import { apercu } from '../machines3d.js';
import { relief } from '../plan.js';
import { atelier, finir } from '../pieces/atelier.js';
import { FLEURIS } from './bouquets.js';
import { FELINS } from './felins.js';
import { MUR_CLAIR, MURAUX } from './murs.js';
import { PETITS } from './objets.js';
import { petitSapin } from './sapin.js';
import { AU_SOL } from './sol.js';

/** Décorations posées dans l'appartement. Tout ce qui ne bouge pas est fondu en quelques maillages. */

const FABRIQUES = { ...MURAUX, ...AU_SOL, ...PETITS, ...FLEURIS, ...FELINS, sapin: petitSapin };
/** Au-delà, les coutures, vis et cordes ne se voient plus. */
const DE_PRES = 2.6;

/** Une décoration neuve, avec ses parties animées. */
export const modeleDeco = (nom) => {
  const g = new Group();
  g.add(FABRIQUES[nom]());
  return g;
};

/** Ombre douce au pied d'un objet. */
function matiereOmbre() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const x = c.getContext('2d');
  const image = x.createImageData(64, 64);
  const lisse = (t) => t * t * (3 - 2 * t);
  const bord = (k) => lisse(Math.min(1, Math.max(0, (32 - Math.abs(k - 31.5)) / 20)));
  for (let i = 0; i < 64 * 64; i += 1) image.data[i * 4 + 3] = 255 * bord(i % 64) * bord(Math.floor(i / 64));
  x.putImageData(image, 0, 0);
  const m = new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.userData.sansOmbre = true;
  return m;
}

/** À appeler avant de poser quoi que ce soit : ajoute les matières de la déco. */
export function preparerDeco(matieres) {
  matieres.ombrePied = matiereOmbre();
}

export class Deco3D {
  constructor({ parent, scene, partie, matieres, collisions }) {
    Object.assign(this, { scene, partie, matieres, collisions });
    this.groupe = new Group();
    parent.add(this.groupe);
    this.fixes = null;
    this.vivants = [];
    this.boites = new Set();
    this.temps = 0;
    this.sauts = new Map();
    partie.sur('deco', ({ objet }) => {
      this.rafraichir();
      if (objet) this.sauts.set(objet.id, 0);
    });
    partie.sur('nouvelle-partie', () => this.rafraichir());
    this.rafraichir();
  }

  /** Éteint : plus de lueur, et les lampes deviennent de simples surfaces. */
  #eteindre(objet) {
    const { lumineux, imprimeNeon, imprime, halo, lumineuxEteint } = this.matieres;
    const retires = [];
    objet.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material === halo) retires.push(o);
      else if (o.material === lumineux) o.material = lumineuxEteint;
      else if (o.material === imprimeNeon) o.material = imprime;
      else if (o.userData.ecran) o.visible = false;
    });
    for (const o of retires) o.removeFromParent();
  }

  /** Adoucit les lueurs d'un néon accroché à un mur clair. */
  #tamiser(objet) {
    objet.traverse((o) => {
      if (o.material !== this.matieres.halo || o.parent.userData.vivant) return;
      o.geometry = o.geometry.clone();
      const { array } = o.geometry.attributes.color;
      for (let i = 0; i < array.length; i += 1) array[i] *= MUR_CLAIR;
    });
  }

  rafraichir() {
    const { etat } = this.partie;
    jeter(this.fixes);
    this.fixes = null;
    for (const v of this.vivants) {
      v.traverse((o) => {
        if (!o.isMesh) return;
        o.geometry.dispose();
        if (o.material.map?.isCanvasTexture && o.material.map !== this.matieres.imprime.map) {
          o.material.map.dispose();
          o.material.dispose();
        }
      });
      v.removeFromParent();
    }
    this.vivants = [];
    for (const b of this.boites) this.collisions.mobiles.delete(b);
    this.boites.clear();
    if (!etat.deco.length) return;

    const tout = new Group();
    for (const d of etat.deco) {
      const infos = CONFIG.deco[d.modele];
      const [l, h, p] = infos.taille;
      const objet = modeleDeco(d.modele);
      const clair = d.mur === 'est' || d.mur === 'sud';
      if (d.eteint) this.#eteindre(objet);
      else if (clair) this.#tamiser(objet);
      objet.position.set(d.x, d.y + this.#epaisseur(d, infos), d.z);
      objet.rotation.y = d.cap;
      if (!d.mur && !infos.plat) {
        const ombre = atelier();
        ombre.forme('ombrePied', new PlaneGeometry(l * (infos.pose === 'sol' ? 1.35 : 1.6), p * (infos.pose === 'sol' ? 1.35 : 1.6)), 0, 0.0016, 0, { rx: -Math.PI / 2, uvMonde: false });
        objet.add(finir(ombre));
      }
      objet.updateMatrixWorld(true);
      const animes = [];
      objet.traverse((o) => { if (o.userData.vivant) animes.push(o); });
      for (const a of animes) {
        // Le porteur garde la place de l'objet, l'animation bouge à l'intérieur.
        const porteur = new Group();
        a.parent.matrixWorld.decompose(porteur.position, porteur.quaternion, porteur.scale);
        a.removeFromParent();
        porteur.add(a);
        porteur.userData.anime = a;
        porteur.userData.eteint = d.eteint;
        porteur.userData.clair = clair;
        this.groupe.add(porteur);
        this.vivants.push(porteur);
        a.userData.animer({ temps: this.temps, dt: 9, heure: etat.heure, partie: this.partie, pres: 0, clair });
      }
      tout.add(objet);
      if (infos.pose === 'sol' && !infos.plat) {
        const [c, s] = [Math.abs(Math.cos(d.cap)), Math.abs(Math.sin(d.cap))];
        const [dx, dz] = [(l * c + p * s) / 2, (l * s + p * c) / 2];
        this.boites.add(this.collisions.mobile({ x0: d.x - dx, x1: d.x + dx, y0: d.y, y1: d.y + h, z0: d.z - dz, z1: d.z + dz, active: true }));
      }
    }
    this.fixes = fusionner(tout, {});
    this.groupe.add(this.fixes);
  }

  /** Un tapis posé en partie sur celui du salon passe par-dessus. */
  #epaisseur({ x, z }, { plat, taille }) {
    return plat ? relief(x, z, taille[0] * 0.42) : 0;
  }

  /** Ce qu'on peut viser : { objet, point, rayon }. */
  cibles() {
    return this.partie.etat.deco.map((objet) => {
      const infos = CONFIG.deco[objet.modele];
      const [l, h, p] = infos.taille;
      const avance = objet.mur ? p / 2 : 0;
      return {
        objet, infos,
        x: objet.x + Math.sin(objet.cap) * avance,
        y: objet.y + (infos.plat ? 0.01 : h * 0.5),
        z: objet.z + Math.cos(objet.cap) * avance,
        rayon: Math.min(0.42, Math.max(0.06, Math.max(l, h) * 0.36)),
      };
    });
  }

  /** Aperçu blanc à la place trouvée, ou rien. */
  montrerFantome(cible) {
    const cle = cible?.deco ?? '';
    if (cle !== this.cleFantome) {
      this.cleFantome = cle;
      jeter(this.fantome);
      this.fantome = null;
      if (cible) {
        const objet = modeleDeco(cible.deco);
        // Une lueur ou un écran n'a pas d'épaisseur : l'aperçu s'en passe.
        const plats = [];
        objet.traverse((o) => { if (o.material === this.matieres.halo || o.userData.ecran) plats.push(o); });
        for (const o of plats) o.removeFromParent();
        this.fantome = apercu(objet, this.matieres);
        this.scene.add(this.fantome);
      }
    }
    if (!cible) return;
    this.fantome.position.set(cible.x, cible.y + 0.0015 + this.#epaisseur(cible, CONFIG.deco[cible.deco]), cible.z);
    this.fantome.rotation.y = cible.cap;
  }

  avancer(dt, camera) {
    this.temps += dt;
    const { etat } = this.partie;
    if (this.fixes) {
      const pres = this.partie.etat.deco.some((d) => Math.hypot(d.x - camera.position.x, d.z - camera.position.z) < DE_PRES);
      for (const m of this.fixes.userData.fins) m.visible = pres;
    }
    for (const v of this.vivants) {
      if (v.userData.eteint) continue;
      const pres = camera.position.distanceTo(v.position);
      if (pres > 9) continue;
      v.userData.anime.userData.animer({ temps: this.temps, dt, heure: etat.heure, partie: this.partie, pres, clair: v.userData.clair });
    }
  }
}
