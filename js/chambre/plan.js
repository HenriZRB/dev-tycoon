/** Plan de la chambre, en pixels du décor. (CX, SOL) est le pied du bureau, au centre. */
export const LARGEUR = 512;
export const HAUTEUR = 420;
export const CX = 256;
export const SOL = 300;

/** Zone à garder visible sur les plus petits écrans : bureau, dev, PC et robot. */
export const ZONE_UTILE = { x: CX - 73, y: SOL - 122, l: 146, h: 146 };

/** Position des objets qui bougent ou qui changent. */
export const PLACES = {
  ecran: { x: CX - 30, y: SOL - 114 },
  ecranBis: { x: CX - 65, y: SOL - 104 },
  tour: { x: CX + 36, y: SOL - 106 },
  tasse: { x: CX + 25, y: SOL - 65 },
  perso: { x: CX, y: SOL - 15 },
  chaise: { x: CX, y: SOL + 18 },
  robot: { x: CX - 54, y: SOL + 18 },
  chat: { x: CX - 128, y: SOL - 33 },
  neon: { x: CX + 98, y: SOL - 176 },
};

export const AMBIANCE = [0.2, 0.19, 0.33];

export const LAMPES = {
  ecran: { x: CX, y: SOL - 92, rx: 170, ry: 128, couleur: [0.62, 0.78, 0.92] },
  ecranBis: { x: CX - 52, y: SOL - 86, rx: 96, ry: 84, couleur: [0.5, 0.3, 0.42] },
  neon: { x: CX + 122, y: SOL - 164, rx: 74, ry: 58, couleur: [1.15, 0.16, 0.24] },
  bureau: { x: CX, y: SOL - 36, rx: 84, ry: 46, couleur: [0.8, 0.08, 0.14] },
  reveil: { x: CX - 92, y: SOL - 34, rx: 26, ry: 18, couleur: [0.6, 0.05, 0.08] },
  porte: { x: CX + 200, y: SOL + 2, rx: 44, ry: 14, couleur: [0.9, 0.6, 0.3] },
};

/** Lumière de l'écran sur les bords des objets placés devant lui. */
export const CONTRE_JOUR = { x: CX, y: SOL - 84, rx: 120, ry: 110, couleur: [0.75, 1.05, 1.35] };
