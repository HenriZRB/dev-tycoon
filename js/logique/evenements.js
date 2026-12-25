import { CONFIG } from '../config.js';
import { catalogue, infos } from './machines.js';
import { arrondir } from './partie.js';

/** Ce qui arrive sans prévenir : un buzz, une pluie de billets, une caisse en parachute. Un à la fois, jamais le même deux fois de suite. */

const E = CONFIG.evenements;
/** Ceux qui se passent dans la rue du centre : il faut que le joueur soit dans les parages. */
const DEHORS = ['pluie', 'largage'];

export class Evenements {
  constructor(partie) {
    this.partie = partie;
    /** L'affichage dit si la rue est à portée de jambes. */
    this.rue = false;
    this.graine = 1 + Math.floor(partie.etat.temps * 997 + partie.etat.stats.gagne) % 2147483000;
    this.#raz();
    partie.sur('nouvelle-partie', () => this.#raz());
  }

  #raz() {
    Object.assign(this, { prochain: E.premier, actif: null, dernier: null });
  }

  /** Un hasard à part : ce qui tombe du ciel ne change pas la chance du joueur ailleurs. */
  hasard() {
    this.graine = (this.graine * 16807) % 2147483647;
    return this.graine / 2147483647;
  }

  /** Par combien les gains de l'IA sont multipliés en ce moment. */
  gain() {
    return this.actif?.nom === 'buzz' ? E.buzz.gain : 1;
  }

  avancer(dt) {
    if (this.actif) {
      this.actif.reste -= dt;
      if (this.actif.reste <= 0) this.finir();
      return;
    }
    // Rien tant que l'IA ne tourne pas : il n'y a encore rien à fêter.
    if (this.partie.puissance() <= 0) return;
    this.prochain -= dt;
    if (this.prochain > 0) return;
    const possibles = ['buzz', ...DEHORS].filter((nom) => nom !== this.dernier && (this.rue || !DEHORS.includes(nom)));
    this.lancer(possibles[Math.floor(this.hasard() * possibles.length)] ?? 'buzz');
  }

  lancer(nom) {
    const { partie } = this;
    const { duree, gains = 0, min = 0 } = E[nom];
    // Toujours en proportion de ce que gagne l'IA, avec un petit minimum au début.
    this.actif = { nom, reste: duree, valeur: Math.max(min, partie.revenuPlein() * gains), attrapes: 0 };
    this.dernier = nom;
    partie.emettre('evenement', this.actif);
  }

  /** Un billet attrapé. Renvoie ce qu'il vaut. */
  attraper() {
    if (this.actif?.nom !== 'pluie') return 0;
    const billet = Math.max(1, Math.round(this.actif.valeur / E.pluie.billets));
    this.actif.attrapes += 1;
    this.partie.encaisser(billet);
    this.partie.compter('billet');
    if (this.actif.attrapes >= E.pluie.billets) this.finir();
    return billet;
  }

  /** On ouvre la caisse tombée du ciel : de l'argent, un neurone, ou une carte graphique qu'on garde en main. */
  ouvrir() {
    const { partie } = this;
    if (this.actif?.nom !== 'largage' || partie.main) return null;
    const { valeur } = this.actif;
    partie.compter('largage');
    const tirage = this.hasard();
    let contenu = { euros: arrondir(valeur) };
    if (tirage < E.largage.neurone) contenu = { neurones: 1 };
    else if (tirage < E.largage.neurone + E.largage.carte) contenu = { carte: this.#carte() };
    if (contenu.euros) partie.encaisser(contenu.euros);
    if (contenu.neurones) partie.cerveau.gagner(contenu.neurones);
    if (contenu.carte !== undefined) partie.recevoir({ type: 'carteGraphique', niveau: contenu.carte, qte: 1 });
    this.finir(contenu);
    return contenu;
  }

  /** Une carte de jeu nettement au-dessus de la meilleure du joueur : entre deux modèles voisins, on ne verrait pas la différence. */
  #carte() {
    const cartes = catalogue('carteGraphique').filter((m) => !m.pro);
    const tf = Math.max(cartes[0].tf, ...this.partie.machines('appart').flatMap((m) => m.gpu.map((n) => infos('carteGraphique', n).tf)));
    return (cartes.find((m) => m.tf >= tf * E.largage.mieux) ?? cartes.at(-1)).niveau;
  }

  finir(contenu = null) {
    const { actif } = this;
    if (!actif) return;
    this.actif = null;
    this.prochain = E.delaiMin + this.hasard() * (E.delaiMax - E.delaiMin);
    this.partie.emettre('evenement-fini', { ...actif, contenu });
  }
}
