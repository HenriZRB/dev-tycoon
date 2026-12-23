import { $, texte, classe, cache, attribut, remplir, surTape } from './dom.js';
import { entier, nombre, euros, pluriel, typo } from './format.js';
import { projetCourant, projetPret, lignesParClic } from '../logique/economie.js';

/** Panneau du projet en cours : jauge, bouton Coder et bouton Publier. */
export function creerPanneauProjet(partie, { taper }) {
  const nom = $('projet-nom');
  const compte = $('projet-compte');
  const barre = $('projet-barre');
  const note = $('projet-note');
  const coder = $('bouton-coder');
  const publier = $('bouton-publier');

  surTape(coder, taper);
  publier.addEventListener('click', () => partie.publier());

  const conseil = (etat, projet) => {
    if (!projet) return 'Tout est publié. La suite arrive.';
    if (projetPret(etat)) return 'C’est prêt. Publie !';
    if (etat.publies === 0 && etat.stats.clics === 0) return 'Tape sur Coder, ou n’importe où dans la chambre.';
    return '';
  };

  return {
    rendre() {
      const { etat } = partie;
      const projet = projetCourant(etat);
      const pret = projetPret(etat);

      texte(nom, projet ? projet.nom : 'Plus de projet');
      const total = projet ? projet.lignes : 0;
      texte(compte, projet ? `${entier(etat.lignesProjet)} / ${entier(total)} lignes` : '');
      const part = projet ? etat.lignesProjet / total : 0;
      remplir(barre, part);
      attribut(barre, 'aria-valuenow', String(Math.floor(part * 100)));

      const aide = typo(conseil(etat, projet));
      cache(note, aide === '');
      texte(note, aide);

      const lignes = lignesParClic(etat);
      texte(coder.lastElementChild, `+${nombre(lignes)}\u00a0${pluriel(lignes, 'ligne')}`);
      classe(coder, 'touche-accent', !pret);

      publier.disabled = !pret;
      classe(publier, 'touche-accent', pret);
      classe(publier, 'appel', pret);
      texte(publier.lastElementChild, projet ? `+${euros(projet.prime)}` : '');
    },
  };
}
