import { CONFIG } from '../../config.js';
import { COMMERCES } from '../../monde/plan.js';
import { $ } from '../../ui/dom.js';

/**
 * L'essai chez Flottin. Sous un court fondu, on se retrouve dehors avec le pouvoir en main ;
 * quand le temps est passé, on revient devant son bocal.
 */

const { essai: DEHORS, produits } = COMMERCES.flottin;

/** libre() : le joueur est-il à jouer, et pas au laptop ou en pause ? surRetour() : il est de nouveau devant le bocal. */
export function creerEssai({ partie, joueur, pouvoirs, libre, message, surRetour }) {
  const { pouvoirs: regles } = partie;
  let ferme = false;

  function sousLeVoile(action) {
    ferme = true;
    $('voile').classList.add('ferme');
    setTimeout(() => {
      action();
      ferme = false;
      $('voile').classList.remove('ferme');
    }, 220);
  }

  partie.sur('essai-fini', ({ id }) => {
    if (!libre()) return;
    sousLeVoile(() => {
      const { x, z, sol } = produits.find((b) => b.pouvoir === id);
      pouvoirs.arreter();
      joueur.placer({ x, y: 0, z: z + 1.55, cap: Math.PI, tangage: Math.atan2(sol + 0.2 - 1.6, 1.55) });
      surRetour();
    });
  });

  return (id) => {
    if (ferme || !libre() || regles.essai) return;
    sousLeVoile(() => {
      joueur.placer(DEHORS);
      regles.essayer(id);
      message(`${CONFIG.pouvoirs.essai} secondes, c’est cadeau !`);
    });
  };
}
