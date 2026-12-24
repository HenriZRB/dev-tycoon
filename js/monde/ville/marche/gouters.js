import { bananeEntamee, bananeEntiere } from './bananes.js';
import { cornet } from './crepes.js';
import { barquette, pomme, pommeEntamee } from './fruits.js';

/**
 * Ce qui se mange au marché, à tenir en main. entamer(bouchees) : la même chose, de moins en moins.
 * part : longueur mangée à la fin, 0 si la bouchée ne raccourcit rien. bouche, haut : angles et hauteur de l'objet devant la bouche.
 */
const crepe = (garniture) => ({ faire: () => cornet(garniture), entamer: (n) => cornet(garniture, n), part: 0.6, haut: 0.1, bouche: [0.8, -Math.PI / 2, -Math.PI / 2] });
export const GOUTERS = {
  pomme: { faire: () => pomme({ fin: true }), entamer: pommeEntamee, part: 0.35 },
  banane: { faire: bananeEntiere, entamer: bananeEntamee, part: 0.75 },
  fraises: { faire: () => barquette({ fin: true }), entamer: (n) => barquette({ fin: true, reste: [13, 9, 6, 2][n] }), part: 0 },
  crepeSucre: crepe('sucre'),
  crepeChocolat: crepe('chocolat'),
  crepeFraises: crepe('fraises'),
};
