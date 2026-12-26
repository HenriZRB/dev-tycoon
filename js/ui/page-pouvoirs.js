import { CONFIG } from '../config.js';
import { POUVOIRS } from '../logique/pouvoirs.js';
import { creer, euros } from './dom.js';

/**
 * Le site de Flottin, dans le Navigateur : les pouvoirs, leur prix, et celui qu'on a en main.
 * Un premier bocal s'achète à la boutique, où on l'essaie. Ceux qu'on a déjà se renforcent ici.
 */
export function creerPagePouvoirs(partie, { vignette, bouton, ouvrir }) {
  const { pouvoirs } = partie;
  const puis = (action) => () => { if (action()) ouvrir('navigateur'); };

  function fiche(id) {
    const { nom, texte, prix: { length: max } } = CONFIG.pouvoirs.liste[id];
    const [niveau, prix] = [pouvoirs.niveau(id), pouvoirs.prix(id)];
    const pied = creer('div', { classe: 'produit-pied' });
    if (!niveau) pied.append(creer('strong', { texte: euros(prix) }), creer('span', { texte: 'à la boutique' }));
    else {
      pied.append(pouvoirs.choisi === id ? creer('strong', { texte: 'En main' }) : bouton('Prendre', null, puis(() => pouvoirs.choisir(id)), { 'data-prendre': id }));
      if (prix !== null) pied.append(bouton(`Niveau ${niveau + 1}`, prix, puis(() => pouvoirs.acheter(id)), { 'data-niveau': id }));
    }
    return creer('li', { classe: 'produit' }, vignette(`pouvoir-${id}`, ''), creer('h3', { texte: nom }), creer('p', { texte: niveau ? `Niveau ${niveau} sur ${max}. ${texte}` : texte }), pied);
  }

  return (contenu) => contenu.append(
    creer('p', { classe: 'conseil', texte: pouvoirs.acquis.length
      ? 'Ceux que tu as déjà se renforcent ici. Pour les autres, passe à la boutique, dans ta rue : on essaie avant d’acheter.'
      : 'Des pouvoirs en bocal, depuis 1987. Passe à la boutique, dans ta rue : on essaie avant d’acheter, et c’est gratuit.' }),
    creer('ul', { classe: 'produits' }, ...POUVOIRS.map(fiche)),
  );
}
