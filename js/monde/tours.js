import { fusionner } from './fusion.js';
import { declarerModele } from './objets.js';
import { cablesLoin, cablesTour, etage, tour, tourLoin } from './pieces/baies.js';
import { carteDebout, carteLoin, sansVoisine } from './pieces/modules.js';
import { PALETTE, palette, paletteLoin, placeCarte } from './pieces/palettes.js';

/**
 * Tours de data center, palettes et cartes montées dessus. Chaque modèle existe en deux versions :
 * une très détaillée pour les tours toutes proches, une très légère pour les autres.
 */

export { etage, PALETTE, placeCarte, sansVoisine };

/** Montée, une pièce garde ses hélices à part pour les faire tourner. En main, tout est réuni : elle ne coûte presque rien. */
const fabrique = (faire) => (niveau, monte) => (monte ? faire(niveau, true) : fusionner(faire(niveau, false)));

declarerModele('tour', fabrique(tour));
declarerModele('palette', fabrique(palette));
declarerModele('cartePalette', fabrique((niveau) => carteDebout(niveau)));
declarerModele('carteVoisine', (niveau) => carteDebout(niveau, true));
declarerModele('tourLoin', tourLoin);
declarerModele('paletteLoin', paletteLoin);
declarerModele('carteLoin', carteLoin);
declarerModele('cablesTour', cablesTour);
declarerModele('cablesLoin', cablesLoin);
