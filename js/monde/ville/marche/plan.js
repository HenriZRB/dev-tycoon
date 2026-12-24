/**
 * Où se trouve le marché : quatre étals dans les coins de la place. Rien que des nombres, pour les règles comme pour le décor.
 * Repère d'un étal : u vers la droite du client, v vers lui, y vers le haut ; le marchand est derrière, du côté des v négatifs.
 */

const D = Math.PI / 2;

/** ry : où regarde l'étal, 0 vers le sud. l, de, a : largeur, et profondeur du décor sur v. */
function etal({ x, z, ry, l, de, a, marchand, produits, clients = [], ...reste }) {
  const [c, s] = [Math.round(Math.cos(ry)), Math.round(Math.sin(ry))];
  const point = (u, v, y = 0) => ({ x: x + u * c + v * s, y, z: z - u * s + v * c });
  const axe = c ? 'x' : 'z';
  const coins = [point(-l / 2 - 0.4, de - 0.3), point(l / 2 + 0.4, a + 0.5)];
  const bornes = marchand.bornes.map((u) => point(u, marchand.v)[axe]).sort((p, q) => p - q);
  return {
    x, z, ry, l, de, a, point,
    marchand: { ...point(marchand.u, marchand.v), cap: ry, axe, bornes },
    // Chaque produit garde aussi sa place dans l'étal (u, v, y), pour que le décor le pose là où on le touche.
    produits: produits.map((p) => ({ ...p, ...point(p.u, p.v, p.y) })),
    clients: clients.map(({ u, v, cap }) => ({ ...point(u, v), cap: ry + cap })),
    boite: { x0: Math.min(coins[0].x, coins[1].x), x1: Math.max(coins[0].x, coins[1].x), z0: Math.min(coins[0].z, coins[1].z), z1: Math.max(coins[0].z, coins[1].z) },
    ...reste,
  };
}

/** La table du brocanteur : son milieu, sa taille, son dessus, et le socle de la petite trouvaille. */
export const TABLE_BROCANTE = { u: -1.02, v: 0.33, l: 2.55, p: 0.82, y: 0.76, socle: { u: -0.06, v: 0.42, h: 0.05 } };

/** cap d'un client : PI face à l'étal. */
export const ETALS = {
  primeur: etal({
    x: -78.2, z: -15.5, ry: 0, l: 4, de: -1.45, a: 0.95,
    marchand: { u: 0.1, v: -1.0, bornes: [-1.35, 1.35] },
    produits: [
      { repas: 'pomme', u: -0.32, v: 0.72, y: 0.66, rayon: 0.26 },
      { repas: 'banane', u: 0.32, v: 0.72, y: 0.66, rayon: 0.26 },
      { repas: 'fraises', u: 0.96, v: 0.72, y: 0.66, rayon: 0.26 },
    ],
    clients: [{ u: -1.55, v: 1.62, cap: Math.PI + 0.12 }],
  }),
  fleuriste: etal({
    x: -82, z: -10.7, ry: D, l: 3.8, de: -1.45, a: 0.95,
    marchand: { u: 0.2, v: -1.0, bornes: [-1.1, 1.1] },
    produits: [
      { deco: 'tulipes', u: -0.63, v: 0.38, y: 1.1, rayon: 0.2 },
      { deco: 'roses', u: -0.21, v: 0.38, y: 1.1, rayon: 0.2 },
      { deco: 'tournesols', u: 0.23, v: 0.38, y: 1.1, rayon: 0.2 },
      { deco: 'lavande', u: 0.65, v: 0.38, y: 1.1, rayon: 0.2 },
    ],
    clients: [{ u: 1.55, v: 1.75, cap: Math.PI - 0.25 }],
  }),
  crepier: etal({
    x: -78.6, z: 15.4, ry: Math.PI, l: 2.6, de: -1.35, a: 0.6,
    marchand: { u: 0, v: -0.86, bornes: [-0.75, 0.75] },
    produits: [
      { repas: 'crepeSucre', u: -0.25, v: 0.35, y: 1.13, rayon: 0.14 },
      { repas: 'crepeChocolat', u: 0.03, v: 0.35, y: 1.13, rayon: 0.14 },
      { repas: 'crepeFraises', u: 0.31, v: 0.35, y: 1.13, rayon: 0.14 },
    ],
    clients: [{ u: -0.95, v: 1.35, cap: Math.PI + 0.3 }, { u: 2.0, v: 1.62, cap: Math.PI + 0.1 }],
  }),
  brocante: etal({
    x: -56.6, z: 15.6, ry: Math.PI, l: 4.6, de: -1.45, a: 1.2,
    marchand: { u: -0.9, v: -1.0, bornes: [-1.9, -0.1] },
    // lot : rang de la trouvaille du jour, au mur, au sol, puis sur la table
    produits: [
      { lot: 0, u: 0.95, v: -0.53, y: 1.36, rayon: 0.4 },
      { lot: 1, u: 1.74, v: 0.3, y: 0.5, rayon: 0.5 },
      { lot: 2, u: TABLE_BROCANTE.socle.u, v: TABLE_BROCANTE.socle.v, y: 0.98, rayon: 0.24 },
    ],
    clients: [{ u: -1.75, v: 1.6, cap: Math.PI - 0.1 }],
  }),
};

/** L'étal le plus proche de ce point, à moins de « marge » mètres, ou null. */
export function etalDe({ x, y, z }, marge = 2.4) {
  let [proche, reste] = [null, marge];
  if (y < 1.6) for (const [id, { boite: b }] of Object.entries(ETALS)) {
    const d = Math.max(b.x0 - x, x - b.x1, b.z0 - z, z - b.z1);
    if (d < reste) [proche, reste] = [id, d];
  }
  return proche;
}
