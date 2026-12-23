import { $, texte } from './dom.js';
import { entier, euros, eurosParSeconde } from './format.js';
import { ramTotale, cpuTotal, revenuPassif } from '../logique/economie.js';

/** Barre du haut : argent, revenu, RAM et CPU, visibles sur tous les écrans. */
export function creerBarre(partie) {
  const argent = $('argent');
  const revenu = $('revenu');
  const ram = $('jauge-ram').querySelector('.jauge-valeur');
  const cpu = $('jauge-cpu').querySelector('.jauge-valeur');

  return {
    rendre() {
      const { etat } = partie;
      texte(argent, euros(etat.argent));
      texte(revenu, eurosParSeconde(revenuPassif(etat)));
      texte(ram, `${ramTotale(etat)}\u00a0Go`);
      texte(cpu, entier(cpuTotal(etat)));
    },
  };
}
