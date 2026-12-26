import { MathUtils } from '../../lib/three.js';
import { PLACE } from './carte.js';
import { ATTENTE, lire, PAS, tracerPromenades } from './promenades.js';
import { avancee } from './vehicules/circulation.js';

/**
 * Les passants. Ils font le tour du quartier sur les lignes de promenades.js, se croisent, contournent le joueur,
 * et attendent au bord des passages que les voitures les aient vus. Le soir, il y a moins de monde.
 */

const [JOUR, NUIT] = [15, 4];
/** Une personne qu'on voit n'apparaît ni ne disparaît : il faut être loin, ou dans le dos du joueur. */
const [LOIN, PRES, CHAMP] = [68, 7, 1.35];
/** Demi-largeur d'un passant, et place qu'il laisse au joueur quand il passe à côté de lui. */
const [CORPS, ECART] = [0.2, 0.86];
const CHAUSSEE = -0.12;

const PEAUX = ['#f2c9a8', '#e8b48f', '#d39c74', '#b57a52', '#8a5636', '#6b4029'];
const CHEVEUX = ['#2a1c16', '#4a3122', '#7a5230', '#b98a4a', '#8a8580', '#1c1a1c', '#93442a'];
const HAUTS = ['#c9553a', '#2f6470', '#e2ab3f', '#f0ece2', '#4d5b7c', '#7a8f63', '#8a5a7c', '#d98f86', '#31363d', '#a9c4cf'];
const BAS = ['#2e3440', '#4a5568', '#6b5a48', '#3b4a3f', '#8a8f96', '#54404a'];
const CHAUSSURES = ['#f1efe9', '#2a2c31', '#5a3b2a', '#c9553a'];

function habits(n) {
  let a = 131 + n * 7919;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  r();
  const tirer = (liste) => liste[Math.floor(r() * liste.length)];
  const haut = tirer(HAUTS);
  const tenue = [tirer(['court', 'court', 'long', 'chignon', 'boucles'])];
  if (tenue[0] === 'court' && r() < 0.35) tenue.push(tirer(['barbe', 'moustache']));
  if (r() < 0.24) tenue.push(tenue[0] === 'chignon' ? 'lunettes' : tirer(['casquette', 'bonnet']));
  if (r() < 0.28 && !tenue.includes('lunettes')) tenue.push('lunettes');
  if (r() < 0.45) tenue.push('sac');
  if (r() < 0.42) tenue.push('veste');
  if (['long', 'chignon'].includes(tenue[0]) && r() < 0.4) tenue.push('jupe');
  if (r() < 0.26) tenue.push('echarpe');
  const bas = tirer(BAS);
  const peau = tirer(PEAUX);
  return {
    tenue,
    couleurs: { peau, cheveux: tirer(CHEVEUX), haut, manche: r() < 0.3 ? peau : haut, bas, jambe: tenue.includes('jupe') ? peau : bas, chaussures: tirer(CHAUSSURES), accent: tirer(HAUTS) },
    taille: 0.92 + r() * 0.14,
  };
}

const tourner = (de, vers, part) => de + (MathUtils.euclideanModulo(vers - de + Math.PI, Math.PI * 2) - Math.PI) * part;
const place = { x: 0, z: 0, dx: 0, dz: 0 };

export class Passants {
  constructor({ gens, collisions, circulation }) {
    this.circulation = circulation;
    const { lignes, gene } = tracerPromenades(collisions);
    Object.assign(this, { lignes, gene });
    /** Ceux qui traversent ou vont le faire : les voitures les surveillent. */
    this.traversants = [];
    // Un passant par boucle à tour de rôle : la nuit, il en reste un peu partout.
    const ordre = [];
    for (let tour = 0; ordre.length < JOUR; tour += 1) for (const l of lignes) if (l.sens > 0 && tour < l.nombre) ordre.push(l.boucle);
    this.liste = ordre.map((boucle, i) => {
      const miennes = lignes.filter((l) => l.boucle === boucle);
      const ligne = miennes[Math.floor(i / 4) % 2];
      const q = {
        personne: gens.ajouter(habits(i)), ligne, s: ligne.long * ((i * 0.618 + 0.1) % 1), ecart: 0, prefere: ((i * 0.37) % 1) * 0.3 - 0.15,
        envie: 1.12 + ((i * 0.37) % 1) * 0.42, present: null, dx: 0, dz: 1, contourne: null, attente: 0, traverse: null, engage: false, reaction: null, reflechit: 0, borne: Infinity,
        /** hors : pris ailleurs, dans une bagarre (voir bagarre/bagarre3d.js), il ne suit plus sa promenade. parTerre : on lui passe à côté sans se cogner. */
        hors: false, parTerre: false, presse: 0,
        boite: collisions.mobile({ x0: 0, x1: 0, y0: 0, y1: 1.7, z0: 0, z1: 0, active: false, doux: true }),
        trace: { passage: -1, t: 0, sens: 1, bord: true, x: 0, z: 0 }, vise: { x: 0, y: 0.9, z: 0 },
      };
      this.#replacer(q);
      return q;
    });
  }

  /** Met la personne là où elle en est de sa promenade, tournée dans le bon sens. */
  #replacer(q) {
    lire(q.ligne, q.s, q.ecart, place);
    Object.assign(q, { dx: place.dx, dz: place.dz, traverse: this.#passage(q), attente: 0, contourne: null, reaction: null });
    q.personne.attitude = 'debout';
    q.engage = q.traverse !== null;
    Object.assign(q.personne, { x: place.x, z: place.z, cap: Math.atan2(place.dx, place.dz), allure: q.envie });
  }

  /** La traversée où se trouve ce passant, ou null. */
  #passage({ ligne, s }) {
    return ligne.traversees.find((t) => this.#entre(ligne, s, t.de, t.a)) ?? null;
  }

  #entre({ long }, s, de, a) {
    return MathUtils.euclideanModulo(s - de, long) < MathUtils.euclideanModulo(a - de, long);
  }

  /** Repart en sens inverse, sans bouger d'un pas. */
  #demiTour(q) {
    const p = q.personne;
    const autre = this.lignes.find((l) => l.boucle === q.ligne.boucle && l !== q.ligne);
    let [mieux, d] = [0, Infinity];
    for (let i = 0; i < autre.x.length; i += 1) {
      const e = (autre.x[i] - p.x) ** 2 + (autre.z[i] - p.z) ** 2;
      if (e < d) [mieux, d] = [i, e];
    }
    Object.assign(q, { ligne: autre, s: mieux * PAS, contourne: null, attente: 0, reflechit: 0 });
    lire(autre, q.s, 0, place);
    q.ecart = -(p.x - place.x) * place.dz + (p.z - place.z) * place.dx;
    q.traverse = this.#passage(q);
    q.engage = q.traverse !== null;
  }

  /** Le joueur pourrait-il voir cet endroit ? */
  #vu({ position, cap }, x, z) {
    const [dx, dz] = [x - position.x, z - position.z];
    const loin = Math.hypot(dx, dz);
    if (loin > LOIN) return false;
    return loin < PRES || Math.abs(MathUtils.euclideanModulo(Math.atan2(dx, dz) - cap + Math.PI, Math.PI * 2) - Math.PI) < CHAMP;
  }

  /** nuit : 0 à 1. cache : personne ne voyait la rue juste avant, tout peut changer d'un coup. */
  avancer(dt, joueur, { nuit, cache = false }) {
    const voulus = Math.round(MathUtils.lerp(JOUR, NUIT, nuit));
    this.traversants.length = 0;
    this.liste.forEach((q, i) => {
      const p = q.personne;
      if (!q.hors && q.present !== i < voulus && (cache || q.present === null || !this.#vu(joueur, p.x, p.z))) {
        q.present = i < voulus;
        if (q.present) this.#replacer(q);
      }
      p.visible = q.present;
      if (q.hors) this.#signaler(q);
      else if (q.present) this.#marcher(q, dt, joueur);
      const loin = Math.hypot(joueur.position.x - p.x, joueur.position.z - p.z);
      q.boite.active = p.visible && loin < 12 && !q.parTerre;
      Object.assign(q.boite, { x0: p.x - CORPS, x1: p.x + CORPS, y0: p.y, y1: p.y + 1.7, z0: p.z - CORPS, z1: p.z + CORPS });
      if (loin < 4.2 && !q.hors) p.regarde = joueur.yeux;
    });
  }

  /**
   * Quelque chose d'énorme vient d'arriver là : ceux qui l'ont vu s'arrêtent, se retournent, applaudissent ou râlent. Jamais au milieu de la rue.
   * Renvoie celui qui a la meilleure place, ou null.
   */
  reagir({ x, z }, rayon = 20) {
    let [mieux, proche] = [null, rayon];
    for (const q of this.liste) {
      const p = q.personne;
      const d = Math.hypot(p.x - x, p.z - z);
      if (!p.visible || q.traverse || q.hors || d > rayon) continue;
      q.reaction = { retard: 0.15 + d * 0.02 + Math.random() * 0.3, reste: 2.4 + Math.random() * 1.8, geste: Math.random() < 0.6 ? 'applaudir' : 'raler', cap: Math.atan2(x - p.x, z - p.z) };
      if (d < proche) [mieux, proche] = [q, d];
    }
    return mieux && { personne: mieux.personne, geste: mieux.reaction.geste };
  }

  /** Il s'arrête pour regarder. Faux quand il reprend sa promenade. */
  #admirer(q, dt) {
    const { reaction: r, personne: p } = q;
    r.retard -= dt;
    if (r.retard > 0) return false;
    r.reste -= dt;
    p.allure = Math.max(0, p.allure - dt * 6);
    p.cap = tourner(p.cap, r.cap, Math.min(1, dt * 7));
    p.attitude = r.geste;
    if (r.reste > 0) return true;
    p.attitude = 'debout';
    q.reaction = null;
    return false;
  }

  /** Tombé ou planté sur la chaussée : les voitures s'arrêtent avant lui. */
  #signaler(q) {
    const { personne: p, trace } = q;
    if (Math.abs(p.z) > ATTENTE + 0.3) return;
    Object.assign(trace, { passage: -1, t: 0, sens: 1, bord: false, x: p.x, z: p.z });
    this.traversants.push(trace);
  }

  /** Il reprend sa promenade d'où il est : sa ligne passe un peu plus loin, il la rejoint en marchant. presse : il s'enfuit, tant de secondes. */
  reprendre(q, presse = 0) {
    this.#demiTour(q);
    Object.assign(q, { hors: false, parTerre: false, presse, reaction: null });
    q.personne.attitude = presse > 0 ? 'peur' : 'debout';
  }

  /** Peut-on se tenir là ? */
  libre(x, z) {
    return this.gene(x, z) !== 2;
  }

  /** Personne ne regarde : on les retire de la scène sans rien calculer. */
  cacher() {
    for (const q of this.liste) {
      q.personne.visible = false;
      q.boite.active = false;
    }
  }

  #marcher(q, dt, joueur) {
    const p = q.personne;
    const { position } = joueur;
    p.regarde = null;
    if (q.reaction && this.#admirer(q, dt)) return;
    // Celui qui s'enfuit court, et ne s'arrête pas pour papoter.
    if (q.presse > 0) {
      q.presse = Math.max(0, q.presse - dt);
      if (!q.presse) p.attitude = 'debout';
    }
    const envie = q.presse > 0 ? 3.3 : q.envie;
    let allure = this.#traverser(q, dt, envie);
    let cote = q.prefere;
    // Les autres : on suit, ou l'on serre à droite pour se croiser.
    let serre = false;
    for (const autre of this.liste) {
      if (autre === q || !autre.present) continue;
      const { personne: o, dx, dz } = autre;
      const [rx, rz] = [o.x - p.x, o.z - p.z];
      const devant = rx * q.dx + rz * q.dz;
      const travers = rz * q.dx - rx * q.dz;
      const loin = Math.hypot(rx, rz);
      if (loin < 0.6) {
        // Côte à côte, par exemple en attendant au bord du trottoir : on se fait un peu de place.
        serre = true;
        cote = q.ecart - (Math.abs(travers) > 0.02 ? Math.sign(travers) : autre.envie > q.envie ? 1 : -1) * (0.66 - loin);
      }
      if (devant < 0 || devant > 3.4 || Math.abs(travers) > 0.62) continue;
      if (dx * q.dx + dz * q.dz > 0.2) allure = Math.min(allure, Math.max(0, devant - 0.95) * 1.5 + o.allure * 0.8);
      else {
        serre = true;
        cote = q.ecart + (travers > 0.25 ? -1 : 1) * (0.74 - Math.abs(travers));
        if (devant < 0.8) allure = Math.min(allure, autre.envie > q.envie ? 0.3 : 0.6);
      }
    }
    // Rien ne gêne sur la ligne elle-même : on y revient si l'on va se cogner.
    lire(q.ligne, q.s + 0.7, q.ecart, place);
    if (this.gene(place.x, place.z) === 2) cote = 0;
    // Le joueur devant soi : on choisit un côté libre, et l'on s'y tient.
    const [jx, jz] = [position.x - p.x, position.z - p.z];
    const devant = jx * q.dx + jz * q.dz;
    const travers = jz * q.dx - jx * q.dz;
    const gene = position.y < 1.6 && devant > -0.35 && devant < 2.8 && Math.abs(travers) < 1;
    if (!gene) q.contourne = null;
    else {
      if (q.contourne === null) q.contourne = this.#contourner(q, q.ecart + travers, devant);
      if (q.contourne !== null) cote = q.contourne;
      if (devant > 0 && devant < 1 && Math.abs(travers) < 0.62) allure = 0;
    }
    // Pas moyen de passer : on repart dans l'autre sens.
    q.attente = p.allure < 0.1 ? q.attente + dt : 0;
    if (q.attente > (gene ? 1.8 : q.engage ? 4 : 14)) this.#demiTour(q);

    p.allure += (allure - p.allure) * Math.min(1, dt * 4);
    if (p.allure < 0.02) p.allure = 0;
    // Pour s'écarter, on tourne même en ralentissant.
    const pas = 0.75 * Math.max(p.allure, gene || serre ? 0.5 : 0) * dt;
    // À l'approche d'un passage, on reste dans les clous.
    const large = q.traverse ? 0.8 : 1.5;
    let ecart = q.ecart + MathUtils.clamp(MathUtils.clamp(cote, -large, large) - q.ecart, -pas, pas);
    // Au bord de la chaussée, on ne mord jamais.
    const s = q.s + Math.min(p.allure * dt, q.borne);
    lire(q.ligne, s, ecart, place);
    // S'écarter demande de la place ; revenir vers sa ligne est toujours permis.
    const surRue = !q.engage && Math.abs(place.z) < ATTENTE - 0.15 && place.x > PLACE.x1 - 2;
    if (Math.abs(ecart) > Math.abs(q.ecart) && (surRue || this.gene(place.x, place.z) === 2)) {
      ecart = q.ecart;
      lire(q.ligne, s, ecart, place);
    }
    const touche = position.y < p.y + 1.7 && position.y > p.y - 1.7 && Math.abs(place.x - position.x) < CORPS + 0.29 && Math.abs(place.z - position.z) < CORPS + 0.29;
    if (touche || (q.engage && this.circulation.occupe(place.x, place.z, 0.42))) {
      p.allure = 0;
      return;
    }
    if (p.allure > 0.05) p.cap = tourner(p.cap, Math.atan2(place.x - p.x, place.z - p.z), Math.min(1, dt * 6));
    else if (q.traverse) p.cap = tourner(p.cap, Math.atan2(place.dx, place.dz), Math.min(1, dt * 4));
    Object.assign(q, { s: s % q.ligne.long, ecart, dx: place.dx, dz: place.dz });
    p.x = place.x;
    p.z = place.z;
    // On descend du trottoir, puis on y remonte.
    p.y = q.traverse ? CHAUSSEE * MathUtils.smoothstep(ATTENTE - 0.42 - Math.abs(p.z), 0, 0.26) : 0;
  }

  /** Attend au bord du passage, puis traverse. Renvoie l'allure permise. */
  #traverser(q, dt, envie) {
    const { ligne, trace, personne: p } = q;
    q.borne = Infinity;
    if (q.engage && !this.#entre(ligne, q.s, q.traverse.de, q.traverse.a)) Object.assign(q, { traverse: null, engage: false });
    let reste = 0;
    if (!q.engage) {
      const suivante = ligne.traversees.find((t) => MathUtils.euclideanModulo(t.de - q.s, ligne.long) < 2.2);
      q.traverse = suivante ?? null;
      if (!suivante) {
        q.reflechit = 0;
        return envie;
      }
      reste = MathUtils.euclideanModulo(suivante.de - q.s, ligne.long);
    }
    const { passage, sens } = q.traverse;
    if (!q.engage && reste < 0.5) {
      // Il regarde de chaque côté : arrivé sans voiture en vue, il ne s'arrête même pas.
      if (this.circulation.libre(passage, sens, envie * 1.1)) q.reflechit += dt;
      else q.reflechit = -0.35;
      const { voiture, distance } = this.circulation.proche(p.x, p.z) ?? {};
      if (distance < 30) {
        Object.assign(q.vise, { x: voiture.x, z: voiture.z });
        p.regarde = q.vise;
      }
      if (q.reflechit > 0.1) Object.assign(q, { engage: true, attente: 0 });
    }
    if (!q.engage) q.borne = reste - 0.01;
    Object.assign(trace, { passage, sens, t: avancee(passage, p.x, p.z), bord: !q.engage, x: p.x, z: p.z });
    this.traversants.push(trace);
    return q.engage ? envie * 1.1 : Math.min(envie, Math.max(0, reste - 0.06) * 2.2);
  }

  /** De quel côté passer le joueur : l'écart à prendre, ou null si tout est pris. voie : où il se trouve en travers. */
  #contourner(q, voie, devant) {
    let mieux = null;
    for (const cote of [voie - ECART, voie + ECART]) {
      if (Math.abs(cote) > 1.5 || (mieux !== null && Math.abs(cote - q.ecart) > Math.abs(mieux - q.ecart))) continue;
      const libre = [-0.5, 0, 0.5].every((d) => {
        lire(q.ligne, q.s + Math.max(0, devant + d), cote, place);
        return this.gene(place.x, place.z) !== 2;
      });
      if (libre) mieux = cote;
    }
    return mieux;
  }
}
