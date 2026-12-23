import { creer, euros, texte } from './dom.js';

/** Argent gagné, par tranches de dix secondes : de quoi dessiner les trois dernières minutes. */

const TRANCHE = 10;
const NOMBRE = 18;

export class Gains {
  constructor(partie) {
    this.partie = partie;
    this.paye = 0;
    this.#vider();
    partie.sur('contrat-fini', ({ contrat }) => { this.paye += contrat.paie; });
    partie.sur('nouvelle-partie', () => this.#vider());
  }

  #vider() {
    this.vu = this.partie.etat.stats.gagne;
    this.tranches = new Map();
  }

  /** À appeler à chaque image, laptop ouvert ou non. */
  relever() {
    const { temps, stats } = this.partie.etat;
    const n = Math.floor(temps / TRANCHE);
    if (!this.tranches.has(n)) {
      this.tranches.set(n, { ia: 0, contrats: 0 });
      this.tranches.delete(n - NOMBRE);
    }
    const t = this.tranches.get(n);
    t.ia += Math.max(0, stats.gagne - this.vu - this.paye);
    t.contrats += this.paye;
    this.vu = stats.gagne;
    this.paye = 0;
    this.maintenant = n;
  }

  /** Les tranches affichées, de la plus ancienne à la plus récente. */
  liste() {
    return Array.from({ length: NOMBRE }, (_, i) => this.tranches.get(this.maintenant - NOMBRE + 1 + i) ?? { ia: 0, contrats: 0 });
  }

  /** Renvoie [élément, fonction qui le met à jour]. */
  dessiner() {
    const barres = Array.from({ length: NOMBRE }, (_, i) => {
      const contrats = creer('i', { classe: 'contrats' });
      const ia = creer('i', { classe: 'ia' });
      const ilYA = (NOMBRE - 1 - i) * TRANCHE;
      return { contrats, ia, ilYA, colonne: creer('span', {}, contrats, ia) };
    });
    const detail = creer('p', { classe: 'detail' });
    let choisie = null;
    const cadre = creer('div', { classe: 'barres', role: 'img' }, ...barres.map((b) => b.colonne));
    const viser = (e) => {
      const { left, width } = cadre.getBoundingClientRect();
      const i = Math.floor(((e.clientX - left) / width) * NOMBRE);
      choisie = i >= 0 && i < NOMBRE ? i : null;
      rendre();
    };
    cadre.addEventListener('pointermove', viser);
    cadre.addEventListener('pointerdown', viser);
    cadre.addEventListener('pointerleave', () => { choisie = null; rendre(); });

    const rendre = () => {
      const liste = this.liste();
      const max = Math.max(1, ...liste.map((t) => t.ia + t.contrats));
      liste.forEach((t, i) => {
        const b = barres[i];
        b.contrats.style.height = `${((t.contrats / max) * 100).toFixed(1)}%`;
        b.ia.style.height = `${((t.ia / max) * 100).toFixed(1)}%`;
        b.colonne.classList.toggle('visee', i === choisie);
      });
      const total = liste.reduce((s, t) => s + t.ia + t.contrats, 0);
      const contrats = liste.reduce((s, t) => s + t.contrats, 0);
      const t = liste[choisie];
      texte(detail, t
        ? `${barres[choisie].ilYA ? `Il y a ${barres[choisie].ilYA} s` : 'En ce moment'} : ${euros(t.ia + t.contrats)}${t.contrats ? `, dont ${euros(t.contrats)} de contrats` : ''}`
        : `${euros(total)} ces trois dernières minutes${contrats ? `, dont ${euros(contrats)} de contrats` : ''}`);
      const resume = `Argent gagné ces trois dernières minutes : ${euros(total)}, dont ${euros(contrats)} de contrats.`;
      if (cadre.getAttribute('aria-label') !== resume) cadre.setAttribute('aria-label', resume);
    };
    const legende = creer('p', { classe: 'legende' }, creer('span', { classe: 'ia', texte: 'Ton IA' }), creer('span', { classe: 'contrats', texte: 'Contrats' }));
    return [creer('figure', { classe: 'gains' }, creer('figcaption', {}, detail, legende), cadre, creer('p', { classe: 'temps' }, creer('span', { texte: 'il y a 3 min' }), creer('span', { texte: 'maintenant' }))), rendre];
  }
}
