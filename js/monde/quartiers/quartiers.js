import { Group } from '../../lib/three.js';
import { alleger } from '../allegement.js';
import { avecAnglesVifs, Constructeur } from '../constructeur.js';
import { echauffer } from '../echauffement.js';
import { HANGARS } from '../plan.js';
import { DECORS } from './decors.js';
import { Eclairage } from './eclairage.js';

/**
 * Les quartiers lointains : le port, le bunker, la mer, l'espace, la Lune. On construit un quartier la première fois qu'on y va,
 * sous le fondu au noir ; ensuite il attend, caché. Un seul se dessine et s'anime à la fois : celui où l'on est.
 */

/** Arrondis plus petits que cela, en mètres : on s'en passe. */
const FIN = 0.05;

const souffler = () => new Promise((suite) => { setTimeout(suite, 0); });

export class Quartiers {
  /** ciel, gens, surParole : de quoi animer un quartier (voir ciel.js, gens3d.js, et « dire » dans main.js). */
  constructor({ moteur, scene, matieres, reflets, collisions, visibilite, hangars, tours, partie, ciel, gens, surParole }) {
    Object.assign(this, { moteur, scene, matieres, reflets, collisions, visibilite, hangars, tours, partie, ciel, gens, surParole });
    this.faits = new Map();
    this.amenages = new Set();
    // On vient d'acheter sur place : l'intérieur se construit pendant que le rideau monte.
    partie.sur('lieu-achete', ({ lieu }) => { if (this.ici && this.ici === this.faits.get(HANGARS[lieu]?.quartier)) this.preparer(HANGARS[lieu].quartier); });
    /** Celui où l'on est, null au centre-ville. */
    this.ici = null;
  }

  /** Peut-on y poser le joueur tout de suite ? */
  pret(id) {
    return id === 'centre' || this.faits.has(id);
  }

  /**
   * Construit ce quartier s'il ne l'est pas encore, et l'intérieur des hangars qu'on y possède. Un lieu sans façade se visite
   * avant de l'acheter : il se construit toujours. La page répond entre chaque étape.
   */
  async preparer(id) {
    if (id === 'centre') return;
    const neufs = [];
    await souffler();
    if (!this.faits.has(id)) neufs.push(await this.#batir(id));
    const { lieux } = this.partie.etat;
    for (const [lieu, h] of Object.entries(HANGARS)) if (h.quartier === id && (lieux[lieu].achete || !h.facade) && !this.amenages.has(lieu)) neufs.push(await this.#amenager(id, lieu));
    if (neufs.length) await echauffer({ moteur: this.moteur, scene: this.scene, reflets: this.reflets, racines: neufs });
  }

  /** Un groupe pour ces formes, dans la scène, avec leurs ombres et de quoi arrêter le joueur. */
  #poser(c, zones, parent) {
    const groupe = new Group();
    const decor = Object.values(zones).flat();
    for (const m of decor) m.castShadow = false;
    const ombres = c.terminerOmbres();
    for (const o of ombres) o.layers.set(2);
    groupe.add(...decor, ...ombres);
    parent.add(groupe);
    this.collisions.ajouter(c.collisions);
    alleger([...decor, ...ombres]);
    return groupe;
  }

  /** Tout ce qu'on voit de dehors. */
  async #batir(id) {
    const { scene, matieres, visibilite, hangars, tours, partie, collisions, ciel, gens, surParole } = this;
    const c = new Constructeur(matieres);
    const { batir, climat = null, vivre } = DECORS[id];
    const lumieres = avecAnglesVifs(FIN, () => batir(c));
    await souffler();
    const zones = c.terminer();
    const eclairages = [];
    for (const [zone, options] of Object.entries(lumieres)) {
      eclairages.push(new Eclairage(zones[zone], options));
      await souffler();
    }
    const groupe = this.#poser(c, zones, scene);
    groupe.visible = false;
    visibilite.accueillir(id, zones);
    for (const [lieu, h] of Object.entries(HANGARS)) if (h.quartier === id) hangars.ajouter(lieu, groupe);
    tours.ouvrir(id);
    const vie = vivre?.({ groupe, matieres, partie, collisions, ciel, gens, surParole }) ?? null;
    this.faits.set(id, { groupe, eclairages, climat, vie });
    return groupe;
  }

  /** L'intérieur d'un hangar. */
  async #amenager(id, lieu) {
    this.amenages.add(lieu);
    const { groupe, eclairages } = this.faits.get(id);
    const c = new Constructeur(this.matieres);
    c.blocs = {};
    const { lumiere, meubles } = avecAnglesVifs(FIN, () => DECORS[id].amenager(c, lieu));
    const zones = c.terminer();
    await souffler();
    eclairages.push(new Eclairage(zones[lieu], { blocs: c.blocs[lieu], ...lumiere }));
    const dedans = this.#poser(c, zones, groupe);
    this.hangars.meubler(lieu, zones[lieu], meubles);
    return dedans;
  }

  /** On arrive dans ce quartier, déjà prêt. */
  entrer(id) {
    if (this.ici) {
      this.ici.groupe.visible = false;
      this.ici.vie?.quitter?.();
    }
    this.ici = this.faits.get(id) ?? null;
    if (this.ici) this.ici.groupe.visible = true;
  }

  get climat() {
    return this.ici?.climat ?? null;
  }

  /** D'où part un colis qu'on vient de livrer ici, ou null. */
  depart(lieu, articles) {
    return this.ici?.vie?.arrivages?.depart(lieu, articles) ?? null;
  }

  /** ciel : sa couleur. nuit : 0 à 1. courant : 0 à 1, pour les coupures. contexte : ce qui sert à animer le quartier. */
  avancer(dt, { ciel, nuit, courant, ...contexte }) {
    if (!this.ici) return;
    for (const e of this.ici.eclairages) e.regler(ciel, nuit, e.dehors ? 1 : courant);
    this.ici.vie?.avancer(dt, { nuit, ...contexte });
  }
}
