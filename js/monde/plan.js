/**
 * Plan du monde, en mètres. x va vers l'est, z vers le sud (la rue), y vers le haut.
 * La rue est l'axe z = 0. L'appartement est au premier étage, côté nord.
 */

export const APPART = { x0: -3.4, x1: 3.4, z0: -13.4, z1: -7.2, y: 3.2, h: 2.75 };

/** Porte d'entrée, sur le mur est. */
export const PORTE = { x: 3.4, de: -12.95, a: -12.02, haut: 2.08 };

/** Palier extérieur et escalier vers la rue. */
export const PALIER = { x0: 3.55, x1: 6.1, z0: -13.4, z1: -11.6 };
export const ESCALIER = { x0: 4.75, x1: 6.1, haut: -11.6, bas: -7.1, marches: 16 };

export const DEPART = { x: 1.9, y: 3.2, z: -10.9, cap: -0.62, tangage: -0.06 };

/** Où chaque lieu reçoit ses colis. */
export const LIVRAISONS = {
  appart: { x: 4.35, y: 3.2, z: -12.45 },
};

/** Établi de l'appartement : quatre emplacements de PC, face au sud. */
export const ETABLI = { x0: -0.72, x1: 2.72, z: -13.0, y: 4.0, profondeur: 0.78 };

/** Emplacements de machines de chaque lieu. cap : rotation autour de y, 0 = face au sud. */
export const EMPLACEMENTS = {
  appart: [-0.28, 0.57, 1.42, 2.27].map((x) => ({ x, y: ETABLI.y, z: -13.0, cap: 0 })),
};

/** Objets fixes avec lesquels on interagit. */
export const OBJETS = {
  laptop: { x: -0.35, y: 3.98, z: -7.72 },
  tableau: { x: 3.36, y: 4.75, z: -11.35 },
  bac: { x: 3.0, y: 3.2, z: -10.65 },
  cables: { x: -0.95, y: 4.62, z: -13.33 },
};
