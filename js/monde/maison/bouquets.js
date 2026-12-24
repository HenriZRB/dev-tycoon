import { atelier, finir } from '../pieces/atelier.js';
import { BOUQUETS, poserFleurs, poserVase } from '../ville/marche/bouquets.js';

/** Les bouquets du marché, une fois chez soi. Repère : centre du vase, y = 0 dessous. */
const deco = (nom) => () => {
  const c = atelier();
  poserVase(c, nom, true);
  poserFleurs(c, nom, true);
  return finir(c);
};

export const FLEURIS = Object.fromEntries(Object.keys(BOUQUETS).map((nom) => [nom, deco(nom)]));
