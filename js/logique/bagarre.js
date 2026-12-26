import { CONFIG } from '../config.js';

/**
 * La bagarre avec les passants, côté règles : les coups appris au dojo, et ce que rapporte une victoire.
 * Personne ne se fait mal : on tombe, on se relève, on boude un peu. Ce qui se passe dans la rue est dans monde/bagarre/.
 */

const { coups: COUPS, secondes, min } = CONFIG.bagarre;
/** Dans l'ordre où le dojo les présente. */
export const COUPS_DOJO = Object.keys(COUPS);

export class Bagarre {
  constructor(partie) {
    this.partie = partie;
  }

  /** Ce coup est-il appris ? */
  a(id) {
    return this.partie.etat.coups.includes(id);
  }

  /** Son prix, ou null s'il est déjà appris. */
  prix(id) {
    return this.a(id) ? null : COUPS[id].prix;
  }

  acheter(id) {
    const prix = this.prix(id);
    if (prix === null || !this.partie.payer(prix)) return false;
    this.partie.etat.coups.push(id);
    this.partie.emettre('coup-appris', { id, prix });
    return true;
  }

  /** Un bagarreur s'avoue vaincu : il donne ce qu'il a sur lui. */
  gagner() {
    const { partie } = this;
    const euros = Math.round(Math.max(min, partie.revenu() * secondes));
    partie.encaisser(euros);
    partie.compter('bagarre');
    partie.emettre('bagarre-gagnee', { euros });
    return euros;
  }
}
