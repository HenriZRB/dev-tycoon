import { MathUtils, Vector3 } from '../../lib/three.js';
import { QUARTIERS, quartierDe } from '../../monde/plan.js';
import { AU_DECOLLAGE } from '../../textes-pouvoirs.js';

/**
 * Poids plume : on appuie, on décolle ; on va où l'on regarde, « Sauter » fait monter ; on appuie encore, on se pose.
 * Quand l'énergie manque, on redescend tout doucement, comme une plume. Partout où l'on se pose, on peut marcher.
 */

/** Jusqu'où l'on monte, sauf sous un dôme. Sur les côtés, chaque quartier a son ciel (voir plan.js) : au-delà, le vent repousse. */
const PLAFOND = 36;
const MARGE = 6;
const [regard, voulue, point] = [new Vector3(), new Vector3(), new Vector3()];

export class Vol {
  constructor(jeu) {
    this.jeu = jeu;
    /** 'sol', 'monte', 'vole' ou 'descend'. */
    this.etat = 'sol';
    this.temps = 0;
    this.contact = 0;
    this.metres = 0;
    /** De combien on penche dans le virage. */
    this.roulis = 0;
    this.cap = 0;
    /** [x de, x à, z de, z à] */
    this.ciel = QUARTIERS.centre.ciel;
    this.plafond = PLAFOND;
    this.avant = new Vector3();
    /** Le joueur insiste contre le bord du ciel. */
    this.pousse = false;
  }

  get enCours() {
    return this.etat !== 'sol';
  }

  appuyer() {
    if (this.etat === 'sol' || this.etat === 'descend') this.#decoller();
    else this.descendre();
  }

  lacher() {}

  annuler() {}

  #decoller() {
    const { jeu } = this;
    const { joueur, regles } = jeu;
    if (regles.empeche('plume')) {
      jeu.sons.jouer('vide');
      return;
    }
    const { position: p } = joueur;
    const auSol = this.etat === 'sol' && joueur.auSol;
    Object.assign(this, { etat: 'monte', temps: 0, contact: 0, cap: joueur.cap });
    this.avant.copy(p);
    const quartier = QUARTIERS[quartierDe(p)];
    this.ciel = quartier.ciel;
    this.plafond = quartier.plafond ?? PLAFOND;
    jeu.sons.jouer('envol');
    if (!auSol) return;
    joueur.vitesse.y = 7.5;
    point.copy(p).setY(p.y + 0.03);
    jeu.effets.poussiere(point, 9, 1.5);
    jeu.effets.plat('anneau', point, 0.4, 2.6, 0.5, { force: 0.55 });
    jeu.pigeons.effrayer(point, 12);
    jeu.etonner(point, AU_DECOLLAGE, 1);
  }

  /** On redescend sous soi, de plus en plus doucement près du sol. */
  descendre() {
    if (this.enCours) this.etat = 'descend';
  }

  /** On est ailleurs, d'un coup : plus rien à finir. */
  arreter() {
    this.etat = 'sol';
  }

  #atterrir() {
    const { jeu } = this;
    this.etat = 'sol';
    jeu.joueur.auSol = true;
    jeu.regles.reposer('plume');
    jeu.sons.jouer('pose');
    point.copy(jeu.joueur.position).setY(jeu.joueur.position.y + 0.03);
    jeu.effets.poussiere(point, 5, 0.9);
  }

  /** Remplace la marche tant qu'on vole. commandes : null quand le joueur est ailleurs (menu, laptop) : on attend en l'air. */
  deplacer(dt, commandes) {
    if (!this.enCours) return false;
    const { joueur, regles, collisions } = this.jeu;
    const { position: p, vitesse } = joueur;
    // Un voyage ou un lit : on n'est plus là où l'on volait.
    if (p.distanceToSquared(this.avant) > 9) {
      this.arreter();
      return false;
    }
    this.temps += dt;
    const { avant = 0, cote = 0, monte = false, course = false } = commandes ?? {};
    const allure = regles.reglage('plume', 'vitesse') * (course ? 1.6 : 1);
    joueur.regard(regard);
    voulue.copy(regard).multiplyScalar(avant * allure);
    voulue.x -= Math.cos(joueur.cap) * cote * allure * 0.7;
    voulue.z += Math.sin(joueur.cap) * cote * allure * 0.7;
    if (monte) voulue.y += allure * 0.7;
    if (this.etat === 'monte') {
      voulue.y = Math.max(voulue.y, 4.2);
      if (this.temps > 0.5) this.etat = 'vole';
    } else if (this.etat === 'vole') voulue.y += 0.22 * Math.sin(this.temps * 2.1);
    else {
      const sol = collisions.sol(p.x, p.z, p.y, 0.24) ?? 0;
      voulue.multiplyScalar(0.55).setY(monte ? voulue.y * 0.3 : -Math.min(6.5, 1.1 + (p.y - sol) * 1.5));
    }
    this.#retenir(p, commandes);
    const pieds = joueur.voler(dt, voulue, this.etat === 'descend' ? 4 : 2.7);
    if (this.pousse) joueur.limite = 'Par là, le vent te ramène.';
    this.#mesurer(p.distanceTo(this.avant));
    this.avant.copy(p);
    // Frôler un toit ne pose pas : il faut le vouloir, ou y rester.
    this.contact = pieds ? this.contact + dt : 0;
    if (pieds && this.etat !== 'monte' && (this.etat === 'descend' || this.contact > 0.16)) this.#atterrir();
    else if (commandes && this.etat !== 'descend' && !regles.tenir('plume', dt, 0.35 + 0.65 * Math.min(1, vitesse.length() / allure))) this.descendre();
    return true;
  }

  /** Les mètres volés, comptés par dizaines. */
  #mesurer(metres) {
    this.metres += metres;
    if (this.metres < 10) return;
    this.metres -= 10;
    this.jeu.partie.compter('vol', 10);
  }

  /** Près du bord du ciel, on ralentit ; au-delà, on revient. */
  #retenir(p, commandes) {
    this.pousse = false;
    const pousse = Math.hypot(commandes?.avant ?? 0, commandes?.cote ?? 0) > 0.4;
    for (let i = 0; i < 4; i += 1) {
      const [axe, s] = [i < 2 ? 'x' : 'z', i % 2 ? 1 : -1];
      const reste = (this.ciel[i] - p[axe]) * s;
      if (reste > MARGE || voulue[axe] * s <= 0) continue;
      voulue[axe] *= MathUtils.clamp(reste / MARGE, 0, 1);
      if (reste < 0) voulue[axe] = reste * s * 1.5;
      if (reste < 1.5 && pousse) this.pousse = true;
    }
    if (voulue.y > 0) voulue.y *= MathUtils.clamp((this.plafond - p.y) / MARGE, 0, 1);
  }

  /** De 0 à 1 : à quel point on file. */
  get file() {
    return this.enCours ? Math.min(1, this.jeu.joueur.vitesse.length() / (this.jeu.regles.reglage('plume', 'vitesse') * 1.35)) : 0;
  }

  avancer(dt) {
    const { joueur, vite } = this.jeu;
    const { vitesse } = joueur;
    // Dans un virage, on penche ; de côté aussi.
    const tour = MathUtils.euclideanModulo(joueur.cap - this.cap + Math.PI, Math.PI * 2) - Math.PI;
    this.cap = joueur.cap;
    const derive = -Math.cos(joueur.cap) * vitesse.x + Math.sin(joueur.cap) * vitesse.z;
    const vise = this.enCours ? MathUtils.clamp((dt > 0 ? tour / dt : 0) * -0.22 * vite + derive * 0.03, -0.42, 0.42) : 0;
    this.roulis += (vise - this.roulis) * (1 - Math.exp(-dt * 5));
  }
}
