/**
 * Un hangar, en mètres : son repère, ses rangées de tours. Rien d'affiché ici (voir plan.js pour la liste).
 */

/** Une tour de data center : largeur, hauteur, profondeur. */
export const TOUR = { l: 1.2, h: 2.3, p: 0.82 };

const D = Math.PI / 2;
/** D'une tour à la suivante dans une rangée : trop serré pour s'y glisser, les robots font le tour. */
const PAS = 1.8;

/**
 * « vers » : +1 si la façade regarde le sud, -1 le nord. Repère local : u vers la droite en entrant, v vers le fond depuis la façade.
 * places : [u, v, cap] de chaque tour, dans l'ordre où on les débloque. borne, tableau, bac, livraison : [u, v].
 * Pour les robots : meubles, ce qu'ils contournent en plus des tours [u, v, largeur, profondeur], et pauses, où ils attendent [u, v, cap].
 * quartier : où il se trouve (voir QUARTIERS). facade : son panneau { l, h, y } et la couleur de son rideau ; rien s'il n'a pas de rue devant lui.
 * Alors sortie : { v, texte }, la porte qui ramène en ville, et arrivee : [u, v], où l'on se pose.
 */
export function hangar({ x0, x1, z0, z1, vers, quartier = 'centre', ...reste }) {
  const cx = (x0 + x1) / 2;
  const zf = vers > 0 ? z1 : z0;
  const base = vers > 0 ? 0 : Math.PI;
  return {
    x0, x1, z0, z1, vers, cx, zf, base, quartier,
    l: x1 - x0,
    p: z1 - z0,
    /** Point du monde ; « cap » local : 0 regarde l'entrée, PI/2 vers la droite. */
    point: (u, v, y = 0, cap = 0) => ({ x: cx + u * vers, y, z: zf - vers * v, cap: base + cap }),
    ...reste,
  };
}

/** n tours alignées vers le fond à partir de v, toutes tournées vers la droite (cote 1) ou la gauche (-1). */
export const rangee = (u, v, n, cote, pas = PAS) => Array.from({ length: n }, (_, i) => [u, v + i * pas, cote * D]);

/** Deux rangées dos à dos, autour de u. */
export const ilot = (u, v, n, pas = PAS) => [...rangee(u - 0.45, v, n, -1, pas), ...rangee(u + 0.45, v, n, 1, pas)];
