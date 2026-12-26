/** Le joueur prend une claque : la tête part de côté et revient. À la troisième, il se retrouve par terre un instant, puis se relève. */

/** Secondes : on tombe, on compte les étoiles, on se relève. */
const [TOMBER, RESTER, RELEVER] = [0.34, 1.35, 0.75];
const lisse = (t) => t * t * (3 - 2 * t);

export class Etourdi {
  constructor() {
    this.t = Infinity;
    this.sens = 1;
    this.tete = 0;
  }

  /** Par terre : ni marcher, ni frapper. */
  get actif() {
    return this.t < TOMBER + RESTER + RELEVER;
  }

  encaisser(tombe) {
    this.sens = Math.random() < 0.5 ? 1 : -1;
    this.tete = 1;
    if (tombe) this.t = 0;
  }

  avancer(dt) {
    this.t += dt;
    this.tete *= Math.exp(-dt * 6.5);
  }

  /** Penche la caméra. sol : la hauteur sous les pieds du joueur. */
  cadrer(camera, sol) {
    if (this.tete > 0.005) {
      camera.rotation.z += 0.42 * this.sens * this.tete;
      camera.rotation.y += 0.3 * this.sens * this.tete;
    }
    if (!this.actif) return;
    const { t } = this;
    // Il tombe en accélérant, rebondit un peu, et se relève sans se presser.
    const chute = Math.min(1, t / TOMBER) ** 2;
    const rebond = t > TOMBER ? 0.07 * Math.abs(Math.sin(Math.min(1, (t - TOMBER) / 0.32) * Math.PI)) : 0;
    const k = t < TOMBER + RESTER ? chute - rebond : 1 - lisse((t - TOMBER - RESTER) / RELEVER);
    camera.position.y += (sol + 0.24 - camera.position.y) * k;
    camera.rotation.z += 1.25 * this.sens * k;
    camera.rotation.x += (0.3 - camera.rotation.x) * k * 0.7;
  }
}
