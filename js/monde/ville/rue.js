import { MathUtils } from '../../lib/three.js';
import { AU_VOLANT } from '../../textes.js';
import { GAREES } from './carte.js';
import { Livreurs3D } from './livreurs3d.js';
import { Passants } from './passants.js';
import { Circulation } from './vehicules/circulation.js';
import { Obstacles, volumes } from './vehicules/volumes.js';
import { Voitures3D } from './vehicules/voitures3d.js';

/**
 * La vie de la rue : voitures garées, circulation, passants, livreurs, et leurs bruits.
 * Quand le joueur ne voit pas dehors, rien ne se calcule, sauf une livraison ; au retour, on rattrape le temps passé.
 */

/** Secondes simulées d'un coup au retour du joueur, et longueur d'un pas. */
const [RATTRAPAGE, PAS] = [6, 0.1];
/** Au-delà de cette absence, il a pu faire nuit : tout le monde se replace. */
const LONGUE = 20;

export class Rue {
  /** surParole(personne ou voiture, phrase, duree) : quelqu'un parle. surSonnette(lieu) : le livreur a posé un colis et prévient. */
  constructor({ scene, gens, collisions, sons, partie, surParole, surSonnette }) {
    this.sons = sons;
    this.voitures = new Voitures3D(scene);
    /** Les voitures garées, et les volumes qui arrêtent le joueur : un pouvoir peut les faire partir un moment. */
    this.garees = GAREES.map((garee) => ({ voiture: this.voitures.ajouter(garee), boites: volumes(garee) }));
    collisions.ajouter(this.garees.flatMap(({ boites }) => boites));
    this.circulation = new Circulation({
      creer: (options) => {
        const voiture = this.voitures.ajouter(options);
        // Un fourgon peut arriver en cours de partie.
        this.obstacles?.ajouter(voiture);
        return voiture;
      },
      surKlaxon: (voiture, motif) => {
        sons.jouer('klaxon');
        surParole(voiture, this.#phrase(voiture.modele, motif), 3.2);
      },
    });
    this.passants = new Passants({ gens, collisions, circulation: this.circulation });
    this.obstacles = new Obstacles(collisions, this.voitures.liste.slice(GAREES.length));
    this.livreurs = new Livreurs3D({ scene, gens, partie, circulation: this.circulation, sons, surParole, surSonnette });
    this.absence = 0;
    this.derniere = '';
  }

  /** Une phrase de bonne humeur, jamais deux fois la même de suite. */
  #phrase(modele, motif) {
    const liste = [...(AU_VOLANT[modele] ?? []), ...AU_VOLANT[motif]];
    let i = Math.floor(Math.random() * liste.length);
    if (liste[i] === this.derniere) i = (i + 1) % liste.length;
    this.derniere = liste[i];
    return liste[i];
  }

  #pas(dt, joueur, nuit) {
    this.passants.avancer(dt, joueur, { nuit });
    this.circulation.avancer(dt, { joueur, marcheurs: [...this.passants.traversants, ...this.livreurs.traversants], nuit });
  }

  /** nuit : 0 à 1. dehors : le joueur voit-il la rue ? dedans : est-il dans un bâtiment ? calme : le jeu attend, on ne klaxonne pas. */
  avancer(dt, joueur, camera, { nuit, dehors, dedans, calme = false }) {
    const { circulation, livreurs, passants, voitures } = this;
    if (!dehors && !livreurs.actifs) {
      if (!this.absence) {
        passants.cacher();
        this.obstacles.retirer();
      }
      this.absence += dt;
      this.sons.circuler(0);
      voitures.avancer(camera, { nuit, dehors });
      return;
    }
    if (this.absence > LONGUE) {
      passants.avancer(0, joueur, { nuit, cache: true });
      circulation.repeupler(nuit, joueur, passants.traversants);
    }
    if (calme) circulation.silence = Math.max(circulation.silence, 1);
    for (let t = Math.min(this.absence, RATTRAPAGE); t > PAS; t -= PAS) this.#pas(PAS, joueur, nuit);
    this.absence = 0;
    if (dt) livreurs.avancer(dt, joueur, dehors);
    this.#pas(dt, joueur, nuit);
    livreurs.dessiner(dt, dehors);
    voitures.avancer(camera, { nuit, dehors });
    if (!dehors) {
      passants.cacher();
      this.obstacles.retirer();
      this.sons.circuler(0);
      return;
    }
    this.obstacles.suivre(joueur.position);
    this.#bruits(camera.position, joueur.cap, dedans);
  }

  /** Moteur et pneus de la voiture la plus proche, plus à gauche ou à droite. */
  #bruits({ x, z }, cap, dedans) {
    const proche = this.circulation.proche(x, z);
    if (!proche) {
      this.sons.circuler(0);
      return;
    }
    const { voiture, distance, vitesse, elan } = proche;
    const cote = Math.sin(cap - Math.atan2(voiture.x - x, voiture.z - z));
    this.sons.circuler(MathUtils.clamp(1.15 / (1 + (distance / 5) ** 2) - 0.03, 0, 1), { vitesse, elan, cote: cote * Math.min(1, distance / 4), dedans });
  }
}
