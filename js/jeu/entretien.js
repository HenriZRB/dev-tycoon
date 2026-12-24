import { Euler, MathUtils, Quaternion, Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { $, creer, texte, typo } from '../ui/dom.js';
import { Pitch } from './pitch.js';

/** Parler à un investisseur : la caméra se tourne vers lui, sa phrase s'affiche, et l'on choisit sa réponse. */

const lisse = (t) => t * t * (3 - 2 * t);
/** Champ de vision pendant l'entretien, et distance : on vient s'asseoir en face. */
const CHAMP = 46;
const DISTANCE = 1.75;
const tete = new Vector3();
const vers = new Vector3();
const place = new Vector3();

export class Entretien {
  /** surFin : la caméra est revenue. */
  constructor({ moteur, partie, joueur, sons, surFin }) {
    Object.assign(this, { moteur, partie, joueur, sons, surFin });
    this.racine = $('dialogue');
    this.actif = false;
    this.sens = 0;
    /** Change à chaque nouvelle phrase : la manette se replace. */
    this.page = 0;
    this.de = { p: new Vector3(), q: new Quaternion(), champ: 0 };
    this.vers = new Quaternion();
    addEventListener('keydown', (e) => {
      // La touche elle-même, pas son caractère : sur un clavier français, le 1 du haut écrit « & ».
      const [, n] = /^(?:Digit|Numpad)([1-9])$/.exec(e.code) ?? [];
      if (this.actif && n && !e.repeat) this.#boutons()[n - 1]?.click();
    });
  }

  #boutons() {
    return [...$('dialogue-choix').children];
  }

  depart = () => this.#boutons()[0];

  ouvrir(qui, personne) {
    const { camera } = this.moteur;
    Object.assign(this, { qui, personne, actif: true, sens: 1, t: 0, pitch: new Pitch(this.partie, qui) });
    this.de.p.copy(camera.position);
    this.de.q.copy(camera.quaternion);
    this.de.champ = camera.fov;
    this.racine.hidden = false;
    document.body.dataset.repos = 'dialogue';
    texte($('dialogue-nom'), CONFIG.investisseurs.liste[qui].nom);
    this.#rendre();
  }

  #rendre() {
    const { pitch, personne } = this;
    if (pitch.fini) {
      this.fermer();
      return;
    }
    this.page += 1;
    texte($('dialogue-phrase'), typo(pitch.phrase));
    $('dialogue-choix').replaceChildren(...pitch.choix.map((c) => creer('button', {
      type: 'button',
      classe: `${c.fort ? 'fort' : ''}${c.cher ? ' cher' : ''}`.trim(),
      clic: () => {
        this.sons.jouer('tourner');
        c.agir();
        this.#rendre();
      },
    }, creer('b', { texte: typo(c.texte) }), c.detail ? creer('span', { texte: c.detail }) : null)));
    // Il parle le temps de dire sa phrase.
    personne.parle = true;
    this.parole = Math.min(3.2, 0.7 + pitch.phrase.length * 0.028);
    this.sons.jouer('voix');
  }

  /** direct : sans revenir doucement, par exemple pour ouvrir le menu. */
  fermer(direct = false) {
    if (!this.actif) return;
    const { camera } = this.moteur;
    this.actif = false;
    this.sens = -1;
    this.t = direct ? 1 : 0;
    this.personne.parle = false;
    this.de.p.copy(camera.position);
    this.de.q.copy(camera.quaternion);
    this.de.champ = camera.fov;
    this.racine.hidden = true;
    delete document.body.dataset.repos;
    // On garde le regard sur la personne qu'on quitte.
    const e = new Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    this.joueur.cap = e.y - Math.PI;
    this.joueur.tangage = e.x;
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
    const { joueur, personne: p, de } = this;
    joueur.avancer(0, {});
    this.t = Math.min(1, this.t + dt / (this.sens > 0 ? 0.6 : 0.35));
    const k = lisse(this.t);
    const debout = taille.h > taille.l;
    // Debout, l'image est étroite : le même champ montrerait un visage immense.
    const vise = this.sens > 0 ? (debout ? 54 : CHAMP) : champ;
    camera.fov = MathUtils.lerp(de.champ, vise, k);
    camera.updateProjectionMatrix();
    if (this.sens > 0) {
      // Le visage se place dans le haut de l'image, au-dessus des réponses.
      tete.set(p.x, p.y + (p.assis ? 1.12 : 1.53) * p.taille, p.z);
      place.subVectors(joueur.yeux, tete).setY(0);
      place.setLength(Math.min(place.length(), debout ? DISTANCE * 0.86 : DISTANCE)).add(tete);
      place.y = p.assis ? 1.3 : joueur.yeux.y;
      camera.position.lerpVectors(de.p, place, k);
      vers.subVectors(tete, place);
      const cap = Math.atan2(vers.x, vers.z);
      const tangage = Math.atan2(vers.y, Math.hypot(vers.x, vers.z)) - MathUtils.degToRad(vise) * (debout ? 0.2 : 0.23);
      this.vers.setFromEuler(new Euler(tangage, Math.PI + cap, 0, 'YXZ'));
      camera.quaternion.slerpQuaternions(de.q, this.vers, k);
      this.parole -= dt;
      if (this.parole <= 0) p.parle = false;
    } else {
      this.vers.setFromEuler(new Euler(joueur.tangage, Math.PI + joueur.cap, 0, 'YXZ'));
      camera.position.lerpVectors(de.p, joueur.yeux, k);
      camera.quaternion.slerpQuaternions(de.q, this.vers, k);
      if (this.t === 1) this.#finir();
    }
  }
}
