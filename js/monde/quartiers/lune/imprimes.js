import { Planche, panneau } from '../planche.js';

/** Ce qui est écrit à la base lunaire. */

let feuille = null;

export function preparerImprimesLune(matieres) {
  if (feuille) return;
  feuille = new Planche(matieres, 'Lune', 1024);
  const { etiquettes: e } = feuille;
  e.texte('sas', 'SAS N° 1', { px: 64, espace: 8, graisse: 700 });
  e.texte('base', 'IA FACTORY, LUNE', { px: 84, espace: 12, graisse: 700 });
  e.dessin('doucement', 340, 170, panneau('#e8702c', 'SAUTE DOUCEMENT', 'Le plafond est en verre'));
  e.dessin('rover', 260, 90, panneau('#23272c', 'BIP 3', 'Livraisons et cailloux'));
}

export const coller = (...a) => feuille.coller(...a);
