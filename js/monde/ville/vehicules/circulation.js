import { PAS_TRAJET as PAS, PLACE, trajetVoitures, TRAVERSEES, VOIES } from '../carte.js';
import { MODELES } from './modeles.js';

/**
 * La circulation : qui avance, à quelle allure, et devant qui l'on s'arrête. Rien ne se dessine ici : on tient à jour
 * la position, les roues et les feux des voitures qu'on nous donne. Se teste avec node.
 */

/** Vitesses en m/s : 30 km/h dans la rue. Accélérations en m/s². */
const [ALLURE, ELAN, FREIN, URGENCE] = [8.3, 1.5, 2, 8.5];
/** Ce qu'on accepte dans un virage : 18 km/h sur la place. */
const LATERALE = 2.3;
/** Combien de voitures roulent. */
const [JOUR, NUIT] = [6, 3];
/** Si quelqu'un est plus près que cela de sa carrosserie, une voiture ne bouge plus du tout. */
const CONTACT = 0.5;
/** Demi-largeur d'une personne. */
const CORPS = 0.27;
/** Où sera le joueur dans un instant, en secondes. */
const BIENTOT = [0, 0.45, 0.9];
/** Secondes avant que le conducteur s'impatiente, puis entre deux coups de klaxon. */
const [PATIENCE, SILENCE] = [3, 10];

/** Ce qui roule dans le quartier : [modèle, chances, couleurs]. */
const PARC = [
  ['citadine', 3, ['#b23a2c', '#e8e6df', '#3f6f8c', '#e0a63a', '#5d7d5a', '#2c2f33']],
  ['berline', 2, ['#28425f', '#8b9096', '#d9d7d0', '#6d2a2a', '#2f4a42']],
  ['suv', 2, ['#c9cdd0', '#33383d', '#8a5a3a', '#2f5a6a', '#e6e1d3']],
  ['puce', 2, ['#8fc0b8', '#e8c25a', '#d98f86', '#f0ead8', '#c9553a']],
  ['taxi', 1.4, ['#17191c']],
];
/**
 * Le fourgon du livreur se gare à cheval sur le trottoir. Il se décale de GARE mètres, les autres s'écartent de DOUBLE
 * mètres pour le dépasser sans mordre sur l'autre voie. ENTREE : où il apparaît, caché derrière le viaduc.
 */
const [GARE, DOUBLE, ENTREE] = [1.36, 0.78, 10];
const FOURGON = { modele: 'fourgon', teinte: '#f1efe9', habit: '#d8452e' };
const HABITS = ['#c9553a', '#2f6470', '#e2ab3f', '#f0ece2', '#4d5b7c', '#7a8f63', '#8a5a7c', '#31363d'];

const { atan2, cos, hypot, max, min, sin } = Math;
const borner = (v, a, b) => max(a, min(b, v));
/** Écart entre deux directions, de -PI à PI. */
const ecartAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** Là où le livreur traverse la rue avec son diable : rien n'est peint au sol, mais on le laisse passer. */
const TRAVERSEE_LIVREUR = { de: [21.4, -4.05], a: [21.4, 4.05], l: 1.1 };
/** Son numéro, parmi les traversées. */
export const PASSAGE_LIVREUR = TRAVERSEES.length;
/** Chaque traversée : son début, sa direction et sa longueur. */
const CHEMINS = [...TRAVERSEES, TRAVERSEE_LIVREUR].map(({ de: [x, z], a, l }) => {
  const long = hypot(a[0] - x, a[1] - z);
  return { x, z, ux: (a[0] - x) / long, uz: (a[1] - z) / long, long, l };
});
/** Où est ce point le long d'une traversée, en mètres depuis son début. */
export const avancee = (passage, x, z) => (x - CHEMINS[passage].x) * CHEMINS[passage].ux + (z - CHEMINS[passage].z) * CHEMINS[passage].uz;

/** Le trajet, et ce qu'un conducteur en connaît d'avance : l'allure sage en chaque point et les traversées. */
class Trajet {
  constructor() {
    const points = trajetVoitures();
    const n = points.length;
    this.x = Float64Array.from(points, (p) => p[0]);
    this.z = Float64Array.from(points, (p) => p[1]);
    this.long = (n - 1) * PAS;
    this.courbure = new Float64Array(n);
    this.sage = new Float64Array(n).fill(ALLURE);
    const cap = (i, j) => atan2(this.x[j] - this.x[i], this.z[j] - this.z[i]);
    for (let i = 4; i < n - 4; i += 1) {
      this.courbure[i] = ecartAngle(cap(i, i + 4) - cap(i - 4, i)) / (4 * PAS);
      this.sage[i] = min(ALLURE, Math.sqrt(LATERALE / max(1e-6, Math.abs(this.courbure[i]))));
    }
    // On ralentit avant le virage.
    for (let i = n - 2; i >= 0; i -= 1) this.sage[i] = min(this.sage[i], Math.sqrt(this.sage[i + 1] ** 2 + 2.4 * PAS));
    /** Le tour de la place, du premier au dernier mètre. */
    const surPlace = (i) => Math.abs(hypot(this.x[i] - PLACE.x, this.z[i] - PLACE.z) - (PLACE.jardin + PLACE.anneau) / 2) < 0.05;
    this.place = [0, 0];
    for (let i = 0; i < n; i += 1) if (surPlace(i)) this.place[this.place[0] ? 1 : 0] = i * PAS;
    /** Où il coupe chaque traversée. t : à quelle distance du début de celle-ci. */
    this.coupes = CHEMINS.flatMap((p, passage) => {
      const cote = (i) => (this.x[i] - p.x) * p.uz - (this.z[i] - p.z) * p.ux;
      const liste = [];
      for (let i = 0; i < n - 1; i += 1) {
        const [a, b] = [cote(i), cote(i + 1)];
        const t = avancee(passage, this.x[i], this.z[i]);
        if (a < 0 !== b < 0 && t > 0 && t < p.long) liste.push({ passage, s: (i + a / (a - b)) * PAS, t, l: p.l, arret: p.l / 2 + 1.15 });
      }
      return liste;
    });
  }

  /** Point à s mètres du départ. Au-delà des deux bouts, on continue tout droit. */
  lire(s, sortie) {
    const i = borner(Math.floor(s / PAS), 0, this.x.length - 2);
    const t = s / PAS - i;
    sortie.x = this.x[i] + (this.x[i + 1] - this.x[i]) * t;
    sortie.z = this.z[i] + (this.z[i + 1] - this.z[i]) * t;
    return sortie;
  }

  rang(s) {
    return borner(Math.round(s / PAS), 0, this.x.length - 1);
  }

  /** Distance parcourue quand on passe à cet endroit de la voie nord, celle qui descend la rue vers la place. */
  surVoieNord(x) {
    let mieux = 0;
    for (let i = 0; i < this.x.length; i += 1) if (Math.abs(this.z[i] - VOIES.ouest) < 0.01 && Math.abs(this.x[i] - x) < Math.abs(this.x[mieux] - x)) mieux = i;
    return mieux * PAS;
  }

  /** Point du trajet le plus proche, entre deux distances : s le long, d à côté, et la direction à cet endroit. */
  projeter(x, z, de, a, sortie) {
    const [i0, i1] = [this.rang(de), this.rang(a)];
    const carre = (i) => (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
    let k = i0;
    for (let i = i0; i <= i1; i += 3) if (carre(i) < carre(k)) k = i;
    for (let i = max(i0, k - 2); i <= min(i1, k + 2); i += 1) if (carre(i) < carre(k)) k = i;
    const [j0, j1] = [max(0, k - 1), min(this.x.length - 1, k + 1)];
    const l = hypot(this.x[j1] - this.x[j0], this.z[j1] - this.z[j0]);
    sortie.tx = (this.x[j1] - this.x[j0]) / l;
    sortie.tz = (this.z[j1] - this.z[j0]) / l;
    const [dx, dz] = [x - this.x[k], z - this.z[k]];
    sortie.s = k * PAS + dx * sortie.tx + dz * sortie.tz;
    sortie.d = Math.abs(dx * sortie.tz - dz * sortie.tx);
    return sortie;
  }
}

/** Distance d'un point à la carrosserie d'une voiture posée là. */
function distance({ long: [av, ar], large }, { x, z, cap }, px, pz) {
  const [s, c] = [sin(cap), cos(cap)];
  const [dx, dz] = [px - x, pz - z];
  const [long, cote] = [dx * s + dz * c, Math.abs(dx * c - dz * s)];
  return hypot(max(0, long - av, -ar - long), max(0, cote - large));
}

/**
 * Freinage que demande ce qui est devant, en m/s² (modèle IDM). ecart : place libre. autre : sa vitesse.
 * garde : place à laisser une fois arrêté. temps : secondes de marge en roulant.
 */
function retenue(v, ecart, autre, garde, temps) {
  const voulu = garde + max(0, v * temps + (v * (v - autre)) / (2 * Math.sqrt(ELAN * FREIN)));
  // Pour quelqu'un qui surgit, on ne freine pas plus fort qu'il ne faut.
  const besoin = v > autre ? (v * v - autre * autre) / (2 * max(0.05, ecart - garde * 0.7)) : 0;
  return min(ELAN * (voulu / max(0.05, ecart)) ** 2, max(FREIN * 1.2, besoin * 1.3));
}

/** Dessus de la chaussée. */
const SOL = -0.12;
const [avantRoue, arriereRoue, essai, proj] = [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0, cap: 0 }, { s: 0, d: 0, tx: 0, tz: 0 }];

export class Circulation {
  /**
   * creer(options) : fabrique une voiture à dessiner (Voitures3D.ajouter). alea : hasard, de 0 à 1.
   * surKlaxon(voiture, motif) : le conducteur s'impatiente. motif : « devant », « contre » ou « dessus ».
   */
  constructor({ creer, alea = Math.random, surKlaxon = () => {} }) {
    Object.assign(this, { creer, alea, surKlaxon });
    this.trajet = new Trajet();
    /** Celles qui roulent, de la plus avancée à la dernière entrée, puis celles qui attendent leur tour. */
    this.enRoute = [];
    this.garage = [];
    for (let i = 0; i < JOUR; i += 1) this.garage.push(this.#auto());
    this.entree = 0;
    this.silence = 0;
    this.relances = 0;
    /** Les livraisons en cours, et les fourgons qui attendent la prochaine. */
    this.courses = [];
    this.fourgons = [];
    this.joueur = { x: 0, y: 0, z: 0, vx: 0, vz: 0, passage: -1, t: 0, sens: 1, bord: false, hesite: 0 };
    this.peuplee = false;
  }

  /** habit : celui d'un livreur. Sans rien, une voiture au hasard. */
  #auto(habit = null) {
    const c = { s: 0, v: 0, a: 0, envie: 1, bloque: 0, motif: '', cede: null, tangue: 0, roule: 0, allume: 0.3, vue: null, course: null, ecarte: 0 };
    if (habit) this.#mesurer(c, habit);
    else this.#equiper(c);
    c.vue = this.creer({ ...c.habit });
    c.vue.visible = false;
    return c;
  }

  /**
   * Fait venir un fourgon de livraison : il entre dès que la voie est libre et se gare devant « x », à cheval sur le
   * trottoir nord. Renvoie sa course : garee, puis repartir() quand le livreur est remonté. voiture : celle qu'on voit.
   */
  livrer(x) {
    const c = this.fourgons.pop() ?? this.#auto({ ...FOURGON, plaque: 2 + (this.courses.length % 3) });
    Object.assign(c, { envie: 1.12, allume: 0.2, bloque: 0, motif: '', cede: null, ecarte: 0 });
    c.s = 0;
    const course = { c, voiture: c.vue, arret: this.trajet.surVoieNord(x - c.m.roues.x[0]), entree: false, garee: false, part: false, repartir() { this.part = true; } };
    c.course = course;
    this.courses.push(course);
    return course;
  }

  /** La tournée est finie : le fourgon attend la prochaine, hors de vue. */
  #rentrer(course) {
    const { c } = course;
    this.courses.splice(this.courses.indexOf(course), 1);
    if (this.enRoute.includes(c)) this.enRoute.splice(this.enRoute.indexOf(c), 1);
    c.vue.visible = false;
    c.course = null;
    this.fourgons.push(c);
  }

  /** Cette voiture quitte la rue d'un coup, emportée par un pouvoir. Une autre viendra plus tard par le bout. Pas un fourgon en livraison. */
  retirer(c) {
    if (c.course || !this.enRoute.includes(c)) return false;
    this.enRoute.splice(this.enRoute.indexOf(c), 1);
    Object.assign(c, { leve: false, ecarte: 0 });
    Object.assign(c.vue, { visible: false, libre: null, y: SOL, pente: 0 });
    this.#equiper(c);
    this.garage.push(c);
    this.entree = max(this.entree, 5 + this.alea() * 4);
    return true;
  }

  /** Personne ne regarde : le fourgon est déjà garé. */
  garer(course) {
    const { c } = course;
    if (!course.entree) {
      this.enRoute.push(c);
      course.entree = true;
    }
    course.garee = true;
    this.#lancer(c, course.arret, 0);
    this.enRoute.sort((a, b) => b.s - a.s);
  }

  /** Une autre voiture, avec un autre conducteur. Un seul taxi et un seul fourgon à la fois. */
  #equiper(c) {
    const prises = [...this.enRoute, ...this.garage].filter((o) => o !== c).map((o) => o.habit);
    const tirer = (liste) => liste[Math.floor(this.alea() * liste.length)];
    const choix = PARC.filter(([modele, , teintes]) => modele !== c.habit?.modele && !(teintes.length === 1 && prises.some((h) => h.modele === modele)));
    let r = this.alea() * choix.reduce((s, [, chances]) => s + chances, 0);
    const [modele, , teintes] = choix.find(([, chances]) => (r -= chances) < 0) ?? choix[0];
    const libres = teintes.filter((t) => !prises.some((h) => h.modele === modele && h.teinte === t));
    this.#mesurer(c, { modele, teinte: tirer(libres.length ? libres : teintes), plaque: Math.floor(this.alea() * 6), habit: tirer(HABITS) });
    Object.assign(c, { envie: 0.92 + this.alea() * 0.12, allume: 0.2 + this.alea() * 0.35, bloque: 0, motif: '', cede: null });
    c.vue?.habiller(c.habit);
  }

  #mesurer(c, habit) {
    const { long: [av, ar], roues: { x: [xAv, xAr] }, serre } = MODELES[habit.modele];
    // s suit l'essieu avant : ce qui dépasse devant, et du pare-chocs arrière à cet essieu.
    Object.assign(c, { habit, m: MODELES[habit.modele], avant: av - xAv, arriere: ar + xAv, essieux: xAv - xAr, toit: Math.max(...serre.toit.haut.map((q) => q[1])) });
  }

  #lancer(c, s, v) {
    Object.assign(c, { s, v, a: 0 });
    c.vue.visible = true;
    this.#poser(c, 0);
  }

  /** Répartit les voitures sur tout le trajet, loin du joueur. À n'appeler que si personne ne regarde. */
  repeupler(nuit, { position }, marcheurs = []) {
    this.peuplee = true;
    // Les livraisons continuent ; un fourgon qui repartait est loin.
    for (const { course } of this.enRoute.filter((c) => c.course?.part)) this.#rentrer(course);
    const fourgons = this.enRoute.filter((c) => c.course);
    this.garage.push(...this.enRoute.splice(0).filter((c) => !c.course));
    this.enRoute.push(...fourgons);
    const n = Math.round(JOUR + (NUIT - JOUR) * nuit);
    const pas = this.trajet.long / n;
    const decale = this.alea() * pas;
    for (let i = n - 1; i >= 0; i -= 1) {
      const c = this.garage.shift();
      let s = decale + (i + (this.alea() - 0.5) * 0.4) * pas;
      const pris = () => {
        this.#situer(c, s, essai);
        return hypot(essai.x - position.x, essai.z - position.z) < 15 || marcheurs.some((p) => hypot(essai.x - p.x, essai.z - p.z) < 12)
          || this.enRoute.some((o) => Math.abs(o.s - s) < 9) || fourgons.some((o) => s < o.course.arret + 6 && s > o.s - 14);
      };
      for (let k = 0; k < 40 && pris(); k += 1) s += 2;
      if (s > this.trajet.long || pris()) {
        c.vue.visible = false;
        this.garage.push(c);
        continue;
      }
      this.#lancer(c, s, this.trajet.sage[this.trajet.rang(s)] * 0.8);
      this.enRoute.push(c);
    }
    this.enRoute.sort((a, b) => b.s - a.s);
    for (const c of this.garage) c.vue.visible = false;
  }

  /** joueur : { position, vitesse, cap }. marcheurs : ceux qui traversent ou vont traverser, { passage, t, sens, bord, x, z }. */
  avancer(dt, { joueur, marcheurs = [], nuit = 0 }) {
    if (!this.peuplee) this.repeupler(nuit, joueur, marcheurs);
    // Par petits pas : une image lente ne fait pas sauter une voiture.
    const n = Math.ceil(dt / 0.04);
    for (let i = 0; i < n; i += 1) this.#pas(dt / n, joueur, marcheurs, nuit);
  }

  #pas(dt, joueur, marcheurs, nuit) {
    this.silence -= dt;
    this.#regarder(joueur, dt);
    let devant = null;
    for (const c of this.enRoute) {
      if (c.course?.garee && !this.#repartir(c, dt, nuit)) continue;
      // Soulevée par un pouvoir : elle attend de retoucher terre, et les autres derrière elle.
      if (c.leve) {
        Object.assign(c, { v: 0, a: 0 });
        devant = c;
        continue;
      }
      this.#conduire(c, devant, dt, marcheurs, nuit);
      devant = c;
    }
    // On a pu dépasser un fourgon garé.
    for (let i = 1; i < this.enRoute.length; i += 1) for (let k = i; k > 0 && this.enRoute[k].s > this.enRoute[k - 1].s; k -= 1) [this.enRoute[k - 1], this.enRoute[k]] = [this.enRoute[k], this.enRoute[k - 1]];
    // La première est sortie : elle reviendra sous une autre forme.
    const [tete] = this.enRoute;
    if (tete && tete.s - tete.arriere > this.trajet.long) {
      tete.vue.visible = false;
      if (!tete.course) this.enRoute.shift();
      if (tete.course) this.#rentrer(tete.course);
      else {
        this.#equiper(tete);
        this.garage.push(tete);
        this.entree = max(this.entree, 1 + this.alea() * 5);
      }
    }
    this.entree -= dt;
    this.#faireEntrer(devant);
    const voulues = Math.round(JOUR + (NUIT - JOUR) * nuit);
    if (this.entree > 0 || !this.garage.length || JOUR - this.garage.length >= voulues || (devant && devant.s - devant.arriere < 14) || this.enRoute.at(-1)?.s < 14) return;
    this.entree = 2 + this.alea() * (this.trajet.long / ALLURE / voulues);
    const suivante = this.garage.shift();
    this.#lancer(suivante, 0, 5);
    this.enRoute.push(suivante);
  }

  /** Un fourgon attend d'entrer : il passe devant tout le monde, dès qu'il a la place. */
  #faireEntrer(devant) {
    const course = this.courses.find((l) => !l.entree);
    if (!course) return;
    this.entree = max(this.entree, 2.5);
    const { c } = course;
    if (devant && devant.s - devant.arriere < ENTREE + c.avant + 3) return;
    course.entree = true;
    this.#lancer(c, ENTREE, 5);
    this.enRoute.push(c);
  }

  /** Un fourgon garé, feux de détresse allumés. Repart-il ? Pas sous le nez d'une voiture qui le dépasse. */
  #repartir(c, dt, nuit) {
    const { course, vue } = c;
    Object.assign(vue, { frein: 0, cligno: 2, feux: nuit > c.allume ? 1 : 0.5 });
    if (course.part && !this.enRoute.some((o) => o !== c && !o.course?.garee && o.s - o.arriere < c.s + c.avant + 1.5 && o.s + o.avant > c.s - c.arriere - 1 - o.v * 2.2)) {
      course.garee = false;
      return true;
    }
    c.v = 0;
    c.a = 0;
    this.#poser(c, dt);
    return false;
  }

  /** Le joueur traverse-t-il, ou s'apprête-t-il à le faire à un passage ? */
  #regarder({ position, vitesse, cap, bulle = 0 }, dt) {
    const j = this.joueur;
    Object.assign(j, { x: position.x, y: position.y, z: position.z, vx: vitesse.x, vz: vitesse.z, passage: -1, bulle });
    if (j.y > 1.6 || bulle) return;
    for (let i = 0; i < PASSAGE_LIVREUR; i += 1) {
      const p = CHEMINS[i];
      const t = avancee(i, j.x, j.z);
      if (t < -1.5 || t > p.long + 1.5 || Math.abs((j.x - p.x) * p.uz - (j.z - p.z) * p.ux) > p.l / 2 + 0.5) continue;
      const marche = j.vx * p.ux + j.vz * p.uz;
      j.bord = t < 0.1 || t > p.long - 0.1;
      // Immobile depuis un moment, il réfléchit : on ne l'attend plus.
      j.hesite = hypot(j.vx, j.vz) < 0.3 ? j.hesite + dt : 0;
      if (j.hesite > 5) return;
      if (j.bord) {
        j.sens = t < p.long / 2 ? 1 : -1;
        // Il s'éloigne ou regarde ailleurs.
        if (marche * j.sens < -0.3 || (sin(cap) * p.ux + cos(cap) * p.uz) * j.sens < 0.35) return;
      } else if (Math.abs(marche) > 0.3) j.sens = Math.sign(marche);
      j.t = t;
      j.passage = i;
      return;
    }
    j.hesite = 0;
  }

  #conduire(c, devant, dt, marcheurs, nuit) {
    const { trajet, joueur: j } = this;
    const { v, m } = c;
    const nez = c.s + c.avant;
    let allure = trajet.sage[trajet.rang(c.s + v * 0.4)] * c.envie;
    let frein = devant ? retenue(v, devant.s - devant.arriere - nez, devant.v, 2.1, 1.25) : 0;
    const { course } = c;
    if (course && !course.part) allure = min(allure, 0.22 + Math.sqrt(3.6 * max(0, course.arret - c.s)));
    this.#ecarter(c, dt);
    if (c.ecarte > 0.05) allure = min(allure, 5.2);
    c.motif = '';
    c.cede = null;
    for (const q of trajet.coupes) {
      const d = q.s - q.arret - nez;
      if (d < -0.7 || d > 40 || !this.#ceder(c, q, d, devant, marcheurs)) continue;
      c.cede = q;
      frein = max(frein, retenue(v, max(0.05, d), 0, 0.3, 0.6));
    }

    // Le joueur, où qu'il soit : sur la chaussée, au bord, ou prêt à s'engager
    const pres = j.y < 2.6 ? distance(m, c.vue, j.x, j.z) : Infinity;
    if (j.bulle && pres < 9) allure = min(allure, 3.4 + pres * 0.35);
    else if (pres < 34) {
      if (min(pres, distance(m, c.vue, j.x + j.vx * 0.25, j.z + j.vz * 0.25)) < CONTACT + 0.05) {
        frein = URGENCE + ELAN;
        if (pres < CONTACT + 0.05) c.motif = j.y > 0.4 && pres < 0.3 ? 'dessus' : 'contre';
      }
      for (const t of BIENTOT) {
        trajet.projeter(j.x + j.vx * t, j.z + j.vz * t, c.s - c.arriere, nez + 32, proj);
        const ecart = proj.s - CORPS - nez;
        const cote = proj.d - m.large - CORPS;
        // Sur le trottoir sans bouger, on peut passer un peu plus près de lui.
        if (ecart > -0.2 && cote < (t ? 0.12 : j.y < -0.05 ? 0.45 : 0.24)) {
          // S'il court devant dans le même sens, on le suit.
          frein = max(frein, retenue(v, ecart, max(0, j.vx * proj.tx + j.vz * proj.tz) * 0.7, 1.9, 0.9));
          if (ecart < 5 && !c.motif) c.motif = 'devant';
        } else if (cote < 1.7 && ecart < 16) allure = min(allure, 2.4 + 2 * max(0, cote));
      }
    }

    const elan = v > allure ? -min(3.2, (v - allure) * 1.8) : ELAN * (1 - (v / allure) ** 4);
    const voulu = max(-URGENCE, elan - frein);
    // Vite sur le frein, doucement sur l'accélérateur.
    c.a += borner(voulu - c.a, -32 * dt, 3 * dt);
    let suite = max(0, v + c.a * dt);
    if ((v < 0.12 && voulu < 0.15) || (v === 0 && voulu < 0.3)) suite = 0;
    const libre = this.#place(c, ((v + suite) / 2) * dt, devant, marcheurs);
    if (libre < 0) {
      // Quelqu'un est là : elle pile sur place, et la caisse plonge.
      if (v > 1) c.tangue -= v * 0.035;
      suite = 0;
      c.a = 0;
    } else c.s += libre;
    c.v = suite;
    this.#poser(c, dt, max(0, libre));
    c.vue.frein = c.a < -0.7 || suite < 0.1 ? 1 : 0;
    c.vue.feux = nuit > c.allume ? 1 : 0.5;
    const [p0, p1] = trajet.place;
    c.vue.cligno = c.s > p1 - 13 && c.s < p1 + 9 ? 1 : c.s > p0 - 20 && c.s < p0 + 24 ? -1 : 0;
    if (course) {
      if (!course.part && c.s > course.arret - 26) c.vue.cligno = 1;
      else if (course.part && c.s < course.arret + 7) c.vue.cligno = -1;
      if (!course.part && course.arret - c.s < 0.06) {
        course.garee = true;
        c.v = 0;
        c.a = 0;
      }
    }
    this.#patienter(c, dt);
  }

  /** Un fourgon garé devant soi : on s'écarte, puis on se rabat. */
  #ecarter(c, dt) {
    const gene = this.courses.some((l) => l.c !== c && l.entree && c.s > l.arret - 24 && c.s < l.arret + 11 && (l.garee || (!l.part && c.s < l.c.s)));
    c.ecarte = borner(c.ecarte + (gene ? 1 : -1) * dt * 0.9, 0, 1);
  }

  /** De combien une voiture quitte le milieu de sa voie à cet endroit, en mètres vers la droite. */
  #deport(c, s) {
    const rampe = (de, a) => {
      const t = borner((s - de) / (a - de), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const { course } = c;
    const gare = course ? rampe(course.arret - 10.5, course.arret - 3.2) * (1 - rampe(course.arret + 0.3, course.arret + 8)) : 0;
    // Deux fourgons de suite : on reste écarté de l'un à l'autre, sans s'écarter deux fois.
    let ecart = 0;
    if (c.ecarte > 0) for (const { arret, entree, c: autre } of this.courses) if (entree && autre !== c) ecart = max(ecart, rampe(arret - 14, arret - 5.4) * (1 - rampe(arret + 2, arret + 10)));
    return GARE * gare - DOUBLE * c.ecarte * ecart * (1 - gare);
  }

  /** Le joueur bloque la route depuis un moment : un petit coup de klaxon, de plus en plus rare. */
  #patienter(c, dt) {
    if (!c.motif || c.v > 0.2) {
      c.bloque = max(0, c.bloque - dt * 3);
      return;
    }
    c.bloque += dt;
    if (c.bloque < PATIENCE || this.silence > 0) return;
    this.relances = this.silence > -8 ? min(5, this.relances + 1) : 0;
    this.silence = SILENCE + this.relances * 6;
    this.surKlaxon(c.vue, c.motif);
  }

  /** Faut-il s'arrêter avant cette traversée ? d : distance qui reste jusqu'à la ligne. */
  #ceder(c, q, d, devant, marcheurs) {
    const { joueur: j } = this;
    // Celui qui attend au bord passe si l'on peut encore s'arrêter doucement. Celui qui traverse passe toujours.
    const doux = c.v ** 2 < 6 * max(0.4, d);
    const large = c.m.large + 0.5;
    const presse = this.#attendu(q);
    for (const p of marcheurs) if (p.passage === q.passage && (p.t - q.t) * p.sens < large && (!p.bord || (doux && !presse))) return true;
    if (j.passage === q.passage && (j.t - q.t) * j.sens < large && (!j.bord || doux)) return true;
    // On ne s'arrête pas sur un passage piéton : il faut de la place après.
    return q.passage < PASSAGE_LIVREUR && Boolean(devant) && devant.v < 1.2 && devant.s - devant.arriere < q.s + q.l / 2 + c.avant + c.arriere + 2.1;
  }

  /** Un fourgon de livraison doit encore passer là, ou se garer juste avant : les passants laissent filer tout le monde. */
  #attendu(q) {
    return this.courses.some((l) => !l.part && !l.garee && q.s < l.arret + 12 && l.c.s - l.c.arriere < q.s + q.l / 2);
  }

  /** De combien peut-elle avancer sans toucher personne ? -1 si quelqu'un est contre elle. */
  #place(c, voulu, devant, marcheurs) {
    if (voulu <= 0) return 0;
    const { joueur: j } = this;
    if (devant && c.s + voulu + c.avant > devant.s - devant.arriere - 0.4) return -1;
    this.#situer(c, c.s + voulu, essai);
    if (!j.bulle && j.y < c.toit + 1.2 && distance(c.m, essai, j.x, j.z) < CONTACT) return -1;
    for (const p of marcheurs) if (!p.bord && distance(c.m, essai, p.x, p.z) < 0.4) return -1;
    return voulu;
  }

  /** Les deux essieux sont sur le trajet : la voiture tourne d'elle-même. */
  #situer(c, s, sortie) {
    const { trajet } = this;
    trajet.lire(s, avantRoue);
    trajet.lire(s - c.essieux, arriereRoue);
    // On ne s'écarte que dans la rue, le long de la voie nord : la droite y est au nord.
    if (this.courses.length) {
      avantRoue.z -= this.#deport(c, s);
      arriereRoue.z -= this.#deport(c, s - c.essieux);
    }
    const [dx, dz] = [avantRoue.x - arriereRoue.x, avantRoue.z - arriereRoue.z];
    const l = hypot(dx, dz);
    const [x] = c.m.roues.x;
    sortie.x = avantRoue.x - (dx / l) * x;
    sortie.z = avantRoue.z - (dz / l) * x;
    sortie.cap = atan2(dx, dz);
  }

  /** Met à jour la voiture dessinée : place, roues, et caisse qui plonge ou penche sur ses ressorts. */
  #poser(c, dt, fait = 0) {
    const { vue } = c;
    const { trajet } = this;
    this.#situer(c, c.s, vue);
    // Deux roues sur le trottoir : toute la voiture penche.
    if (c.course) vue.devers = borner((this.#deport(c, c.s - c.essieux / 2) - 0.58) / 0.3, 0, 1);
    trajet.lire(c.s - 0.4, arriereRoue);
    trajet.lire(c.s + 0.4, avantRoue);
    vue.braquage = borner(ecartAngle(atan2(avantRoue.x - arriereRoue.x, avantRoue.z - arriereRoue.z) - vue.cap), -0.6, 0.6);
    vue.distance += fait;
    const [plonge, penche] = [c.v > 0.05 ? c.a * 0.0042 : 0, trajet.courbure[trajet.rang(c.s - c.essieux / 2)] * c.v ** 2 * 0.01];
    c.tangue += ((plonge - vue.tangage) * 64 - c.tangue * 7) * dt;
    c.roule += ((penche - vue.roulis) * 50 - c.roule * 8) * dt;
    vue.tangage += c.tangue * dt;
    vue.roulis += c.roule * dt;
    this.#enjamber(c);
  }

  /** Le joueur est dans sa bulle : la voiture monte dessus, glisse, et redescend de l'autre côté. */
  #enjamber({ vue, m, s }) {
    const { bulle, x, y, z } = this.joueur;
    const milieu = s - m.roues.x[0];
    let haut = 0;
    if (bulle && y < 1.6 && hypot(vue.x - x, vue.z - z) < bulle + 6) {
      this.trajet.projeter(x, z, milieu - 9, milieu + 9, proj);
      const cote = max(0, proj.d - m.large * 0.8);
      if (cote < bulle) haut = Math.sqrt(bulle * bulle - cote * cote) + 0.12;
    }
    // Une bosse aussi longue que la bulle et la voiture ensemble
    const demi = bulle + 2.7;
    const u = haut ? borner((milieu - proj.s) / demi, -1, 1) * Math.PI : 0;
    vue.y = SOL + (haut * (1 + cos(u))) / 2;
    vue.pente = atan2(-haut * Math.PI * sin(u), 2 * demi);
  }

  /**
   * Quelqu'un au bord peut-il traverser à cette allure ? Il attend que chaque voiture soit passée, loin,
   * arrêtée, ou en train de s'arrêter pour lui.
   */
  libre(passage, sens, allure) {
    const { long } = CHEMINS[passage];
    for (const q of this.trajet.coupes) {
      if (q.passage !== passage) continue;
      if (this.#attendu(q)) return false;
      const chemin = 0.5 + (sens > 0 ? q.t : long - q.t);
      const [arrive, degage] = [(chemin - 1.6) / allure, (chemin + 1.6) / allure];
      for (const c of this.enRoute) {
        const reste = c.s - c.arriere - (q.s + q.l / 2);
        if (reste > 0.3) continue;
        const d = q.s - q.arret - c.s - c.avant;
        if (d < -0.7) {
          // Elle est déjà dessus.
          if (c.v < 1 || -reste / c.v > arrive - 0.5) return false;
        } else if (d < 45 && !(c.v < 1.4 && d < 8) && !(c.cede?.passage === passage && c.v < 4.6) && d / max(1, c.v) < degage + 1) return false;
      }
    }
    return true;
  }

  /** Y a-t-il une voiture à moins de « marge » de ce point ? */
  occupe(x, z, marge) {
    for (const c of this.enRoute) if (distance(c.m, c.vue, x, z) < marge) return true;
    return false;
  }

  /** La voiture la plus proche d'un point : { voiture, distance, vitesse, elan }, ou null. */
  proche(x, z) {
    let [mieux, d] = [null, Infinity];
    for (const c of this.enRoute) {
      const e = hypot(c.vue.x - x, c.vue.z - z);
      if (e < d) [mieux, d] = [c, e];
    }
    return mieux && { voiture: mieux.vue, distance: d, vitesse: mieux.v, elan: mieux.a };
  }
}
