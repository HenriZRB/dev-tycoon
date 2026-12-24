import { Box3, MathUtils } from '../../lib/three.js';
import { VIADUC } from './carte.js';
import { ESSIEUX, PAS, Rame3D } from './rame.js';
import { PORTAIL } from './viaduc-abords.js';

/**
 * Le métro aérien : une rame sort d'un immeuble, passe au-dessus de la rue et entre dans celui d'en face.
 * Elle revient ensuite dans l'autre sens. Entre deux passages, on ne compte que les secondes.
 */

/** Voie la plus proche de la rue, dessus du rail. */
const VOIE = { x: VIADUC.x0 + 1.6, y: VIADUC.y + 0.32 };
/** Secondes entre deux passages, au moins et au plus. */
const JOUR = [60, 100];
const NUIT = [150, 240];
/** Vitesse en sortant de l'immeuble (m/s), et ce qu'elle gagne à chaque seconde. */
const DEPART = 7;
const ELAN = 0.55;
/** Demi-longueur de la rame, et où se tient son milieu quand elle est cachée dans un immeuble. */
const DEMI = PAS * 2;
const CACHEE = VIADUC.long + DEMI;
/** Portée de son ombre autour du joueur. */
const PORTEE_OMBRE = 60;

export class Metro {
  constructor({ scene, sons }) {
    this.sons = sons;
    this.rame = new Rame3D(scene, VOIE);
    this.boite = new Box3();
    this.boite.min.set(VOIE.x - 1.3, VIADUC.y, 0);
    this.boite.max.set(VOIE.x + 1.3, VOIE.y + 3.6, 0);
    // La première passe vite : le temps de sortir de chez soi.
    this.attente = 35;
    this.sens = -1;
    /** Temps depuis la sortie de l'immeuble, null entre deux passages. */
    this.t = null;
    /** Milieu de la rame, et ce qu'on en voit. */
    this.z = -CACHEE;
    this.visible = false;
  }

  /**
   * champ : ce que voit la caméra. dehors : voit-on la rue d'ici ? position : le joueur.
   * ecoute : 0 à 1, ce qu'on entend de la rue là où il se trouve.
   */
  avancer(dt, { champ, dehors, position, nuit, ecoute }) {
    if (this.t === null) {
      this.attente -= dt;
      if (this.attente > 0) return;
      this.t = 0;
      this.sens = -this.sens;
      this.essieux = 0;
    }
    this.t += dt;
    const chemin = this.t * (DEPART + (this.t * ELAN) / 2);
    if (chemin >= CACHEE * 2) {
      this.t = null;
      const [min, max] = [0, 1].map((k) => MathUtils.lerp(JOUR[k], NUIT[k], nuit));
      this.attente = MathUtils.lerp(min, max, Math.random());
      this.visible = false;
      this.rame.montrer(false, false);
      this.sons.metro(0, 0);
      return;
    }
    this.z = this.sens * (chemin - CACHEE);
    this.#entendre(position, ecoute);

    const [z0, z1] = [Math.max(-VIADUC.long, this.z - DEMI), Math.min(VIADUC.long, this.z + DEMI)];
    this.boite.min.z = z0;
    this.boite.max.z = z1;
    this.visible = dehors && z1 > z0 && champ.intersectsBox(this.boite);
    const ombre = dehors && Math.abs(position.x - VOIE.x) < PORTEE_OMBRE;
    this.rame.montrer(this.visible, ombre);
    if (this.visible || ombre) this.rame.poser(this.z, this.sens);
  }

  /** Un grondement selon la distance, et le « ta-dam » des roues sur le joint au-dessus de l'arche. */
  #entendre(position, ecoute) {
    const { z, sens } = this;
    const loin = Math.hypot(position.x - VOIE.x, position.y - VOIE.y, Math.max(0, Math.abs(position.z - z) - DEMI));
    // Dans l'immeuble, on ne l'entend presque plus.
    const sortie = Math.max(0, Math.min(PORTAIL, z + DEMI) - Math.max(-PORTAIL, z - DEMI)) / (DEMI * 2);
    const volume = (ecoute * Math.sqrt(sortie)) / (1 + (loin / 18) ** 1.5);
    this.sons.metro(volume, 1 / (1 + (loin / 14) ** 2));
    let passes = 0;
    for (const e of ESSIEUX) if (sens * (z + e) > 0) passes += 1;
    if (passes > this.essieux) this.sons.joint(volume);
    this.essieux = passes;
  }
}
