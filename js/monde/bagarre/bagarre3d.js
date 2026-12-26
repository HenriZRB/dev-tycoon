import { Matrix4, Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { REPLIQUES } from '../../textes-bagarre.js';
import { Chute } from '../gens/chute.js';

/**
 * Chercher des noises aux passants, façon dessin animé. Une claque ou un coup de pied les couche ; ils se relèvent, et selon leur caractère
 * ils s'excusent, s'enfuient, ou rendent les coups. Personne ne se fait mal. Une voiture tapée tangue, klaxonne, et finit par sauter.
 */

const { souffle: SOUFFLE, bagarreurs, peureux, voiture: TOLE } = CONFIG.bagarre;
/** Un bagarreur : sa vitesse, la distance où il s'arrête, où sa claque porte, et celle où il laisse tomber. */
const [VITE, CONTACT, PORTE, ABANDON] = [2.5, 1.12, 1.62, 13];
/** Secondes : bras levé (de quoi reculer), claque, puis il reprend son souffle. */
const [ARMER, CLAQUER, SOUFFLER] = [0.52, 0.16, 0.75];
/** Le temps se fige un instant quand le coup porte. */
const ARRET = { kick: 0.075, claque: 0.055 };
/** Une voiture oublie les coups au bout de ces secondes. */
const OUBLI = 14;

const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const [p, v] = [new Vector3(), new Vector3()];
const m = new Matrix4();

export class Bagarre3D {
  /** dire(personne, phrase, duree). surPrend(dir, tombe) : le joueur vient de prendre une claque ; tombe : c'est celle de trop. */
  constructor({ rue, collisions, partie, sons, particules, pouvoirs, dire, surPrend }) {
    Object.assign(this, { passants: rue.passants, collisions, partie, sons, particules, pouvoirs, dire, surPrend });
    this.fiches = new Map();
    this.toles = new Map();
    this.arret = 0;
    this.temps = 0;
    /** Claques reçues par le joueur dans la bagarre en cours. */
    this.recues = 0;
    partie.sur('nouvelle-partie', () => this.arreter());
    pouvoirs.surSouffle = (point, rayon) => this.#souffler(point, rayon);
  }

  /** Ce qu'on sait d'un passant : son caractère ne change jamais. */
  #fiche(q) {
    if (!this.fiches.has(q)) {
      const r = (this.passants.liste.indexOf(q) * 0.618 + 0.21) % 1;
      const chute = new Chute(q.personne, this.collisions);
      q.personne.chute = chute;
      this.fiches.set(q, { q, chute, humeur: r < bagarreurs ? 'bagarreur' : r < bagarreurs + peureux ? 'peureux' : 'zen', etat: null, t: 0, souffle: SOUFFLE, suite: 0, dernier: -9, attend: 0 });
    }
    return this.fiches.get(q);
  }

  /** Celui contre qui on se bat : { personne, reste } (chutes avant qu'il s'avoue vaincu), ou null. */
  get adversaire() {
    for (const f of this.fiches.values()) if (f.fache && f.etat) return { personne: f.q.personne, reste: f.souffle };
    return null;
  }

  /* Qui peut-on toucher ? */

  /** Passants à portée de regard, au même niveau : { q, x, y, z }. */
  * #cibles(joueur) {
    for (const q of this.passants.liste) {
      const { personne } = q;
      if (!personne.visible || Math.abs(personne.y - joueur.position.y) > 1.6) continue;
      const f = this.fiches.get(q);
      if (f?.etat === 'vaincu') continue;
      const { x, y, z } = f?.chute.etat === 'tombe' ? f.chute.pantin.milieu : p.set(personne.x, personne.y + 1.15, personne.z);
      yield { q, x, y, z };
    }
  }

  pres(joueur, distance) {
    for (const { x, z } of this.#cibles(joueur)) if (Math.hypot(x - joueur.position.x, z - joueur.position.z) < distance) return true;
    return false;
  }

  /** Celui qu'un coup toucherait : { q, x, y, z, distance }, ou null. */
  aPortee(joueur, portee = 2) {
    let choisi = null;
    for (const c of this.#cibles(joueur)) {
      const [dx, dz] = [c.x - joueur.position.x, c.z - joueur.position.z];
      const distance = Math.hypot(dx, dz);
      if (distance > (choisi?.distance ?? portee) || (distance > 0.5 && Math.abs(angle(Math.atan2(dx, dz) - joueur.cap)) > 0.75)) continue;
      choisi = { ...c, distance };
    }
    return choisi;
  }

  /** La voiture que touche la main : { cible, x, y, z, distance } (le point de tôle le plus proche), ou null. */
  voiture(joueur, portee = 1.25) {
    const { position, cap } = joueur;
    let choisie = null;
    for (const cible of this.pouvoirs.carambolage.cibles()) {
      const { voiture } = cible;
      const [dx, dz] = [position.x - voiture.x, position.z - voiture.z];
      if (Math.abs(dx) + Math.abs(dz) > 8 || position.y > voiture.y + 1.4) continue;
      const [s, c] = [Math.sin(voiture.cap), Math.cos(voiture.cap)];
      const { long: [avant, arriere], large } = voiture.m;
      const le = Math.max(-arriere, Math.min(avant, dx * s + dz * c));
      const tr = Math.max(-large, Math.min(large, dx * c - dz * s));
      const [x, z] = [voiture.x + le * s + tr * c, voiture.z + le * c - tr * s];
      const distance = Math.hypot(x - position.x, z - position.z);
      if (distance > (choisie?.distance ?? portee) || (distance > 0.15 && Math.abs(angle(Math.atan2(x - position.x, z - position.z) - cap)) > 0.95)) continue;
      choisie = { cible, x, y: voiture.y + 0.85, z, distance };
    }
    return choisie;
  }

  /* Les coups */

  /** Un passant prend un coup. dir : vers où il part, à plat. Renvoie combien de coups il a pris de suite. */
  frapper(q, quoi, dir) {
    const f = this.#fiche(q);
    const { personne } = q;
    const { bagarre } = this.partie;
    const kick = quoi === 'kick';
    const parTerre = f.chute.etat === 'tombe';
    f.suite = parTerre && this.temps - f.dernier < 1.8 ? f.suite + 1 : 1;
    f.dernier = this.temps;
    const impact = parTerre ? f.chute.pantin.milieu.clone() : new Vector3(personne.x, personne.y + (kick ? 1.0 : 1.5), personne.z);
    this.arret = ARRET[quoi];
    this.particules.etincelles(impact, kick ? 26 : 18);
    this.sons.jouer(kick ? 'bam' : 'claque');
    if (!parTerre) this.#tomber(f, true);
    const loin = (kick ? bagarre.a('ressort') : bagarre.a('moufle')) ? 1.9 : 1;
    if (kick) f.chute.pantin.frapper(dir, { force: 4.4 * loin ** 0.5, haut: (parTerre ? 2.6 : 2.9) * loin, y: parTerre ? impact.y : personne.y + 0.95 });
    else f.chute.pantin.frapper(dir, { force: (parTerre ? 3.2 : 4.1) * loin ** 1.4, haut: (parTerre ? 1.8 : 1.5) * loin, y: parTerre ? impact.y : personne.y + 1.5, large: 0.3, vrille: parTerre ? 0 : -6 });
    if (!kick && bagarre.a('toupie')) this.#tournoyer(q, impact);
    return f.suite;
  }

  /** Il lâche sa promenade et s'écroule. compte : ça lui coûte un souffle. */
  #tomber(f, compte) {
    const { q, chute } = f;
    const { personne } = q;
    v.set(Math.sin(personne.cap) * personne.allure, 0, Math.cos(personne.cap) * personne.allure);
    if (!chute.tomber(v)) return;
    Object.assign(personne, { allure: 0, attitude: 'accroupi', regarde: null });
    const premiere = !f.etat;
    if (premiere) Object.assign(f, { souffle: SOUFFLE, fache: false });
    if (compte) f.souffle -= 1;
    Object.assign(q, { hors: true, parTerre: true });
    Object.assign(f, { etat: 'tombe', t: 0 });
    this.dire(personne, auHasard(premiere ? REPLIQUES.tombe : REPLIQUES.encore), 1.6);
  }

  /** La toupie : tout le monde autour y passe aussi. */
  #tournoyer(sauf, centre) {
    for (const q of this.passants.liste) {
      const { personne } = q;
      const [dx, dz] = [personne.x - centre.x, personne.z - centre.z];
      const d = Math.hypot(dx, dz);
      if (q === sauf || !personne.visible || d > 3.4) continue;
      const f = this.#fiche(q);
      if (f.chute.etat !== 'tombe') this.#tomber(f, true);
      f.chute.pantin.frapper(v.set(dx / (d || 1), 0, dz / (d || 1)), { force: 4.6, haut: 2.4, y: personne.y + 1.2, vrille: -5 });
    }
  }

  /** Une explosion tout près : on s'envole, on se relève, on n'en veut à personne. */
  #souffler(point, rayon) {
    for (const q of this.passants.liste) {
      const { personne } = q;
      const [dx, dz] = [personne.x - point.x, personne.z - point.z];
      const d = Math.hypot(dx, dz);
      if (!personne.visible || d > rayon * 1.5 || Math.abs(personne.y - point.y) > 3) continue;
      const f = this.#fiche(q);
      if (f.chute.etat !== 'tombe') this.#tomber(f, false);
      f.chute.pantin.frapper(v.set(dx / (d || 1), 0, dz / (d || 1)), { force: 6.5 * (1 - d / (rayon * 2.4)), haut: 4.4 * (1 - d / (rayon * 2.6)), y: personne.y + 0.8, large: 0.8 });
    }
  }

  /** On tape une voiture. dir : vers où. Renvoie vrai si elle saute. */
  cogner({ cible, x, y, z }, quoi, dir) {
    const { voiture, c } = cible;
    const point = p.set(x, y, z);
    const coups = (this.toles.get(voiture)?.n ?? 0) + 1;
    this.arret = ARRET[quoi];
    this.particules.etincelles(point, 22);
    this.pouvoirs.effets.tolerie(point, 5, `#${voiture.couleur.getHexString()}`, 0.5);
    this.sons.jouer(quoi === 'kick' ? 'bam' : 'claque');
    this.sons.jouer('ferraille', 0.8);
    if (coups >= TOLE || this.partie.bagarre.a('boum')) {
      this.toles.delete(voiture);
      const parti = this.pouvoirs.carambolage.ficeler(cible, { dir: v.copy(dir), rayon: 3, sec: true });
      if (parti === true) return true;
    }
    this.toles.set(voiture, { n: coups, t: OUBLI });
    if (c) {
      c.tangue += 1.5;
      c.roule += 2.2;
    } else this.#ballotter(voiture);
    if (c && Math.random() < 0.6) this.sons.jouer('klaxon', 0.7);
    if (c || voiture.conduite) this.dire(voiture, auHasard(REPLIQUES.voiture), 2.2);
    return false;
  }

  /** Une voiture garée se balance sur ses roues, et son alarme se déclenche. */
  #ballotter(voiture) {
    Object.assign(this.toles.get(voiture), { balance: 1, alarme: 3 });
  }

  /* À chaque image */

  avancer(dt, joueur, { dehors, calme }) {
    this.temps += dt;
    this.#toles(dt);
    if (!dehors) {
      if (this.fiches.size) this.arreter();
      return;
    }
    if (this.arret > 0) {
      this.arret -= dt;
      return;
    }
    for (const f of this.fiches.values()) if (f.etat) this.#vivre(f, dt, joueur, calme);
    if (!this.adversaire) this.recues = 0;
  }

  /** On n'est plus dehors, ou tout recommence : chacun retourne à sa promenade. */
  arreter() {
    for (const f of this.fiches.values()) {
      if (!f.etat) continue;
      f.chute.arreter();
      Object.assign(f, { etat: null, fache: false });
      this.passants.reprendre(f.q);
    }
    this.recues = 0;
  }

  #toles(dt) {
    for (const [voiture, k] of this.toles) {
      k.t -= dt;
      // Un éclair ou l'explosion d'à côté l'a prise : ce n'est plus à nous de la bouger.
      if (voiture.libre && voiture.libre !== voiture.secousse) {
        this.toles.delete(voiture);
        continue;
      }
      if (k.balance > 0) {
        k.balance = Math.max(0, k.balance - dt / 1.6);
        if (k.balance < k.alarme / 3 && k.alarme > 0) {
          k.alarme -= 1;
          this.sons.jouer('klaxon', 0.45);
        }
        const a = k.balance ** 2;
        const ici = m.makeRotationY(voiture.cap - Math.PI / 2).setPosition(voiture.x, voiture.y, voiture.z);
        const penche = new Matrix4().makeRotationX(0.055 * a * Math.sin(k.t * 21)).setPosition(0, 0.012 * a * Math.abs(Math.sin(k.t * 21)), 0);
        voiture.libre = k.balance > 0 ? (voiture.secousse ??= new Matrix4()).multiplyMatrices(ici, penche) : null;
        voiture.cligno = k.balance > 0 ? 2 : 0;
      }
      if (k.t <= 0) this.toles.delete(voiture);
    }
  }

  #vivre(f, dt, joueur, calme) {
    const { q, chute } = f;
    const { personne: g } = q;
    f.t += dt;
    if (f.etat === 'tombe') {
      const fini = chute.avancer(dt);
      if (fini === 'releve') g.attitude = f.souffle > 0 || f.humeur !== 'bagarreur' ? 'accroupi' : 'vaincu';
      if (fini === 'debout') {
        q.parTerre = false;
        this.#decider(f, joueur);
      }
      return;
    }
    const [dx, dz] = [joueur.position.x - g.x, joueur.position.z - g.z];
    const d = Math.hypot(dx, dz);
    const vers = Math.atan2(dx, dz);
    const tourner = (vitesse) => { g.cap += angle(vers - g.cap) * Math.min(1, dt * vitesse); };
    const passer = (etat, attitude) => Object.assign(f, { etat, t: 0 }) && (g.attitude = attitude);
    g.regarde = joueur.yeux;
    if (f.etat === 'boude') {
      tourner(4);
      if (f.t > f.attend) this.#partir(f);
      return;
    }
    if (f.etat === 'vaincu' || f.etat === 'gagne') {
      if (f.etat === 'gagne') tourner(5);
      if (f.t > (f.etat === 'vaincu' ? 3.4 : 2.4)) this.#partir(f);
      return;
    }
    // La bagarre : il approche, arme sa claque, frappe, souffle, et recommence.
    if (d > ABANDON || Math.abs(joueur.position.y - g.y) > 2.2 || calme) {
      if (d > ABANDON) this.dire(g, auHasard(REPLIQUES.fuite), 2.2);
      this.#partir(f);
      return;
    }
    if (f.etat === 'garde') {
      tourner(7);
      const pas = d > CONTACT ? Math.min(VITE, (d - CONTACT) * 4) : 0;
      const [x, z] = [g.x + Math.sin(vers) * pas * dt, g.z + Math.cos(vers) * pas * dt];
      // Il ne court pas sur la chaussée, sauf s'il y est déjà.
      const passe = pas > 0.05 && (this.passants.libre(x, z) || !this.passants.libre(g.x, g.z));
      g.allure += ((passe ? pas : 0) - g.allure) * Math.min(1, dt * 9);
      if (g.allure < 0.05) g.allure = 0;
      if (passe) Object.assign(g, { x, z, y: this.collisions.sol(x, z, g.y + 0.3) ?? g.y });
      f.bloque = pas > 0.05 && !passe ? (f.bloque ?? 0) + dt : 0;
      if (f.bloque > 5) {
        this.dire(g, auHasard(REPLIQUES.fuite), 2.2);
        this.#partir(f);
      } else if (d < PORTE - 0.1 && f.t > f.attend) {
        g.allure = 0;
        passer('arme', 'armer');
      }
    } else if (f.etat === 'arme') {
      tourner(f.t < ARMER * 0.6 ? 6 : 1.5);
      if (f.t > ARMER) {
        passer('claque', 'claquer');
        this.sons.jouer('coup');
      }
    } else if (f.etat === 'claque') {
      if (f.t < CLAQUER) return;
      if (d < PORTE && Math.abs(angle(vers - g.cap)) < 0.8 && Math.abs(joueur.position.y - g.y) < 0.9) this.#toucher(f, vers);
      else if (Math.random() < 0.6) this.dire(g, auHasard(REPLIQUES.rate), 1.3);
      if (f.etat === 'claque') passer('souffle', 'claquer');
    } else if (f.etat === 'souffle') {
      if (f.t > 0.3) g.attitude = 'garde';
      if (f.t > SOUFFLER) {
        passer('garde', 'garde');
        f.attend = 0.15 + Math.random() * 0.5;
      }
    }
  }

  /** Il vient de se relever. */
  #decider(f, joueur) {
    const { q, humeur } = f;
    const { personne: g } = q;
    const reste = (etat, attitude, attend, liste) => {
      Object.assign(f, { etat, t: 0, attend });
      g.attitude = attitude;
      this.dire(g, auHasard(liste), Math.max(1.6, attend));
    };
    if (humeur === 'peureux') {
      this.dire(g, auHasard(REPLIQUES.peur), 2.2);
      this.#partir(f, 7);
    } else if (humeur === 'zen' || Math.hypot(joueur.position.x - g.x, joueur.position.z - g.z) > ABANDON) reste('boude', 'sonne', 1.9, REPLIQUES.zen);
    else if (f.souffle > 0) {
      f.fache = true;
      reste('garde', 'garde', 0.7, REPLIQUES.defi);
    } else {
      f.fache = false;
      reste('vaincu', 'vaincu', 3, REPLIQUES.perdu);
      this.partie.bagarre.gagner();
    }
  }

  /** Sa claque a porté. */
  #toucher(f, vers) {
    const { personne: g } = f.q;
    this.sons.jouer('claque');
    this.recues += 1;
    const tombe = this.recues >= CONFIG.bagarre.joueur && !this.partie.bagarre.a('acier');
    this.surPrend(v.set(Math.sin(vers), 0, Math.cos(vers)), tombe);
    this.dire(g, auHasard(tombe ? REPLIQUES.gagne : REPLIQUES.touche), 1.8);
    if (!tombe) return;
    Object.assign(f, { etat: 'gagne', t: 0, fache: false });
    g.attitude = 'victoire';
    this.recues = 0;
  }

  /** Chacun repart de son côté. presse : en courant, tant de secondes. */
  #partir(f, presse = 0) {
    f.chute.arreter();
    Object.assign(f, { etat: null, fache: false, bloque: 0 });
    this.passants.reprendre(f.q, presse);
  }
}
