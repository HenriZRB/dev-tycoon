import { CONFIG } from '../config.js';
import { dansAppart, lieuDe } from '../monde/plan.js';
import { Bagarre } from './bagarre.js';
import { Cerveau } from './cerveau.js';
import { Defis } from './defis.js';
import { nouvelEtat } from './etat.js';
import { Etoiles } from './etoiles.js';
import { Evenements } from './evenements.js';
import {
  allure, avecArticle, complete, essayer, infos, manquantes, nouveauPC, nouvelleTour, piecesDe, prixPiece, puissance, prete, retenue, tourPleine, vaDans, watts,
} from './machines.js';
import { Pouvoirs } from './pouvoirs.js';
import { Robots } from './robots.js';

/**
 * Une partie d'IA Factory : l'état, le temps qui passe et les actions du joueur.
 * Aucune référence à l'affichage : la 3D, l'interface et les tests s'abonnent aux signaux.
 */
export class Partie {
  #abonnes = new Map();
  #coince = 0;
  #file = null;
  /** Pendant un pas de temps, la puissance totale déjà comptée, ou null si quelque chose a changé. Hors d'un pas, on recompte toujours. */
  #force = null;
  #compte = false;

  constructor({ etat = nouvelEtat(), alea = Math.random } = {}) {
    this.etat = etat;
    this.alea = alea;
    this.etoiles = new Etoiles(this);
    this.bagarre = new Bagarre(this);
    this.robots = new Robots(this);
    this.pouvoirs = new Pouvoirs(this);
    this.cerveau = new Cerveau(this);
    this.defis = new Defis(this);
    this.evenements = new Evenements(this);
  }

  sur(signal, fonction) {
    if (!this.#abonnes.has(signal)) this.#abonnes.set(signal, new Set());
    this.#abonnes.get(signal).add(fonction);
    return () => this.#abonnes.get(signal).delete(fonction);
  }

  emettre(signal, detail = {}) {
    this.#force = null;
    if (this.#file) this.#file.push([signal, detail]);
    else this.#abonnes.get(signal)?.forEach((fonction) => fonction(detail));
  }

  /**
   * Un robot fait un geste : mêmes commandes et mêmes règles que le joueur, avec ses mains à lui.
   * Les signaux attendent que chacun ait retrouvé les siennes, et disent « par » qui c'est fait.
   * Ce qu'il tient et ses refus ne regardent pas l'écran du joueur.
   */
  preter(robot, geste) {
    const { main } = this.etat;
    const file = [];
    this.etat.main = robot.main;
    this.#file = file;
    try {
      return geste();
    } finally {
      robot.main = this.etat.main;
      this.etat.main = main;
      this.#file = null;
      this.#force = null;
      for (const [signal, detail] of file) if (signal !== 'main' && signal !== 'refus') this.emettre(signal, { ...detail, par: robot.id });
    }
  }

  /* Mesures */

  machines(lieu = null) {
    return Object.entries(this.etat.lieux)
      .filter(([id]) => lieu === null || id === lieu)
      .flatMap(([, l]) => l.emplacements.map((e) => e.machine).filter(Boolean));
  }

  /** Ce que donne une mesure, additionnée sur les machines allumées d'un lieu. */
  #additionner(lieu, mesure) {
    let s = 0;
    for (const { machine: m } of this.etat.lieux[lieu].emplacements) if (m?.marche) s += mesure(m);
    return s;
  }

  /** Puissance totale des machines allumées, en TF. */
  puissance(lieu = null) {
    if (lieu !== null) return this.#additionner(lieu, puissance);
    if (this.#force !== null) return this.#force;
    let s = 0;
    for (const id of Object.keys(this.etat.lieux)) s += this.#additionner(id, puissance);
    if (this.#compte) this.#force = s;
    return s;
  }

  charge(lieu) {
    return this.#additionner(lieu, watts);
  }

  /** Les watts que fournit un lieu, à son palier électrique ou à un autre. */
  capacite(lieu, palier = this.etat.lieux[lieu].electricite) {
    return Math.round(CONFIG.lieux[lieu].electricite[palier].watts * (1 + this.cerveau.effet('jus')));
  }

  partReservee() {
    return this.etat.contrats.actifs.reduce((s, c) => s + c.part, 0);
  }

  bonusIA() {
    return CONFIG.ia.versions[this.etat.ia.version].bonus;
  }

  /** Ce que l'IA gagnerait avec toute la puissance, en euros par seconde. Des machines bien entretenues tournent un peu mieux. */
  revenuPlein() {
    return CONFIG.ia.taux * this.puissance() ** CONFIG.ia.exposant * this.bonusIA() * this.robots.gain() * (1 + this.cerveau.effet('flair')) * this.etoiles.gain();
  }

  /** Ce que l'IA rapporte vraiment au joueur : sans la puissance louée ni la part des investisseurs, avec l'effet d'un bon repas et d'un chat content. */
  revenu() {
    const { regal, calin } = this.etat;
    return this.revenuPlein() * this.evenements.gain() * (1 - this.partReservee() / 100) * (1 + (regal?.gain ?? 0)) * (1 + (calin > 0 ? CONFIG.chats.calin.gain : 0)) * (1 - this.partInvestie() / 100);
  }

  /* Temps */

  avancer(duree) {
    let reste = duree;
    while (reste > 1e-9) {
      const pas = Math.min(reste, CONFIG.temps.pasMax);
      this.#pas(pas);
      reste -= pas;
    }
  }

  #pas(dt) {
    const { etat } = this;
    this.#compte = true;
    etat.temps += dt;
    etat.heure += dt / CONFIG.temps.secondesParHeure;
    this.#promouvoir();
    this.#deballer();
    this.#gagner(this.revenu() * dt);
    this.#digerer(dt);
    etat.calin = Math.max(0, etat.calin - dt);
    this.#suivreInvestisseurs(dt);
    this.#entrainer(dt);
    this.#livrer(dt);
    this.#contrats(dt);
    this.robots.avancer(dt);
    this.pouvoirs.avancer(dt);
    this.evenements.avancer(dt);
    this.defis.avancer(dt);
    this.#secourir(dt);
    this.#compte = false;
    this.#force = null;
  }

  #gagner(montant) {
    this.#encaisser(montant);
    this.etat.stats.gagne += montant;
  }

  /** De l'argent qui ne vient pas de l'IA : un défi, un billet attrapé, une caisse tombée du ciel. */
  encaisser(montant) {
    this.#gagner(montant);
  }

  /** Une action de plus, pour les défis. */
  compter(nom, n = 1) {
    const { compteurs } = this.etat;
    compteurs[nom] = (compteurs[nom] ?? 0) + n;
  }

  /** De chaque euro qui rentre, une part reste au joueur : l'équipe de robots n'y touche pas. */
  #encaisser(montant) {
    const { equipe } = this.etat;
    this.etat.argent += montant;
    equipe.cote += montant * equipe.garder;
  }

  payer(prix) {
    const { etat } = this;
    if (etat.argent < prix) {
      this.emettre('refus', { raison: `Il te manque ${Math.ceil(prix - etat.argent).toLocaleString('fr-FR')} €.` });
      return false;
    }
    etat.argent -= prix;
    // Le joueur dépense d'abord ce qu'il a mis de côté. Pour les robots, voir Robots.budget.
    if (!this.#file) etat.equipe.cote = Math.max(0, etat.equipe.cote - prix);
    return true;
  }

  /* IA */

  versionSuivante() {
    return CONFIG.ia.versions[this.etat.ia.version + 1] ?? null;
  }

  entrainerIA() {
    const suivante = this.versionSuivante();
    if (!suivante || this.etat.ia.travail !== null) return false;
    if (this.puissance() <= 0) {
      this.emettre('refus', { raison: 'Allume d’abord un PC : l’IA s’entraîne dessus.' });
      return false;
    }
    if (!this.payer(suivante.prix)) return false;
    this.etat.ia.travail = 0;
    this.emettre('entrainement', { version: suivante });
    return true;
  }

  #entrainer(dt) {
    const { ia } = this.etat;
    if (ia.travail === null) return;
    ia.travail += this.puissance() * dt;
    const suivante = this.versionSuivante();
    if (!suivante || ia.travail >= suivante.travail) {
      ia.travail = null;
      if (suivante) {
        ia.version += 1;
        this.emettre('ia-amelioree', { version: suivante });
      }
    }
  }

  /* Boutique et livraisons */

  /** articles : [{ type, niveau, qte }] ou [{ pc }] pour un PC déjà monté. cartons : les mêmes, répartis en plusieurs colis. */
  commander(lieu, articles, prix, cartons = [articles]) {
    if (!articles.length || !this.etat.lieux[lieu].achete || !this.payer(prix)) return false;
    // Le livreur n'est pas encore là : il monte tout en une fois.
    const tournee = this.etat.enRoute.find((c) => c.lieu === lieu && c.reste > CONFIG.livraison.ajout);
    for (const carton of cartons) this.etat.enRoute.push({ lieu, reste: tournee?.reste ?? CONFIG.livraison.delai, articles: structuredClone(carton) });
    // Client fidèle : une partie du prix revient tout de suite.
    const rendu = Math.floor(prix * this.cerveau.effet('fidelite'));
    this.etat.argent += rendu;
    this.emettre('commande', { lieu, articles, prix, rendu });
    return true;
  }

  /** Articles d'une tour complète : la tour, ses palettes et toutes ses cartes. */
  articlesTour(pack) {
    const n = CONFIG.palettesParTour;
    return [
      { type: 'tour', niveau: pack.tour, qte: 1 },
      { type: 'palette', niveau: pack.palette, qte: n },
      { type: 'carteGraphique', niveau: pack.carte, qte: n * infos('palette', pack.palette).gpu },
    ];
  }

  prixTour(pack) {
    return this.articlesTour(pack).reduce((s, a) => s + prixPiece(a.type, a.niveau) * a.qte, 0);
  }

  commanderTour(lieu, pack) {
    return this.commander(lieu, this.articlesTour(pack), this.prixTour(pack));
  }

  /** Un technicien pose la tour au premier emplacement libre, la branche et l'allume. */
  installerTour(lieu, pack) {
    const { emplacements } = this.etat.lieux[lieu];
    const rang = emplacements.findIndex((e) => e.ouvert && !e.machine);
    if (rang < 0) {
      this.emettre('refus', { raison: 'Aucun emplacement libre dans ce hangar.' });
      return false;
    }
    if (!this.payer(Math.round(this.prixTour(pack) * (1 + CONFIG.installation)))) return false;
    emplacements[rang].machine = { ...tourPleine(pack), courant: true, reseau: true };
    this.etat.stats.machines += 1;
    this.emettre('installation', { lieu, rang });
    this.emettre('machine', { lieu, rang });
    this.allumer(lieu, rang);
    return true;
  }

  prixPack(pack) {
    return Object.entries(pack.pieces).reduce((s, [type, niveau]) => s + prixPiece(type, niveau), 0);
  }

  prixMonte(pack) {
    return Math.round(this.prixPack(pack) * (1 + CONFIG.montageInclus));
  }

  #monter(pack) {
    const pc = nouveauPC(pack.pieces.boitier);
    for (const [type, niveau] of Object.entries(pack.pieces)) {
      if (type === 'carteGraphique') pc.gpu.push(niveau);
      else pc.pieces[type] = niveau;
    }
    return pc;
  }

  commanderPack(lieu, pack, monte) {
    const prix = this.prixPack(pack);
    if (!monte) {
      const articles = CONFIG.montage.map((type) => ({ type, niveau: pack.pieces[type], qte: 1 }));
      return this.commander(lieu, articles, prix);
    }
    return this.commander(lieu, [{ pc: this.#monter(pack) }], this.prixMonte(pack));
  }

  /** Dit si le livreur porte encore cette commande. La 3D le remplace : on attend alors qu'il soit devant la porte. */
  livreurEnChemin = () => false;

  #livrer(dt) {
    const { etat } = this;
    if (!etat.enRoute.length) return;
    const arrives = etat.enRoute.filter((c) => {
      const retard = dt - c.reste;
      c.reste = Math.max(0, c.reste - dt);
      if (retard < 0) return false;
      c.attente = (c.attente ?? 0) + retard;
      return c.attente > CONFIG.livraison.patience || !this.livreurEnChemin(c);
    });
    if (!arrives.length) return;
    etat.enRoute = etat.enRoute.filter((c) => !arrives.includes(c));
    for (const { lieu, articles } of arrives) this.emettre('livraison', { lieu, articles });
  }

  /** Pose un colis dans le monde (la 3D choisit l'endroit). */
  poserColis(articles, position) {
    const colis = { id: this.etat.numero, articles, ...position };
    this.etat.numero += 1;
    this.etat.colis.push(colis);
    this.emettre('colis', { colis });
    return colis;
  }

  poserPiece(piece, position) {
    const objet = { id: this.etat.numero, ...enBref(piece), ...position };
    this.etat.numero += 1;
    this.etat.pieces.push(objet);
    this.emettre('piece-posee', { piece: objet });
    return objet;
  }

  /* Mains */

  get main() {
    return this.etat.main;
  }

  #prendre(objet) {
    this.etat.main = objet;
    this.emettre('main', { main: objet });
  }

  viderMain() {
    const { main } = this.etat;
    this.#prendre(null);
    return main;
  }

  prendreColis(id) {
    if (this.etat.main) return false;
    const colis = this.etat.colis.find((c) => c.id === id);
    if (!colis) return false;
    this.etat.colis = this.etat.colis.filter((c) => c !== colis);
    this.emettre('colis-pris', { colis });
    // Un PC déjà monté se porte tel quel, un croissant aussi.
    const [seul] = colis.articles.length === 1 ? colis.articles : [];
    if (seul?.pc) this.#prendre({ pc: seul.pc });
    else if (seul?.repas) this.#prendre({ repas: seul.repas });
    else this.#prendre({ colis: colis.articles });
    return true;
  }

  prendrePiece(id) {
    if (this.etat.main) return false;
    const piece = this.etat.pieces.find((p) => p.id === id);
    if (!piece) return false;
    this.etat.pieces = this.etat.pieces.filter((p) => p !== piece);
    this.#prendre(enBref(piece));
    this.emettre('piece-prise', { piece });
    return true;
  }

  /** Quelque chose arrive tout droit dans ses mains. */
  recevoir(objet) {
    if (this.etat.main) return false;
    this.#prendre(objet);
    return true;
  }

  prendreCable(cable) {
    if (this.etat.main) return false;
    this.#prendre({ cable });
    return true;
  }

  prendreBoisson(boisson) {
    if (this.etat.main || !Object.hasOwn(CONFIG.boissons.liste, boisson)) return false;
    this.#prendre({ boisson });
    return true;
  }

  /* En boutique */

  /** Prix d'une pièce dans la rue : celui du site. L'occasion du jour a le sien. */
  prixOccasion() {
    const { occasion } = this.etat;
    return occasion ? Math.round(prixPiece(occasion.type, occasion.niveau) * (1 - CONFIG.boutique.remise)) : null;
  }

  /** On paie, et la pièce arrive tout de suite en main. « occasion » : celle du jour, à prix réduit. */
  acheterPiece(type, niveau, occasion = false) {
    const { occasion: jour } = this.etat;
    if (this.etat.main || (occasion && (!jour || jour.vendue))) return false;
    const piece = occasion ? { type: jour.type, niveau: jour.niveau } : { type, niveau };
    const prix = occasion ? this.prixOccasion() : prixPiece(type, niveau);
    if (!this.payer(prix)) return false;
    if (occasion) jour.vendue = true;
    this.#prendre({ ...piece, qte: 1 });
    this.emettre('achat-boutique', { ...piece, prix, occasion });
    return true;
  }

  /** Un PC de démonstration, déjà monté : on repart avec dans les bras. */
  acheterPC(pack) {
    if (this.etat.main || !this.payer(this.prixMonte(pack))) return false;
    this.#prendre({ pc: this.#monter(pack) });
    this.emettre('achat-boutique', { pack: pack.id, prix: this.prixMonte(pack) });
    return true;
  }

  /** Au comptoir, on reprend les pièces mieux qu'au bac. */
  reprendre() {
    const { main } = this.etat;
    const valeur = this.valeurReprise(main, CONFIG.boutique.reprise, true);
    if (!valeur) return false;
    this.#prendre(null);
    this.#gagner(valeur);
    this.emettre('reprise', { valeur });
    return true;
  }

  /** Chaque jour du jeu, une pièce dans les moyens du joueur passe en promotion. */
  #promouvoir() {
    const { etat } = this;
    const jour = Math.floor(etat.heure / 24);
    if (etat.occasion?.jour === jour) return;
    const budget = Math.max(260, etat.argent * 1.4 + this.revenu() * 600);
    const choix = Object.entries(CONFIG.pieces)
      .filter(([type]) => type !== 'tour' && type !== 'palette')
      .flatMap(([type, { modeles }]) => modeles.map((m, niveau) => ({ type, niveau, prix: m.prix })))
      .filter((p) => p.prix * (1 - CONFIG.boutique.remise) <= budget && (p.type !== etat.occasion?.type || p.niveau !== etat.occasion.niveau))
      .sort((a, b) => b.prix - a.prix)
      .slice(0, 9);
    const { type, niveau } = choix[Math.min(choix.length - 1, Math.floor(this.alea() * choix.length))];
    etat.occasion = { jour, type, niveau, vendue: false };
    this.emettre('occasion', { type, niveau });
  }

  /* Au marché de la place */

  /** Un bouquet : on paie, et on repart avec. */
  acheterDeco(deco) {
    if (this.etat.main || !CONFIG.deco[deco]?.etal || !this.payer(CONFIG.deco[deco].prix)) return false;
    this.#prendre({ deco });
    this.emettre('achat-marche', { deco });
    return true;
  }

  prixTrouvaille(rang) {
    const lot = this.etat.brocante?.lots[rang];
    return lot ? Math.round(CONFIG.deco[lot.modele].prix * (1 - CONFIG.brocante.remise)) : null;
  }

  /** Une trouvaille du brocanteur. Il n'y en a qu'une de chaque. */
  chiner(rang) {
    const lot = this.etat.brocante?.lots[rang];
    if (this.etat.main || !lot || lot.vendu || !this.payer(this.prixTrouvaille(rang))) return false;
    lot.vendu = true;
    this.#prendre({ deco: lot.modele });
    this.emettre('achat-marche', { deco: lot.modele, lot: rang });
    return true;
  }

  /** Chaque jour du jeu, le brocanteur déballe trois autres décos, dans les moyens du joueur : au mur, au sol, et une petite. */
  #deballer() {
    const { etat } = this;
    const jour = Math.floor(etat.heure / 24);
    if (etat.brocante?.jour === jour) return;
    const hier = etat.brocante?.lots.map((l) => l.modele) ?? [];
    const budget = etat.argent * 1.4 + this.revenu() * 600;
    const lots = ['mur', 'sol', 'objet'].map((pose) => {
      // Les bouquets sont chez la fleuriste, les décos de saison ont leur moment.
      const choix = Object.entries(CONFIG.deco).filter(([id, d]) => d.pose === pose && !d.etal && !d.saison && !hier.includes(id)).sort(([, a], [, b]) => a.prix - b.prix);
      const possibles = choix.filter(([, d], i) => i < 3 || d.prix * (1 - CONFIG.brocante.remise) <= budget);
      return { modele: possibles[Math.min(possibles.length - 1, Math.floor(this.alea() * possibles.length))][0], vendu: false };
    });
    etat.brocante = { jour, lots };
    this.emettre('brocante', { lots });
  }

  /* À manger */

  /** On paie au comptoir, et ça arrive en main. */
  acheterRepas(repas) {
    if (this.etat.main || !Object.hasOwn(CONFIG.repas, repas) || !this.payer(CONFIG.repas[repas].prix)) return false;
    this.#prendre({ repas });
    this.emettre('repas-achete', { repas });
    return true;
  }

  /**
   * Mange ce qu'on tient : les gains montent un moment. Le meilleur bonus gagne, et ce qui restait de l'autre
   * s'ajoute en durée : rien n'est perdu, rien n'est gagné à manger dans le désordre.
   */
  manger() {
    const { repas } = this.etat.main ?? {};
    if (!repas) return false;
    const { gain, duree } = CONFIG.repas[repas];
    const avant = this.etat.regal ?? { nom: repas, gain: 0, reste: 0 };
    const meilleur = Math.max(gain, avant.gain);
    const reste = Math.min(CONFIG.regalMax, (gain * duree + avant.gain * avant.reste) / meilleur);
    this.etat.regal = { nom: gain >= avant.gain ? repas : avant.nom, gain: meilleur, reste };
    this.#prendre(null);
    this.emettre('regal', { repas, ...this.etat.regal });
    return true;
  }

  #digerer(dt) {
    const { regal } = this.etat;
    if (!regal) return;
    regal.reste -= dt;
    if (regal.reste > 0) return;
    this.etat.regal = null;
    this.emettre('regal-fini');
  }

  /* Déco */

  commanderDeco(deco) {
    return this.commander('appart', [{ deco }], CONFIG.deco[deco].prix);
  }

  /* Chats */

  /** Où en est ce chat : 'ici', 'enRoute' (dans sa caisse), ou null s'il est encore au refuge. */
  chat(id) {
    const { chats, enRoute, colis, main } = this.etat;
    if (chats.includes(id)) return 'ici';
    const dedans = (articles) => articles.some((a) => a.chat === id);
    return enRoute.some((c) => dedans(c.articles)) || colis.some((c) => dedans(c.articles)) || (main?.colis && dedans(main.colis)) ? 'enRoute' : null;
  }

  /** Reste-t-il de la place à la maison ? */
  peutAdopter() {
    return Object.keys(CONFIG.chats.liste).filter((id) => this.chat(id)).length < CONFIG.chats.max;
  }

  adopter(id) {
    if (!Object.hasOwn(CONFIG.chats.liste, id) || this.chat(id) || !this.peutAdopter()) return false;
    return this.commander('appart', [{ chat: id }], CONFIG.chats.prix);
  }

  /** Ouvre la caisse tenue en main. place : { x, z, cap }, là où il sort. */
  accueillir(place) {
    const id = this.etat.main?.colis?.find((a) => a.chat)?.chat;
    if (!id) return null;
    this.#prendre(null);
    this.etat.chats.push(id);
    this.emettre('chat', { id, place });
    return id;
  }

  /* Robots */

  /** Un robot, livré en caisse : le prochain de la série. */
  acheterRobot(lieu) {
    const id = this.robots.prochain();
    if (!id) {
      this.emettre('refus', { raison: 'Tu as déjà tous les robots.' });
      return false;
    }
    return this.commander(lieu, [{ robot: id }], CONFIG.robots.prix);
  }

  /** Ouvre la caisse qu'on tient : le robot en sort et se met au travail. place : { x, y, z, cap }, dans un lieu à soi. */
  deballerRobot(place) {
    const id = this.etat.main?.colis?.[0]?.robot;
    if (!id) return false;
    const lieu = lieuDe(place);
    if (!this.etat.lieux[lieu].achete || (lieu === 'appart' && !dansAppart(place))) {
      this.emettre('refus', { raison: 'Ouvre-la chez toi, ou dans un de tes hangars.' });
      return false;
    }
    this.#prendre(null);
    this.robots.naitre(id, lieu, place);
    return true;
  }

  /* Câlins et cadeaux */

  /** Un câlin : l'IA gagne un peu plus pendant un moment. */
  caresser(id) {
    if (!this.etat.chats.includes(id)) return false;
    this.etat.calin = CONFIG.chats.calin.duree;
    this.emettre('calin', { id });
    return true;
  }

  /** Un cadeau devant la porte, une seule fois par an, dès que la première machine a tourné. */
  offrir(deco, annee) {
    const { cadeaux, stats } = this.etat;
    if (!stats.machines || cadeaux.includes(annee)) return false;
    cadeaux.push(annee);
    this.emettre('cadeau', { articles: [{ deco }] });
    return true;
  }

  /** Sort un objet de son colis : il arrive directement en main. */
  prendreDeco(deco) {
    if (this.etat.main) return false;
    this.#prendre({ deco });
    return true;
  }

  /** Pose l'objet tenu. place : { x, y, z, cap, mur, sur }. */
  poserDeco({ x, y, z, cap, mur = null, sur = null }) {
    const modele = this.etat.main?.deco;
    if (!modele) return null;
    const objet = { id: this.etat.numero, modele, x, y, z, cap, mur, sur, eteint: false };
    this.etat.numero += 1;
    this.etat.deco.push(objet);
    this.#prendre(null);
    this.emettre('deco', { objet });
    return objet;
  }

  deplacerDeco(id) {
    const objet = this.etat.deco.find((d) => d.id === id);
    if (!objet || this.etat.main) return false;
    if (this.etat.deco.some((d) => d.sur === id)) {
      this.emettre('refus', { raison: 'Enlève d’abord ce qui est posé dessus.' });
      return false;
    }
    this.etat.deco = this.etat.deco.filter((d) => d !== objet);
    this.#prendre({ deco: objet.modele });
    this.emettre('deco', { objet: null });
    return true;
  }

  /** Éteint ou rallume une lampe, un écran… */
  basculerDeco(id) {
    const objet = this.etat.deco.find((d) => d.id === id);
    if (!objet || !CONFIG.deco[objet.modele].lumiere) return false;
    objet.eteint = !objet.eteint;
    this.emettre('deco', { objet });
    return true;
  }

  /* Montage */

  emplacement(lieu, rang) {
    return this.etat.lieux[lieu].emplacements[rang];
  }

  debloquer(lieu, rang) {
    const e = this.emplacement(lieu, rang);
    if (e.ouvert || (rang > 0 && !this.emplacement(lieu, rang - 1).ouvert)) return false;
    if (!this.payer(CONFIG.lieux[lieu].emplacements[rang])) return false;
    e.ouvert = true;
    this.emettre('emplacement', { lieu, rang });
    return true;
  }

  /** Peut-on poser cette pièce ici (par défaut, celle qu'on tient) ? Même réponse que « monter », sans rien changer. */
  verifier(lieu, rang, palette = null, main = this.etat.main) {
    const e = this.emplacement(lieu, rang);
    if (!main || main.boisson || main.deco || main.repas) return { ok: false, raison: '' };
    if (!e.ouvert) return { ok: false, raison: 'Débloque d’abord cet emplacement.' };
    const genre = CONFIG.lieux[lieu].machine;
    if (main.colis) return { ok: false, raison: 'Pose le colis et ouvre-le.' };
    if (main.cable) {
      if (!e.machine) return { ok: false, raison: 'Il n’y a pas de machine à brancher.' };
      if (e.machine[main.cable]) return { ok: false, raison: 'Ce câble est déjà branché.' };
      return { ok: true, cable: main.cable };
    }
    if (main.pc) {
      if (genre !== 'pc') return { ok: false, raison: 'Un PC se pose dans l’appartement.' };
      return e.machine ? { ok: false, raison: 'Cet emplacement est déjà pris.' } : { ok: true, base: true };
    }
    if (!e.machine) {
      const base = genre === 'pc' ? 'boitier' : 'tour';
      if (main.type === base) return { ok: true, base: true };
      if (main.type === 'boitier' || main.type === 'tour') return { ok: false, raison: genre === 'pc' ? 'Une tour va dans un hangar.' : 'Un boîtier va dans l’appartement.' };
      if (!vaDans(genre, main)) return { ok: false, raison: genre === 'pc' ? 'Ça se monte dans un hangar.' : 'Ça se monte dans un PC.' };
      return { ok: false, raison: `Pose d’abord ${avecArticle(base)}.`, attendre: avecArticle(base) };
    }
    // Un meilleur boîtier remplace l'ancien et reprend toutes les pièces.
    if (main.type === 'boitier' && e.machine.genre === 'pc') {
      if (main.niveau <= e.machine.pieces.boitier) return { ok: false, raison: 'Ce boîtier est déjà aussi bien.' };
      return { ok: true, echange: 'boitier', remplace: e.machine.pieces.boitier };
    }
    if (main.type === 'tour' && e.machine.genre === 'tour') {
      if (main.niveau <= e.machine.niveau) return { ok: false, raison: 'Cette tour est déjà aussi bien.' };
      return { ok: true, echange: 'tour', remplace: e.machine.niveau };
    }
    return essayer(e.machine, main, palette);
  }

  /** Réponses de « verifier » pour cette pièce, sur tous les emplacements du joueur. rang : celui de l'emplacement, pas de la carte. */
  essais(piece) {
    return Object.entries(this.etat.lieux).filter(([, l]) => l.achete)
      .flatMap(([lieu, l]) => l.emplacements.map((_, rang) => ({ ...this.verifier(lieu, rang, null, piece), lieu, rang })));
  }

  /**
   * Pièce à prendre quand on vise celle-ci. Si elle ne se monte pas encore, on prend plutôt
   * sa voisine qui se monte : impossible de se tromper d'ordre.
   */
  bonnePiece(id) {
    const visee = this.etat.pieces.find((p) => p.id === id);
    const utile = (p) => this.essais(p).some((e) => e.ok);
    if (!visee || utile(visee)) return visee ?? null;
    return this.etat.pieces.find((p) => p !== visee && Math.hypot(p.x - visee.x, p.z - visee.z) < 3 && Math.abs(p.y - visee.y) < 1.5 && utile(p)) ?? visee;
  }

  /** Câble à prendre quand on vise celui-ci : l'autre, si c'est lui qui manque. null si tout est branché. */
  bonCable(vise) {
    const manque = (cable) => this.machines('appart').some((m) => !m[cable]);
    return [vise, 'courant', 'reseau'].find(manque) ?? null;
  }

  /**
   * FIT : monte la pièce tenue. Un lot de cartes s'enfile d'un coup.
   * La pièce remplacée revient en main.
   */
  monter(lieu, rang, palette = null) {
    const essai = this.verifier(lieu, rang, palette);
    if (!essai.ok) {
      if (essai.raison) this.emettre('refus', { raison: essai.raison });
      return false;
    }
    const e = this.emplacement(lieu, rang);
    const { main } = this.etat;
    const tournait = e.machine?.marche ?? false;
    const poses = [];

    if (essai.cable) {
      e.machine[essai.cable] = true;
      this.#prendre(null);
      this.emettre('cable', { lieu, rang, cable: essai.cable });
      this.emettre('machine', { lieu, rang });
      return true;
    }
    if (main.pc) {
      e.machine = main.pc;
      this.etat.stats.machines += 1;
      this.#prendre(null);
      this.emettre('monte', { lieu, rang, poses: [{ type: 'boitier', niveau: main.pc.pieces.boitier, place: 0 }] });
      this.emettre('machine', { lieu, rang });
      return true;
    }
    if (essai.base) {
      e.machine = main.type === 'tour' ? nouvelleTour(main.niveau) : nouveauPC(main.niveau);
      this.etat.stats.machines += 1;
      poses.push({ type: main.type, niveau: main.niveau, place: 0 });
      this.#consommer(1);
    } else if (essai.echange) {
      if (essai.echange === 'boitier') e.machine.pieces.boitier = main.niveau;
      else e.machine.niveau = main.niveau;
      poses.push({ type: main.type, niveau: main.niveau, place: 0 });
      this.#rendre(main, essai.remplace);
    } else if (e.machine.genre === 'pc') {
      if (main.type === 'carteGraphique') e.machine.gpu[essai.place] = main.niveau;
      else e.machine.pieces[main.type] = main.niveau;
      poses.push({ type: main.type, niveau: main.niveau, place: essai.place });
      if (essai.remplace === null) this.#consommer(1);
      else this.#rendre(main, essai.remplace);
    } else {
      // Dans une tour, un seul FIT pose tout ce qui rentre. Les pièces remplacées sont reprises.
      const { type, niveau } = main;
      let cible = essai;
      let reprise = 0;
      while (cible.ok) {
        if (type === 'palette') {
          const ancienne = e.machine.palettes[cible.place];
          e.machine.palettes[cible.place] = { niveau, gpu: ancienne ? ancienne.gpu : [] };
        } else {
          e.machine.palettes[cible.place].gpu[cible.rang] = niveau;
        }
        poses.push({ type, niveau, place: cible.place, rang: cible.rang });
        if (cible.remplace !== null) reprise += this.#prixPaye([[type, cible.remplace]], true) * CONFIG.reprise;
        this.etat.main.qte -= 1;
        if (this.etat.main.qte <= 0) break;
        cible = this.verifier(lieu, rang, palette);
      }
      this.#prendre(this.etat.main.qte > 0 ? this.etat.main : null);
      if (reprise > 0) {
        this.#gagner(Math.floor(reprise));
        this.emettre('recyclage', { valeur: Math.floor(reprise) });
      }
    }
    this.etat.stats.pieces += poses.length;
    const saute = tournait && !this.#peutTourner(lieu, e.machine);
    if (saute) e.machine.marche = false;
    this.emettre('monte', { lieu, rang, poses });
    this.emettre('machine', { lieu, rang });
    // Mieux équipée, elle demande plus de courant : si ça saute, on le dit.
    if (saute) this.#disjoncter(lieu, rang);
    return true;
  }

  #consommer(n) {
    const { main } = this.etat;
    main.qte -= n;
    this.#prendre(main.qte > 0 ? main : null);
  }

  /** Remplace une pièce tenue par l'ancienne. S'il reste un lot, l'ancienne est reprise à moitié prix. Un robot sait qu'il peut la revendre. */
  #rendre(main, ancienNiveau) {
    if (main.qte > 1) {
      main.qte -= 1;
      const valeur = Math.floor(this.#prixPaye([[main.type, ancienNiveau]], true) * CONFIG.reprise);
      this.#gagner(valeur);
      this.#prendre(main);
      this.emettre('recyclage', { valeur });
    } else {
      this.#prendre({ ...(this.#file ? main : { type: main.type }), niveau: ancienNiveau, qte: 1 });
    }
  }

  /** Retire une pièce d'un PC : elle arrive en main. Sans elle, le PC s'éteint. */
  retirer(lieu, rang, type, place = 0) {
    const e = this.emplacement(lieu, rang);
    const m = e.machine;
    if (m?.genre !== 'pc' || this.etat.main) return false;
    const niveau = type === 'carteGraphique' ? m.gpu[place] : m.pieces[type];
    if (niveau === undefined || niveau === null) return false;
    const avant = retenue(m, type);
    if (avant) {
      this.emettre('refus', { raison: `Retire d’abord ${avecArticle(avant)}.` });
      return false;
    }
    if (type === 'boitier') e.machine = null;
    else if (type === 'carteGraphique') m.gpu.splice(place, 1);
    else m.pieces[type] = null;
    if (m.marche && !(e.machine && this.#peutTourner(lieu, m))) {
      m.marche = false;
      this.emettre('extinction', { lieu, rang });
    }
    this.#prendre({ type, niveau, qte: 1 });
    this.emettre('machine', { lieu, rang });
    return true;
  }

  /** Prend le PC entier, débranché. Un boîtier vide redevient une simple pièce. */
  retirerPC(lieu, rang) {
    const e = this.emplacement(lieu, rang);
    const m = e.machine;
    if (m?.genre !== 'pc' || this.etat.main) return false;
    if (!retenue(m, 'boitier')) return this.retirer(lieu, rang, 'boitier');
    if (m.marche) this.emettre('extinction', { lieu, rang });
    Object.assign(m, { courant: false, reseau: false, marche: false });
    e.machine = null;
    this.#prendre({ pc: m });
    this.emettre('machine', { lieu, rang });
    return true;
  }

  /** Une tour se branche d'un geste : ses câbles descendent du plafond. */
  brancher(lieu, rang) {
    const { machine } = this.emplacement(lieu, rang);
    if (machine?.genre !== 'tour' || !complete(machine) || (machine.courant && machine.reseau)) return false;
    machine.courant = true;
    machine.reseau = true;
    this.emettre('cable', { lieu, rang });
    this.emettre('machine', { lieu, rang });
    return true;
  }

  /* Électricité et marche */

  #peutTourner(lieu, machine) {
    if (!prete(machine)) return false;
    const autres = this.charge(lieu) - (machine.marche ? watts(machine) : 0);
    return autres + watts(machine) <= this.capacite(lieu);
  }

  /** Le courant ne suffit pas pour cette machine arrêtée : ce qu'il faudrait, et ce qu'on a. */
  #disjoncter(lieu, rang) {
    const besoin = this.charge(lieu) + watts(this.emplacement(lieu, rang).machine);
    const capacite = this.capacite(lieu);
    this.emettre('disjoncte', { lieu, rang, besoin, capacite });
    this.emettre('refus', { raison: `Ça disjoncte ! Il faut ${besoin.toLocaleString('fr-FR')} W, tu en as ${capacite.toLocaleString('fr-FR')}.` });
  }

  allumer(lieu, rang) {
    const { machine } = this.emplacement(lieu, rang);
    if (!machine || machine.marche || !prete(machine)) return false;
    if (!this.#peutTourner(lieu, machine)) {
      this.#disjoncter(lieu, rang);
      return false;
    }
    machine.marche = true;
    delete machine.repos;
    this.emettre('allumage', { lieu, rang, machine });
    this.emettre('machine', { lieu, rang });
    return true;
  }

  /** repos : éteinte exprès, les robots n'y touchent pas. */
  eteindre(lieu, rang) {
    const { machine } = this.emplacement(lieu, rang);
    if (!machine?.marche) return false;
    Object.assign(machine, { marche: false, repos: true });
    this.emettre('extinction', { lieu, rang });
    this.emettre('machine', { lieu, rang });
    return true;
  }

  electriciteSuivante(lieu) {
    return CONFIG.lieux[lieu].electricite[this.etat.lieux[lieu].electricite + 1] ?? null;
  }

  ameliorerElectricite(lieu) {
    const suivante = this.electriciteSuivante(lieu);
    if (!suivante || !this.payer(suivante.prix)) return false;
    this.etat.lieux[lieu].electricite += 1;
    this.emettre('electricite', { lieu, watts: suivante.watts });
    return true;
  }

  acheterLieu(id) {
    const lieu = this.etat.lieux[id];
    if (lieu.achete || !this.payer(CONFIG.lieux[id].prix)) return false;
    lieu.achete = true;
    this.emettre('lieu-achete', { lieu: id });
    return true;
  }

  /* Reprise */

  /**
   * Ce que valent ces pièces neuves, [[type, niveau, qte]]. Une carte payée avant une hausse vaut ce qu'elle a coûté : la hausse ne crée pas d'argent.
   * vendre : elles s'en vont, on ne les compte plus.
   */
  #prixPaye(pieces, vendre = false) {
    const anciennes = vendre ? this.etat.anciennes : { ...this.etat.anciennes };
    let total = 0;
    for (const [type, niveau, qte = 1] of pieces) {
      const vieilles = type === 'carteGraphique' ? Math.min(qte, anciennes[niveau] ?? 0) : 0;
      if (vieilles) {
        anciennes[niveau] -= vieilles;
        if (!anciennes[niveau]) delete anciennes[niveau];
        total += vieilles * infos(type, niveau).avant;
      }
      total += (qte - vieilles) * prixPiece(type, niveau);
    }
    return total;
  }

  /** Ce qu'on en donnerait au bac, ou à « part » du neuf ailleurs. vendre : l'affaire est conclue. */
  valeurReprise(objet = this.etat.main, part = CONFIG.reprise, vendre = false) {
    if (!objet || objet.cable || objet.colis || objet.boisson || objet.repas) return 0;
    if (objet.deco) return Math.floor(CONFIG.deco[objet.deco].prix * part);
    return Math.floor(this.#prixPaye(objet.pc ? piecesDe(objet.pc) : [[objet.type, objet.niveau, objet.qte ?? 1]], vendre) * part);
  }

  recycler() {
    const { main } = this.etat;
    if (!main) return false;
    if (main.colis) {
      this.emettre('refus', { raison: 'Ouvre d’abord le colis.' });
      return false;
    }
    const valeur = this.valeurReprise(main, CONFIG.reprise, true);
    this.#prendre(null);
    if (valeur > 0) this.#gagner(valeur);
    this.emettre('recyclage', { valeur });
    return true;
  }

  /* Coup de pouce */

  /** Somme qui manque pour faire tourner au moins un PC. 0 tant que le joueur peut s'en sortir seul. */
  manqueAuRedemarrage() {
    const { etat } = this;
    const { main } = etat;
    // Une déco ou un croissant ne fait pas tourner un PC.
    const utile = (c) => c.articles.some((a) => !a.deco && !a.repas && !a.chat && !a.robot);
    if (etat.enRoute.some(utile) || etat.colis.some(utile) || main?.colis || main?.pc) return 0;
    if (this.machines().some((m) => m.marche)) return 0;
    const finies = Object.keys(etat.lieux).flatMap((lieu) => this.machines(lieu).filter(complete).map((m) => ({ lieu, m })));
    if (finies.length) {
      // Une machine finie : il ne reste qu'à la brancher, sauf si le courant ne suffit pas.
      if (finies.some(({ lieu, m }) => watts(m) <= this.capacite(lieu))) return 0;
      const prix = Math.min(...finies.map(({ lieu }) => this.electriciteSuivante(lieu)?.prix ?? Infinity));
      return Number.isFinite(prix) ? Math.max(0, prix - etat.argent) : 0;
    }
    const stock = new Map();
    for (const { type, niveau } of [...etat.pieces, ...(main?.type ? [main] : [])]) stock.set(type, Math.min(niveau, stock.get(type) ?? Infinity));
    const devis = (depart) => {
      const pc = depart ? structuredClone(depart) : nouveauPC(stock.get('boitier') ?? 0);
      let prix = depart || stock.has('boitier') ? 0 : prixPiece('boitier', 0);
      for (const type of manquantes(pc)) {
        const niveau = stock.get(type) ?? 0;
        if (!stock.has(type)) prix += prixPiece(type, 0);
        if (type === 'carteGraphique') pc.gpu.push(niveau);
        else pc.pieces[type] = niveau;
      }
      const besoin = watts(pc);
      if (infos('alimentation', pc.pieces.alimentation).watts < besoin) prix += CONFIG.pieces.alimentation.modeles.find((a) => a.watts >= besoin)?.prix ?? 0;
      return prix;
    };
    const commences = this.machines('appart');
    return Math.max(0, Math.min(...(commences.length ? commences : [null]).map(devis)) - etat.argent);
  }

  /** Bloqué sans argent ni machine ? Au bout d'un moment, un proche fait un virement. */
  #secourir(dt) {
    this.#coince += dt;
    if (this.#coince < CONFIG.secours.delai) return;
    this.#coince = 0;
    const manque = this.manqueAuRedemarrage();
    if (manque <= 0) return;
    const montant = Math.ceil(manque / CONFIG.secours.arrondi) * CONFIG.secours.arrondi;
    this.#encaisser(montant);
    this.emettre('secours', { montant });
  }

  /* Investisseurs */

  /** Valeur de l'entreprise, d'après les meilleurs gains jamais atteints : éteindre ses machines ne la fait pas baisser. */
  valeur() {
    return arrondir(this.etat.capital.sommet * 60 * CONFIG.investisseurs.minutes);
  }

  partDe(qui) {
    return this.etat.capital.parts.find((p) => p.qui === qui) ?? null;
  }

  /** Part des gains de l'IA qui va aux investisseurs, en %. */
  partInvestie() {
    return this.etat.capital.parts.reduce((s, p) => s + p.part, 0);
  }

  attenteInvestisseur(qui) {
    return Math.max(0, (this.etat.capital.attentes[qui] ?? 0) - this.etat.temps);
  }

  /** Ce qu'il propose. confiance : bonnes réponses moins mauvaises. */
  offreInvestisseur(qui, confiance = 0, negocie = false) {
    const { liste, confiance: paliers, negociation } = CONFIG.investisseurs;
    const { part, multiple } = liste[qui];
    const palier = paliers[Math.min(paliers.length - 1, Math.max(0, confiance))];
    return arrondir(this.valeur() * (part / 100) * multiple * palier * (negocie ? negociation : 1));
  }

  investir(qui, montant) {
    const { capital } = this.etat;
    if (this.partDe(qui) || capital.sommet < CONFIG.investisseurs.liste[qui].seuil) return false;
    const { part, objectif } = CONFIG.investisseurs.liste[qui];
    capital.parts.push({ qui, part, montant, objectif: { revenu: capital.sommet * objectif.fois, reste: objectif.minutes * 60 } });
    this.#encaisser(montant);
    this.emettre('investissement', { qui, montant, part });
    return true;
  }

  refuserInvestisseur(qui) {
    this.etat.capital.attentes[qui] = this.etat.temps + CONFIG.investisseurs.attente;
  }

  prixRachat(qui) {
    const p = this.partDe(qui);
    if (!p) return 0;
    return arrondir(this.valeur() * (p.part / 100) * CONFIG.investisseurs.liste[qui].multiple * CONFIG.investisseurs.rachat);
  }

  racheter(qui) {
    const p = this.partDe(qui);
    if (!p || !this.payer(this.prixRachat(qui))) return false;
    this.etat.capital.parts = this.etat.capital.parts.filter((x) => x !== p);
    this.refuserInvestisseur(qui);
    this.emettre('rachat', { qui, part: p.part });
    return true;
  }

  #suivreInvestisseurs(dt) {
    const { capital } = this.etat;
    const revenu = this.revenuPlein();
    capital.sommet = Math.max(capital.sommet, revenu);
    for (const p of capital.parts) {
      if (!p.objectif) continue;
      p.objectif.reste -= dt;
      if (revenu >= p.objectif.revenu) {
        const rendu = p.part / 2;
        p.part -= rendu;
        p.objectif = null;
        this.emettre('objectif-atteint', { qui: p.qui, rendu, part: p.part });
      } else if (p.objectif.reste <= 0) {
        p.objectif = null;
        this.emettre('objectif-manque', { qui: p.qui, part: p.part });
      }
    }
  }

  /* Contrats */

  #contrats(dt) {
    const { contrats } = this.etat;
    const heures = dt / CONFIG.temps.secondesParHeure;
    if (this.puissance() > 0) {
      contrats.prochain -= dt;
      if (contrats.prochain <= 0) {
        const { delaiMin, delaiMax, offresMax } = CONFIG.contrats;
        // Un carnet d'adresses bien rempli : plus de mails, et plus souvent.
        const adresses = this.cerveau.effet('carnet');
        contrats.prochain = (delaiMin + this.alea() * (delaiMax - delaiMin)) / (1 + adresses * 0.12);
        if (contrats.offres.length < offresMax + adresses) this.#nouvelleOffre();
      }
    }
    for (const offre of contrats.offres) {
      offre.reste -= heures;
      offre.paie = this.#paie(offre);
    }
    if (contrats.offres.some((o) => o.reste <= 0)) {
      contrats.offres = contrats.offres.filter((o) => o.reste > 0);
      this.emettre('mail-expire');
    }

    // Un contrat n'avance que si l'usine tourne.
    if (!contrats.actifs.length || this.puissance() <= 0) return;
    for (const contrat of contrats.actifs) contrat.reste -= heures;
    const finis = contrats.actifs.filter((c) => c.reste <= 0);
    if (!finis.length) return;
    contrats.actifs = contrats.actifs.filter((c) => c.reste > 0);
    for (const contrat of finis) {
      this.#gagner(contrat.paie);
      this.etat.stats.contrats += 1;
      this.emettre('contrat-fini', { contrat });
    }
  }

  /** Paie d'une annonce : elle suit les gains de l'IA tant qu'on ne l'a pas acceptée. */
  #paie({ part, heures, marge }) {
    const brut = this.revenuPlein() * (part / 100) * heures * CONFIG.temps.secondesParHeure * marge;
    return arrondir(Math.max(CONFIG.contrats.paieMin * heures, brut) * (1 + this.cerveau.effet('bagou')));
  }

  #nouvelleOffre() {
    const { contrats } = this.etat;
    const { parts, heures, margeMin, margeMax, validiteHeures } = CONFIG.contrats;
    const tirer = (liste) => liste[Math.floor(this.alea() * liste.length)];
    const part = tirer(parts);
    const offre = {
      id: contrats.numero,
      client: Math.floor(this.alea() * 100),
      part,
      heures: tirer(heures),
      marge: Math.round((margeMin + this.alea() * (margeMax - margeMin)) * 10) / 10,
      paie: 0,
      reste: validiteHeures,
      lu: false,
    };
    offre.paie = this.#paie(offre);
    contrats.numero += 1;
    contrats.offres.push(offre);
    this.emettre('mail', { offre });
  }

  accepterContrat(id) {
    const { contrats } = this.etat;
    const offre = contrats.offres.find((o) => o.id === id);
    if (!offre) return false;
    if (this.partReservee() + offre.part > CONFIG.contrats.partMax) {
      this.emettre('refus', { raison: 'Tu n’as plus assez de puissance libre pour ce contrat.' });
      return false;
    }
    contrats.offres = contrats.offres.filter((o) => o !== offre);
    offre.reste = offre.heures;
    contrats.actifs.push(offre);
    this.emettre('contrat-accepte', { contrat: offre });
    return true;
  }

  /** Les annonces qui tiennent ensemble dans la puissance libre, les mieux payées d'abord. */
  offresPrenables() {
    let libre = CONFIG.contrats.partMax - this.partReservee();
    const valeur = (o) => o.paie / o.part / o.heures;
    return [...this.etat.contrats.offres].sort((a, b) => valeur(b) - valeur(a)).filter((o) => {
      if (o.part > libre) return false;
      libre -= o.part;
      return true;
    });
  }

  refuserContrat(id) {
    const { contrats } = this.etat;
    const avant = contrats.offres.length;
    contrats.offres = contrats.offres.filter((o) => o.id !== id);
    return contrats.offres.length < avant;
  }

  recommencer() {
    this.etat = nouvelEtat();
    this.emettre('nouvelle-partie');
  }
}

/** Une pièce ou un lot, sans sa place dans le monde. pour : la machine pour laquelle les robots l'ont commandé, « petitHangar/2 ». */
export const enBref = ({ type, niveau, qte, pour }) => ({ type, niveau, qte, ...(pour ? { pour } : {}) });

/** Arrondit à deux chiffres significatifs, au multiple de 5 près. */
export function arrondir(n) {
  const unite = Math.max(5, 10 ** (Math.floor(Math.log10(Math.max(1, n))) - 1));
  return Math.round(n / unite) * unite;
}

export { allure, complete, infos };
