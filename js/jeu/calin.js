import { Euler, MathUtils, Quaternion, Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';

/** Caresser un chat : on se penche tout près, il ferme les yeux et ronronne. On reste tant qu'on veut. */

const lisse = (t) => t * t * (3 - 2 * t);
/** Distance à laquelle on s'approche, et ce qu'on voit alors. */
const PRES = 0.62;
const CHAMP = 50;
/** Il faut rester un peu pour que ça compte. */
const DELAI = 1.3;
const vers = new Vector3();
const place = new Vector3();

export class Calin {
  /** surFin : la caméra est revenue. surContent : le chat est content (une fois par câlin). */
  constructor({ moteur, joueur, chats, sons, surFin, surContent }) {
    Object.assign(this, { moteur, joueur, chats, sons, surFin, surContent });
    this.actif = false;
    this.sens = 0;
    this.t = 0;
    this.de = { p: new Vector3(), q: new Quaternion(), champ: 0 };
    this.vers = new Quaternion();
  }

  #partir() {
    const { camera } = this.moteur;
    this.de.p.copy(camera.position);
    this.de.q.copy(camera.quaternion);
    this.de.champ = camera.fov;
  }

  ouvrir(id) {
    const chat = this.chats.get(id);
    if (!chat || chat.esprit.bond) return false;
    Object.assign(this, { id, chat, actif: true, sens: 1, t: 0, duree: 0, donne: false });
    this.#partir();
    chat.esprit.caline = true;
    // De quel côté on arrive : on ne bouge plus de là, même s'il se tortille.
    this.cote = Math.atan2(this.joueur.yeux.x - chat.esprit.x, this.joueur.yeux.z - chat.esprit.z);
    document.body.dataset.repos = 'calin';
    return true;
  }

  /** direct : sans se redresser doucement, par exemple pour ouvrir le menu. */
  fermer(direct = false) {
    if (!this.actif) return;
    const { camera } = this.moteur;
    this.actif = false;
    this.sens = -1;
    this.t = direct ? 1 : 0;
    this.chat.esprit.relacher();
    this.#partir();
    delete document.body.dataset.repos;
    const e = new Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    this.joueur.cap = e.y - Math.PI;
    this.joueur.tangage = MathUtils.clamp(e.x, -1.1, 1);
    if (direct) this.#finir();
  }

  #finir() {
    const { camera, champ } = this.moteur;
    this.sens = 0;
    camera.fov = champ;
    camera.updateProjectionMatrix();
    this.surFin();
  }

  cadrer(dt) {
    const { camera, champ, taille } = this.moteur;
    const { joueur, de } = this;
    joueur.avancer(0, {});
    this.t = Math.min(1, this.t + dt / (this.sens > 0 ? 0.75 : 0.4));
    const k = lisse(this.t);
    const debout = taille.h > taille.l;
    camera.fov = MathUtils.lerp(de.champ, this.sens > 0 ? (debout ? 62 : CHAMP) : champ, k);
    camera.updateProjectionMatrix();
    if (this.sens < 0) {
      this.vers.setFromEuler(new Euler(joueur.tangage, Math.PI + joueur.cap, 0, 'YXZ'));
      camera.position.lerpVectors(de.p, joueur.yeux, k);
      camera.quaternion.slerpQuaternions(de.q, this.vers, k);
      if (this.t === 1) this.#finir();
      return;
    }
    const { x, y, z } = this.chat.esprit;
    this.duree += dt;
    if (this.duree > DELAI && !this.donne) {
      this.donne = true;
      this.surContent(this.id, CONFIG.chats.liste[this.id].nom);
    }
    const recul = debout ? PRES * 1.25 : PRES;
    // La respiration, et la main qui va et vient.
    const bouge = Math.sin(this.duree * 0.9) * 0.012;
    place.set(x + Math.sin(this.cote) * recul, Math.min(Math.max(y + 0.5, joueur.position.y + 0.55), joueur.yeux.y + 0.12) + bouge, z + Math.cos(this.cote) * recul);
    camera.position.lerpVectors(de.p, place, k);
    vers.set(x, y + 0.14, z).sub(place);
    this.vers.setFromEuler(new Euler(Math.atan2(vers.y, Math.hypot(vers.x, vers.z)), Math.PI + Math.atan2(vers.x, vers.z), 0, 'YXZ'));
    camera.quaternion.slerpQuaternions(de.q, this.vers, k);
  }
}
