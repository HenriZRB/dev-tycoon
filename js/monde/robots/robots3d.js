import { Box3, Euler, Group, Quaternion, Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { APPART, EMPLACEMENTS, PORTE } from '../plan.js';
import { PAROLES } from '../../textes-robots3d.js';
import { ECHELLE_PC, pcEntier } from '../machines3d.js';
import { modele } from '../objets.js';
import { rouleau } from '../pieces/cables.js';
import { carton, presenter, tailleColis } from '../portables3d.js';
import { ECRAN, PIVOTS, rang as os } from './corps.js';
import { Rayon } from './outils.js';
import { N } from './squelette.js';
import { VueRobot } from './vue.js';

/**
 * Les robots du joueur, vus : leur corps, ce qu'ils portent, leurs mots, et ce qui arrive quand on les frappe.
 * Où ils vont et ce qu'ils font vient de logique/robots.js.
 */

/** Ce qu'il porte : à quelle distance du corps, et à quelle hauteur en est le dessous. */
const [DEVANT, HAUTEUR] = [0.19, 0.8];
/** Secondes pour soulever une chose. */
const SOULEVER = 0.32;
/** Un lot de cartes entre dans la tour en tant de secondes. */
const LOT = 1.1;
/** On s'entend à cette distance ; on se regarde à celle-là. */
const [OUIE, REGARD] = [15, 4.2];
/** Il reste par terre au moins ce temps-là, et tant qu'il bouge encore. */
const [AU_SOL, REPOS] = [2, 0.45];
/** Au-delà, on arrête d'attendre qu'il se calme. */
const TROP_LONG = 9;
/** Quand un coup touche, tout se fige un instant : c'est ce qui le fait sentir. */
const ARRET = { kick: 0.07, claque: 0.06 };

const lisse = (t) => t * t * (3 - 2 * t);
const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
const angles = new Euler();
const vitesse = new Vector3();
const point = new Vector3();

/** Le geste de chaque travail, une fois arrivé : [avant d'agir, après], et le visage qui va avec. */
const GESTES = {
  chercher: ['ramasser', 'porter'], prendre: ['ramasser', 'porter'], poser: ['ramasser', 'debout'], apporter: ['ramasser', 'debout'], ouvrir: ['ramasser', 'ramasser'],
  monter: ['monter', 'monter'], cable: ['appuyer', 'appuyer'], brancher: ['brancher', 'brancher'], allumer: ['appuyer', 'hanches'], contrat: ['taper', 'hanches'],
  commander: ['taper', 'victoire'], tenir: ['tenir', 'tenir'],
  controler: ['hanches', 'hanches'], nettoyer: ['nettoyer', 'nettoyer'], attendre: ['debout', 'debout'], eteint: ['eteint', 'eteint'],
  // La ronde de maintenance
  verifier: ['inspecter', 'inspecter'], visser: ['visser', 'visser'], depoussierer: ['depoussierer', 'depoussierer'], valider: ['valider', 'valider'],
};
/** Le visage qui va avec, une fois à l'œuvre. Sans rien de précis, il regarde le joueur qui s'approche. */
const VISAGES = {
  chercher: 'concentre', prendre: 'concentre', monter: 'concentre', cable: 'concentre', brancher: 'concentre', ouvrir: 'concentre', contrat: 'concentre', commander: 'concentre', nettoyer: 'concentre',
  verifier: 'scan', visser: 'concentre', depoussierer: 'content', valider: 'valide', eteint: 'eteint',
};
const OUTILS = { visser: 'cle', depoussierer: 'plumeau' };
/** Un tour de clé, un coup de plumeau : en secondes. */
const TOUR_CLE = 0.55;
const COUP_PLUMEAU = 0.77;

/** Ce que ses mains ajoutent à la pose, selon ce qu'il fait. */
const MAINS = {
  monter: (p, t) => {
    p[N.brasGX] += 0.16 * Math.sin(t * 9);
    p[N.brasDX] += 0.16 * Math.sin(t * 9 + 2.2);
    p[N.brasGC] += 0.14 * Math.sin(t * 9 + 1);
    p[N.brasDC] += 0.14 * Math.sin(t * 9 + 3);
  },
  contrat: (p, t) => {
    p[N.brasGC] += 0.1 * Math.sin(t * 21);
    p[N.brasDC] += 0.1 * Math.sin(t * 23 + 1);
    p[N.teteX] += 0.05 * Math.sin(t * 3);
  },
  // Il remplit le panier, puis serre le poing.
  commander: (p, t, fait) => {
    if (!fait) {
      MAINS.contrat(p, t);
      return;
    }
    const k = Math.exp(-((t - CONFIG.robots.gestes.commander[1] - 0.12) ** 2) * 90);
    p[N.brasDC] -= 0.35 * k;
    p[N.brasDX] += 0.3 * k;
    p[N.y] -= 0.02 * k;
  },
  // Des yeux, il suit ce que font les autres.
  tenir: (p, t) => {
    p[N.teteY] += 0.42 * Math.sin(t * 1.3);
    p[N.teteX] += 0.1 * Math.sin(t * 0.8 + 1);
    p[N.busteZ] += 0.02 * Math.sin(t * 1.9);
  },
  nettoyer: (p, t) => {
    p[N.brasDX] += 0.2 * Math.sin(t * 7);
    p[N.brasDZ] += 0.24 * Math.cos(t * 7);
  },
  brancher: (p, t) => {
    p[N.brasGX] += 0.05 * Math.sin(t * 14);
    p[N.brasDX] += 0.05 * Math.sin(t * 14 + 1);
  },
  controler: (p, t) => {
    p[N.teteX] += 0.2 * Math.sin(t * 1.4);
    p[N.teteY] += 0.3 * Math.sin(t * 0.9);
  },
  verifier: (p, t) => {
    p[N.teteY] += 0.2 * Math.sin(t * 2.6);
    p[N.busteZ] += 0.04 * Math.sin(t * 2.6);
  },
  // La clé tire, puis revient plus vite.
  visser: (p, t) => {
    const c = (t / TOUR_CLE) % 1;
    const k = (c < 0.62 ? lisse(c / 0.62) : 1 - lisse((c - 0.62) / 0.38)) - 0.5;
    p[N.brasDZ] += 0.46 * k;
    p[N.brasDX] += 0.22 * k;
    p[N.brasDP] += 0.3 * k;
    p[N.busteZ] += 0.07 * k;
    p[N.teteZ] -= 0.06 * k;
  },
  depoussierer: (p, t) => {
    const a = (t / COUP_PLUMEAU) * Math.PI * 2;
    p[N.brasDZ] += 0.44 * Math.sin(a);
    p[N.brasDX] += 0.3 * Math.sin(t * 1.7);
    p[N.brasDC] += 0.18 * Math.sin(a + 0.7);
    p[N.busteZ] += 0.06 * Math.sin(a + 0.4);
    p[N.teteZ] += 0.09 * Math.sin(a + 0.9);
  },
  valider: (p, t) => {
    const saut = Math.abs(Math.sin(Math.min(t * 7.5, Math.PI * 2)));
    p[N.y] += 0.022 * saut;
    p[N.brasDX] -= 0.12 * saut;
  },
};

export class Robots3D {
  /**
   * vues(lieu) : les machines de ce lieu ; seVoit(lieu) : le dessine-t-on en ce moment ? ouvrirPorte() : il sort sur le palier.
   * surParole(personne, phrase, duree) : l'un d'eux parle. decrire(id) : ce qu'il fait en ce moment, en toutes lettres.
   */
  constructor({ scene, partie, matieres, vues, seVoit, portables, particules, collisions, sons, ouvrirPorte, surParole, decrire }) {
    Object.assign(this, { scene, partie, matieres, vuesMachines: vues, seVoit, portables, particules, collisions, sons, ouvrirPorte, surParole, decrire });
    this.robots = partie.robots;
    this.temps = 0;
    this.calme = 0;
    this.arret = 0;
    this.ici = { x: 0, z: 0, lieu: null };
    this.vues = new Map();
    this.rayons = new Map();
    this.position = new Vector3();
    for (const id of Object.keys(PAROLES.noms)) this.#vue(id);
    this.#ecouter();
  }

  #vue(id) {
    if (!this.vues.has(id)) {
      const corps = new VueRobot(this.scene, id, this.matieres.ombrePied);
      const charge = new Group();
      charge.visible = false;
      this.scene.add(charge);
      this.vues.set(id, { id, corps, charge, main: null, qte: 0, objets: [], taille: [0, 0, 0], sens: 0, vol: null, enfile: null, dernierCoup: -9, suite: 0, silence: 0, bruit: 0, fait: null, tic: 0, eteint: null });
    }
    return this.vues.get(id);
  }

  /* Ce qui se passe, vu d'ici */

  #ecouter() {
    const { partie, portables } = this;
    const vue = (id) => this.#vue(id);
    const montre = (v) => v?.corps.visible === true;
    partie.sur('robot', ({ id, place }) => {
      const v = vue(id);
      v.main = null;
      if (this.seVoit(this.robots.vie(id).lieu)) {
        v.corps.visible = true;
        v.corps.naitre();
        this.particules.cartons(point.set(place.x, (place.y ?? 0) + 0.5, place.z));
        this.#bruit(v, 'clef', 1);
      }
    });
    partie.sur('robot-geste', ({ id, nom }) => {
      const v = vue(id);
      v.geste = nom;
      if (nom !== 'poser') return;
      if (montre(v) && v.main) portables.lache = { temps: portables.temps, type: v.main.colis ? 'colis' : v.main.type, colis: false, ...this.#depart(v) };
      this.#bruit(v, 'poser');
    });
    const prendre = (cle, v, cap) => {
      const ou = portables.ceder(cle);
      if (!montre(v) || !ou) return;
      if (v.geste !== 'ouvrir') {
        this.#bruit(v, 'prendre');
        this.#tenir(v, this.#membre(v.id)?.main);
        // Il le prend dans le sens où il est posé : rien ne pivote dans ses mains.
        v.sens = Math.cos(cap - this.robots.vie(v.id).cap) < 0 ? Math.PI : 0;
        v.vol = { t: 0, de: ou.position };
        return;
      }
      this.#bruit(v, 'carton');
      this.particules.cartons(ou.position.clone().setY(ou.position.y + 0.3));
      portables.lache = { temps: portables.temps, type: 'colis', colis: true, ...ou, position: ou.position.clone().setY(ou.position.y + 0.2) };
    };
    partie.sur('piece-prise', ({ piece, par }) => { if (par) prendre(`p${piece.id}`, vue(par), piece.cap ?? 0); });
    partie.sur('colis-pris', ({ colis, par }) => { if (par) prendre(`c${colis.id}`, vue(par), colis.cap ?? 0); });
    partie.sur('monte', ({ lieu, rang, poses, par }) => {
      const v = par && vue(par);
      if (!v || !montre(v) || !poses?.length) return;
      const pas = Math.min(0.09, LOT / poses.length);
      v.enfile = { t: 0, pas, n: poses.length };
      let sonne = 0;
      this.vuesMachines(lieu).installer(lieu, rang, poses, this.#depart(v), (ou) => {
        if (poses.length <= 6 || sonne % 4 === 0) this.#bruit(v, 'fit');
        sonne += 1;
        this.particules.etincelles(ou, 6);
      });
    });
    partie.sur('cable', ({ par }) => { if (par) this.#bruit(vue(par), 'cable'); });
    partie.sur('allumage', ({ par }) => {
      if (!par) return;
      const v = vue(par);
      this.#bruit(v, 'allumer');
      if (!montre(v)) return;
      v.corps.montrer('content', 3);
      this.#dire(v, auHasard(PAROLES.allume));
    });
    partie.sur('contrat-accepte', ({ par }) => {
      if (!par) return;
      const v = vue(par);
      v.corps.montrer('content', 2);
      if (this.#proche(v, 7)) this.#dire(v, auHasard(PAROLES.contrat), 2.4);
    });
    partie.sur('robot-achat', ({ id, achat }) => {
      const v = vue(id);
      v.corps.montrer('content', 2.4);
      if (this.#proche(v, 7)) this.#dire(v, auHasard(PAROLES[achat.but === 'lieu' ? 'achatLieu' : 'achat']), 2.6);
    });
    partie.sur('nouvelle-partie', () => { for (const v of this.vues.values()) this.#cacher(v); });
  }

  #membre(id) {
    return this.robots.liste.find((r) => r.id === id) ?? null;
  }

  /* Le joueur et lui */

  /** Ceux qu'on voit : [{ id, nom, x, y, z, parTerre }]. */
  cibles() {
    const liste = [];
    for (const v of this.vues.values()) {
      if (!v.corps.visible) continue;
      const parTerre = v.corps.etat === 'pantin';
      const p = parTerre ? v.corps.pantin.milieu : v.corps.tete;
      liste.push({ id: v.id, nom: PAROLES.noms[v.id], x: p.x, y: parTerre ? p.y : p.y - 0.35, z: p.z, parTerre });
    }
    return liste;
  }

  /** Ce qu'il fait en ce moment, en quelques mots. */
  activite(id) {
    return this.vues.get(id)?.corps.etat === 'nait' ? 'Se réveille' : this.decrire(id);
  }

  /** Y en a-t-il un dans les parages, de quelque côté que ce soit ? */
  pres({ position: p }, distance) {
    return [...this.vues.values()].some(({ corps }) => corps.visible && Math.hypot(corps.x - p.x, corps.z - p.z) < distance && Math.abs(corps.y - p.y) < 2.6);
  }

  /** Celui qu'un coup toucherait : devant le joueur, à portée. */
  aPortee({ position, yeux, cap }, portee = 1.9) {
    let choisi = null;
    let mieux = portee;
    for (const c of this.cibles()) {
      const [dx, dz] = [c.x - position.x, c.z - position.z];
      const d = Math.hypot(dx, dz);
      const ecart = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - cap), Math.cos(Math.atan2(dx, dz) - cap)));
      if (d > mieux || Math.abs(c.y - position.y) > 2 || (d > 0.5 && ecart > 0.72)) continue;
      if (this.collisions.coupe(yeux, point.set(c.x, c.y, c.z), 0.25)) continue;
      mieux = d;
      choisi = c;
    }
    return choisi;
  }

  /** Renvoie combien de coups il a pris de suite sans avoir le temps de se poser. Le coup touche, et il s'écroule. quoi : 'kick' le soulève par le ventre, 'claque' lui fait tourner la tête et le couche sur le côté. dir : vers où, à plat. */
  frapper(id, quoi, dir) {
    const v = this.#vue(id);
    const { corps } = v;
    if (!corps.visible) return 0;
    const vie = this.robots.vie(id);
    const sol = this.#sol(vie.lieu);
    const kick = quoi === 'kick';
    const parTerre = corps.etat === 'pantin';
    v.suite = parTerre && this.temps - v.dernierCoup < 1.8 ? v.suite + 1 : 1;
    v.dernierCoup = this.temps;
    const impact = parTerre ? corps.pantin.milieu.clone() : corps.tete.clone().setY(kick ? sol + 0.78 : corps.tete.y + 0.08);
    this.arret = ARRET[quoi];
    corps.decoiffer(dir, kick ? 4.7 : 3.6);
    this.particules.etincelles(impact, kick ? 26 : 18);
    this.sons.jouer(kick ? 'bam' : 'claque');
    if (!parTerre) {
      vitesse.set(Math.sin(vie.cap) * vie.allure, 0, Math.cos(vie.cap) * vie.allure);
      corps.tomber(vitesse, kick ? 0 : 2);
      this.robots.renverser(id, 0.4);
      this.#tenir(v, null);
      this.#dire(v, auHasard(kick ? PAROLES.vole : PAROLES.claque), 1.4, true);
      this.sons.jouer('ressort', 0.4);
      // Les autres ont tout vu.
      const temoin = [...this.vues.values()].find((o) => o !== v && o.corps.visible && o.corps.etat === 'debout' && Math.hypot(o.corps.x - corps.x, o.corps.z - corps.z) < 5);
      if (temoin) temoin.corps.montrer(Math.random() < 0.5 ? 'surpris' : 'content', 2.2);
    } else corps.t = Math.min(corps.t, 0.55);
    if (kick) corps.pantin.frapper(dir, { force: 4.7, haut: parTerre ? 2.7 : 3, y: parTerre ? impact.y : sol + 0.72 });
    else corps.pantin.frapper(dir, { force: parTerre ? 3.4 : 4.4, haut: parTerre ? 1.9 : 1.5, y: parTerre ? impact.y : sol + 1.42, large: 0.24, vrille: parTerre ? 0 : -6.5 });
    return v.suite;
  }

  /** Emporté par un pouvoir du joueur : il s'écroule et part dans cette direction. cris : ce qu'il peut dire. */
  projeter(id, dir, { force = 4.5, haut = 3.6, vrille = 3, cris = PAROLES.vole } = {}) {
    const v = this.#vue(id);
    const { corps } = v;
    if (!corps.visible) return;
    v.dernierCoup = this.temps;
    corps.decoiffer(dir, force);
    if (corps.etat === 'pantin') corps.t = Math.min(corps.t, 0.55);
    else {
      corps.tomber(null);
      this.robots.renverser(id, 0.4);
      this.#tenir(v, null);
      this.#dire(v, auHasard(cris), 1.6);
    }
    corps.pantin.frapper(dir, { force, haut, y: corps.pantin.milieu.y, large: 3, vrille });
  }

  /** Plus rien ne pèse : il reste en l'air, à cette hauteur au-dessus du sol. null : il retombe. À rappeler à chaque image tant que ça dure. */
  flotter(id, haut) {
    const { corps } = this.#vue(id);
    if (corps.etat !== 'pantin') return;
    const { pantin } = corps;
    if (haut === null) pantin.flotte = null;
    else {
      pantin.flotte ??= pantin.milieu.y + haut;
      corps.t = Math.min(corps.t, 0.3);
    }
  }

  /** Au bout d'une ligne : il pend sous ce point. null : on le lâche. */
  tirer(id, point, dt = 0) {
    const { corps } = this.#vue(id);
    if (corps.etat !== 'pantin' || !point) return;
    corps.pantin.tirer(point, dt);
    corps.t = Math.min(corps.t, 0.3);
  }

  #sol(lieu) {
    return lieu === 'appart' ? APPART.y : 0;
  }

  /* Bruits et paroles */

  /** Le joueur est-il avec lui, à moins de tant de mètres ? */
  #proche(v, distance) {
    const { corps } = v;
    return corps.visible && Math.hypot(corps.x - this.ici.x, corps.z - this.ici.z) < distance && Math.abs(corps.y - this.ici.y) < 3;
  }

  #bruit(v, nom, force = 0.65) {
    if (!this.#proche(v, OUIE)) return;
    const d = Math.hypot(v.corps.x - this.ici.x, v.corps.z - this.ici.z);
    this.sons.jouer(nom, force * (1 - d / OUIE) + 0.06);
  }

  /** muet : la phrase s'affiche sans sa voix, par exemple quand il vient de crier. */
  #dire(v, phrase, duree = 2.6, muet = false) {
    if (!this.#proche(v, 9)) return;
    this.calme = duree + 1.2;
    v.silence = Math.min(duree, 1.4);
    this.surParole(v.corps, phrase, duree);
    if (!muet) this.sons.jouer(v.corps.etat === 'pantin' ? 'bipSonne' : v.corps.mine === 'fache' ? 'bipFache' : 'bip', 0.7);
  }

  /* Ce qu'ils portent */

  /** Met cela dans ses mains. */
  #tenir(v, main) {
    v.charge.clear();
    Object.assign(v, { main: main ?? null, qte: main?.qte ?? 0, objets: [], vol: null, enfile: null, sens: 0 });
    if (!main) return;
    let objet;
    if (main.colis) [objet, v.taille] = [carton(main.colis), tailleColis(main.colis)];
    else if (main.pc) {
      objet = pcEntier(main.pc, this.matieres);
      objet.scale.setScalar(ECHELLE_PC);
      v.taille = [0.53, 0.55, 0.27];
    } else if (main.cable) [objet, v.taille] = [rouleau(main.cable), [0.2, 0.05, 0.16]];
    else {
      objet = main.type === 'tour' ? modele('tour', main.niveau) : presenter(main);
      const boite = new Box3().setFromObject(objet);
      const [l, h, p] = [boite.max.x - boite.min.x, boite.max.y - boite.min.y, boite.max.z - boite.min.z];
      v.taille = [l, h, p];
      objet.position.set(-(boite.min.x + boite.max.x) / 2, -boite.min.y, -(boite.min.z + boite.max.z) / 2);
    }
    v.objets = [objet];
    v.charge.add(objet);
  }

  /** D'où part ce qu'il lâche. */
  #depart(v) {
    const [objet] = v.objets;
    if (!objet) return { position: v.corps.tete.clone().setY(v.corps.tete.y - 0.4), quaternion: new Quaternion(), echelle: 1 };
    objet.updateWorldMatrix(true, false);
    return { position: objet.getWorldPosition(new Vector3()), quaternion: objet.getWorldQuaternion(new Quaternion()), echelle: objet.scale.x };
  }

  #porter(v, vie, dt) {
    const { charge, enfile } = v;
    if (enfile) {
      enfile.t += dt;
      if (enfile.t >= enfile.pas * enfile.n * 0.6) this.#tenir(v, this.#membre(v.id)?.main);
    }
    charge.visible = v.objets.length > 0;
    if (!charge.visible) return;
    const { x, z, cap } = vie;
    const sol = this.#sol(vie.lieu);
    const [, h, p] = v.taille;
    const { faire } = vie.tache ?? {};
    const arrive = vie.t > 0;
    const bas = arrive && ['poser', 'apporter'].includes(faire) ? lisse(Math.min(1, vie.t / 0.3)) : 0;
    const leve = arrive && faire === 'monter' ? lisse(Math.min(1, vie.t / 0.3)) : 0;
    const grand = h > 1.2;
    const d = DEVANT + p / 2 + bas * 0.16 + leve * 0.16;
    // Un petit objet se tient à hauteur de mains, une tour décolle à peine du sol.
    const repos = grand ? 0.05 : Math.max(0.42, HAUTEUR - Math.max(0, h - 0.4) * 0.5) + (h < 0.2 ? 0.06 : 0);
    const y = repos * (1 - bas) + leve * 0.16 + 0.012 * Math.sin(this.temps * 9) * Math.min(1, vie.allure);
    charge.position.set(x + Math.sin(cap) * d, sol + y, z + Math.cos(cap) * d);
    charge.quaternion.setFromEuler(angles.set(0, cap + v.sens, 0, 'YXZ'));
    if (!v.vol) return;
    v.vol.t = Math.min(1, v.vol.t + dt / SOULEVER);
    charge.position.lerpVectors(v.vol.de, this.position.copy(charge.position), lisse(v.vol.t));
    if (v.vol.t === 1) v.vol = null;
  }

  /** La maintenance, de près : le rayon qui balaie la machine, les tours de clé, la poussière. Elle, elle continue de tourner. */
  #entretenir(v, vie, faire) {
    const rayon = this.rayons.get(v.id);
    if (faire !== 'verifier') rayon?.cacher();
    const neuf = faire !== v.fait;
    v.fait = faire;
    if (!['verifier', 'visser', 'depoussierer', 'valider'].includes(faire)) return;
    if (neuf) v.tic = 0;
    const appart = vie.lieu === 'appart';
    const place = EMPLACEMENTS[vie.lieu][vie.tache.rang];
    const [s, c] = [Math.sin(vie.cap), Math.cos(vie.cap)];
    // Le milieu de la face qu'il a devant lui
    const d = Math.hypot(place.x - vie.x, place.z - vie.z) - (appart ? 0.15 : 0.43);
    const [bas, haut] = appart ? [place.y + 0.03, place.y + 0.5] : [0.3, 2.05];
    const face = this.position.set(vie.x + s * d, (bas + haut) / 2, vie.z + c * d);
    if (faire === 'verifier') {
      if (neuf) this.#bruit(v, 'scan');
      if (!rayon) this.rayons.set(v.id, new Rayon(this.scene));
      const oeil = point.set(0, ECRAN.y - PIVOTS[os.tete][1], 0.16).applyMatrix4(v.corps.mondes[os.tete]);
      face.y += Math.sin((v.corps.temps % 60) * 4.2) * ((haut - bas) / 2);
      this.rayons.get(v.id).montrer(oeil, face, vitesse.set(c, 0, -s), appart ? 0.25 : 0.55);
      return;
    }
    if (faire === 'valider') {
      if (neuf) this.#bruit(v, 'valide');
      return;
    }
    // À chaque tour de clé, quelques étincelles ; à chaque coup de plumeau, un peu de poussière.
    const rythme = faire === 'visser' ? TOUR_CLE : COUP_PLUMEAU / 2;
    const tic = Math.floor(vie.t / rythme);
    if (tic <= v.tic) return;
    v.tic = tic;
    this.#bruit(v, faire === 'visser' ? 'cliquet' : 'plumeau', 0.5);
    if (!this.#proche(v, 7)) return;
    face.x += (Math.random() - 0.5) * (appart ? 0.3 : 0.6);
    face.y = appart ? face.y : this.#sol(vie.lieu) + 1.15 + Math.random() * 0.5;
    if (faire === 'visser') this.particules.etincelles(face, 3);
    else this.particules.poussiere(face);
  }

  #cacher(v) {
    this.rayons.get(v.id)?.cacher();
    v.corps.visible = false;
    v.charge.visible = false;
    if (v.main) this.#tenir(v, null);
  }

  /* À chaque image */

  /** joueur : { position, yeux, vitesse } ; lieu : où il est. attend : menu ou pause, on se tait. visiteurs : ceux qu'il faut laisser passer. */
  avancer(dt, joueur, lieu, camera, { attend = false, visiteurs = [] } = {}) {
    const { robots } = this;
    if (this.arret > 0) {
      this.arret -= dt;
      dt *= 0.04;
    }
    this.temps += dt;
    this.calme -= dt;
    Object.assign(this.ici, { x: joueur.position.x, y: joueur.position.y, z: joueur.position.z, lieu });
    robots.joueur = this.ici;
    robots.visiteurs = visiteurs;
    const presents = new Set();
    for (const membre of robots.liste) {
      const v = this.#vue(membre.id);
      const vie = robots.vie(membre.id);
      if (vie.absent || !this.seVoit(vie.lieu)) continue;
      presents.add(v);
      v.corps.visible = true;
      this.#animer(v, vie, membre, joueur, dt, camera, attend);
    }
    for (const v of this.vues.values()) if (v.corps.visible && !presents.has(v)) this.#cacher(v);
  }

  #animer(v, vie, membre, joueur, dt, camera, attend) {
    const { corps } = v;
    const { robots } = this;
    const sol = this.#sol(vie.lieu);
    v.silence -= dt;
    const main = membre.main ?? null;
    if ((main !== v.main || (main?.qte ?? 0) !== v.qte) && !v.enfile && corps.etat !== 'pantin') this.#tenir(v, main);
    const { faire } = vie.tache ?? {};
    const arrive = vie.t > 0 && vie.allure < 0.05;
    const eteint = arrive && faire === 'eteint';
    const charge = v.objets.length > 0;
    const [avant, apres] = GESTES[faire] ?? ['debout', 'debout'];
    let pose = arrive ? (vie.agi ? apres : avant) : 'debout';
    if (charge && (!arrive || !['poser', 'apporter', 'monter'].includes(faire))) pose = 'porter';
    const d = Math.hypot(joueur.position.x - vie.x, joueur.position.z - vie.z);
    const occupe = arrive ? VISAGES[faire] : undefined;
    const yeux = d < REGARD && !occupe && corps.etat === 'debout' ? joueur.yeux : null;
    const mine = occupe ?? (faire === 'attendre' && arrive && vie.t > 14 ? 'dort' : 'neutre');
    // Il s'endort ou se réveille quand on le lui demande.
    if (v.eteint !== null && v.eteint !== eteint && corps.etat === 'debout') this.#bruit(v, eteint ? 'veille' : 'reveil');
    v.eteint = eteint;
    corps.coiffer(membre.role === 'maintenance' && membre.actif);
    corps.prendreOutil((arrive && OUTILS[faire]) || null);
    this.#entretenir(v, vie, arrive && corps.etat === 'debout' ? faire : null);

    // Par terre ou en train de se relever : le travail attend.
    if (corps.etat !== 'debout') robots.renverser(v.id, 0.25);
    let boites = null;
    if (corps.etat === 'pantin') {
      const { milieu, calme } = corps.pantin;
      const { x, z } = milieu;
      boites = [...this.collisions.autour(x - 1.8, x + 1.8, z - 1.8, z + 1.8)];
      const { vitesse: vj } = joueur;
      corps.pantin.bousculer(joueur.position.x, joueur.position.y, joueur.position.z, 0.24, vj.x, vj.z);
      if ((corps.t > AU_SOL && calme > REPOS) || corps.t > TROP_LONG) this.#relever(v, vie);
    }
    const fini = corps.avancer(dt, { x: vie.x, y: sol, z: vie.z, cap: vie.cap, allure: vie.ko ? 0 : vie.allure }, { pose, charge, yeux, mine, boites, parle: v.silence > 0, fige: eteint, animer: arrive && corps.etat === 'debout' && MAINS[faire] ? (p) => MAINS[faire](p, vie.t, vie.agi) : null }, camera);
    if (corps.etat === 'pantin' && corps.pantin.choc > 1.3) {
      this.#bruit(v, 'ferraille', Math.min(1, corps.pantin.choc / 5));
      if (corps.pantin.choc > 3) this.particules.etincelles(point.copy(corps.pantin.milieu), 4);
    }
    corps.pantin.choc = 0;
    if (fini && this.temps - v.dernierCoup < 14) {
      corps.montrer('fache', 2.4);
      if (!attend) this.#dire(v, auHasard(PAROLES.releve), 3);
    } else if (fini) this.#dire(v, PAROLES.bonjour[v.id], 3.4);
    this.#porter(v, vie, dt);

    // Il sort ou rentre : la porte s'ouvre devant lui.
    if (vie.lieu === 'appart' && vie.allure > 0.1 && Math.abs(vie.x - PORTE.x) < 0.95 && vie.z > PORTE.de - 0.3 && vie.z < PORTE.a + 0.3) this.ouvrirPorte();
    // Ses pas, de près
    v.bruit -= dt * vie.allure;
    if (vie.allure > 0.4 && v.bruit <= 0 && corps.etat === 'debout') {
      v.bruit = 0.62;
      this.#bruit(v, 'pasRobot', 0.32);
    }
  }

  /** Il se relève là où il est tombé, tourné comme il est couché. */
  #relever(v, vie) {
    const { corps } = v;
    const { x, z } = corps.pantin.milieu;
    this.robots.placer(v.id, { x, z });
    vie.cap = corps.pantin.cap;
    corps.relever();
    this.#bruit(v, 'clef', 0.8);
    if (this.calme <= 0 || Math.random() < 0.6) this.#dire(v, auHasard(PAROLES.parTerre), 1.8);
  }
}
