import { Vector3 } from '../../lib/three.js';
import { ZAP } from '../../monde/pouvoirs/effets.js';
import { Fil, Pelote } from '../../monde/pouvoirs/pelote.js';
import { FOURGON_SOLIDE } from '../../textes-pouvoirs.js';
import { lancerRayon } from '../../monde/pouvoirs/rayon.js';

/**
 * Gros zap : on garde appuyé, une pelote de foudre s'enroule dans la paume ; on lâche, elle file. Elle vise un peu toute seule :
 * au pouce, on n'est jamais au degré près.
 */

const BALLES = 2;
const [VITESSE, PORTEE] = [31, 70];
/** Ce qu'on lui pardonne, en radians, pour attraper une cible. */
const AIDE = 0.13;
/** Rayon de la pelote dans la main : à peine lancée, puis pleine. */
const [PETITE, GROSSE] = [0.022, 0.066];

const [d, p, e] = [new Vector3(), new Vector3(), new Vector3()];
const touche = { t: 0, axe: null, boite: null };

export class Zap {
  /** j : ce que partagent les pouvoirs (voir index.js). */
  constructor(j) {
    this.j = j;
    this.charge = null;
    this.dansMain = new Pelote(j.camera, 1);
    this.balles = Array.from({ length: BALLES }, () => ({ pelote: new Pelote(j.scene), fil: new Fil(j.scene), etat: null, t: 0, p: new Vector3(), v: new Vector3(), depart: new Vector3(), cible: null, force: 1 }));
    this.repere = null;
  }

  /** De 0 à 1 pendant qu'on garde le bouton, null sinon. */
  get pleine() {
    return this.charge === null ? null : Math.min(1, this.charge / this.j.regles.reglage('zap', 'charge'));
  }

  appuyer() {
    this.charge = 0;
    this.j.mains.prendre('creux');
  }

  annuler() {
    this.charge = null;
    this.dansMain.visible = false;
    this.j.mains.prendre(null);
    this.j.sons.charger(null);
    this.j.effets.lacher(this.repere);
    this.repere = null;
  }

  lacher() {
    if (this.charge === null) return;
    const force = 0.45 + 0.55 * this.pleine;
    const cible = this.j.viser(PORTEE, AIDE);
    const { j } = this;
    this.annuler();
    if (!j.regles.lancer('zap')) return;
    const balle = this.balles.find((b) => !b.etat) ?? this.balles[0];
    j.mains.gester('pousse');
    j.camera.updateMatrixWorld();
    j.camera.localToWorld(balle.p.set(0.04, -0.13, -0.7));
    balle.depart.copy(balle.p);
    balle.v.copy(j.joueur.regard(d)).multiplyScalar(VITESSE);
    // Elle part en cloche, puis elle rejoint sa cible.
    if (cible) balle.v.y += 2.4;
    Object.assign(balle, { etat: 'file', t: 0, cible, force });
    j.sons.jouer('zap');
    j.secouer(0.16);
  }

  avancer(dt) {
    const { j } = this;
    const { pleine } = this;
    if (pleine !== null) {
      this.charge += dt;
      const force = this.pleine;
      j.sons.charger(force);
      this.dansMain.visible = true;
      const rayon = PETITE + (GROSSE - PETITE) * force ** 0.8;
      j.mains.paume(this.dansMain.groupe.position).y += rayon * 0.9;
      this.dansMain.avancer(dt, j.camera, { rayon: rayon * (1 + 0.03 * Math.sin(this.charge * 31) * force), vif: 0.35 + 0.65 * force, tourne: 0.5 + 1.6 * force });
      // Un cercle pointillé sous ce qu'elle va toucher
      const cible = this.j.viser(PORTEE, AIDE);
      this.repere ??= j.effets.tenir('viseur');
      this.repere.force += ((cible ? 0.85 : 0) - this.repere.force) * Math.min(1, dt * 14);
      if (cible) Object.assign(this.repere, { x: cible.x, y: (cible.sol ?? cible.y - 0.75) + 0.05, z: cible.z, a: cible.rayon * 1.35, angle: this.charge * 0.7 });
    }
    for (const b of this.balles) if (b.etat) this.#filer(b, dt);
  }

  #filer(b, dt) {
    const { j } = this;
    b.t += dt;
    if (b.etat === 'fil') {
      // Le fil reste un instant dans l'air.
      if (b.t > 0.22) {
        b.fil.visible = false;
        b.etat = null;
      }
      return;
    }
    const { cible } = b;
    if (cible?.genre === 'voiture' && (!cible.voiture.visible || cible.voiture.libre)) b.cible = null;
    if (b.cible) {
      j.situer(b.cible, p);
      d.copy(p).sub(b.p);
      const loin = d.length();
      if (loin < 0.7 + VITESSE * dt) {
        b.p.copy(p);
        this.#toucher(b);
        return;
      }
      b.v.lerp(d.multiplyScalar(VITESSE / loin), 1 - Math.exp(-dt * (5 + b.t * 16)));
    }
    const pas = b.v.length() * dt;
    d.copy(b.v).normalize();
    lancerRayon(j.collisions, b.p, d, pas + 0.25, touche);
    if (touche.axe) {
      b.p.addScaledVector(d, Math.max(0, touche.t - 0.1));
      // Sa carrosserie, ou un mur sur le chemin ?
      if (!touche.boite.touche && !b.cible?.garee?.boites.includes(touche.boite)) b.cible = null;
      this.#toucher(b);
      return;
    }
    b.p.addScaledVector(b.v, dt);
    if (b.t > 2.1) {
      b.cible = null;
      this.#toucher(b);
      return;
    }
    const rayon = 0.24 + 0.2 * b.force;
    b.pelote.visible = true;
    b.pelote.groupe.position.copy(b.p);
    // Elle se déroule en volant.
    b.pelote.avancer(dt, j.camera, { rayon: rayon * Math.min(1, 0.4 + b.t * 5), vif: 1, tourne: 2.6 });
    const lache = Math.min(1, b.t * 2);
    b.fil.tracer((t, s) => {
      s.lerpVectors(b.depart, b.p, t);
      const mou = Math.sin(t * Math.PI) * (0.25 + 0.5 * lache);
      s.y += -mou * 0.4 + Math.sin(t * 19 + b.t * 40) * 0.1 * mou;
      s.x += Math.cos(t * 15 - b.t * 31) * 0.1 * mou;
      return s;
    }, j.camera, 0.028);
  }

  #toucher(b) {
    const { j } = this;
    b.pelote.visible = false;
    Object.assign(b, { etat: 'fil', t: 0 });
    const rayon = j.regles.reglage('zap', 'souffle') * b.force;
    const { cible } = b;
    d.copy(b.v).setY(0).normalize();
    if (cible?.genre === 'voiture') {
      const pris = j.carambolage.ficeler(cible, { dir: d, rayon });
      if (pris === true) return;
      if (pris === 'solide') {
        // Le fourgon a tenu : une étoile, et le livreur le fait savoir.
        j.effets.etoile(b.p, 1.6);
        j.sons.jouer('bam');
        j.dire(cible.voiture, FOURGON_SOLIDE[Math.floor(Math.random() * FOURGON_SOLIDE.length)], 2.6);
        return;
      }
    }
    if (cible?.genre === 'robot') {
      e.copy(b.p);
      j.effets.etoile(e, 1.5);
      j.effets.plat('halo', e, 0.8, 2, 0.3, { teinte: ZAP.citron, force: 0.6 });
      j.sons.jouer('bam');
      j.figer(0.05);
      j.robots3d.projeter(cible.id, d, { force: 4.6, haut: 4.4, vrille: 5 });
      return;
    }
    j.effets.explosion(b.p, rayon * 0.62, { bouffees: 9 });
    j.boum(b.p, rayon * 0.62, null);
  }
}
