import { CONFIG } from '../config.js';

/** Le cerveau de l'IA : on y range ses neurones, branche par branche, et chaque niveau change une règle du jeu. */

const { branches, cout, versions } = CONFIG.cerveau;
export const BRANCHES = Object.keys(branches);

export class Cerveau {
  constructor(partie) {
    this.partie = partie;
    partie.sur('ia-amelioree', () => this.gagner(versions[partie.etat.ia.version] ?? 1));
    partie.sur('nouvelle-partie', () => this.#motiver());
    this.#motiver();
  }

  /** Une de ses branches règle l'entrain des robots. */
  #motiver() {
    this.partie.robots.entrain = 1 + this.effet('entrain');
  }

  niveau(id) {
    return this.partie.etat.cerveau[id];
  }

  /** Ce que vaut une branche en ce moment, 0 si elle est vide. */
  effet(id) {
    return branches[id].effets[this.niveau(id) - 1] ?? 0;
  }

  /** Neurones pour le niveau suivant, ou null quand la branche est pleine. */
  prix(id) {
    return cout[this.niveau(id)] ?? null;
  }

  gagner(n) {
    if (n <= 0) return;
    this.partie.etat.neurones += n;
    this.partie.emettre('neurones', { n });
  }

  placer(id) {
    const { etat } = this.partie;
    const prix = this.prix(id);
    if (prix === null || etat.neurones < prix) return false;
    etat.neurones -= prix;
    etat.cerveau[id] += 1;
    this.#motiver();
    this.partie.emettre('cerveau', { id, niveau: etat.cerveau[id] });
    return true;
  }
}
