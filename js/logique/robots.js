import { CONFIG } from '../config.js';
import { approvisionner } from './intendance.js';
import { ROLES } from './etat.js';
import { contexte, encombrement, lacher, loisir, lourd, travail } from './taches.js';
import { CORPS, ecart, estDans, etroit, hauteur, LARGE, pauses, seuil, Sols } from './trajets.js';

/**
 * Les robots. On les achète une fois, ils travaillent tout seuls, que le joueur soit là ou non. Ici : où ils sont, comment
 * ils bougent, ce qu'ils se réservent. Ce qu'il faut faire ensuite se décide dans taches.js. La 3D ne fait que montrer.
 * Un robot, sauvegardé : { id, lieu, actif, role, poste, main, chantier, bilan: { montes, contrats } }.
 * actif : allumé ou éteint. role : ce que le joueur lui confie (voir ROLES). poste : le seul lieu où il travaille, ou null
 * s'il va où l'on a besoin de lui. chantier : l'emplacement qu'il est en train de monter.
 */

const { noms, maintenance, marche, charge, respect, politesse, rappel, voyage } = CONFIG.robots;
/** La place qu'on laisse au joueur et aux visiteurs, puis entre deux robots. */
const [PASSAGE, COUDES] = [0.62, 0.5];
const angle = (a) => ((a % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;

export class Robots {
  #vies = new Map();
  #graine = 7;
  #seconde = 0;

  constructor(partie) {
    this.partie = partie;
    this.sols = new Sols();
    /** Où est le joueur, s'il est dans un lieu à lui : { x, z, lieu }, ou null. Et ceux qui passent, comme le livreur. L'affichage les tient à jour. */
    this.joueur = null;
    this.visiteurs = [];
    /** À partir de quand toucher à une chose : ce que quelqu'un vient de poser, la machine que monte le joueur, ce qu'on n'arrive pas à atteindre. */
    this.attentes = new Map();
    /** Ce qui arrête les robots dans un lieu, et que seul le joueur peut arranger : { raison, rang, type }. Et quand on l'a dit. */
    this.blocages = new Map();
    this.annonces = new Map();
    const attendre = (cle, s) => this.attentes.set(cle, partie.etat.temps + s);
    partie.sur('colis', ({ colis, par }) => { if (!par) attendre(`c${colis.id}`, respect); });
    partie.sur('piece-posee', ({ piece, par }) => { if (!par) attendre(`p${piece.id}`, respect); });
    partie.sur('machine', ({ lieu, rang, par }) => { if (!par) attendre(`e${lieu}/${rang}`, politesse); });
    partie.sur('nouvelle-partie', () => {
      this.#vies.clear();
      this.attentes.clear();
      this.blocages.clear();
      this.annonces.clear();
    });
  }

  get liste() {
    return this.partie.etat.robots;
  }

  robot(id) {
    return this.liste.find((r) => r.id === id) ?? null;
  }

  /** Un hasard à part : ce que font les robots ne change pas la chance du joueur. */
  hasard() {
    this.#graine = (this.#graine * 16807) % 2147483647;
    return this.#graine / 2147483647;
  }

  /* Achat */

  /** Là où attend sa caisse : une commande en route, un colis par terre ou dans des mains. null s'il n'est pas acheté, ou déjà sorti. */
  caisse(id) {
    const { enRoute, colis, main } = this.partie.etat;
    const mains = [main, ...this.liste.map((r) => r.main)].filter((m) => m?.colis).map((m) => ({ articles: m.colis }));
    return [...enRoute, ...colis, ...mains].find((c) => c.articles.some((a) => a.robot === id)) ?? null;
  }

  /** Le prochain à acheter, ou null quand on les a tous. Ceux qui sont en route ou dans leur caisse comptent. */
  prochain() {
    return Object.keys(noms).find((id) => !this.robot(id) && !this.caisse(id)) ?? null;
  }

  /** Il sort de sa caisse. place : { x, y, z, cap }. */
  naitre(id, lieu, place) {
    this.liste.push({ id, lieu, actif: true, role: 'tout', poste: null, main: null, chantier: null, bilan: { montes: 0, contrats: 0 } });
    this.#vies.set(id, this.#eveil(id, lieu, place));
    this.partie.emettre('robot', { id, place });
  }

  /* Réglages */

  /** Allume ou éteint un robot. Éteint, il finit son geste, pose ce qu'il tient et va s'arrêter dans son coin. */
  basculer(id, actif = !this.robot(id)?.actif) {
    const robot = this.robot(id);
    if (!robot || robot.actif === actif) return false;
    robot.actif = actif;
    this.#revoir(robot);
    return true;
  }

  /**
   * Ce qu'on lui confie, et où. À la maintenance, il n'y a qu'un robot par lieu : le nouveau prend la place, l'ancien fait de nouveau tout.
   * Sans lieu précis, il entretient celui où il est, ou le premier qui n'a personne.
   */
  regler(id, { role = this.robot(id)?.role, poste } = {}) {
    const robot = this.robot(id);
    const { lieux } = this.partie.etat;
    if (!robot || !ROLES.includes(role) || (poste && !lieux[poste]?.achete)) return false;
    // Rien de précisé : il garde son lieu, sauf en quittant la maintenance.
    let ou = poste === undefined ? (robot.role === 'maintenance' && role !== robot.role ? null : robot.poste) : poste;
    if (role === 'maintenance') {
      const libre = (l) => [null, id].includes(this.mainteneur(l));
      ou ??= libre(robot.lieu) ? robot.lieu : Object.keys(lieux).find((l) => lieux[l].achete && libre(l)) ?? robot.lieu;
      const ancien = this.robot(this.mainteneur(ou));
      if (ancien && ancien !== robot) {
        Object.assign(ancien, { role: 'tout', poste: null });
        this.#revoir(ancien);
      }
    }
    Object.assign(robot, { role, poste: ou });
    this.#revoir(robot);
    return true;
  }

  /** Ses consignes ont changé : il finit le geste commencé, et laisse le reste aux autres. */
  #revoir(robot) {
    const vie = this.vie(robot.id);
    if (!vie.t || vie.tache?.loisir || vie.tache?.ronde !== undefined) Object.assign(vie, { tache: null, trajet: null });
    if (!this.monteur(robot)) Object.assign(robot, { chantier: null });
    this.partie.emettre('robot-regle', { id: robot.id });
  }

  /** Le robot chargé de la maintenance de ce lieu, ou null. */
  mainteneur(lieu) {
    return this.liste.find((r) => r.role === 'maintenance' && r.poste === lieu)?.id ?? null;
  }

  /** Ce lieu est-il entretenu en ce moment ? Son robot est allumé, sur place et debout, et une machine au moins tourne. */
  entretenu(lieu) {
    const robot = this.robot(this.mainteneur(lieu));
    if (!robot?.actif || robot.lieu !== lieu) return false;
    const { ko, absent } = this.vie(robot.id);
    return !ko && !absent && this.partie.etat.lieux[lieu].emplacements.some((e) => e.machine?.marche);
  }

  /* Ce qu'ils changent */

  /** Combien travaillent en ce moment. */
  debout() {
    return this.liste.filter((r) => r.actif && !this.vie(r.id).ko).length;
  }

  /** Par combien ils multiplient les gains de l'IA. */
  gain() {
    return this.liste.length ? 1 + Object.keys(this.partie.etat.lieux).filter((l) => this.entretenu(l)).length * maintenance : 1;
  }

  /** Ce robot peut-il monter des machines, ou signer des contrats, en ce moment ? */
  monteur(robot) {
    return robot.actif && ['tout', 'montage'].includes(robot.role) && !this.vie(robot.id).ko;
  }

  signataire(robot) {
    return robot.actif && ['tout', 'contrats'].includes(robot.role) && !this.vie(robot.id).ko;
  }

  /** Les robots s'occupent-ils de ce lieu ? Alors la consigne laisse le joueur tranquille. */
  confie(lieu) {
    return !this.blocages.has(lieu) && this.liste.some((r) => r.lieu === lieu && this.monteur(r));
  }

  /** Sont-ils en train de monter quelque chose ici, ou vont-ils s'y mettre ? */
  occupes(lieu) {
    return this.confie(lieu) && (this.liste.some((r) => r.lieu === lieu && r.chantier !== null) || this.partie.etat.enRoute.some((c) => c.lieu === lieu && c.articles.some((a) => a.type || a.pc)));
  }

  /** Quelque chose manque ici, et seul le joueur peut l'arranger. On le dit, puis on le laisse tranquille un bon moment. */
  bloquer(lieu, detail) {
    this.blocages.set(lieu, detail);
    const cle = `${lieu}/${detail.raison}/${detail.rang}`;
    const { temps } = this.partie.etat;
    if (temps - (this.annonces.get(cle) ?? -Infinity) < rappel) return;
    this.annonces.set(cle, temps);
    this.partie.emettre('robot-bloque', { lieu, ...detail });
  }

  /** Un robot accepte-t-il les contrats à la place du joueur ? */
  signe() {
    return this.liste.some((r) => this.signataire(r));
  }

  /** Un geste, avec ses mains et par les mêmes commandes que le joueur. Prévient avant, pour savoir d'où partent les choses. */
  agir(robot, nom, faire) {
    this.partie.emettre('robot-geste', { id: robot.id, nom });
    return this.partie.preter(robot, faire);
  }

  /* Leur vie du moment, qu'on ne sauvegarde pas */

  /**
   * Où en est ce robot : { id, lieu, x, z, cap, allure, tache, t, agi, ko, absent… }.
   * tache : { faire, point, duree, moment, type, rang, raison… } ou null. t : secondes depuis qu'il est arrivé au point, 0 en marchant.
   * agi : la chose est faite, il finit son geste. ko : secondes qui restent par terre. absent : secondes avant d'arriver ailleurs.
   */
  vie(id) {
    if (!this.#vies.has(id)) {
      // Au chargement d'une partie, chacun reprend dans son coin.
      const { lieu } = this.robot(id) ?? { lieu: 'appart' };
      const rang = this.liste.findIndex((r) => r.id === id);
      this.#vies.set(id, this.#eveil(id, lieu, pauses(lieu)[Math.max(0, rang)]));
    }
    return this.#vies.get(id);
  }

  #eveil(id, lieu, { x, z, cap = 0 }) {
    return { id, lieu, ...this.sols.libre(lieu, { x, z }), cap, allure: 0, tache: null, trajet: null, t: 0, agi: false, ko: 0, absent: 0, kit: [], vus: [], verifie: 0, revoir: 0, gene: 0, passe: 0 };
  }

  /** Il s'écroule : il lâche ce qu'il tient, sans rien perdre, et abandonne ce qu'il faisait. */
  renverser(id, duree) {
    const robot = this.robot(id);
    const vie = this.vie(id);
    if (!robot || vie.absent) return false;
    if (robot.main) this.agir(robot, 'lacher', () => lacher(contexte(this, robot)));
    robot.chantier = null;
    Object.assign(vie, { ko: Math.max(vie.ko, duree), tache: null, trajet: null, allure: 0, t: 0, agi: false, kit: [] });
    this.partie.emettre('robot-ko', { id });
    return true;
  }

  /** Pendant qu'il est par terre, là où la physique l'a laissé. */
  placer(id, { x, z }) {
    const vie = this.vie(id);
    if (vie.ko) Object.assign(vie, this.sols.libre(vie.lieu, { x, z }));
  }

  /* Partage du travail */

  #reserve(robot) {
    const vie = this.vie(robot.id);
    if (vie.ko) return [];
    const cles = [...(vie.tache?.cles ?? []), ...vie.kit.map((p) => `p${p}`)];
    if (robot.chantier !== null) cles.push(`e${robot.lieu}/${robot.chantier}`);
    if (!vie.absent && etroit(vie.lieu, vie)) cles.push('palier');
    return cles;
  }

  /** Dit si ce robot peut toucher à une chose : 'c12' un colis, 'p7' une pièce, 'eappart/1' un emplacement, 'contrat'… */
  disponible(robot) {
    const pris = new Set(this.liste.filter((r) => r !== robot).flatMap((r) => this.#reserve(r)));
    const { temps } = this.partie.etat;
    return (cle) => !pris.has(cle) && !(this.attentes.get(cle) > temps);
  }

  /** Là où les autres se tiennent ou vont se tenir. */
  places(robot, lieu) {
    const robots = this.liste.filter((r) => r !== robot && r.lieu === lieu).map((r) => this.vie(r.id)).filter((v) => !v.absent).map((v) => (v.ko ? v : v.tache?.point ?? v));
    return [...robots, ...this.#passants(lieu)];
  }

  /** y, quand on le connaît : sous le palier, le joueur ne gêne personne. */
  #passants(lieu) {
    return [this.joueur, ...this.visiteurs].filter((o) => o?.lieu === lieu && Math.abs((o.y ?? hauteur(lieu)) - hauteur(lieu)) < 2);
  }

  /** Un autre robot pourrait-il signer tout de suite ? */
  autreSignataire(robot) {
    return this.liste.some((r) => r !== robot && this.signataire(r) && !this.vie(r.id).absent && this.vie(r.id).tache?.loisir);
  }

  /* Le temps qui passe */

  avancer(duree) {
    if (!this.liste.length) return;
    // Un meuble vient d'être posé, peut-être sur lui : il se pousse et revoit son chemin.
    if (this.sols.actualiser(this.partie.etat.deco)) for (const r of this.liste) if (r.lieu === 'appart') Object.assign(this.vie(r.id), this.sols.libre('appart', this.vie(r.id)), { trajet: null });
    this.#seconde += duree;
    if (this.#seconde >= 1) {
      this.#seconde = 0;
      const { temps, automatique } = this.partie.etat;
      for (const [cle, t] of this.attentes) if (t <= temps) this.attentes.delete(cle);
      const acheteur = this.liste.find((r) => this.monteur(r));
      if (automatique.achats && acheteur) this.partie.preter(acheteur, () => approvisionner(this.partie));
    }
    const pas = Math.ceil(duree / 0.1);
    for (let i = 0; i < pas; i += 1) {
      for (const robot of this.liste) this.#vivre(robot, this.vie(robot.id), duree / pas);
      this.#ecarter(duree / pas);
    }
  }

  #vivre(robot, vie, dt) {
    if (vie.absent) {
      vie.absent = Math.max(0, vie.absent - dt);
      return;
    }
    if (vie.ko) {
      vie.ko = Math.max(0, vie.ko - dt);
      return;
    }
    // Le monde a pu changer en chemin : le joueur a pris la pièce, un colis vient d'arriver…
    vie.verifie -= dt;
    if (vie.verifie <= 0) {
      vie.verifie = 0.3;
      const { tache } = vie;
      // Éteint, il ne regarde plus rien.
      if (tache && !vie.agi && ((tache.valide && !tache.valide()) || (robot.actif && tache.loisir && travail(contexte(this, robot))))) vie.tache = null;
    }
    if (!vie.tache) this.#confier(robot, vie);
    if (this.#marcher(robot, vie, dt)) return;
    vie.t += dt;
    const { agir, duree, moment } = vie.tache;
    if (agir && !vie.agi && vie.t >= moment) {
      vie.agi = true;
      agir();
      // En partant, il n'est plus là.
      if (vie.absent) return;
    }
    if (vie.t >= duree) this.#confier(robot, vie);
  }

  #confier(robot, vie) {
    const c = contexte(this, robot);
    const tache = travail(c) ?? loisir(c);
    if ('chantier' in tache) robot.chantier = tache.chantier;
    if (robot.chantier !== null) this.blocages.delete(robot.lieu);
    if (robot.chantier === null) vie.kit = [];
    Object.assign(vie, { fait: vie.tache?.faire, tache, trajet: null, t: 0, agi: false });
  }

  /** Il s'en va par la porte, et arrivera ailleurs dans un moment. */
  partir(robot, vers) {
    const { lieu: de } = robot;
    const [min, max] = voyage;
    Object.assign(robot, { lieu: vers, chantier: null });
    Object.assign(this.vie(robot.id), this.#eveil(robot.id, vers, seuil(vers)), { absent: min + this.hasard() * (max - min) });
    this.partie.emettre('robot-voyage', { id: robot.id, de, vers });
  }

  /* Marcher */

  /** Ce qu'il vaut mieux contourner : ce qui est posé par terre, les autres, le joueur. */
  #genes(robot, vie) {
    const { pieces, colis } = this.partie.etat;
    return [
      ...[...pieces, ...colis].filter((o) => estDans(vie.lieu, o)).map((o) => ({ x: o.x, z: o.z, r: encombrement(o) + 0.12 })),
      ...[...this.#autres(robot).map((o) => o.vie), ...this.#passants(vie.lieu)].map(({ x, z }) => ({ x, z, r: 0.55 })),
    ];
  }

  /** Les autres robots de ce lieu, dans l'ordre d'achat : le plus ancien passe le premier. */
  #autres(robot) {
    const ici = this.liste.indexOf(robot);
    return this.liste.map((r, i) => ({ vie: this.vie(r.id), avant: i < ici })).filter(({ vie }, i) => i !== ici && !vie.absent && vie.lieu === robot.lieu);
  }

  /** Quelqu'un barre-t-il le chemin, juste devant ? Celui qui ne bouge pas se contourne, sauf s'il est vraiment dans nos pieds. */
  #barre(robot, vie, vers) {
    const devant = (o, d, a) => ecart(o, vie) < d && Math.abs(angle(Math.atan2(o.x - vie.x, o.z - vie.z) - vers)) < a;
    return this.#passants(vie.lieu).some((o) => devant(o, 0.8, 0.8))
      || this.#autres(robot).some(({ vie: o, avant }) => (o.allure < 0.1 ? devant(o, 0.46, 0.7) : avant && devant(o, 0.8, 0.8)));
  }

  /** Avance d'un pas sur son trajet. Vrai tant qu'il reste du chemin. */
  #marcher(robot, vie, dt) {
    const { tache } = vie;
    const { main } = robot;
    const gros = main?.type === 'tour' || lourd(main?.colis ?? []);
    // Du monde autour de lui : il revoit souvent son chemin.
    vie.revoir -= dt;
    if (vie.revoir <= 0 && !vie.passe && vie.trajet?.length && [...this.#autres(robot).map((o) => o.vie), ...this.#passants(vie.lieu)].some((o) => ecart(o, vie) < 1.8)) vie.trajet = null;
    if (!vie.trajet || (!vie.trajet.length && ecart(vie, tache.point) > 0.3)) {
      vie.revoir = 0.3;
      vie.trajet = ecart(vie, tache.point) < 0.04 ? [] : this.sols.chemin(vie.lieu, vie, tache.point, this.#genes(robot, vie), gros ? LARGE : CORPS);
      if (!vie.trajet) {
        // Un meuble bloque tout : on s'occupe d'autre chose, et l'on réessaiera.
        this.#renoncer(vie, 6);
        return true;
      }
    }
    const [but] = vie.trajet;
    if (!but) {
      vie.allure = 0;
      const reste = angle(tache.point.cap - vie.cap);
      vie.cap += reste * (1 - Math.exp(-dt * 11));
      return Math.abs(reste) > 0.5;
    }
    const vers = Math.atan2(but.x - vie.x, but.z - vie.z);
    vie.passe = Math.max(0, vie.passe - dt);
    if (!vie.passe && this.#barre(robot, vie, vers)) {
      vie.allure *= Math.exp(-dt * 14);
      vie.gene += dt;
      // Rien ne bouge : on force un peu le passage, puis on fait autre chose.
      if (vie.gene > 1.4) vie.passe = 0.8;
      if (vie.gene > 4) this.#renoncer(vie, 3);
      return true;
    }
    if (!vie.passe) vie.gene = Math.max(0, vie.gene - dt * 0.5);
    // On accélère en partant, on ralentit en arrivant et dans les virages serrés.
    const reste = vie.trajet.reduce((s, p, i) => s + ecart(p, i ? vie.trajet[i - 1] : vie), 0);
    const vise = Math.min(main ? charge : marche, 0.5 + reste * 3.2) * Math.max(0.25, Math.cos(angle(vers - vie.cap) * 0.7));
    vie.allure += (vise - vie.allure) * Math.min(1, dt * 9);
    let pas = Math.max(0.2, vie.allure) * dt;
    while (pas > 0 && vie.trajet.length) {
      const [p] = vie.trajet;
      const d = ecart(vie, p);
      const k = d <= pas ? 1 : pas / d;
      vie.x += (p.x - vie.x) * k;
      vie.z += (p.z - vie.z) * k;
      pas -= d;
      if (k === 1) vie.trajet.shift();
    }
    vie.cap += angle(vers - vie.cap) * (1 - Math.exp(-dt * 12));
    return true;
  }

  #renoncer(vie, secondes) {
    for (const cle of vie.tache.cles) this.attentes.set(cle, this.partie.etat.temps + secondes);
    Object.assign(vie, { tache: null, trajet: null, gene: 0 });
  }

  /** On ne se marche pas dessus : le joueur et ceux qui travaillent restent où ils sont, les autres s'écartent sans entrer dans un meuble. */
  #ecarter(dt) {
    const la = this.liste.map((r) => this.vie(r.id)).filter((v) => !v.absent);
    la.forEach((vie, i) => {
      if (vie.ko) return;
      const pousser = (o, place) => {
        const d = ecart(o, vie);
        if (d >= place) return;
        const k = Math.min(place - d, 2.4 * dt) / Math.max(d, 0.01);
        Object.assign(vie, this.sols.libre(vie.lieu, d < 0.01 ? { x: vie.x + 0.02, z: vie.z } : { x: vie.x + (vie.x - o.x) * k, z: vie.z + (vie.z - o.z) * k }));
        // Éteint, il reste là où on l'a poussé.
        if (vie.tache?.faire === 'eteint' && vie.t) vie.tache.point = { x: vie.x, z: vie.z, cap: vie.cap };
      };
      for (const o of this.#passants(vie.lieu)) pousser(o, PASSAGE);
      if (!vie.allure || vie.passe) return;
      la.forEach((o, j) => { if (o !== vie && o.lieu === vie.lieu && (j < i || !o.allure)) pousser(o, COUDES); });
    });
  }
}
