import { CONFIG } from '../config.js';
import { nouvelEtat } from './etat.js';
import * as eco from './economie.js';

/**
 * Une partie : l'état, le temps qui passe et les actions du joueur.
 * Aucune référence à l'affichage : l'interface et les tests s'abonnent aux signaux.
 */
export class Partie {
  #abonnes = new Map();

  constructor({ etat = nouvelEtat() } = {}) {
    this.etat = etat;
  }

  /* Signaux */

  sur(signal, fonction) {
    if (!this.#abonnes.has(signal)) this.#abonnes.set(signal, new Set());
    this.#abonnes.get(signal).add(fonction);
    return () => this.#abonnes.get(signal).delete(fonction);
  }

  emettre(signal, detail = {}) {
    this.#abonnes.get(signal)?.forEach((fonction) => fonction(detail));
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
    etat.temps += dt;
    this.#gagner(eco.revenuPassif(etat) * dt);
    this.#produire(eco.lignesAuto(etat) * dt);

    const { cafe } = etat;
    cafe.recharge = Math.max(0, cafe.recharge - dt);
    if (cafe.effet > 0) {
      cafe.effet = Math.max(0, cafe.effet - dt);
      if (cafe.effet === 0) this.emettre('cafe-fini');
    }
  }

  /* Argent et code */

  #gagner(montant) {
    this.etat.argent += montant;
    this.etat.stats.gagne += montant;
  }

  #payer(prix) {
    if (this.etat.argent < prix) return false;
    this.etat.argent -= prix;
    return true;
  }

  /** Verse des lignes dans le projet en cours. Renvoie les lignes réellement utiles. */
  #produire(lignes) {
    const { etat } = this;
    const projet = eco.projetCourant(etat);
    if (!projet || lignes <= 0) return 0;
    const utiles = Math.min(lignes, projet.lignes - etat.lignesProjet);
    if (utiles <= 0) return 0;
    etat.lignesProjet += utiles;
    etat.stats.lignes += utiles;
    if (eco.projetPret(etat)) {
      etat.lignesProjet = projet.lignes;
      this.emettre('projet-pret', { projet });
    }
    return utiles;
  }

  /* Actions du joueur */

  coder() {
    const { etat } = this;
    etat.stats.clics += 1;
    const lignes = this.#produire(eco.lignesParClic(etat));
    const resultat = { lignes, raison: lignes > 0 ? null : this.#raisonSansCode() };
    this.emettre('clic', resultat);
    return resultat;
  }

  #raisonSansCode() {
    return eco.projetCourant(this.etat) ? 'plein' : 'rien';
  }

  publier() {
    const { etat } = this;
    if (!eco.projetPret(etat)) return false;
    const projet = eco.projetCourant(etat);
    this.#gagner(projet.prime);
    etat.publies += 1;
    etat.lignesProjet = 0;
    this.emettre('publication', { projet });
    return true;
  }

  /** Achète le niveau suivant de « ram », « cpu », « chaise », « ecran » ou « codeur ». */
  acheter(article) {
    if (article === 'cafe') return this.#acheterCafe();
    const { etat } = this;
    const prix = eco.prixSuivant(etat, article);
    if (prix === null) return false;
    if (!this.#payer(prix)) {
      this.emettre('refus', { raison: 'argent', article, prix });
      return false;
    }
    etat.materiel[article] += 1;
    this.emettre('achat', { article, niveau: etat.materiel[article], prix });
    return true;
  }

  #acheterCafe() {
    const { etat } = this;
    if (etat.cafe.recharge > 0) return false;
    const prix = eco.prixCafe(etat);
    if (!this.#payer(prix)) {
      this.emettre('refus', { raison: 'argent', article: 'cafe', prix });
      return false;
    }
    const { duree, recharge } = CONFIG.boutique.cafe;
    etat.cafe = { effet: duree, recharge };
    etat.stats.cafes += 1;
    this.emettre('achat', { article: 'cafe', niveau: 0, prix });
    return true;
  }

  recommencer() {
    this.etat = nouvelEtat();
    this.emettre('nouvelle-partie');
  }
}
