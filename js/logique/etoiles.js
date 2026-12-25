import { CONFIG } from '../config.js';
import { nouvelEtat } from './etat.js';

const { gains, seuil, pas, pactole } = CONFIG.etoiles;
/** Ce qui part avec l'entreprise. Tout le reste (robots, chats, déco, défis, cerveau…) suit le joueur. */
const VENDU = ['argent', 'ia', 'lieux', 'enRoute', 'colis', 'pieces', 'main', 'contrats', 'capital', 'joueur', 'anciennes'];
/** Articles par carton, pour ce qu'on lui rapporte. */
const PAR_CARTON = 6;

/** Les étoiles : revendre toute l'entreprise, repartir de l'appartement, et gagner plus pour toujours. */
export class Etoiles {
  constructor(partie) {
    this.partie = partie;
  }

  get nombre() {
    return this.partie.etat.etoiles.nombre;
  }

  /** Tous les gains sont multipliés par tant. */
  gain(nombre = this.nombre) {
    return nombre ? gains[nombre - 1] : 1;
  }

  /** De quoi repartir après la prochaine revente. */
  pactole() {
    return pactole[this.nombre] ?? 0;
  }

  /** Ce qu'il faut avoir gagné depuis le dernier départ pour la prochaine étoile. Fixé au départ, il ne bouge plus. null : il les a toutes. */
  seuil() {
    return this.nombre < gains.length ? this.partie.etat.etoiles.seuil : null;
  }

  gagne() {
    const { stats, etoiles } = this.partie.etat;
    return Math.max(0, stats.gagne - etoiles.depuis);
  }

  prete() {
    return this.seuil() !== null && this.gagne() >= this.seuil();
  }

  /** Revend tout. Renvoie false si l'entreprise n'intéresse encore personne. */
  renaitre() {
    if (!this.prete()) return false;
    const { partie } = this;
    const { etat } = partie;
    // Une déco, un chat ou un robot encore dans son carton n'est pas à vendre : le livreur le rapporte à l'appartement.
    const mains = [etat.main, ...etat.robots.map((r) => r.main)].flatMap((m) => m?.colis ?? [m]);
    const aLui = [...etat.enRoute, ...etat.colis].flatMap((c) => c.articles).concat(mains).filter((a) => a?.deco || a?.chat || a?.robot);
    const [neuf, argent] = [nouvelEtat(), this.pactole()];
    for (const cle of VENDU) etat[cle] = neuf[cle];
    etat.argent = argent;
    for (let i = 0; i < aLui.length; i += PAR_CARTON) etat.enRoute.push({ lieu: 'appart', reste: CONFIG.livraison.delai, articles: aLui.slice(i, i + PAR_CARTON) });
    for (const r of etat.robots) Object.assign(r, { lieu: 'appart', main: null, chantier: null, poste: null, role: r.role === 'maintenance' ? 'tout' : r.role });
    Object.assign(etat.equipe, { cote: 0, achats: [] });
    const nombre = this.nombre + 1;
    etat.etoiles = { nombre, depuis: etat.stats.gagne, seuil: seuil * pas ** nombre };
    partie.emettre('nouvelle-partie');
    partie.emettre('etoile', { nombre: this.nombre, gain: this.gain(), argent });
    return true;
  }
}
