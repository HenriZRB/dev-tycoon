import { BoxGeometry, Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from '../../lib/three.js';
import { EN_L_AIR } from '../../textes-pouvoirs.js';

/**
 * Zéro kilo : une onde part des pieds, et tout ce qu'elle touche oublie son poids. Voitures, robots, feuilles et gobelets montent
 * et dérivent ; le joueur fait des bonds de géant. Puis tout se repose à sa place, sans une rayure.
 */

const BRICOLES = 26;
const LILAS = '#a689ff';
const TONS = ['#e8604c', '#f4e9cf', '#7fae5e', '#c99a52', '#8fb7d9', '#fbf3e2', '#93bd6c'];
const { PI, random, sin, cos, min, max } = Math;
const [m, q, e, p, k] = [new Matrix4(), new Quaternion(), new Euler(), new Vector3(), new Vector3()];

export class Zero {
  constructor(j) {
    this.j = j;
    this.reste = 0;
    this.t = 0;
    this.part = 0;
    this.centre = new Vector3();
    /** Les robots en l'air, et la hauteur de chacun. */
    this.robots = new Map();
    // Ce qui traînait par terre : feuilles, gobelets, tickets. Rien qui soit au joueur.
    this.bricoles = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.8 }), BRICOLES);
    this.bricoles.instanceMatrix.setUsage(DynamicDrawUsage);
    Object.assign(this.bricoles, { frustumCulled: false, visible: false, castShadow: false });
    const teinte = new Color();
    for (let i = 0; i < BRICOLES; i += 1) this.bricoles.setColorAt(i, teinte.set(TONS[i % TONS.length]));
    j.scene.add(this.bricoles);
    this.places = Array.from({ length: BRICOLES }, () => ({ x: 0, z: 0, sol: 0, haut: 0, grain: 0 }));
  }

  /** Ce qui reste de l'effet, de 1 à 0. */
  get pleine() {
    return this.reste > 0 ? this.reste / this.j.regles.reglage('zero', 'duree') : null;
  }

  /** Ce que pèse le joueur : 1 d'habitude. */
  get poids() {
    return 1 - 0.8 * this.part;
  }

  appuyer() {
    const { j } = this;
    if (!j.regles.lancer('zero')) return;
    const { position } = j.joueur;
    const rayon = j.regles.reglage('zero', 'rayon');
    this.centre.copy(position);
    this.reste = j.regles.reglage('zero', 'duree');
    this.t = 0;
    j.sons.jouer('legers');
    j.mains.gester('leve', 0.7);
    j.effets.plat('anneau', position, 0.6, rayon, 0.9, { teinte: LILAS, force: 0.95 });
    j.effets.plat('halo', position, 0.6, rayon * 1.05, 1.1, { teinte: LILAS, force: 0.45 });
    j.pigeons.effrayer(position, rayon);
    for (const c of j.cibles()) {
      const loin = Math.hypot(c.x - position.x, c.z - position.z);
      if (loin > rayon || Math.abs(c.y - position.y) > 5) continue;
      if (c.genre === 'voiture') {
        // Le fourgon du livreur reste au sol : son livreur doit le retrouver.
        if (c.c?.course) continue;
        const s = j.flottaison.prendre(c, { haut: 1.1 + random() * 1.7, retard: loin * 0.05 });
        if (s && c.voiture.conduite && !this.parle) this.parle = c.voiture;
      } else this.robots.set(c.id, 1.0 + random() * 0.7);
    }
    for (const id of this.robots.keys()) j.robots3d.projeter(id, p.set(random() - 0.5, 0, random() - 0.5).normalize(), { force: 0.35, haut: 1.5, vrille: 0.5, cris: EN_L_AIR.robots });
    if (this.parle) j.dire(this.parle, EN_L_AIR.conducteur[Math.floor(random() * EN_L_AIR.conducteur.length)], 3.2);
    else j.etonner(position, EN_L_AIR, 1);
    this.parle = null;
    for (const b of this.places) {
      const [a, r] = [random() * 2 * PI, 1.5 + Math.sqrt(random()) * min(9, rayon - 2)];
      const [x, z] = [position.x + sin(a) * r, position.z + cos(a) * r];
      Object.assign(b, { x, z, sol: (j.collisions.sol(x, z, position.y + 0.5) ?? position.y) + 0.02, haut: 0.7 + random() * 2.6, grain: random() * 9, retard: r * 0.06 });
    }
    this.bricoles.visible = true;
  }

  lacher() {}

  annuler() {}

  arreter() {
    this.reste = min(this.reste, 0.01);
  }

  avancer(dt) {
    const { j } = this;
    if (this.reste > 0) {
      this.t += dt;
      this.reste -= dt;
      for (const [id, haut] of this.robots) j.robots3d.flotter(id, haut);
      if (this.reste <= 0) {
        j.sons.jouer('relancer');
        j.flottaison.rendreTout();
        for (const id of this.robots.keys()) j.robots3d.flotter(id, null);
        this.robots.clear();
        this.fin = 0;
      }
    } else if (this.bricoles.visible) this.fin += dt;
    this.part += ((this.reste > 0 ? 1 : 0) - this.part) * (1 - Math.exp(-dt * 5));
    j.joueur.poids = this.part < 0.02 ? 1 : this.poids;
    if (this.bricoles.visible) this.#deriver();
  }

  /** Les bricoles montent, tournent, puis retombent et s'effacent. */
  #deriver() {
    const chute = this.reste > 0 ? 0 : this.fin;
    this.places.forEach((b, i) => {
      const t = max(0, this.t - b.retard);
      const monte = 1 - Math.exp(-t * 1.4);
      const y = max(b.sol, b.sol + b.haut * monte + 0.12 * sin(t * 0.9 + b.grain) * monte - 5.5 * chute * chute);
      const taille = 0.07 * min(1, t * 6) * max(0, 1 - max(0, chute - 1) * 2);
      const tourne = this.reste > 0 ? t : this.t;
      p.set(b.x + 0.25 * sin(t * 0.4 + b.grain), y, b.z + 0.25 * cos(t * 0.33 + b.grain));
      q.setFromEuler(e.set(tourne * 0.9 + b.grain, tourne * 0.6, b.grain * 2 + tourne * 0.4));
      // Une feuille est plate, un gobelet non.
      k.set(taille * (i % 3 ? 1.5 : 0.9), taille * (i % 3 ? 0.08 : 1.2), taille);
      this.bricoles.setMatrixAt(i, m.compose(p, q, k));
    });
    this.bricoles.instanceMatrix.needsUpdate = true;
    if (chute > 1.5) this.bricoles.visible = false;
  }
}
