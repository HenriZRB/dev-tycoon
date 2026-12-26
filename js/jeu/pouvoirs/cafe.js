import { tasse } from '../../monde/pouvoirs/bocaux.js';

/**
 * Triple café : une gorgée, et c'est la rue qui ralentit. On file entre les voitures endormies, jusqu'à ce que l'effet retombe.
 * Les robots gardent leur allure : eux aussi, ils y ont goûté.
 */

/** Le geste : la tasse monte, on boit, la main redescend. En secondes. */
const [PORTER, BOIRE, FINIR] = [0.2, 0.38, 0.6];

export class Cafe {
  constructor(j) {
    this.j = j;
    /** Secondes d'effet qui restent, et de 0 à 1, à quel point il se sent. */
    this.reste = 0;
    this.part = 0;
    this.geste = null;
    this.battement = 0;
    this.tasse = j.mains.porter(tasse());
  }

  /** Ce qui reste de l'effet, de 1 à 0 : le bouton se vide avec. */
  get pleine() {
    return this.reste > 0 ? this.reste / this.j.regles.reglage('cafe', 'duree') : null;
  }

  /** À quelle allure va la rue. */
  get tempo() {
    return 1 - (1 - this.j.regles.reglage('cafe', 'ralenti')) * this.part;
  }

  /** Combien de fois plus vite on marche. */
  get elan() {
    return 1 + (this.j.regles.reglage('cafe', 'elan') - 1) * this.part;
  }

  appuyer() {
    if (!this.j.regles.lancer('cafe')) return;
    this.geste = 0;
    this.tasse.visible = true;
    this.j.mains.prendre('boit');
  }

  lacher() {}

  annuler() {}

  arreter() {
    this.reste = 0;
  }

  avancer(dt) {
    const { j } = this;
    if (this.geste !== null) {
      const avant = this.geste;
      this.geste += dt;
      const passe = (t) => avant < t && this.geste >= t;
      if (passe(PORTER)) j.sons.jouer('gorgee');
      if (passe(BOIRE)) {
        this.reste = j.regles.reglage('cafe', 'duree');
        j.sons.jouer('ralentir');
        j.secouer(0.2);
        j.mains.prendre(null);
      }
      if (passe(FINIR)) {
        this.geste = null;
        this.tasse.visible = false;
      }
    }
    if (this.reste > 0) {
      this.reste -= dt;
      this.battement -= dt;
      // Le cœur suit : on l'entend, et l'œil bat avec lui (voir cadrer, dans index.js).
      if (this.battement <= 0) {
        this.battement = 0.42;
        j.sons.jouer('coeur');
      }
      if (this.reste <= 0) j.sons.jouer('relancer');
    }
    this.part += ((this.reste > 0 ? 1 : 0) - this.part) * (1 - Math.exp(-dt * (this.reste > 0 ? 7 : 3)));
    if (this.part < 0.01 && this.reste <= 0) this.part = 0;
  }
}
