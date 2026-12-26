import { CONFIG } from '../config.js';

/**
 * Les pouvoirs du joueur : lesquels il a, à quel niveau, et ce qu'il lui reste d'énergie pour s'en servir.
 * Ce qu'ils font dans la rue est dans jeu/pouvoirs/. Pendant un essai chez Flottin, le pouvoir essayé passe devant et ne coûte rien.
 */

const { energie: RESERVE, essai: ESSAI, liste: LISTE } = CONFIG.pouvoirs;
/** Dans l'ordre des touches 1 à 7. */
export const POUVOIRS = Object.keys(LISTE);
const parNiveau = (valeur, niveau) => (Array.isArray(valeur) ? valeur[niveau - 1] : valeur);

export class Pouvoirs {
  #repos = {};
  #calme = 0;

  constructor(partie) {
    this.partie = partie;
    /** L'essai en cours : { id, reste } en secondes, ou null. */
    this.essai = null;
    partie.sur('nouvelle-partie', () => {
      this.essai = null;
      this.#repos = {};
    });
  }

  get etat() {
    return this.partie.etat.pouvoirs;
  }

  /** 0 si l'on ne l'a pas. */
  niveau(id) {
    return this.etat.niveaux[id] ?? 0;
  }

  /** Ceux qu'on a, dans l'ordre des touches. */
  get acquis() {
    return POUVOIRS.filter((id) => this.niveau(id));
  }

  /** Celui que lance le bouton : son identifiant, ou null. */
  get choisi() {
    return this.essai?.id ?? this.etat.choisi;
  }

  /** De 0 à 1. */
  get jauge() {
    return this.essai ? 1 : this.etat.energie / RESERVE.max;
  }

  /** Un réglage de CONFIG au niveau du joueur. À l'essai, c'est le premier niveau. */
  reglage(id, nom) {
    return parNiveau(LISTE[id][nom], Math.max(1, this.niveau(id)));
  }

  /* Acheter et choisir */

  /** Ce que coûte le niveau suivant, ou null quand il est au plus haut. */
  prix(id) {
    return LISTE[id].prix[this.niveau(id)] ?? null;
  }

  /** L'achète, ou l'améliore. Un nouveau pouvoir vient tout de suite en main, l'énergie pleine. */
  acheter(id) {
    const prix = this.prix(id);
    if (prix === null || !this.partie.payer(prix)) return false;
    const { etat } = this;
    etat.niveaux[id] = this.niveau(id) + 1;
    if (etat.niveaux[id] === 1) Object.assign(etat, { choisi: id, energie: RESERVE.max });
    this.partie.emettre('pouvoir', { id, niveau: etat.niveaux[id], prix });
    return true;
  }

  choisir(id) {
    if (this.essai || !this.niveau(id) || this.etat.choisi === id) return false;
    this.etat.choisi = id;
    this.partie.emettre('pouvoir-choisi', { id });
    return true;
  }

  /** Le suivant (sens 1) ou le précédent (-1), en boucle. */
  tourner(sens = 1) {
    const { acquis } = this;
    if (acquis.length < 2) return false;
    return this.choisir(acquis[(acquis.indexOf(this.etat.choisi) + sens + acquis.length) % acquis.length]);
  }

  /** Quelques secondes pour voir, sans rien payer. */
  essayer(id) {
    if (!LISTE[id]) return false;
    this.essai = { id, reste: ESSAI };
    this.#repos[id] = 0;
    this.partie.emettre('essai', { id });
    return true;
  }

  finirEssai() {
    if (!this.essai) return;
    const { id } = this.essai;
    this.essai = null;
    this.partie.emettre('essai-fini', { id });
  }

  /* S'en servir */

  /** Ce qui empêche de le lancer : 'absent', 'repos', 'energie', ou null s'il est prêt. */
  empeche(id = this.choisi) {
    if (!id || (this.essai?.id !== id && !this.niveau(id))) return 'absent';
    if (this.#repos[id] > 0) return 'repos';
    // Ce qui dure demande au moins une seconde devant soi.
    return !this.essai && this.etat.energie < this.reglage(id, 'cout') ? 'energie' : null;
  }

  /** Paie un lancer. Faux si ce n'est pas le moment. */
  lancer(id = this.choisi) {
    if (this.empeche(id)) return false;
    if (!LISTE[id].continu) this.#depenser(this.reglage(id, 'cout'));
    this.reposer(id);
    return true;
  }

  /** Le temps de souffler avant le prochain lancer. */
  reposer(id) {
    this.#repos[id] = LISTE[id].repos;
  }

  /** Paie un pouvoir qui dure. part : 1 à plein régime. Faux quand il ne reste plus rien. */
  tenir(id, dt, part = 1) {
    this.#depenser(this.reglage(id, 'cout') * dt * part);
    return Boolean(this.essai) || this.etat.energie > 0;
  }

  #depenser(energie) {
    if (this.essai || energie <= 0) return;
    this.etat.energie = Math.max(0, this.etat.energie - energie);
    this.#calme = RESERVE.calme;
  }

  avancer(dt) {
    for (const id of Object.keys(this.#repos)) this.#repos[id] = Math.max(0, this.#repos[id] - dt);
    this.#calme -= dt;
    if (this.#calme <= 0) this.etat.energie = Math.min(RESERVE.max, this.etat.energie + RESERVE.regagne * dt);
    if (!this.essai) return;
    this.essai.reste -= dt;
    if (this.essai.reste <= 0) this.finirEssai();
  }
}
