import { Group } from '../lib/three.js';
import { fusionner } from './fusion.js';
import { modele } from './objets.js';
import { etage, placeCarte } from './tours.js';

/**
 * De loin, une tour allumée n'est plus qu'une silhouette : carcasse, câbles, palettes et cartes d'un seul tenant, en quatre matières.
 * Toutes les tours pareilles se dessinent en une fois : un hangar plein coûte à peine plus qu'une tour.
 */

/** Matières qu'on ne distingue plus à cinq mètres : une seule les remplace. */
const UNIES = ['grain', 'brosse', 'metal', 'plastique', 'laque', 'tresse', 'mat', 'grille'];

/** Ce qui distingue deux tours vues de loin. */
export const silhouette = (m) => [m.niveau, ...m.palettes.map((p) => (p ? `${p.niveau}:${p.gpu.join('.')}` : ''))].join('/');

/** Le modèle réuni d'une tour comme celle-ci, un maillage par matière. */
export function mouler(m, matieres) {
  const g = new Group();
  const poser = (type, niveau, x = 0, y = 0, z = 0) => {
    const o = modele(type, niveau, true);
    o.position.set(x, y, z);
    g.add(o);
  };
  poser('tourLoin', m.niveau);
  poser('cablesLoin', 0);
  m.palettes.forEach((palette, i) => {
    if (!palette) return;
    poser('paletteLoin', palette.niveau, 0, etage(i));
    palette.gpu.forEach((carte, r) => {
      const c = placeCarte(palette.niveau, r);
      poser('carteLoin', carte, c.x, etage(i) + c.y, c.z);
    });
  });
  const unies = new Set(UNIES.map((nom) => matieres[nom]));
  return fusionner(g, { matierePale: matieres.pale, remplacer: (x) => (unies.has(x) ? matieres.plastique : x) });
}
