import { catalogue } from '../logique/machines.js';
import { GAMMES } from '../textes.js';
import { classe, creer, euros } from './dom.js';
import { pointsForts } from './fiches.js';

/**
 * Le rayon des cartes graphiques : cinquante modèles, du moins cher au plus cher. On choisit une famille,
 * et la meilleure carte qu'on peut se payer passe devant toutes les autres.
 */

/** La liste se découpe par prix : [jusqu'à, titre]. */
const PALIERS = [
  [500, 'Moins de 500 €'], [2000, 'De 500 à 2 000 €'], [10000, 'De 2 000 à 10 000 €'], [100000, 'De 10 000 à 100 000 €'],
  [1e6, 'De 100 000 € à 1 million'], [1e7, 'De 1 à 10 millions'], [Infinity, 'Plus de 10 millions'],
];

/** Jusqu'à ce nombre, une liste se lit d'un coup d'œil : pas de titres. */
const COURTE = 8;

/** outils : ce que le laptop prête à ses pages. commander(niveau, qte, prix, vers) passe la commande. */
export function creerRayonCartes(partie, { vignette, veiller, suivre, commander, rafraichir }) {
  const ouverte = { pc: GAMMES.pc[0][0], tour: GAMMES.tour[0][0] };

  const nommer = (m, qte) => (qte > 1 ? `${m.nom} ×${qte}` : m.nom);

  function pied(m, qte, vers, attributs) {
    const prix = m.prix * qte;
    const achat = creer('button', { type: 'button', classe: 'achat', texte: 'Acheter', clic: () => commander(m.niveau, qte, prix, vers), ...attributs });
    veiller(achat, () => classe(achat, 'trop-cher', partie.etat.argent < prix));
    return creer('div', { classe: 'produit-pied' }, creer('strong', { texte: euros(prix) }), achat);
  }

  /** La plus puissante qu'on peut se payer. Rien dans ses moyens : combien il manque pour la première. */
  function conseil(cartes, qte, vers) {
    const m = cartes.filter((c) => c.prix * qte <= partie.etat.argent).reduce((a, b) => (a && a.tf >= b.tf ? a : b), null);
    if (!m) return suivre(creer('p', { classe: 'conseil' }), () => `Il te manque ${euros(Math.max(0, cartes[0].prix * qte - partie.etat.argent))} pour la première.`);
    return creer(
      'div', { classe: 'vedette' }, vignette(`carteGraphique-${m.niveau}`, ''),
      creer('div', {},
        creer('p', { classe: 'pourquoi', texte: 'La meilleure pour ton budget' }),
        creer('h3', { texte: nommer(m, qte) }),
        creer('p', { texte: pointsForts('carteGraphique', m).join(', ') }),
        creer('p', { classe: 'mot', texte: m.texte }),
        pied(m, qte, vers, { classe: 'achat plein', 'data-vedette': m.niveau })),
    );
  }

  const liste = (cartes, qte, vers) => creer('ul', { classe: 'cartes' }, ...cartes.map((m) => creer(
    'li', { classe: 'carte' }, vignette(`carteGraphique-${m.niveau}`, ''),
    creer('div', {},
      creer('div', { classe: 'carte-titre' }, creer('h3', { texte: nommer(m, qte) }), creer('span', { texte: pointsForts('carteGraphique', m).join(', ') })),
      creer('p', { classe: 'mot', texte: m.texte }),
      pied(m, qte, vers, { 'data-produit': `carteGraphique-${m.niveau}` })),
  )));

  function parPalier(cartes, qte, vers) {
    if (cartes.length <= COURTE) return [liste(cartes, qte, vers)];
    return PALIERS.flatMap(([a, titre], i) => {
      const groupe = cartes.filter((m) => m.prix * qte < a && m.prix * qte >= (PALIERS[i - 1]?.[0] ?? 0));
      return groupe.length ? [creer('h3', { classe: 'palier', texte: titre }), liste(groupe, qte, vers)] : [];
    });
  }

  /** site : « pc », ou « tour » pour les hangars, où vont aussi les modules professionnels. */
  function rayon(site, { vers, qte = 1 }) {
    const gamme = ouverte[site];
    const cartes = catalogue('carteGraphique').filter((m) => (site === 'tour' || !m.pro) && (gamme === 'toutes' || m.gamme === gamme));
    const familles = creer('nav', { classe: 'onglets gammes', 'aria-label': 'Familles de cartes' }, ...GAMMES[site].map(([id, nom]) => creer('button', {
      type: 'button', classe: id === gamme ? 'actif' : '', 'data-gamme': id, texte: nom, clic: () => { ouverte[site] = id; rafraichir(); },
    })));
    return [familles, conseil(cartes, qte, vers), ...parPalier(cartes, qte, vers)];
  }

  /** Ce qui est affiché, pour la manette : change avec la famille. */
  rayon.page = () => `${ouverte.pc}/${ouverte.tour}`;
  return rayon;
}
