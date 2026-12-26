import { Mesh, SphereGeometry, Vector3 } from '../../lib/three.js';
import { matiereSavon } from '../../monde/pouvoirs/savon.js';

/**
 * Grosse bulle : on souffle, une bulle de savon se referme autour du joueur. Les voitures ne freinent plus, elles passent par-dessus ;
 * les robots rebondissent dessus, et le joueur rebondit dedans. À la fin, elle éclate.
 */

/** Le milieu de la bulle, au-dessus des pieds. */
const MILIEU = 0.95;
const GONFLER = 0.45;
const [d, p] = [new Vector3(), new Vector3()];

export class Bulle {
  constructor(j) {
    this.j = j;
    this.reste = 0;
    this.t = 0;
    this.choc = 0;
    this.maille = new Mesh(new SphereGeometry(1, 40, 28), matiereSavon(1, true));
    Object.assign(this.maille, { visible: false, frustumCulled: false, renderOrder: 5 });
    j.scene.add(this.maille);
    /** Les robots qui viennent d'y rebondir, et quand. */
    this.repousses = new Map();
    this.rond = null;
  }

  get pleine() {
    return this.reste > 0 ? this.reste / this.j.regles.reglage('bulle', 'duree') : null;
  }

  get rayon() {
    return this.j.regles.reglage('bulle', 'rayon');
  }

  appuyer() {
    const { j } = this;
    if (!j.regles.lancer('bulle')) return;
    const neuve = this.reste <= 0;
    this.reste = j.regles.reglage('bulle', 'duree');
    j.sons.jouer('bulle');
    if (!neuve) return;
    this.t = 0;
    this.maille.visible = true;
    this.rond = j.effets.tenir('anneau', '#dff7ff');
  }

  lacher() {}

  annuler() {}

  arreter() {
    if (this.reste > 0) this.#eclater(false);
  }

  #eclater(bruit = true) {
    const { j } = this;
    const { position } = j.joueur;
    this.reste = 0;
    this.maille.visible = false;
    j.effets.lacher(this.rond);
    this.rond = null;
    Object.assign(j.joueur, { bulle: 0, rebond: 0 });
    if (!bruit) return;
    j.sons.jouer('eclate');
    j.effets.plat('anneau', position, this.rayon * 0.9, this.rayon * 1.5, 0.3, { teinte: '#dff7ff', force: 0.8 });
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      p.set(position.x + Math.sin(a) * this.rayon * 0.9, position.y + 0.4 + (i % 4) * 0.55, position.z + Math.cos(a) * this.rayon * 0.9);
      j.effets.bouffee(p, { taille: 0.16, vie: 0.5, vx: Math.sin(a) * 2.2, vy: 1.2, vz: Math.cos(a) * 2.2, teinte: '#eafcff' });
    }
  }

  avancer(dt) {
    if (this.reste <= 0) return;
    const { j } = this;
    const { joueur } = j;
    this.t += dt;
    this.reste -= dt;
    if (this.reste <= 0) {
      this.#eclater();
      return;
    }
    // Elle se gonfle en dépassant un peu, et tremble avant d'éclater.
    const ouvre = Math.min(1, this.t / GONFLER);
    const fin = Math.max(0, 1 - this.reste / 1.4);
    const taille = this.rayon * (1 - (1 - ouvre) ** 3 * (1 + 2.2 * ouvre)) * (1 + 0.012 * fin * Math.sin(this.t * 46));
    if (joueur.aRebondi) {
      this.choc = Math.min(1, joueur.aRebondi / 9);
      j.sons.jouer('boing', 0.4 + 0.6 * this.choc);
      joueur.aRebondi = 0;
    }
    this.choc *= Math.exp(-dt * 3.4);
    // Un choc l'aplatit, puis l'étire.
    const mou = 1 - 0.2 * this.choc * Math.cos(this.t * 17);
    this.maille.position.set(joueur.position.x, joueur.position.y + MILIEU, joueur.position.z);
    this.maille.scale.set(taille / Math.sqrt(mou), taille * mou, taille / Math.sqrt(mou));
    this.maille.material.userData.savon.uForce.value = ouvre * (1 - 0.5 * fin * (0.5 + 0.5 * Math.sin(this.t * 30)));
    Object.assign(joueur, { bulle: taille, rebond: 0.74 });
    Object.assign(this.rond, { x: joueur.position.x, y: joueur.position.y + 0.02, z: joueur.position.z, a: Math.sqrt(Math.max(0.01, taille * taille - MILIEU * MILIEU)), force: joueur.auSol ? 0.5 : 0 });
    this.#repousser(taille);
  }

  /** Un robot la touche : boing. */
  #repousser(taille) {
    const { j } = this;
    const { position } = j.joueur;
    for (const c of j.cibles()) {
      if (c.genre !== 'robot') continue;
      d.set(c.x - position.x, 0, c.z - position.z);
      const loin = d.length();
      if (loin > taille + 0.25 || Math.abs(c.y - position.y) > 2.6 || (this.repousses.get(c.id) ?? -9) > this.t - 0.6) continue;
      this.repousses.set(c.id, this.t);
      j.robots3d.projeter(c.id, d.divideScalar(Math.max(0.1, loin)), { force: 3.6, haut: 3.2, vrille: 2 });
      j.sons.jouer('boing', 0.8);
      this.choc = Math.max(this.choc, 0.7);
    }
  }
}
