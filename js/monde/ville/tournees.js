import { ESCALIER, LIVRAISONS } from '../plan.js';
import { avancee, PASSAGE_LIVREUR } from './vehicules/circulation.js';

/**
 * Les tournées du livreur. Une commande passée, son fourgon entre dans la rue et se gare devant l'adresse ; il prend les
 * colis, va jusqu'à la porte, les pose, sonne et repart. Il quitte le fourgon juste à temps pour finir avec le délai.
 * Rien ne se dessine ici (voir livreurs3d.js) : on tient à jour une personne, sa charge et sa porte. Se teste avec node.
 */

const { bas, haut } = ESCALIER;
const ETAGE = LIVRAISONS.appart.y;
const { abs, atan2, cos, hypot, max, min, PI, round, sin, sqrt } = Math;
const borner = (v, a, b) => max(a, min(b, v));

/** Allures en m/s, mesurées à plat. */
const [PLAT, MONTER, DESCENDRE] = [1.95, 1.22, 1.5];
/** Il presse le pas s'il est en retard, jusqu'à ce facteur. */
const PRESSE = 1.45;
/** Secondes : pour poser un colis, puis se relever ; pour la porte coulissante ; que met au moins le fourgon pour venir. */
const [POSER, RELEVER, COULISSER, VENIR] = [0.42, 0.5, 0.45, 7.5];
/** La porte latérale : un peu en arrière du milieu du fourgon. */
const COTE = 0.18;
const CHAUSSEE = -0.12;

/**
 * Chaque adresse. fourgon : où il se gare le long du trottoir nord ; deux hangars voisins partagent la même place. aller : jusqu'à l'endroit où l'on pose les colis.
 * sonner : de là au bouton. retour : par l'autre côté de l'escalier. Dans un hangar, il vient avec un diable.
 * traverse : rang du point d'où il traverse la rue vers le suivant.
 */
export const ADRESSES = {
  appart: {
    fourgon: 4.3,
    aller: [[5.45, 0, -6.2], [5.72, 0, bas], [5.72, ETAGE, haut], [5.3, ETAGE, -11.86]],
    sonner: [[4.04, ETAGE, -11.84]],
    retour: [[4.9, ETAGE, -11.76], [5.12, ETAGE, haut], [5.12, 0, bas], [4.95, 0, -6.4]],
    vers: -PI / 2,
  },
  petitHangar: {
    fourgon: 15.9, diable: true,
    aller: [[14.9, 0, -6.5], [14.55, 0, -8.1], [14.35, 0, -9.5]],
    vers: PI / 2,
  },
  grandHangar: {
    fourgon: 34, diable: true,
    aller: [[32.2, 0, -6.2], [31.8, 0, -7.6], [32.2, 0, -8.9], [33.45, 0, -9.8]],
    vers: PI / 2,
  },
  moyenHangar: {
    fourgon: 15.9, diable: true, traverse: 2,
    aller: [[18.4, 0, -6.05], [20.5, 0, -5.9], [21.4, 0, -4.4], [21.4, 0, 4.4], [20.7, 0, 6.3], [19.3, 0, 8.7], [16.45, 0, 9.7]],
    vers: -PI / 2,
  },
};

/** Une ligne brisée, avec le temps que prend chaque morceau. */
class Chemin {
  constructor(points, traverse = -1) {
    this.troncons = points.slice(1).map((a, i) => {
      const de = points[i];
      const long = max(0.01, hypot(a[0] - de[0], a[2] - de[2]));
      const pente = abs(a[1] - de[1]) > 1 ? Math.sign(a[1] - de[1]) : 0;
      return { de, a, long, pente, v: pente > 0 ? MONTER : pente < 0 ? DESCENDRE : PLAT, traverse: i === traverse, cap: atan2(a[0] - de[0], a[2] - de[2]) };
    });
    this.duree = this.troncons.reduce((s, t) => s + t.long / t.v, 0);
  }

  inverse() {
    const points = [this.troncons[0].de, ...this.troncons.map((t) => t.a)].reverse();
    const i = this.troncons.findIndex((t) => t.traverse);
    return new Chemin(points, i < 0 ? -1 : this.troncons.length - 1 - i);
  }
}

/** Les chemins d'une adresse. Ils commencent et finissent dans le fourgon. */
export function chemins({ fourgon, aller, sonner, retour, traverse }) {
  const dedans = [fourgon + COTE, 0.42, -4.25];
  const dehors = [fourgon + COTE, 0, -5.4];
  const monter = new Chemin([dedans, dehors, ...aller], traverse === undefined ? -1 : traverse + 2);
  return {
    aller: monter,
    sonner: sonner && new Chemin([aller.at(-1), ...sonner]),
    retour: retour ? new Chemin([(sonner ?? aller).at(-1), ...retour, dehors, dedans]) : monter.inverse(),
  };
}

/** Un fourgon à sa place. Sa porte reste ouverte tant qu'un livreur en a besoin, puis il repart. */
class Fourgon {
  constructor(place, { circulation, signaler }) {
    Object.assign(this, { place, signaler, course: circulation.livrer(place), usagers: new Set() });
    /** Porte coulissante, de 0 à 1. */
    this.porte = 0;
  }

  get voiture() {
    return this.course.voiture;
  }

  get parti() {
    return this.course.part && !this.course.garee;
  }

  avancer(dt) {
    const { course, usagers, porte } = this;
    if (!course.garee) return;
    this.porte = borner(porte + (usagers.size ? dt : -dt) / COULISSER, 0, 1);
    if (!porte && this.porte) this.signaler('ouvre', this);
    if (porte && !this.porte) this.signaler('ferme', this);
    course.voiture.conduite = ![...usagers].some((t) => t.sorti);
    course.part = !usagers.size && !this.porte;
  }
}

class Tournee {
  constructor(lieu, { partie, circulation, fourgon, personne, signaler }) {
    Object.assign(this, { lieu, partie, circulation, fourgon, personne, signaler, adresse: ADRESSES[lieu] });
    this.chemins = chemins(this.adresse);
    fourgon.usagers.add(this);
    this.etat = 'route';
    this.t = 0;
    /** Les commandes qu'il porte, et s'il les tient encore. */
    this.charge = [];
    this.tient = false;
    this.troncon = 0;
    this.fait = 0;
    this.bloque = 0;
    this.trace = { passage: PASSAGE_LIVREUR, t: 0, sens: 1, bord: true, x: 0, z: 0 };
    this.traverse = false;
    /** Est-il descendu du fourgon ? */
    this.sorti = false;
  }

  get commandes() {
    return this.partie.etat.enRoute.filter((c) => c.lieu === this.lieu);
  }

  get finie() {
    return this.etat === 'fini';
  }

  passer(etat) {
    this.etat = etat;
    this.t = 0;
  }

  #partir(chemin) {
    Object.assign(this, { chemin, troncon: 0, fait: 0, bloque: 0 });
  }

  /** Porte-t-il encore cette commande ? Tant que oui, la partie attend. */
  porteEncore(c) {
    return !this.finie && !(this.etat === 'pose' && this.t >= POSER && this.charge.includes(c));
  }

  avancer(dt, joueur, marcheurs) {
    const { personne: p } = this;
    this.t += dt;
    this.traverse = false;
    p.regarde = null;
    if (this.etat === 'route' && this.fourgon.porte === 1) this.passer('pret');
    else if (this.etat === 'pret') this.#charger();
    else if (this.etat === 'aller') this.#aller(dt, joueur);
    else if (this.etat === 'pose') this.#poser();
    else if (this.etat === 'releve' && this.t > RELEVER) this.#sonner(joueur);
    else if (this.etat === 'sonner') {
      if (this.#marcher(dt, joueur, 1.05)) {
        p.attitude = 'sonner';
        this.passer('bouton');
      }
    } else if (this.etat === 'bouton') {
      if (this.t >= 0.42 && this.t - dt < 0.42) this.signaler('sonne', this);
      if (this.t > 0.85) this.#saluer(joueur);
    } else if (this.etat === 'salut') {
      p.regarde = joueur.yeux;
      if (this.t > (p.attitude === 'saluer' ? 1.5 : 0.15)) {
        p.attitude = 'debout';
        this.passer('retour');
        this.#partir(this.chemins.retour);
      }
    } else if (this.etat === 'retour') {
      if (this.#marcher(dt, joueur, 1.12)) {
        this.sorti = false;
        this.passer('pret');
      }
    }
    p.visible = this.sorti;
    if (this.traverse) marcheurs.push(this.trace);
  }

  /** Dans le fourgon, il prend ce qui part ensemble. */
  #charger() {
    const { commandes, personne: p } = this;
    if (!commandes.length) {
      this.fourgon.usagers.delete(this);
      this.passer('fini');
      return;
    }
    const premiere = min(...commandes.map((c) => c.reste));
    this.charge = commandes.filter((c) => c.reste < premiere + 1.5);
    this.tient = true;
    this.sorti = true;
    const [x, y, z] = this.chemins.aller.troncons[0].de;
    Object.assign(p, { x, y, z, cap: PI, allure: 0, pente: 0, attitude: 'debout', porte: this.adresse.diable ? 'diable' : 'bras' });
    this.passer('aller');
    this.#partir(this.chemins.aller);
    this.signaler('descend', this);
  }

  /** Temps qu'il faut encore pour arriver au bout, sans se presser. */
  get chemineEncore() {
    return this.chemin.troncons.reduce((s, t, i) => s + (i < this.troncon ? 0 : (t.long - (i === this.troncon ? this.fait : 0)) / t.v), 0);
  }

  #aller(dt, joueur) {
    const { charge, personne: p } = this;
    // La partie s'est lassée d'attendre, ou une nouvelle partie commence.
    if (!charge.some((c) => this.partie.etat.enRoute.includes(c))) {
      this.#lacher();
      return;
    }
    const reste = min(...charge.map((c) => c.reste)) - POSER;
    const encore = this.chemineEncore;
    // En avance : il attend près du fourgon, son colis dans les bras.
    if (this.troncon === 1 && reste > encore + 0.05) {
      p.allure = 0;
      return;
    }
    if (!this.#marcher(dt, joueur, borner(encore / max(0.05, reste), 0.95, PRESSE))) return;
    this.#tourner(this.adresse.vers, dt * 9);
    if (reste > 0) return;
    p.attitude = 'poser';
    this.passer('pose');
  }

  /** Penché : la partie prend les colis, il se relève. */
  #poser() {
    if (this.t < POSER || this.charge.some((c) => this.partie.etat.enRoute.includes(c))) return;
    this.#lacher(false);
    this.passer('releve');
  }

  /** Chez soi, il va jusqu'au bouton ; dans un hangar, il prévient de vive voix. */
  #sonner(joueur) {
    this.personne.attitude = 'debout';
    if (this.chemins.sonner) {
      this.passer('sonner');
      this.#partir(this.chemins.sonner);
    } else {
      this.signaler('sonne', this);
      this.#saluer(joueur);
    }
  }

  /** Il n'a plus rien dans les mains. rentrer : il fait demi-tour là où il est. */
  #lacher(rentrer = true) {
    this.tient = false;
    this.charge = [];
    if (!this.adresse.diable) this.personne.porte = null;
    if (!rentrer) return;
    // Il revient sur ses pas.
    const { troncons } = this.chemin;
    const p = this.personne;
    const points = [[p.x, p.y, p.z], ...troncons.slice(0, this.troncon + 1).map((t) => t.de).reverse()];
    const croise = troncons.slice(0, this.troncon).findIndex((t) => t.traverse);
    this.passer('retour');
    this.#partir(new Chemin(points, croise < 0 ? -1 : this.troncon - croise));
  }

  #saluer({ position }) {
    const { personne: p } = this;
    const pres = hypot(position.x - p.x, position.z - p.z) < 6 && abs(position.y - p.y) < 1.6;
    p.attitude = pres ? 'saluer' : 'debout';
    this.passer('salut');
  }

  #tourner(vers, k) {
    const p = this.personne;
    const e = vers - p.cap;
    p.cap += (e - PI * 2 * round(e / (PI * 2))) * min(1, k);
  }

  /** Avance sur son chemin. k : combien il se presse. Renvoie true une fois au bout. */
  #marcher(dt, joueur, k) {
    const { chemin, personne: p } = this;
    const t = chemin.troncons[this.troncon];
    if (!t) {
      p.allure = 0;
      p.pente = 0;
      return true;
    }
    let v = t.v * k;
    if (t.traverse) v *= this.#traverser(t, v);
    if (this.#gene(joueur, t, dt)) v = 0;
    this.fait += v * dt;
    while (this.fait >= chemin.troncons[this.troncon].long) {
      this.fait -= chemin.troncons[this.troncon].long;
      this.troncon += 1;
      if (this.troncon >= chemin.troncons.length) {
        this.fait = 0;
        [p.x, p.y, p.z] = t.a;
        return false;
      }
    }
    const { de, a, long, pente, cap } = chemin.troncons[this.troncon];
    const u = this.fait / long;
    p.x = de[0] + (a[0] - de[0]) * u;
    p.y = de[1] + (a[1] - de[1]) * u;
    p.z = de[2] + (a[2] - de[2]) * u;
    if (p.y === 0) p.y = CHAUSSEE * borner((4.05 - abs(p.z)) / 0.24, 0, 1);
    p.pente = pente;
    p.allure += (v * (pente ? 1.15 : 1) - p.allure) * min(1, dt * 9);
    if (v || p.allure > 0.1) this.#tourner(cap, dt * 8);
    return false;
  }

  /** Avant de traverser la rue, il attend que les voitures l'aient vu. Renvoie 0 ou 1. */
  #traverser(t, v) {
    const { circulation, personne: p, trace } = this;
    const sens = t.a[2] > t.de[2] ? 1 : -1;
    const engage = this.fait > 0.3;
    this.traverse = true;
    Object.assign(trace, { sens, bord: !engage, t: avancee(PASSAGE_LIVREUR, p.x, p.z), x: p.x, z: p.z });
    if (!engage) return this.fait < 0.25 || circulation.libre(PASSAGE_LIVREUR, sens, v) ? 1 : 0;
    return circulation.occupe(p.x, p.z + sens * 0.5, 0.45) ? 0 : 1;
  }

  /** Le joueur est devant lui : il s'arrête, demande pardon, puis se faufile. */
  #gene({ position }, { cap }, dt) {
    const p = this.personne;
    const [dx, dz] = [position.x - p.x, position.z - p.z];
    const devant = dx * sin(cap) + dz * cos(cap);
    const marge = this.adresse.diable && p.porte ? 1.55 : 0.8;
    const la = devant > 0 && devant < marge && sqrt(max(0, dx * dx + dz * dz - devant * devant)) < 0.5 && abs(position.y - p.y) < 1.5;
    if (!la) {
      this.bloque = max(0, this.bloque - dt);
      return false;
    }
    this.bloque += dt;
    if (this.bloque > 0.5 && this.bloque - dt <= 0.5) this.signaler('pardon', this);
    p.regarde = position.y < 90 ? { x: position.x, y: position.y + 1.6, z: position.z } : null;
    return this.bloque < 2.2;
  }
}

export class Tournees {
  /**
   * creer(lieu) : la personne qui livre là (voir Gens3D).
   * signaler(nom, qui) : 'ouvre' et 'ferme' pour un fourgon, 'descend', 'sonne' et 'pardon' pour une tournée.
   */
  constructor({ partie, circulation, creer, signaler = () => {} }) {
    Object.assign(this, { partie, circulation, creer, signaler });
    this.liste = [];
    this.fourgons = [];
    this.livreurs = {};
    partie.livreurEnChemin = (c) => this.liste.some((t) => t.lieu === c.lieu && t.porteEncore(c));
    partie.sur('nouvelle-partie', () => { for (const t of this.liste) t.charge = []; });
  }

  /** Quelqu'un travaille : la rue doit continuer, même si personne ne la voit. */
  get actives() {
    return this.fourgons.length > 0;
  }

  /** La tournée qui dépose ici en ce moment, ou null. */
  en(lieu) {
    return this.liste.find((t) => t.lieu === lieu && t.tient) ?? null;
  }

  /** vu : le joueur pourrait voir le fourgon arriver. */
  avancer(dt, joueur, { marcheurs, vu = true }) {
    this.#envoyer(vu);
    for (const f of this.fourgons) f.avancer(dt);
    for (const t of this.liste) t.avancer(dt, joueur, marcheurs);
    if (this.liste.some((t) => t.finie)) this.liste = this.liste.filter((t) => !t.finie);
    if (this.fourgons.some((f) => f.parti)) this.fourgons = this.fourgons.filter((f) => !f.parti);
  }

  #envoyer(vu) {
    const { enRoute } = this.partie.etat;
    if (!enRoute.length) return;
    for (const lieu of Object.keys(ADRESSES)) {
      const siennes = enRoute.filter((c) => c.lieu === lieu);
      if (!siennes.length || this.liste.some((t) => t.lieu === lieu)) continue;
      const { partie, circulation, signaler } = this;
      const place = ADRESSES[lieu].fourgon;
      let fourgon = this.fourgons.find((f) => f.place === place);
      if (!fourgon) {
        // Au retour dans une partie, il peut être trop tard pour le voir venir : il est déjà là, ou le colis arrive seul.
        const reste = min(...siennes.map((c) => c.reste));
        const { duree } = chemins(ADRESSES[lieu]).aller;
        const tot = reste > duree + VENIR;
        if (!tot && (vu || reste < duree + 1)) continue;
        fourgon = new Fourgon(place, { circulation, signaler });
        this.fourgons.push(fourgon);
        if (!tot) circulation.garer(fourgon.course);
      }
      this.livreurs[lieu] ??= this.creer(lieu);
      this.liste.push(new Tournee(lieu, { partie, circulation, fourgon, personne: this.livreurs[lieu], signaler }));
    }
  }

  cacher() {
    for (const { personne } of this.liste) personne.visible = false;
  }
}
