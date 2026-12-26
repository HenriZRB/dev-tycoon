import { Matrix4, Quaternion, Vector3 } from '../../lib/three.js';
import { OS, PIVOTS } from './corps.js';
import { PantinHabitant } from './pantin.js';

/**
 * Un habitant qui tombe, puis se relève. Tant que ça dure, ses os suivent le pantin et non ses attitudes ;
 * en se relevant, ils passent doucement de l'un aux autres.
 */

/** Secondes pour passer du sol à l'attitude suivante. */
const RELEVER = 0.62;
/** Il se relève quand il ne bouge presque plus depuis ce temps ; au plus tard au bout de TARD secondes. */
const [CALME, TARD] = [0.45, 5];

const versPivot = PIVOTS.map(([x, y, z]) => new Matrix4().makeTranslation(x, y, z));
const retour = PIVOTS.map(([x, y, z]) => new Matrix4().makeTranslation(-x, -y, -z));
const [p1, p2, e1, e2] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [q1, q2] = [new Quaternion(), new Quaternion()];
const m = new Matrix4();

export class Chute {
  constructor(personne, collisions) {
    Object.assign(this, { personne, collisions });
    this.pantin = new PantinHabitant(personne.taille);
    this.mondes = OS.map(() => new Matrix4());
    /** null (debout), 'tombe' ou 'releve'. */
    this.etat = null;
    this.t = 0;
    this.proches = [];
  }

  /** Il perd l'équilibre, dans la pose et à la vitesse du moment. */
  tomber(vitesse) {
    const { matrices } = this.personne;
    if (!matrices) return false;
    // Tombé en se relevant : le pantin reprend là où sont vraiment ses os.
    matrices.forEach((a, i) => this.mondes[i].multiplyMatrices(a, versPivot[i]));
    this.pantin.commencer(this.mondes, vitesse);
    Object.assign(this, { etat: 'tombe', t: 0 });
    return true;
  }

  /** Renvoie 'debout' à l'instant où il a fini de se relever. */
  avancer(dt) {
    if (!this.etat) return null;
    const { pantin, personne } = this;
    this.t += dt;
    if (this.etat === 'tombe') {
      const { x, y, z } = pantin.milieu;
      pantin.avancer(dt, this.collisions.relever(x - 1.4, x + 1.4, z - 1.4, z + 1.4, this.proches));
      const c = pantin.milieu;
      personne.x = c.x;
      personne.z = c.z;
      personne.y = this.collisions.sol(c.x, c.z, c.y + 0.35) ?? Math.min(personne.y, y);
      if (pantin.calme > CALME || this.t > TARD) {
        personne.cap = pantin.cap;
        pantin.lire(this.mondes);
        Object.assign(this, { etat: 'releve', t: 0 });
        return 'releve';
      }
      return null;
    }
    if (this.t < RELEVER) return null;
    this.etat = null;
    return 'debout';
  }

  arreter() {
    this.etat = null;
  }

  /** Remplace la place des os que donnent ses attitudes. */
  ecrire(matrices) {
    if (this.etat === 'tombe') {
      this.pantin.lire(this.mondes);
      matrices.forEach((a, i) => a.multiplyMatrices(this.mondes[i], retour[i]));
      return;
    }
    const t = Math.min(1, this.t / RELEVER);
    const k = t * t * (3 - 2 * t);
    matrices.forEach((a, i) => {
      this.mondes[i].decompose(p1, q1, e1);
      m.multiplyMatrices(a, versPivot[i]).decompose(p2, q2, e2);
      a.compose(p1.lerp(p2, k), q1.slerp(q2, k), e1.lerp(e2, k)).multiply(retour[i]);
    });
  }
}
