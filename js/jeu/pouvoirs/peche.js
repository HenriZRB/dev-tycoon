import { Euler, Quaternion, Vector3 } from '../../lib/three.js';
import { canne, flotteur } from '../../monde/pouvoirs/bocaux.js';
import { Fil } from '../../monde/pouvoirs/pelote.js';
import { FOURGON_SOLIDE, PRIS_A_LA_LIGNE } from '../../textes-pouvoirs.js';
import { lancerRayon } from '../../monde/pouvoirs/rayon.js';

/**
 * Pêche au gros : on garde appuyé, la ligne file et ferre ce qu'on vise ; la prise pend au bout, on la promène ; on lâche, elle repart
 * là où l'on regarde. Une voiture éclate à l'arrivée, un robot roule et râle, un colis vient tout seul dans les mains.
 */

const FILER = 46;
const AIDE = 0.17;
/** À quelle distance pend la prise. */
const LOIN = { voiture: 6.2, robot: 3.6 };
const [d, p, bout, voulu] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [e, q] = [new Euler(), new Quaternion()];
const touche = { t: 0, axe: null, boite: null };
const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

export class Peche {
  constructor(j) {
    this.j = j;
    /** null, 'file' (la ligne part), 'tient' (quelque chose y pend) ou 'rentre'. */
    this.etat = null;
    this.t = 0;
    this.cible = null;
    this.prise = null;
    this.long = 0;
    const bambou = canne();
    this.pointe = bambou.userData.pointe;
    this.canne = j.mains.tendre(bambou, 0.225, -0.2, -0.5);
    this.fil = new Fil(j.scene, { points: 22, teinte: '#fff6dd' });
    this.flotteur = flotteur();
    this.flotteur.scale.setScalar(4.2);
    this.flotteur.visible = false;
    j.scene.add(this.flotteur);
    this.p = new Vector3();
    this.v = new Vector3();
    this.repere = null;
    /** Secondes avant de regarder de nouveau ce qui mordrait : huit fois par seconde suffisent. */
    this.attente = 0;
  }

  appuyer() {
    const { j } = this;
    if (this.etat) this.#ranger();
    this.cible = j.viser(j.regles.reglage('peche', 'portee'), AIDE, j.prises());
    this.etat = 'file';
    this.t = 0;
    j.mains.prendre('tient');
    this.canne.visible = true;
    this.#pointe(this.p);
    j.sons.jouer('lancer');
  }

  annuler() {
    if (this.prise) this.#rendre();
    this.#ranger();
  }

  arreter() {
    this.annuler();
  }

  lacher() {
    if (this.etat === 'tient') this.#jeter();
    else if (this.etat === 'file') this.cible = null;
    if (this.etat) Object.assign(this, { etat: 'rentre', t: 0 });
  }

  /** Le bout de la canne, dans le monde. */
  #pointe(sortie) {
    this.j.camera.updateMatrixWorld();
    return this.pointe.getWorldPosition(sortie);
  }

  #ranger() {
    this.etat = null;
    this.cible = null;
    this.fil.visible = false;
    this.flotteur.visible = false;
    this.canne.visible = false;
    this.j.mains.prendre(null);
  }

  /** Repose la prise là où elle était : on n'en veut plus. */
  #rendre() {
    const { j, prise } = this;
    if (prise.place) {
      prise.place.tenue = false;
      j.flottaison.rendre(prise.place);
    } else j.robots3d.tirer(prise.id, null);
    this.prise = null;
  }

  /** La ligne est arrivée : ça mord. */
  #ferrer() {
    const { j, cible } = this;
    if (!j.regles.lancer('peche')) {
      j.sons.jouer('vide');
      this.cible = null;
      return;
    }
    j.sons.jouer('ferrer');
    j.secouer(0.14);
    if (cible.genre === 'objet') {
      j.saisir(cible);
      Object.assign(this, { etat: 'rentre', t: 0 });
      return;
    }
    if (cible.genre === 'robot') {
      j.robots3d.projeter(cible.id, p.set(0, 0, 1), { force: 0.2, haut: 1.6, vrille: 0.6, cris: PRIS_A_LA_LIGNE.robots });
      this.prise = { id: cible.id, genre: 'robot' };
    } else {
      if (cible.c?.course) {
        // Le fourgon du livreur ne quitte pas le sol : la ligne casse.
        cible.c.tangue += 2.4;
        j.dire(cible.voiture, auHasard(FOURGON_SOLIDE), 2.6);
        j.sons.jouer('vide');
        this.cible = null;
        return;
      }
      const place = j.flottaison.prendre(cible);
      if (!place) {
        this.cible = null;
        return;
      }
      place.tenue = true;
      this.prise = { place, genre: 'voiture', cible: place.cible };
      j.carambolage.vider(place.cible);
      this.v.set(0, 0, 0);
    }
    this.etat = 'tient';
    this.t = 0;
  }

  /** On lâche tout, d'un grand geste. */
  #jeter() {
    const { j, prise } = this;
    j.joueur.regard(d);
    const force = j.regles.reglage('peche', 'force');
    j.sons.jouer('jeter');
    j.mains.gester('pousse', 0.24);
    if (prise.place) {
      const { place } = prise;
      const { cible } = place;
      p.copy(d).multiplyScalar(force).addScaledVector(this.v, 0.35);
      p.y += 3.2;
      j.carambolage.jeter(cible, place.p, place.q, p);
      place.tenue = false;
      j.flottaison.oublier(place);
    } else {
      j.robots3d.tirer(prise.id, null);
      j.robots3d.projeter(prise.id, d.setY(0).normalize(), { force: force * 0.42, haut: 3.4 + 2 * Math.max(0, j.joueur.tangage), vrille: 5 });
    }
    this.prise = null;
  }

  avancer(dt) {
    if (!this.etat) {
      this.attente -= dt;
      if (this.attente <= 0) this.#montrer();
      return;
    }
    const { j } = this;
    this.t += dt;
    // Elle plie sous le poids, et fouette quand on lance.
    const plie = this.etat === 'tient' ? -0.16 + 0.03 * Math.sin(this.t * 7) : this.etat === 'file' ? 0.3 * Math.max(0, 1 - this.t * 6) : 0;
    this.canne.rotation.x += (plie - this.canne.rotation.x) * Math.min(1, dt * 14);
    this.#pointe(bout);
    if (this.etat === 'file') this.#filer(dt);
    else if (this.etat === 'tient') this.#promener(dt);
    else {
      // La ligne revient à la canne.
      this.p.lerp(bout, 1 - Math.exp(-dt * 13));
      if (this.t > 0.32) {
        this.#ranger();
        return;
      }
    }
    if (!this.etat) return;
    const tendu = this.etat === 'tient' ? 0.05 : 0.22;
    const { p: loin, t } = this;
    this.fil.visible = true;
    this.fil.tracer((k, s) => {
      s.lerpVectors(bout, loin, k);
      s.y -= Math.sin(k * Math.PI) * tendu * bout.distanceTo(loin) * 0.4;
      if (this.etat !== 'tient') s.x += Math.sin(k * 14 + t * 30) * 0.05 * Math.sin(k * Math.PI);
      return s;
    }, j.camera, 0.02);
    this.flotteur.visible = true;
    this.flotteur.position.copy(loin);
    this.flotteur.rotation.set(0.4 * Math.sin(t * 5), t, 0.4 * Math.cos(t * 4));
  }

  /** Ce qu'on ferrerait en appuyant : un cercle discret dessous, tant que la pêche est en main. */
  #montrer() {
    const { j } = this;
    this.attente = 0.12;
    const pret = j.regles.choisi === 'peche' && !j.tenu && j.regles.empeche() === null;
    const cible = pret ? j.viser(j.regles.reglage('peche', 'portee'), AIDE, j.prises()) : null;
    if (!cible) {
      j.effets.lacher(this.repere);
      this.repere = null;
      return;
    }
    this.repere ??= j.effets.tenir('viseur');
    Object.assign(this.repere, { x: cible.x, y: (cible.sol ?? cible.y - 0.75) + 0.05, z: cible.z, a: cible.rayon * 1.3, angle: j.temps * 0.5, force: 0.55 });
  }

  #filer(dt) {
    const { j, cible } = this;
    if (this.repere) {
      j.effets.lacher(this.repere);
      this.repere = null;
    }
    if (cible) {
      if (cible.genre === 'objet') p.set(cible.x, cible.y, cible.z);
      else j.situer(cible, p);
    } else p.copy(bout).addScaledVector(j.joueur.regard(d), 13).setY(Math.max(0.1, bout.y + d.y * 13 - 1));
    d.copy(p).sub(this.p);
    const loin = d.length();
    const pas = FILER * dt;
    if (loin > pas) {
      this.p.addScaledVector(d, pas / loin);
      return;
    }
    this.p.copy(p);
    if (cible) this.#ferrer();
    if (this.etat === 'file' && !this.cible) Object.assign(this, { etat: 'rentre', t: 0 });
  }

  /** La prise suit le regard, avec du retard : elle balance au bout du fil. */
  #promener(dt) {
    const { j, prise } = this;
    const { joueur, collisions } = j;
    joueur.regard(d);
    // Un mur entre les deux : elle reste devant.
    lancerRayon(collisions, joueur.yeux, d, LOIN[prise.genre] + 2, touche);
    const loin = Math.max(2.6, Math.min(LOIN[prise.genre], touche.boite?.touche ? LOIN[prise.genre] : touche.t - 2));
    voulu.copy(joueur.yeux).addScaledVector(d, loin);
    const sol = collisions.sol(voulu.x, voulu.z, voulu.y + 1) ?? 0;
    voulu.y = Math.max(sol + (prise.place ? 0.9 : 1.1), voulu.y - (prise.place ? 0.7 : 0));
    if (prise.place) {
      const { place } = prise;
      const k = 1 - Math.exp(-dt * 30);
      p.copy(voulu).sub(place.p);
      this.v.addScaledVector(p, dt * 34).multiplyScalar(Math.exp(-dt * 6.5));
      place.p.addScaledVector(this.v, dt);
      // Elle penche en balançant, et tourne sur elle-même sans se presser.
      e.set(Math.max(-0.6, Math.min(0.6, this.v.z * 0.05)), this.t * 0.5 + joueur.cap, Math.max(-0.6, Math.min(0.6, -this.v.x * 0.05)), 'YXZ');
      place.q.slerp(q.setFromEuler(e), k * 0.35);
      this.p.set(0, 1.45, 0).applyQuaternion(place.q).add(place.p);
    } else {
      j.robots3d.tirer(prise.id, voulu, dt);
      j.robots3d.vues.get(prise.id).corps.pantin.sommet(this.p);
    }
  }
}
