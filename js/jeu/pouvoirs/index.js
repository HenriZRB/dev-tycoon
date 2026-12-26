import { Vector3 } from '../../lib/three.js';
import { CONFIG } from '../../config.js';
import { POUVOIRS } from '../../logique/pouvoirs.js';
import { Air } from '../../monde/pouvoirs/air.js';
import { Carambolage } from '../../monde/pouvoirs/carambolage.js';
import { Debris } from '../../monde/pouvoirs/debris.js';
import { Effets } from '../../monde/pouvoirs/effets.js';
import { Flottaison } from '../../monde/pouvoirs/flottaison.js';
import { Ejection } from '../../monde/pouvoirs/ejection.js';
import { DEVANT_LE_SPECTACLE, GESTES } from '../../textes-pouvoirs.js';
import { Bulle } from './bulle.js';
import { Cafe } from './cafe.js';
import { Clin } from './clin.js';
import { MainsPouvoir } from './mains.js';
import { Peche } from './peche.js';
import { Vol } from './vol.js';
import { Zero } from './zero.js';
import { Zap } from './zap.js';

/**
 * Les pouvoirs en action : un bouton qu'on appuie et qu'on lâche, et tout ce que ça change autour. Chaque pouvoir est dans son fichier ;
 * ici, ce qu'ils partagent : les effets, les cibles, la secousse de la caméra, le temps qui se fige un instant, et l'avis des passants.
 * Un pouvoir répond à : appuyer(), lacher(), annuler(), avancer(dt). S'il dit « enCours », un second appui l'arrête, même sans énergie.
 */

const [p, d] = [new Vector3(), new Vector3()];
const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

export class PouvoirsJeu {
  /** objets() : les colis et les pièces posés ; saisir(objet) : le prendre en main. */
  constructor({ scene, camera, partie, joueur, collisions, rue, gens, robots3d, pigeons, sons, dire, objets, saisir }) {
    Object.assign(this, { scene, camera, partie, joueur, collisions, rue, robots3d, pigeons, sons, dire, objets, saisir, regles: partie.pouvoirs });
    this.effets = new Effets(scene, (x, z, depuis) => collisions.sol(x, z, depuis));
    this.debris = new Debris(collisions, { surChoc: (point, force) => this.#tinter(point, force) });
    this.ejection = new Ejection({ scene, gens, collisions, effets: this.effets, sons, dire });
    this.carambolage = new Carambolage({ scene, rue, collisions, effets: this.effets, debris: this.debris, ejection: this.ejection, sons, surBoum: (point, rayon, auto) => this.boum(point, rayon, auto) });
    this.flottaison = new Flottaison({ effets: this.effets, sons });
    this.mains = new MainsPouvoir(camera);
    this.air = new Air(scene);
    this.actions = { zap: new Zap(this), plume: new Vol(this), cafe: new Cafe(this), clin: new Clin(this), bulle: new Bulle(this), peche: new Peche(this), zero: new Zero(this) };
    /** De 0 à 1 : à quel point on file, en volant ou en courant. Le vent, les traits d'air et l'ouverture de l'œil suivent. */
    this.vite = 0;
    /** Celui dont le bouton est enfoncé. */
    this.tenu = null;
    /** Secondes pendant lesquelles tout se fige : c'est ce qui fait sentir un choc. */
    this.arret = 0;
    this.trouble = 0;
    this.temps = 0;
    /** Un passant qui va donner son avis : { personne, phrase, reste }, et le calme avant le suivant. */
    this.avis = null;
    this.silence = 0;
    this.bruit = 0;
    this.eclat = 0;
    this.visees = [];
    /** Le geste à montrer : celui d'un pouvoir tout neuf, jusqu'à ce qu'on s'en serve. */
    this.conseil = null;
    /** Prévenu de chaque explosion (point, rayon) : les passants tout près s'envolent aussi. */
    this.surSouffle = null;
    const decouvrir = (id) => {
      this.#preparer(id);
      this.conseil = GESTES[id];
    };
    partie.sur('pouvoir', ({ id, niveau }) => { if (niveau === 1) decouvrir(id); });
    partie.sur('essai', ({ id }) => decouvrir(id));
    partie.sur('essai-fini', () => {
      this.conseil = null;
      this.annuler();
      this.actions.plume.descendre();
    });
    partie.sur('nouvelle-partie', () => this.arreter());
    for (const id of this.regles.acquis) this.#preparer(id);
  }

  /** Les grands sons se fabriquent avant qu'on en ait besoin. */
  #preparer(id) {
    if (id === 'zap' || id === 'peche') this.sons.preparer('zapper', 'boum', 'ficeler', 'defaire');
  }

  /* Le bouton */

  /** Le bouton « Pouvoir » descend ou remonte. */
  presser(oui) {
    const { regles } = this;
    if (!oui) {
      const id = this.tenu;
      this.tenu = null;
      this.actions[id]?.lacher();
      return;
    }
    const id = regles.choisi;
    if (this.actions[id]?.enCours) {
      this.actions[id].appuyer();
      return;
    }
    const empeche = regles.empeche();
    if (this.tenu || empeche === 'absent' || empeche === 'repos' || !this.actions[id]) return;
    if (empeche) {
      this.sons.jouer('vide');
      return;
    }
    this.conseil = null;
    this.tenu = id;
    this.actions[id].appuyer();
  }

  /** Le menu s'ouvre, on se penche, on parle à quelqu'un : ce qui était commencé s'arrête. */
  annuler() {
    if (!this.tenu) return;
    this.actions[this.tenu].annuler();
    this.tenu = null;
  }

  /** Tout s'arrête net : on est ailleurs, d'un coup. */
  arreter() {
    this.annuler();
    for (const action of Object.values(this.actions)) action.arreter?.();
  }

  /** Un pouvoir porte-t-il le joueur à la place de ses jambes ? Alors on ne marche pas. */
  deplacer(dt, commandes) {
    return this.actions.plume.deplacer(dt, commandes);
  }

  suivant(sens = 1) {
    if (this.tenu || !this.regles.tourner(sens)) return;
    this.sons.jouer('changer');
  }

  choisir(rang) {
    if (!this.tenu && this.regles.choisir(POUVOIRS[rang])) this.sons.jouer('changer');
  }

  /** Pour l'affichage : { nom, jauge, charge, pret, essai }, ou null tant qu'on n'a aucun pouvoir. */
  get affiche() {
    const { regles } = this;
    const id = regles.choisi;
    if (!id) return null;
    return {
      nom: CONFIG.pouvoirs.liste[id].nom, jauge: regles.jauge, charge: this.actions[id]?.pleine ?? 0, pret: regles.empeche() === null,
      seul: Boolean(regles.essai) || regles.acquis.length < 2, essai: regles.essai?.reste ?? null,
    };
  }

  /* Ce que partagent les pouvoirs */

  /** Ce qu'on peut viser : les voitures, les robots du joueur. La liste sert le temps d'une image. */
  cibles() {
    const { visees } = this;
    visees.length = 0;
    for (const c of this.carambolage.cibles()) visees.push(c);
    for (const r of this.robots3d.cibles()) visees.push({ genre: 'robot', id: r.id, x: r.x, y: r.y - (r.parTerre ? 0 : 0.35), z: r.z, rayon: 0.55, sol: r.y - (r.parTerre ? 0.2 : 1.2) });
    return visees;
  }

  /** Ce qui mord à la ligne : les mêmes, et ce que le joueur a posé, s'il a les mains libres. */
  prises() {
    const visees = this.cibles();
    if (!this.partie.main) for (const { chose, estColis, point, rayon } of this.objets()) visees.push({ genre: 'objet', chose, estColis, x: point.x, y: point.y, z: point.z, rayon, sol: point.y - 0.15 });
    return visees;
  }

  /** La meilleure cible devant soi : le plus près du milieu de l'image gagne. aide : ce qu'on pardonne, en radians ; au pouce, on n'est jamais au degré près. */
  viser(portee, aide, cibles = this.cibles()) {
    const { yeux } = this.joueur;
    this.joueur.regard(d);
    let [mieux, note] = [null, 1];
    for (const c of cibles) {
      p.set(c.x, c.y, c.z).sub(yeux);
      const loin = p.length();
      if (loin > portee || loin < 1) continue;
      const angle = p.divideScalar(loin).angleTo(d);
      const marge = Math.atan(c.rayon / loin) + aide;
      const n = angle / marge + loin * 0.004;
      if (angle > marge || n > note || !this.voit(c)) continue;
      [mieux, note] = [c, n];
    }
    return mieux;
  }

  /** Où est cette cible en ce moment ? */
  situer(cible, sortie) {
    if (cible.genre === 'voiture') return sortie.set(cible.voiture.x, cible.voiture.y + 0.75, cible.voiture.z);
    const { corps } = this.robots3d.vues.get(cible.id);
    return sortie.copy(corps.etat === 'pantin' ? corps.pantin.milieu : corps.tete).setY(corps.etat === 'pantin' ? corps.pantin.milieu.y : corps.tete.y - 0.5);
  }

  /** Rien entre elle et nous ? Sa propre carrosserie ne compte pas. */
  voit(cible) {
    return !this.collisions.coupe(this.joueur.yeux, p.set(cible.x, cible.y, cible.z), cible.rayon + 0.9);
  }

  secouer(force) {
    this.trouble = Math.min(1, Math.max(this.trouble, force));
  }

  figer(secondes) {
    this.arret = Math.max(this.arret, secondes);
  }

  /** Une explosion a lieu ici. voiture : celle qui saute, ou null. */
  boum(point, rayon, voiture) {
    if (voiture) this.partie.compter('voiture');
    const { position } = this.joueur;
    const loin = Math.hypot(point.x - position.x, point.y - position.y, point.z - position.z);
    this.sons.jouer('boum', loin < 14 ? 1 : Math.max(0.35, 1.25 - loin / 56));
    this.secouer(Math.max(0.12, 0.95 - loin / 34));
    this.figer(loin < 26 ? 0.07 : 0);
    this.eclat = Math.max(this.eclat, 1 - loin / 40);
    this.pigeons.effrayer(point, 34);
    this.souffler(point, rayon, voiture);
    // Le témoin laisse d'abord parler le conducteur.
    this.etonner(point, DEVANT_LE_SPECTACLE, 3.6);
  }

  /** Les passants ont tout vu. Le plus proche en parle, dans « retard » secondes. */
  etonner(point, phrases, retard) {
    const temoin = this.rue.passants.reagir(point, 22);
    if (!temoin || this.silence > 0) return;
    this.silence = 7;
    this.avis = { personne: temoin.personne, phrase: auHasard(phrases[temoin.geste]), reste: retard };
  }

  /** Le souffle : les robots s'envolent, les morceaux par terre repartent, et les voitures collées à celle-là y passent aussi. */
  souffler(point, rayon, sauf = null) {
    this.surSouffle?.(point, rayon);
    this.debris.souffler(point, rayon * 1.6, 7);
    for (const r of this.robots3d.cibles()) {
      p.set(r.x - point.x, 0, r.z - point.z);
      const d = p.length();
      if (d > rayon * 1.25 || Math.abs(r.y - point.y) > 3) continue;
      this.robots3d.projeter(r.id, p.divideScalar(Math.max(0.1, d)), { force: 4.8 * (1 - d / (rayon * 2)), haut: 4.2 });
    }
    for (const c of this.carambolage.cibles()) {
      const d = Math.hypot(c.x - point.x, c.z - point.z);
      if (c.voiture === sauf || d > rayon + 0.6) continue;
      this.carambolage.ficeler(c, { dir: p.set(c.x - point.x, 0, c.z - point.z), rayon: rayon * 0.8, retard: 0.12 + d * 0.03 });
    }
  }

  /** Une pièce tape par terre : on l'entend de près, sans que tout sonne à la fois. */
  #tinter(point, force) {
    if (this.temps < this.bruit) return;
    const { position } = this.joueur;
    const loin = Math.hypot(point.x - position.x, point.z - position.z);
    if (loin > 24) return;
    this.bruit = this.temps + 0.07;
    this.sons.jouer('debris', Math.min(0.9, force / 7) * (1 - loin / 26));
  }

  /* À chaque image */

  /** Juste après un choc, tout se fige un instant. */
  get fige() {
    return this.arret > 0 ? 0.05 : 1;
  }

  /** À quelle allure va la rue : arrêtée par un choc, ou ralentie par un triple café. */
  get tempo() {
    return this.fige * this.actions.cafe.tempo;
  }

  /** Combien de fois plus vite court le joueur. */
  get elan() {
    return this.actions.cafe.elan;
  }

  /** La vitesse se voit et s'entend. */
  #filer(dt) {
    const { plume, cafe } = this.actions;
    const { vitesse } = this.joueur;
    const part = Math.max(plume.file, cafe.part * Math.min(1, Math.hypot(vitesse.x, vitesse.z) / 13));
    this.vite += (part - this.vite) * (1 - Math.exp(-dt * 4));
    this.sons.vent(plume.enCours || this.vite > 0.03 ? (plume.enCours ? 0.12 : 0) + 0.88 * this.vite ** 1.4 : 0);
    this.air.avancer(this.camera.position, vitesse, Math.max(0, this.vite * 1.5 - 0.5));
  }

  /** dt : le vrai temps. À appeler avant la rue, pour que les voitures soient à leur place. */
  avancer(dt) {
    this.temps += dt;
    this.silence -= dt;
    this.arret = Math.max(0, this.arret - dt);
    this.trouble = Math.max(0, this.trouble - dt * 1.9);
    this.eclat = Math.max(0, this.eclat - dt * 9);
    const lent = dt * this.tempo;
    if (this.avis && (this.avis.reste -= dt) <= 0) {
      this.dire(this.avis.personne, this.avis.phrase, 3);
      this.avis = null;
    }
    this.#filer(dt);
    for (const id in this.actions) this.actions[id].avancer(dt);
    const { plume, cafe } = this.actions;
    this.mains.avancer(dt, { vole: plume.enCours && !this.tenu, roulis: plume.roulis, tremble: this.actions.zap.pleine ?? 0, balance: this.joueur.balance ?? 0, pas: this.joueur.pas });
    const { gens } = this.debris;
    gens.length = 0;
    if (this.debris.vivants) {
      for (const q of this.rue.passants.liste) if (q.personne.visible) gens.push(q.personne);
      for (const o of this.ejection.liste) if (o.etat) gens.push(o.personne);
      for (const t of this.rue.livreurs.tournees.liste) if (t.sorti) gens.push(t.personne);
      gens.push(this.joueur.position);
    }
    this.carambolage.avancer(lent, this.joueur, this.camera);
    this.flottaison.avancer(lent);
    this.ejection.avancer(lent, this.joueur);
    this.effets.avancer(lent, this.camera);
  }

  /** Le vol, la vitesse et la secousse, par-dessus la vue du joueur. champ : l'ouverture normale de l'œil. */
  cadrer(camera, champ) {
    const { plume, cafe } = this.actions;
    camera.rotation.z -= plume.roulis * 0.55;
    // Le champ s'ouvre avec la vitesse ; avec le café, il bat comme un cœur.
    const vise = champ + 11 * this.vite + 1.6 * cafe.part * Math.max(0, cafe.battement / 0.42 - 0.4);
    if (Math.abs(camera.fov - vise) > 0.02) {
      camera.fov = vise;
      camera.updateProjectionMatrix();
    }
    if (this.trouble <= 0) return;
    const [k, t] = [this.trouble ** 2 * 0.075, this.temps * 37];
    camera.rotation.x += k * (Math.sin(t) + 0.6 * Math.sin(t * 2.3 + 1));
    camera.rotation.y += k * 0.8 * (Math.sin(t * 1.17 + 2) + 0.5 * Math.sin(t * 2.9));
    camera.rotation.z += k * 1.1 * Math.sin(t * 0.9 + 4);
  }

  get mainVisible() {
    return this.mains.visible;
  }
}
