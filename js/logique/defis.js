import { CONFIG } from '../config.js';

/** Les défis : des buts à atteindre, petits ou énormes. Chacun mesure une chose de la partie, et sa récompense tombe toute seule. */

const compteur = (nom) => (p) => p.etat.compteurs[nom] ?? 0;
const allumees = (p, genre) => p.machines().filter((m) => m.genre === genre && m.marche).length;
const gagne = (p) => p.etat.stats.gagne;
const contrats = (p) => p.etat.stats.contrats;
const puissance = (p) => p.puissance();
const tours = (p) => allumees(p, 'tour');
const plats = (p) => Object.keys(p.etat.compteurs).filter((c) => c.startsWith('plat ')).length;

/** Ce que chaque défi mesure. */
const MESURES = {
  demarrage: (p) => p.machines().filter((m) => m.marche).length, quatuor: (p) => allumees(p, 'pc'), hangar: tours, dixTours: tours, foret: tours,
  cent: puissance, mille: puissance, dixMille: puissance, centMille: puissance, million: puissance,
  mainsNoires: compteur('pieces'),
  tirelire: gagne, coffre: gagne, empire: gagne, planete: gagne,
  contrat: contrats, commercial: contrats, requin: contrats, legendeMails: contrats,
  associe: compteur('associes'), maitre: compteur('rachats'),
  collegue: (p) => p.robots.liste.length, equipe: (p) => p.robots.liste.length, entretien: (p) => Object.keys(p.etat.lieux).filter((l) => p.robots.entretenu(l)).length,
  kick: compteur('kick'), kicks: compteur('kick'), claque: compteur('claque'), claques: compteur('claque'), jongleur: compteur('jongle'),
  ronron: compteur('calin'), moustaches: (p) => p.etat.chats.length, gourmand: plats, soif: compteur('boisson'), sieste: compteur('sieste'),
  deco: (p) => p.etat.deco.length, musee: (p) => p.etat.deco.length, pigeons: compteur('pigeon'), marcheur: compteur('pas'), ressort: compteur('saut'), hibou: compteur('nuit'),
  pluie: compteur('billet'), parachute: compteur('largage'),
  decollage: compteur('vol'), longCourrier: compteur('vol'), casse: compteur('voiture'),
  bagarre: compteur('bagarre'), champion: compteur('bagarre'),
  etoile: (p) => p.etoiles.nombre, constellation: (p) => p.etoiles.nombre,
};
export const DEFIS = Object.keys(CONFIG.defis);
/** Secondes entre deux vérifications. */
const RYTHME = 0.5;
/** Au-delà, c'est une partie d'avant les défis qui revient : tout ce qui est déjà fait se paie d'un coup. */
const DE_FRONT = 3;

export class Defis {
  #reste = RYTHME;

  constructor(partie) {
    this.partie = partie;
    const compter = (signal, nom) => partie.sur(signal, ({ par }) => { if (!par) partie.compter(nom); });
    compter('calin', 'calin');
    compter('investissement', 'associes');
    compter('rachat', 'rachats');
    partie.sur('monte', ({ poses, par }) => { if (!par) partie.compter('pieces', poses?.length ?? 1); });
    partie.sur('regal', ({ nom }) => { if (nom) partie.compter(`plat ${nom}`); });
  }

  /** Où l'on en est : { but, fait, reussi, euros, neurones }. */
  lire(id) {
    const [but, euros, neurones] = CONFIG.defis[id];
    const reussi = this.partie.etat.defis.includes(id);
    return { but, fait: reussi ? but : Math.min(but, MESURES[id](this.partie)), reussi, euros, neurones };
  }

  avancer(dt) {
    this.#reste -= dt;
    if (this.#reste > 0) return;
    this.#reste = RYTHME;
    const { partie } = this;
    const prets = DEFIS.filter((d) => !partie.etat.defis.includes(d) && MESURES[d](partie) >= CONFIG.defis[d][0]);
    if (!prets.length) return;
    // Sinon, un seul à la fois : chacun a droit à son moment.
    const ids = prets.length > DE_FRONT ? prets : prets.slice(0, 1);
    const [euros, neurones] = [1, 2].map((i) => ids.reduce((s, id) => s + CONFIG.defis[id][i], 0));
    partie.etat.defis.push(...ids);
    partie.encaisser(euros);
    partie.cerveau.gagner(neurones);
    partie.emettre('defi', { ids, euros, neurones });
  }
}
