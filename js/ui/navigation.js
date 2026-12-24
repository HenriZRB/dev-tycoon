/**
 * Menus et laptop à la manette : on passe de bouton en bouton, comme sur une console.
 * Le bouton choisi porte la classe « choisi » : le focus de la page seul ne suffit pas partout.
 */
const CLIQUABLES = 'button:not(:disabled), input';

/** Ce qui distingue ce bouton des autres : on le retrouve quand sa page vient d'être refaite. */
const nomDe = (e) => (Object.keys(e.dataset).length ? JSON.stringify(e.dataset) : null);

const visible = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible';

function cadre(e) {
  const { left, right, top, bottom } = e.getBoundingClientRect();
  // Les rayons restent collés en haut quand on descend : on les compte à leur vraie place.
  const collee = e.closest('.rayons');
  const dy = collee?.previousElementSibling ? collee.previousElementSibling.getBoundingClientRect().bottom - collee.getBoundingClientRect().top : 0;
  return { left, right, top: top + dy, bottom: bottom + dy, x: (left + right) / 2, y: (top + bottom) / 2 + dy };
}

/** Écart entre deux intervalles, 0 s'ils se recouvrent. */
const ecart = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);

export class Navigation {
  constructor() {
    this.element = null;
    this.page = null;
    this.dernier = null;
    this.nom = null;
    this.barre = null;
  }

  #choix(racine) {
    return [...racine.querySelectorAll(CLIQUABLES)].filter(visible);
  }

  viser(element, doux = true) {
    if (!element) return;
    const behavior = doux && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant';
    this.element?.classList.remove('choisi');
    this.element = element;
    this.nom = nomDe(element);
    element.classList.add('choisi');
    element.focus({ preventScroll: true });
    const e = element.getBoundingClientRect();
    const barre = element.closest('.onglets');
    if (barre) {
      const b = barre.getBoundingClientRect();
      barre.scrollBy({ left: (e.left + e.right - b.left - b.right) / 2, behavior });
    }
    const page = element.closest('.fenetre, #menu');
    if (page) {
      const p = page.getBoundingClientRect();
      if (element.closest('.rayons')) page.scrollTo({ top: 0, behavior });
      // Déjà bien visible : la page ne bouge pas.
      else if (e.top < p.top + 56 || e.bottom > p.bottom - 20) page.scrollBy({ top: (e.top + e.bottom - p.top - p.bottom) / 2, behavior });
    }
    this.dernier = cadre(element);
  }

  /** Voisin le plus logique dans une direction, ou rien. */
  #voisin(liste, actuel, sens, libre) {
    const a = cadre(actuel);
    const vertical = sens === 'haut' || sens === 'bas';
    const signe = sens === 'bas' || sens === 'droite' ? 1 : -1;
    let meilleur = null;
    let note = Infinity;
    for (const e of liste) {
      const b = cadre(e);
      const avance = (vertical ? b.y - a.y : b.x - a.x) * signe;
      if (e === actuel || avance < 6) continue;
      const cote = vertical ? ecart(a.left, a.right, b.left, b.right) : ecart(a.top, a.bottom, b.top, b.bottom);
      // Vers la gauche ou la droite, on ne quitte pas la ligne. Semés autour d'un objet, les noms se suivent entre eux.
      if (!vertical && (libre ? Boolean(e.closest('.noms')) !== Boolean(actuel.closest('.noms')) : cote > 0)) continue;
      const bord = vertical ? ecart(a.top, a.bottom, b.top, b.bottom) : ecart(a.left, a.right, b.left, b.right);
      const score = bord + avance * 0.3 + cote * 0.7 + Math.abs(vertical ? b.x - a.x : b.y - a.y) * 0.1;
      if (score < note) {
        note = score;
        meilleur = e;
      }
    }
    return meilleur;
  }

  bouger(racine, sens) {
    const liste = this.#choix(racine);
    const actuel = this.element;
    if (!liste.includes(actuel)) {
      this.viser(liste[0]);
      return;
    }
    const vertical = sens === 'haut' || sens === 'bas';
    if (!vertical && actuel.type === 'range') {
      if (sens === 'droite') actuel.stepUp();
      else actuel.stepDown();
      actuel.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const barre = actuel.closest('.onglets');
    const cible = this.#voisin(barre && !vertical ? [...barre.querySelectorAll('button')] : liste.filter((e) => !(barre && barre.contains(e))), actuel, sens, 'libre' in racine.dataset);
    // En arrivant sur une rangée d'onglets, on se pose sur celui qui est ouvert.
    const rangee = vertical ? cible?.closest('.onglets') : null;
    this.viser(rangee?.querySelector('.actif') ?? cible);
  }

  /**
   * Garde toujours un bouton choisi. « page » change quand le contenu est nouveau : on se place
   * alors sur « depart ». Sinon on reste sur le même bouton, ou au même endroit de l'écran.
   */
  tenir(racine, page, depart) {
    const change = page !== this.page;
    this.page = page;
    if (!change && racine.contains(this.element) && visible(this.element)) return;
    const liste = this.#choix(racine);
    if (!liste.length) return;
    let cible = null;
    if (this.barre !== null) cible = racine.querySelectorAll('.onglets')[this.barre]?.querySelector('.actif');
    else if (change) cible = depart?.();
    this.barre = null;
    if (!cible && !change && this.nom) cible = liste.find((e) => nomDe(e) === this.nom);
    if (!cible && this.dernier) {
      const { x, y } = this.dernier;
      const distance = (e) => {
        const b = cadre(e);
        return Math.hypot(b.x - x, b.y - y);
      };
      cible = liste.reduce((a, b) => (distance(b) < distance(a) ? b : a));
    }
    this.viser(cible ?? liste[0], false);
  }

  activer(racine) {
    const actuel = this.element;
    if (!racine.contains(actuel) || actuel.type === 'range') return;
    const barre = actuel.closest('.onglets');
    this.barre = barre ? [...racine.querySelectorAll('.onglets')].indexOf(barre) : null;
    actuel.click();
  }

  /** Rayon précédent ou suivant, avec L1 et R1. */
  tourner(racine, pas, rang = 0) {
    const barres = racine.querySelectorAll('.onglets');
    const boutons = [...(barres[rang]?.querySelectorAll('button') ?? [])];
    const actif = boutons.findIndex((b) => b.classList.contains('actif'));
    if (actif < 0) return false;
    const suivant = boutons[(actif + pas + boutons.length) % boutons.length];
    this.barre = null;
    this.page = null;
    suivant.click();
    return true;
  }

  lacher() {
    this.page = null;
    this.dernier = null;
    this.barre = null;
    this.element?.classList.remove('choisi');
    this.element?.blur();
    this.element = null;
  }
}
