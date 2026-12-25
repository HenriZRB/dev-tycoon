import { CONFIG } from '../config.js';
import { acheter, faireLePoint } from './agrandir.js';
import { contexte } from './contexte.js';
import { ROLES } from './etat.js';
import { loisir, travail } from './metiers.js';
import { ecarter, marcher } from './pas.js';
import { BRAS, lacher } from './taches.js';
import { etroit, hauteur, pauses, seuil, Sols } from './trajets.js';

/**
 * Les robots. On les achète une fois, ils travaillent tout seuls, que le joueur soit là ou non. Ici : leurs réglages, où ils en
 * sont, ce qu'ils se réservent. Ce qu'il faut faire se décide dans metiers.js et taches.js, ce qu'ils achètent dans agrandir.js,
 * et pas.js les fait marcher.
 * La 3D ne fait que montrer.
 * Un robot, sauvegardé : { id, lieu, actif, role, poste, main, chantier, bilan: { montes, contrats } }.
 * actif : allumé ou éteint. role : ce que le joueur lui confie (voir ROLES). poste : le seul lieu où il travaille, ou null
 * s'il va où l'on a besoin de lui. chantier : l'emplacement qu'il est en train de monter, seul ou avec d'autres.
 */

const { noms, maintenance, respect, politesse, rappel, voyage } = CONFIG.robots;

export class Robots {
  #vies = new Map();
  #graine = 7;
  #seconde = 0;

  constructor(partie) {
    this.partie = partie;
    this.sols = new Sols();
    /** Où est le joueur : { x, y, z, lieu }, ou null. Et ceux qui passent, comme le livreur. L'affichage les tient à jour. */
    this.joueur = null;
    this.visiteurs = [];
    /** À partir de quand toucher à une chose : ce que quelqu'un vient de poser, la machine que monte le joueur, ce qu'on n'arrive pas à atteindre. */
    this.attentes = new Map();
    /** Ce qui arrête les robots dans un lieu, et que seul le joueur peut arranger : { raison, rang, type }. Et quand on l'a dit. */
    this.blocages = new Map();
    this.annonces = new Map();
    /** Le prochain achat de ceux qui agrandissent l'affaire (voir agrandir.js), ou null. Et ce que deviendra chaque lieu, une fois tout monté. */
    this.plan = null;
    this.previsions = new Map();
    /** Tant de fois plus vite, en marchant comme dans leurs gestes : une branche du cerveau le change. */
    this.entrain = 1;
    const attendre = (cle, s) => this.attentes.set(cle, partie.etat.temps + s);
    // Leur propre commande, ils l'attendent : inutile de patienter.
    partie.sur('colis', ({ colis, par }) => { if (!par && !colis.articles[0]?.pour) attendre(`c${colis.id}`, respect); });
    partie.sur('piece-posee', ({ piece, par }) => { if (!par) attendre(`p${piece.id}`, respect); });
    partie.sur('machine', ({ lieu, rang, par }) => { if (!par) attendre(`e${lieu}/${rang}`, politesse); });
    partie.sur('nouvelle-partie', () => {
      this.#vies.clear();
      this.attentes.clear();
      this.blocages.clear();
      this.annonces.clear();
      this.prevoir();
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
    this.prevoir();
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
    return robot.actif && ['tout', 'agrandir', 'montage'].includes(robot.role) && !this.vie(robot.id).ko;
  }

  signataire(robot) {
    return robot.actif && ['tout', 'agrandir', 'contrats'].includes(robot.role) && !this.vie(robot.id).ko;
  }

  /** Les robots s'occupent-ils de ce lieu ? Alors la consigne laisse le joueur tranquille. */
  confie(lieu) {
    return !this.blocages.has(lieu) && (this.equipe().some((r) => !r.poste || r.poste === lieu) || this.liste.some((r) => r.lieu === lieu && this.monteur(r)));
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

  /* L'équipe qui agrandit l'affaire */

  /** Ceux qui achètent. */
  equipe() {
    return this.liste.filter((r) => r.actif && r.role === 'agrandir');
  }

  /** Refait le point : ce que deviendra chaque lieu, et le prochain achat, le même pour tous. */
  prevoir() {
    Object.assign(this, faireLePoint(this));
  }

  /** Ce que l'équipe peut dépenser : tout, sauf ce que le joueur garde de côté. Si rien ne tourne, elle s'en sert pour repartir. */
  budget() {
    const { argent, equipe: { garder, cote } } = this.partie.etat;
    return this.partie.puissance() > 0 ? argent - Math.max(cote, argent * garder) : argent;
  }

  /** Secondes avant de pouvoir payer le prochain achat, au rythme où l'argent rentre : ce que gagne l'IA, et les contrats en cours. Infinity si rien ne rentre. */
  attente() {
    const { contrats, equipe: { garder } } = this.partie.etat;
    const rentre = this.partie.revenu() + contrats.actifs.reduce((s, c) => s + c.paie / c.heures / CONFIG.temps.secondesParHeure, 0);
    return Math.max(0, this.plan.cout - this.budget()) / (rentre * (1 - garder));
  }

  /** La part de ce qui rentre que le joueur garde pour lui, comptée à partir de ce qu'il a. */
  garder(part) {
    const { etat } = this.partie;
    Object.assign(etat.equipe, { garder: part, cote: etat.argent * part });
    this.prevoir();
  }

  /** Il passe la commande pour tout le monde. */
  acheter(robot) {
    this.prevoir();
    const { plan, partie } = this;
    if (plan?.etape !== 'commander' || !this.agir(robot, 'commander', () => acheter(partie, plan))) return;
    const { but, lieu, rang, articles, cout } = plan;
    const { equipe, temps } = partie.etat;
    equipe.achats = [{ but, lieu, rang, articles, cout, temps }, ...equipe.achats].slice(0, 3);
    partie.emettre('robot-achat', { id: robot.id, achat: equipe.achats[0] });
    this.prevoir();
  }

  /** Combien de robots montent dans ce lieu, ou sont en chemin. */
  bras(lieu) {
    return this.liste.filter((r) => r.lieu === lieu && this.monteur(r)).length;
  }

  /** Rien n'y a encore tourné : un lieu qu'on vient d'acheter. */
  neuf(lieu) {
    return !this.partie.etat.lieux[lieu].emplacements.some(({ machine: m }) => m?.marche || m?.repos);
  }

  /** Combien de machines y attendent des pièces ou qu'on les allume, d'après le dernier point. */
  chantiers(lieu) {
    return this.previsions.get(lieu)?.places.filter((p) => p.vive && (p.attend || !this.partie.emplacement(lieu, p.rang).machine?.marche)).length ?? 0;
  }

  /** Combien de robots y ont de quoi s'occuper. Sans équipe, un seul par lieu suffit. */
  embauche(lieu) {
    return Math.max(1, this.chantiers(lieu) * BRAS[CONFIG.lieux[lieu].machine]);
  }

  /** Le joueur est-il en train de s'occuper de cette machine ? */
  touche(lieu, rang) {
    return this.attentes.get(`e${lieu}/${rang}`) > this.partie.etat.temps;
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
    return { id, lieu, ...this.sols.libre(lieu, { x, z }), cap, allure: 0, tache: null, trajet: null, t: 0, agi: false, ko: 0, absent: 0, kit: [], vus: [], verifie: 0, revoir: 0, gene: 0, passe: 0, bouche: 0 };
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

  /** Ce que ce robot se réserve. avec : il partage son chantier et ses pièces avec ceux qui y travaillent aussi. */
  #reserve(robot, avec) {
    const vie = this.vie(robot.id);
    if (vie.ko) return [];
    const cles = [...(vie.tache?.cles ?? [])];
    const ici = `${robot.lieu}/${robot.chantier}`;
    if (robot.chantier !== null && !avec) cles.push(`e${ici}`, ...vie.kit.map((p) => `p${p}`));
    if (robot.main?.cable) cles.push(`${robot.main.cable}${ici}`);
    if (!vie.absent && etroit(vie.lieu, vie)) cles.push('palier');
    return cles;
  }

  /** Dit si ce robot, sur ce chantier, peut toucher à une chose : 'c12' un colis, 'p7' une pièce, 'eappart/1' un emplacement, 'contrat'… */
  disponible(robot, lieu = robot.lieu, chantier = robot.chantier) {
    const pris = new Set(this.liste.filter((r) => r !== robot).flatMap((r) => this.#reserve(r, r.lieu === lieu && r.chantier === chantier)));
    const { temps } = this.partie.etat;
    return (cle) => !pris.has(cle) && !(this.attentes.get(cle) > temps);
  }

  /** La vie des autres robots présents dans ce lieu, dans l'ordre d'achat. */
  autres(robot, lieu = robot.lieu) {
    return this.liste.filter((r) => r !== robot && r.lieu === lieu).map((r) => this.vie(r.id)).filter((v) => !v.absent);
  }

  /** Là où les autres se tiennent ou vont se tenir. */
  places(robot, lieu) {
    return [...this.autres(robot, lieu).map((v) => (v.ko ? v : v.tache?.point ?? v)), ...this.passants(lieu)];
  }

  /** Le joueur et les visiteurs, s'ils sont dans ce lieu. y : sous le palier, le joueur ne gêne personne. */
  passants(lieu) {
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
      const { temps } = this.partie.etat;
      for (const [cle, t] of this.attentes) if (t <= temps) this.attentes.delete(cle);
      this.prevoir();
    }
    const pas = Math.ceil(duree / 0.1);
    for (let i = 0; i < pas; i += 1) {
      for (const robot of this.liste) this.#vivre(robot, this.vie(robot.id), duree / pas);
      ecarter(this, duree / pas);
    }
  }

  #vivre(robot, vie, dt) {
    if (vie.absent) {
      vie.absent = Math.max(0, vie.absent - dt * this.entrain);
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
    // Il n'a pas pu passer : il réfléchit un instant avant de réessayer.
    vie.bouche = Math.max(0, vie.bouche - dt);
    if (vie.bouche) return;
    if (!vie.tache) this.#confier(robot, vie);
    if (marcher(this, robot, vie, dt)) return;
    vie.t += dt * this.entrain;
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
    if (robot.chantier === null) vie.kit = [];
    else this.blocages.delete(robot.lieu);
    Object.assign(vie, { fait: vie.tache?.faire, tache, trajet: null, t: 0, agi: false });
  }

  /** Il s'en va par la porte, et arrivera ailleurs dans un moment, juste derrière celui qui y va déjà. */
  partir(robot, vers) {
    const { lieu: de } = robot;
    const [min, max] = voyage;
    const devant = Math.max(0, ...this.liste.filter((r) => r !== robot && r.lieu === vers).map((r) => this.vie(r.id).absent));
    Object.assign(robot, { lieu: vers, chantier: null });
    Object.assign(this.vie(robot.id), this.#eveil(robot.id, vers, seuil(vers)), { absent: devant ? devant + 1.4 : min + this.hasard() * (max - min) });
    this.partie.emettre('robot-voyage', { id: robot.id, de, vers });
  }
}
