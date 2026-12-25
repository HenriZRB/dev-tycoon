import { meteo } from '../../logique/meteo.js';
import { cestNoel } from '../../saison.js';
import { AMBIANCE } from '../matieres.js';
import { Averse } from './averse.js';
import { Toits } from './toits.js';

/** Le temps qu'il fait, à l'écran et à l'oreille : ciel bouché, pluie ou neige, sol mouillé ou blanc, orage. */

const CALME = { couvert: 0, pluie: 0, neige: 0, orage: 0, mouille: 0, tapis: 0 };
/** Tous les combien, en secondes, un éclair peut tomber. */
const ECLAIRS = [9, 26];

export class Meteo {
  constructor({ rendu, scene, ciel, sons }) {
    Object.assign(this, { ciel, sons });
    this.toits = new Toits(rendu);
    this.averse = new Averse(scene, this.toits);
    this.ici = CALME;
    /** Un temps imposé, pour les essais. */
    this.impose = null;
    this.prochain = 5;
    this.eclair = 0;
    this.tonnerres = [];
  }

  /** Le décor où l'on se trouve maintenant, vu d'en haut. */
  cadrer(objets, cadre) {
    this.toits.relever(objets, cadre);
  }

  /** À régler avant le ciel. ailleurs : ce lieu a son propre temps, sans pluie ni neige. */
  regler(heure, ailleurs) {
    const date = new Date();
    this.ici = this.impose ?? (ailleurs ? CALME : meteo(heure, date.getMonth(), cestNoel(date)));
    const { couvert, pluie, neige, mouille, tapis } = this.ici;
    AMBIANCE.uMouille.value = mouille;
    AMBIANCE.uNeige.value = tapis;
    this.ciel.temps = { couvert, voile: Math.max(pluie, neige * 0.8), eclair: this.eclair };
  }

  /** dehors : 1 dans la rue, 0 au fond d'une pièce. dessiner : faux quand le laptop couvre tout. */
  avancer(dt, oeil, { dehors, dessiner, nuit }) {
    const { pluie, neige, orage } = this.ici;
    this.averse.avancer(dt, oeil, { neige: neige > 0, force: dessiner ? Math.max(pluie, neige) : 0, clarte: 1 - nuit });
    this.sons.averse(pluie, dehors);
    this.#gronder(dt, orage, dehors);
  }

  /** L'éclair d'abord, le tonnerre une à trois secondes après. */
  #gronder(dt, orage, dehors) {
    this.eclair = Math.max(0, this.eclair - dt * (this.eclair > 0.6 ? 9 : 3));
    this.tonnerres = this.tonnerres.map((t) => t - dt).filter((t) => {
      if (t <= 0) this.sons.tonnerre(dehors);
      return t > 0;
    });
    if (orage < 0.9) return;
    this.prochain -= dt;
    if (this.prochain > 0) return;
    this.prochain = ECLAIRS[0] + Math.random() * (ECLAIRS[1] - ECLAIRS[0]);
    this.eclair = 1;
    this.tonnerres.push(0.9 + Math.random() * 2.2);
  }
}
