import { adoucir } from '../../logique/terrain.js';
import { foulee } from './poses.js';

/**
 * Ce que le chat a en tête : un plan, c'est-à-dire une suite d'étapes (aller là, sauter ici, dormir un peu),
 * et une bonne raison d'en changer. Rien d'affiché ici : chat3d.js dessine ce que ces nombres racontent.
 *
 * monde donne : terrain() à jour, perchoirs() du moment, joueur { x, y, z, bouge, allonge, repas }, heure,
 * frigo { x, z }, colis() sur le sol de la pièce, gamelles(). dire(nom) prévient quand il miaule, ronronne ou atterrit.
 */

export const VITESSES = { pas: 0.42, trot: 1.1, course: 2.3 };
const PESANTEUR = 9.8;
/** Plus haut que ça d'un seul bond, il lui faut une étape. */
const BOND = 1.5;

const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const borner = (v, a, b) => Math.min(b, Math.max(a, v));
const versDe = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const loin = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const aller = (p, vitesse = VITESSES.pas, humeur = 0) => ({ quoi: 'aller', x: p.x, z: p.z, vitesse, humeur });
const tourner = (cap) => ({ quoi: 'tourner', cap });
const sauter = (p) => ({ quoi: 'sauter', x: p.x, y: p.y, z: p.z, sur: p.cle ?? null });
/** regarder : 'joueur', 'dehors', 'autour', ou rien. */
const rester = (pose, duree, plus = {}) => ({ quoi: 'rester', pose, duree, ...plus });
const dire = (nom) => ({ quoi: 'dire', nom });

export class Esprit {
  constructor({ monde, caractere = {}, alea = Math.random, dire: voix = () => {} }) {
    Object.assign(this, { monde, alea, voix });
    // Ce qu'il aime plus ou moins que les autres : 1, c'est comme tout le monde.
    this.gouts = { sieste: 1, calin: 1, curieux: 1, folie: 1, gourmand: 1, bavard: 1, ...caractere };
    Object.assign(this, { x: 0, y: 0, z: 0, cap: 0, v: 0, phase: 0, virage: 0 });
    /** Le perchoir où il se trouve, ou null : il est par terre. */
    this.sur = null;
    this.plan = [];
    this.pose = 'assis';
    this.regarde = null;
    this.humeur = 0;
    /** En l'air : pente du corps (positive en montant) et avancée du bond, sinon null. */
    this.bond = null;
    /** Le joueur le caresse. */
    this.caline = false;
    this.temps = 0;
    this.esquive = 0;
    this.suit = 0;
  }

  get dort() {
    return !this.caline && (this.pose === 'boule' || (this.pose === 'pain' && Boolean(this.plan[0]?.sommeil)));
  }

  /** Il ferme les yeux : il dort, ou on le caresse. De 0 à 1. */
  get paupieres() {
    if (this.dort) return 1;
    return this.caline ? 0.9 : this.plan[0]?.paupieres ?? 0;
  }

  #hasard = (a, b) => a + (b - a) * this.alea();

  placer(p) {
    Object.assign(this, { x: p.x, y: p.y, z: p.z, cap: p.cap ?? this.cap, v: 0, sur: p.cle ?? null, bond: null });
    this.plan = [];
  }

  /** On arrive après une absence : il est déjà quelque part, à faire la sieste ou assis. */
  sinstaller() {
    const choix = this.#perchoir();
    if (choix && this.alea() < 0.75) {
      this.placer(choix);
      this.plan = [this.alea() < 0.6 ? this.#dormir(choix) : rester('assis', this.#hasard(3, 9), { regarder: 'joueur' })];
      return;
    }
    const p = this.monde.terrain().auHasard(this.alea);
    if (p) this.placer({ ...p, y: this.monde.sol, cap: this.#hasard(-3, 3) });
    this.plan = [rester('assis', this.#hasard(2, 6), { regarder: 'joueur' })];
  }

  avancer(dt) {
    this.temps += dt;
    this.esquive = Math.max(0, this.esquive - dt);
    this.suit = Math.max(0, this.suit - dt);
    this.regarde = null;
    this.virage *= Math.exp(-dt * 6);
    if (this.caline && !this.bond) {
      this.v = 0;
      this.pose = this.sur || this.pose === 'pain' || this.pose === 'boule' ? 'pain' : 'calin';
      return;
    }
    this.#sentir();
    if (!this.plan.length) this.plan = this.#decider();
    const etape = this.plan[0];
    if (etape && this.#faire(etape, dt)) this.plan.shift();
  }

  /* Étapes : chacune renvoie true quand elle est finie. */

  #faire(e, dt) {
    if (e.quoi === 'aller') return this.#aller(e, dt);
    if (e.quoi === 'tourner') return this.#tourner(e, dt);
    if (e.quoi === 'sauter') return this.#sauter(e, dt);
    if (e.quoi === 'dire') {
      this.voix(e.nom);
      return true;
    }
    this.v = 0;
    this.pose = e.pose;
    this.regarde = e.regarder ?? null;
    e.t = (e.t ?? 0) + dt;
    return e.t >= e.duree;
  }

  #aller(e, dt) {
    if (!e.route) {
      const fil = this.monde.terrain().chemin(this, e);
      if (!fil || fil.length < 2) return true;
      e.route = adoucir(fil);
      e.s = 0;
    }
    const { points, long, pas } = e.route;
    const a = (s) => {
      const k = borner(s / pas, 0, points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(k));
      const t = Math.min(1, k - i);
      return { x: points[i].x + (points[i + 1].x - points[i].x) * t, z: points[i].z + (points[i + 1].z - points[i].z) * t };
    };
    const ici = a(e.s);
    const cap = versDe(ici, a(e.s + 0.06));
    const ecart = tour(cap - this.cap);
    // Trop de travers pour partir : il pivote d'abord.
    if (e.s === 0 && Math.abs(ecart) > 0.9) {
      this.#pivoter(cap, dt);
      return false;
    }
    const courbure = Math.abs(tour(versDe(a(e.s + 0.12), a(e.s + 0.2)) - cap)) / 0.15;
    const vise = Math.min(e.vitesse, 3.4 / (courbure + 0.01), Math.sqrt(2 * 2.6 * Math.max(0, long - e.s)) + 0.08);
    this.v += borner(vise - this.v, -7 * dt, 4 * dt);
    e.s = Math.min(long, e.s + this.v * dt);
    const la = a(e.s);
    Object.assign(this, { x: la.x, z: la.z, pose: 'marche', humeur: e.humeur });
    const pivot = borner(ecart * 9, -7, 7);
    this.cap = tour(this.cap + pivot * dt);
    this.virage += (borner(pivot * 0.14, -0.45, 0.45) - this.virage) * Math.min(1, dt * 7);
    this.phase = (this.phase + (this.v * dt) / foulee(this.v)) % 1;
    if (e.s < long - 1e-3) return false;
    this.v = 0;
    return true;
  }

  #pivoter(cap, dt) {
    const ecart = tour(cap - this.cap);
    const pas = borner(ecart, -3.4 * dt, 3.4 * dt);
    this.cap = tour(this.cap + pas);
    this.pose = 'marche';
    this.v = 0.16;
    this.phase = (this.phase + dt * 1.5) % 1;
    this.virage += (Math.sign(ecart) * 0.32 - this.virage) * Math.min(1, dt * 7);
    return Math.abs(ecart) < 0.03;
  }

  #tourner(e, dt) {
    if (!this.#pivoter(e.cap, dt)) return false;
    this.v = 0;
    return true;
  }

  #sauter(e, dt) {
    if (!e.vol) {
      const ecart = loin(this, e);
      const haut = Math.max(this.y, e.y) + 0.1 + ecart * 0.08;
      const montee = Math.sqrt((2 * (haut - this.y)) / PESANTEUR);
      e.vol = { de: { x: this.x, y: this.y, z: this.z }, montee, duree: montee + Math.sqrt((2 * (haut - e.y)) / PESANTEUR), ecart, elan: 0.34, pose: 0.16 };
      e.t = 0;
    }
    this.v = 0;
    e.t += dt;
    const { de, montee, duree, ecart, elan, pose } = e.vol;
    const t = e.t - elan;
    if (t < 0) {
      this.pose = 'tapi';
      this.regarde = { x: e.x, y: e.y + 0.1, z: e.z };
      return false;
    }
    if (t < duree) {
      this.sur = null;
      const k = t / duree;
      const vy = PESANTEUR * (montee - t);
      this.x = de.x + (e.x - de.x) * k;
      this.z = de.z + (e.z - de.z) * k;
      this.y = de.y + PESANTEUR * (montee * t - (t * t) / 2);
      this.pose = 'vol';
      this.bond = { pente: Math.atan2(vy, Math.max(0.9, ecart / duree)), k };
      return false;
    }
    if (this.bond) this.voix('atterrit');
    Object.assign(this, { x: e.x, y: e.y, z: e.z, bond: null, sur: e.sur, pose: 'tapi' });
    return t >= duree + pose;
  }

  /* Décider */

  #perchoir(filtre = () => true) {
    const libres = this.monde.perchoirs().filter((p) => p.cle !== this.sur && filtre(p));
    const total = libres.reduce((s, p) => s + p.envie, 0);
    let r = this.alea() * total;
    return libres.find((p) => (r -= p.envie) <= 0) ?? null;
  }

  /** Quitter son perchoir : il s'étire s'il dormait, puis descend. */
  #descendre() {
    if (!this.sur) return this.pose === 'boule' || this.pose === 'pain' ? [rester('etire', 1.7)] : [];
    const p = this.monde.terrain().proche(this.x, this.z, 1.6);
    if (!p) return [];
    const suite = [rester(this.pose === 'boule' || this.pose === 'pain' ? 'etire' : 'debout', this.pose === 'boule' || this.pose === 'pain' ? 1.7 : 0.4), tourner(versDe(this, p))];
    return [...suite, sauter({ ...p, y: this.monde.sol })];
  }

  /** Marcher jusqu'au pied d'un perchoir et y monter. */
  #monter(p, vitesse) {
    const suite = [...this.#descendre()];
    const etapes = [...(p.par ? [p.par] : []), p];
    const pied = this.monde.terrain().proche(etapes[0].x, etapes[0].z, 1.3);
    if (!pied || etapes[0].y - this.monde.sol > BOND) return null;
    suite.push(aller(pied, vitesse, 0.35), tourner(versDe(pied, etapes[0])), rester('debout', 0.35, { regarder: 'devant' }));
    let de = pied;
    for (const e of etapes) {
      if (de !== pied) suite.push(tourner(versDe(de, e)));
      suite.push(sauter(e));
      de = e;
    }
    suite.push(tourner(p.cap));
    return suite;
  }

  #dormir(p) {
    const boule = !p?.etroit && this.alea() < 0.62;
    return rester(boule ? 'boule' : 'pain', this.#hasard(28, 75), { sommeil: true });
  }

  #sieste(filtre) {
    const p = this.#perchoir(filtre);
    const montee = p && this.#monter(p, VITESSES.pas);
    if (!montee) return [...this.#descendre(), rester('pain', this.#hasard(10, 20), { paupieres: 0.6 })];
    const toilette = this.alea() < 0.5 ? [rester('assis', 1), rester('toilette', this.#hasard(3, 6))] : [];
    return [...montee, rester('assis', this.#hasard(0.8, 2), { regarder: 'autour' }), ...toilette, this.#dormir(p), rester('pain', 2, { regarder: 'autour' })];
  }

  #promenade() {
    const suite = this.#descendre();
    let de = this;
    const n = 1 + Math.floor(this.alea() * 3);
    for (let i = 0; i < n; i += 1) {
      const p = this.monde.terrain().auHasard(this.alea, de, 1.4);
      if (!p) break;
      suite.push(aller(p, VITESSES.pas, 0.3), rester(this.alea() < 0.5 ? 'debout' : 'assis', this.#hasard(1.2, 4), { regarder: 'autour' }));
      de = p;
    }
    if (this.alea() < 0.4) suite.push(rester('assis', 1), rester('toilette', this.#hasard(3, 7)));
    return suite;
  }

  /** Le quart d'heure de folie. */
  #folie() {
    const suite = [...this.#descendre(), rester('tapi', 0.8, { regarder: 'autour' })];
    let de = this;
    for (let i = 0; i < 5; i += 1) {
      const p = this.monde.terrain().auHasard(this.alea, de, 2);
      if (!p) break;
      suite.push(aller(p, VITESSES.course), rester('tapi', this.#hasard(0.15, 0.6), { regarder: 'autour' }));
      de = p;
    }
    return [...suite, rester('assis', 2.5, { regarder: 'joueur' })];
  }

  /** Venir se frotter au joueur. */
  #saluer(vitesse = VITESSES.trot) {
    const { joueur } = this.monde;
    const a = this.alea() * Math.PI * 2;
    const p = this.monde.terrain().proche(joueur.x + Math.sin(a) * 0.45, joueur.z + Math.cos(a) * 0.45, 0.8);
    if (!p) return this.#promenade();
    this.suit = 14;
    return [...this.#descendre(), aller(p, vitesse, 1), ...(this.alea() < 0.75 * this.gouts.bavard ? [dire('miaou')] : []), rester('calin', this.#hasard(1.6, 3), { regarder: 'joueur' }), rester('assis', this.#hasard(3, 7), { regarder: 'joueur' })];
  }

  #inspecter(c) {
    const p = this.monde.terrain().proche(c.x, c.z, 1.2);
    if (!p) return null;
    const suite = [...this.#descendre(), aller(p, VITESSES.pas, 0.5), tourner(versDe(p, c)), rester('manger', this.#hasard(1.5, 3))];
    const dessus = this.monde.perchoirs().find((q) => q.cle === c.cle);
    // Une boîte, c'est fait pour s'asseoir dessus.
    if (dessus && this.alea() < 0.75) suite.push(sauter(dessus), rester('assis', this.#hasard(4, 9), { regarder: 'joueur' }), rester('pain', this.#hasard(12, 25), { paupieres: 0.5 }));
    return suite;
  }

  /** Croquettes, puis un peu d'eau. */
  #manger({ x, z, cap }) {
    // Devant chaque bol, à la longueur de son cou. On prend le côté du tapis où il y a de la place.
    const devant = (cote, bol) => ({ x: x + Math.cos(cap) * bol + Math.sin(cap) * cote * 0.34, z: z - Math.sin(cap) * bol + Math.cos(cap) * cote * 0.34 });
    const terrain = this.monde.terrain();
    const cote = [1, -1].find((c) => { const p = devant(c, 0); return terrain.libre(p.x, p.z); });
    if (!cote) return null;
    const face = Math.atan2(-Math.sin(cap) * cote, -Math.cos(cap) * cote);
    const bol = (b, duree) => [aller(devant(cote, b), VITESSES.pas, 0.6), tourner(face), rester('manger', duree, { mange: true })];
    return [...this.#descendre(), ...bol(-0.1, this.#hasard(4, 7)), ...bol(0.1, this.#hasard(2, 4)), rester('assis', 1.2), rester('toilette', this.#hasard(3, 5))];
  }

  #decider() {
    const { gouts } = this;
    const { joueur, heure } = this.monde;
    if (joueur.allonge) {
      const lit = this.monde.perchoirs().find((p) => p.lit && p.cle !== this.sur);
      if (this.sur?.startsWith?.('lit')) return [this.#dormir(null)];
      const montee = lit && this.#monter(lit, VITESSES.trot);
      if (montee) return [...montee, rester('calin', 1.4), this.#dormir(lit)];
    }
    if (joueur.repas && gouts.gourmand > 0.6 && this.alea() < 0.6) return this.#saluer();
    const nuit = heure >= 1 && heure < 5;
    const jour = heure >= 8 && heure < 19;
    const colis = this.monde.colis();
    const gamelles = this.monde.gamelles();
    const envies = [
      [3 * gouts.sieste * (nuit ? 0.5 : 1), () => this.#sieste()],
      [1.6 * (jour ? 1 : 0.4), () => this.#guetter()],
      [1.7, () => this.#promenade()],
      [(this.suit ? 3 : 1.1) * gouts.calin, () => this.#saluer(VITESSES.pas)],
      [(nuit ? 1.6 : 0.16) * gouts.folie, () => this.#folie()],
      [colis.length ? 1.6 * gouts.curieux : 0, () => this.#inspecter(colis[Math.floor(this.alea() * colis.length)])],
      [gamelles.length ? 1.1 * gouts.gourmand : 0, () => this.#manger(gamelles[0])],
      [this.sur ? 1 : 0.8, () => [rester('assis', this.#hasard(1, 3), { regarder: 'autour' }), rester('toilette', this.#hasard(4, 8)), rester('assis', this.#hasard(2, 4), { regarder: 'autour' })]],
    ];
    let r = this.alea() * envies.reduce((s, [e]) => s + e, 0);
    const [, choisie] = envies.find(([e]) => (r -= e) <= 0) ?? envies[2];
    return choisie() ?? this.#promenade();
  }

  /** S'asseoir à la fenêtre et regarder la rue. */
  #guetter() {
    const p = this.#perchoir((q) => q.vue);
    const montee = p && this.#monter(p, VITESSES.pas);
    if (!montee) return null;
    return [...montee, rester('assis', this.#hasard(10, 24), { regarder: 'dehors' }), rester('pain', this.#hasard(8, 20), { regarder: 'dehors', paupieres: 0.35 })];
  }

  /* Réagir */

  /** Ce qui l'oblige à bouger tout de suite. */
  #sentir() {
    if (this.bond || this.plan[0]?.vol) return;
    const { joueur, sol } = this.monde;
    if (this.sur) {
      // On a déplacé ce sur quoi il était : il descend sans traîner.
      const p = this.monde.perchoirs().find((q) => q.cle === this.sur);
      if (!p || Math.abs(p.y - this.y) > 0.03 || loin(p, this) > 0.12) {
        const bas = this.monde.terrain().proche(this.x, this.z, 2);
        if (bas) this.plan = [sauter({ ...bas, y: sol }), rester('debout', 1, { regarder: 'autour' })];
      }
      return;
    }
    const d = loin(joueur, this);
    if (joueur.bouge && Math.abs(joueur.y - this.y) < 0.5 && d < 0.5 && !this.esquive) {
      // Il laisse passer, de côté.
      this.esquive = 1.4;
      const cap = versDe(joueur, this) + this.#hasard(-0.7, 0.7);
      const p = this.monde.terrain().proche(this.x + Math.sin(cap) * 0.75, this.z + Math.cos(cap) * 0.75, 0.7);
      if (p) {
        this.plan = [aller(p, VITESSES.trot), rester('debout', 0.8, { regarder: 'joueur' })];
        if (this.alea() < 0.35) this.voix('mrr');
      }
    }
  }

  /** Quelqu'un arrive : s'il ne dort pas trop profondément, il vient dire bonjour. */
  accueillir() {
    if (this.bond || this.caline || this.alea() > 0.55 + 0.25 * this.gouts.calin) return;
    this.plan = this.#saluer();
  }

  /** Le frigo s'ouvre. */
  frigo() {
    if (this.bond || this.caline || (this.dort && this.alea() > 0.6 * this.gouts.gourmand)) return;
    const { frigo } = this.monde;
    const p = this.monde.terrain().proche(frigo.x, frigo.z, 0.9);
    if (!p) return;
    this.plan = [...this.#descendre(), aller(p, VITESSES.trot, 1), tourner(versDe(p, frigo)), rester('assis', 0.8, { regarder: 'joueur' }), dire('miaou'), rester('assis', this.#hasard(3, 6), { regarder: 'joueur' })];
  }

  /** On sonne : il lève la tête. */
  sonnette() {
    if (this.bond || this.caline) return;
    const [e] = this.plan;
    if (e?.quoi === 'rester' && !this.dort) this.plan.unshift(rester(this.pose, 2.5, { regarder: 'porte' }));
    else if (this.pose === 'boule') this.plan.unshift(rester('pain', 3, { regarder: 'porte' }));
  }

  /** Fin des caresses. */
  relacher() {
    this.caline = false;
    this.suit = 18;
    this.plan = this.sur || this.pose === 'pain' ? [rester('pain', this.#hasard(6, 14), { paupieres: 0.6 })] : [rester('calin', 0.8, { regarder: 'joueur' }), rester('assis', this.#hasard(2, 5), { regarder: 'joueur' })];
  }
}
