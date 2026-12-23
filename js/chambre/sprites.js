import { toile, rect, bloc, ellipse, trait, dessin } from './pixels.js';

/** Objets et personnages de la chambre. Chaque fonction renvoie un contexte 2D prêt à éclairer. */

/* Écrans */

export const ECRAN = { l: 60, h: 58, dalle: { x: 3, y: 3, l: 54, h: 33 } };

export function ecran() {
  const ctx = toile(ECRAN.l, ECRAN.h);
  bloc(ctx, '#4a4660', 0, 0, 60, 40, 1);
  rect(ctx, '#6b668a', 1, 0, 58, 1);
  rect(ctx, '#2c2940', 1, 38, 58, 2);
  rect(ctx, '#0a0c16', 3, 3, 54, 33);
  rect(ctx, '#ff2e3e', 53, 38, 2, 1);
  // Pied
  rect(ctx, '#3a3652', 26, 40, 8, 13);
  rect(ctx, '#57527a', 26, 40, 2, 13);
  bloc(ctx, '#4a4660', 16, 53, 28, 4, 1);
  rect(ctx, '#6b668a', 17, 53, 26, 1);
  return ctx;
}

export const ECRAN_BIS = { l: 28, h: 48, dalle: { x: 2, y: 2, l: 24, h: 35 } };

/** Le deuxième écran est posé à la verticale, comme chez les vrais. */
export function ecranBis() {
  const ctx = toile(ECRAN_BIS.l, ECRAN_BIS.h);
  bloc(ctx, '#4a4660', 0, 0, 28, 40, 1);
  rect(ctx, '#6b668a', 1, 0, 26, 1);
  rect(ctx, '#0a0c16', 2, 2, 24, 35);
  rect(ctx, '#3a3652', 11, 40, 6, 4);
  bloc(ctx, '#4a4660', 5, 44, 18, 3, 1);
  return ctx;
}

/* Tour du PC : barrettes et refroidissement suivent les achats */

export const TOUR = { l: 34, h: 50, images: 3 };

function ventilateur(ctx, cx, cy, rayon, image, pales, moyeu) {
  ellipse(ctx, '#0d0c15', cx, cy, rayon, rayon);
  const angle = (image / 3) * (Math.PI / 2);
  for (let i = 0; i < 4; i += 1) {
    const a = angle + (i * Math.PI) / 2;
    trait(ctx, pales, cx + Math.cos(a) * 1.5, cy + Math.sin(a) * 1.5,
      cx + Math.cos(a + 0.35) * (rayon - 1), cy + Math.sin(a + 0.35) * (rayon - 1), 1);
  }
  rect(ctx, moyeu, cx, cy, 1, 1);
}

export function tour(ram, cpu, image) {
  const ctx = toile(TOUR.l, TOUR.h);
  bloc(ctx, '#423e58', 0, 0, 34, 48, 1);
  rect(ctx, '#605b7e', 1, 0, 32, 1);
  rect(ctx, '#2b283d', 1, 46, 32, 2);
  rect(ctx, '#1e1b2b', 3, 48, 5, 2);
  rect(ctx, '#1e1b2b', 26, 48, 5, 2);
  // Façade
  rect(ctx, '#35314a', 27, 2, 6, 44);
  for (let y = 5; y < 34; y += 2) rect(ctx, '#211e31', 28, y, 4, 1);
  rect(ctx, '#ff2e3e', 29, 38, 2, 2);
  // Vitre latérale
  rect(ctx, '#12101c', 2, 3, 24, 41);
  rect(ctx, '#1f3b3a', 3, 4, 22, 27);
  rect(ctx, '#2a4f4b', 3, 4, 22, 1);
  for (const [x, y] of [[4, 6], [14, 28], [20, 29], [5, 27], [9, 29]]) rect(ctx, '#3f7a70', x, y, 2, 1);
  // Carte graphique
  rect(ctx, '#5b5772', 3, 23, 16, 4);
  rect(ctx, '#7b7698', 3, 23, 16, 1);
  // Alimentation
  rect(ctx, '#2a273b', 3, 33, 22, 10);
  for (let x = 5; x < 23; x += 3) rect(ctx, '#1b1928', x, 36, 1, 5);

  // Refroidissement du processeur
  if (cpu === 0) {
    ventilateur(ctx, 9, 13, 3, image, '#8d88a8', '#c6c1dc');
  } else if (cpu === 1) {
    rect(ctx, '#8883a3', 4, 8, 11, 11);
    ventilateur(ctx, 9, 13, 5, image, '#d5d0ea', '#ff2e3e');
  } else if (cpu === 2) {
    trait(ctx, '#0b0a12', 11, 12, 16, 6, 2);
    trait(ctx, '#0b0a12', 11, 15, 18, 7, 2);
    rect(ctx, '#57527a', 4, 5, 15, 2);
    ellipse(ctx, '#3a3652', 9, 14, 5, 5);
    ellipse(ctx, '#ff2e3e', 9, 14, 4, 4);
    ellipse(ctx, '#1a1724', 9, 14, 2, 2);
    rect(ctx, image === 1 ? '#ffffff' : '#ffb3b9', 9 + [0, 1, 0][image], 14 + [-3, 0, 3][image], 1, 1);
  } else {
    trait(ctx, '#ff2e3e', 13, 11, 20, 5, 2);
    trait(ctx, '#ff2e3e', 13, 16, 20, 21, 2);
    trait(ctx, '#ff8a93', 5, 14, 3, 5, 1);
    rect(ctx, '#8d88b0', 3, 4, 19, 2);
    ellipse(ctx, '#5a1220', 9, 13, 6, 6);
    ellipse(ctx, '#ff2e3e', 9, 13, 5, 5);
    ellipse(ctx, ['#ffb3b9', '#ffe4e6', '#ffffff'][image], 9, 13, 3, 3);
    rect(ctx, '#ffffff', 9, 13, 1, 1);
  }

  // Une barrette par palier de RAM
  for (let i = 0; i <= ram; i += 1) {
    const x = 16 + i * 2;
    rect(ctx, '#0d0c15', x, 8, 1, 13);
    rect(ctx, '#b9b4d2', x, 9, 1, 11);
    rect(ctx, (image + i) % 3 === 0 && ram > 1 ? '#ffd2d5' : '#ff2e3e', x, 8, 1, 3);
  }
  // Reflet de la vitre
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  for (let y = 0; y < 41; y += 1) {
    const x = 20 - Math.floor(y / 2);
    ctx.fillRect(Math.max(2, x), 3 + y, 3, 1);
  }
  return ctx;
}

/** Points lumineux de la tour, repeints après l'éclairage pour qu'ils brillent dans le noir. */
export function lumieresTour(ram, cpu, image) {
  const ctx = toile(TOUR.l, TOUR.h);
  rect(ctx, '#ff2e3e', 29, 38, 2, 2);
  for (let i = 0; i <= ram; i += 1) {
    rect(ctx, (image + i) % 3 === 0 && ram > 1 ? '#ffd2d5' : '#ff2e3e', 16 + i * 2, 8, 1, 3);
  }
  if (cpu === 1) rect(ctx, '#ff2e3e', 9, 13, 1, 1);
  if (cpu === 2) {
    for (let a = 0; a < 16; a += 1) {
      const x = Math.round(9 + Math.cos((a * Math.PI) / 8) * 4);
      const y = Math.round(14 + Math.sin((a * Math.PI) / 8) * 4);
      rect(ctx, (a + image * 3) % 8 === 0 ? '#ffe4e6' : '#ff2e3e', x, y, 1, 1);
    }
  }
  if (cpu === 3) {
    trait(ctx, '#ff2e3e', 14, 10, 20, 5, 1);
    trait(ctx, '#ff2e3e', 14, 17, 20, 21, 1);
    ellipse(ctx, '#ff2e3e', 9, 13, 5, 5);
    ellipse(ctx, ['#ffb3b9', '#ffe4e6', '#ffffff'][image], 9, 13, 3, 3);
  }
  return ctx;
}

/* Tasse */

export function tasse() {
  const ctx = toile(10, 9);
  dessin(ctx, { r: '#ff4a58', o: '#b01c2a', c: '#4a2a1c', b: '#ffe9ea' }, [
    '.cccccc...',
    'rrrrrrro..',
    'rrrrrrrooo',
    'rrbrbrro.o',
    'rrrbrrro.o',
    'rrbrbrrooo',
    'rrrrrrro..',
    'orrrrroo..',
    '.oooooo...',
  ]);
  return ctx;
}

/* Le dev, vu de dos */

export const PERSO = { l: 72, h: 96, x: 36, y: 92 };

const TETE = [
  '.......cc.........',
  '....ccHHHHc.c.....',
  '...cHHLHHHHHHc....',
  '..KKKKKKKKKKKKKK..',
  '.KKHLLHHHHHHHHhKK.',
  '.KHLLHHHLHHHHHHhK.',
  '.KHLHHHLHHHhHHHhK.',
  '.KHHHHLHHHhHHHhhK.',
  'RRHHHLHHHhHHHhhhRR',
  'RRHHHHHHhHHHhHHhRR',
  'RrHHhHHhHHHhHHhhrR',
  'RrHhHHhHHHhHHhhhrR',
  'RrHhHHhHHhHHhhhhrR',
  '.rhHHhHHhHHhHhhhr.',
  '..hHhHHhHHhHhhhh..',
  '..hhhHhhHhhHhhhh..',
  '...shhShhShhSss...',
  '.....sSSSSSSs.....',
  '......sSSSSs......',
];

const COULEURS_TETE = {
  c: '#7b4a34', H: '#70432f', h: '#53301f', L: '#946046',
  S: '#e6ab86', s: '#b97e5e', K: '#2a2738', R: '#ff3d4c', r: '#b01c2a',
};

/** Demi-largeur du buste, ligne par ligne, des épaules à l'assise. */
const BUSTE = [
  8, 11, 13, 14, 15, 15, 16, 16, 16, 16, 16, 15, 15, 15, 15, 14, 14, 14, 14, 14, 14, 13, 13, 13,
  13, 13, 13, 13, 13, 13, 13, 13, 14, 14, 14, 14, 14, 15, 15, 15, 15, 15, 14, 14, 13,
];

const SWEAT = { base: '#5a6184', ombre: '#454b6b', clair: '#6f779f' };

/** Bras : épaule, coude et main, en décalage par rapport au haut du buste. */
const POSES = {
  clavier: { coude: [22, 20], main: [19, 5] },
  frappe: { coude: [23, 19], main: [19, 3] },
  boire: { coude: [21, 10], main: [10, -7] },
  leve: { coude: [22, -4], main: [19, -21] },
  leveHaut: { coude: [22, -6], main: [17, -25] },
  tete: { coude: [23, -1], main: [11, -13] },
};

function bras(ctx, cote, pose, ox, oy) {
  const { coude, main } = POSES[pose];
  const px = (v) => ox + cote * v;
  const avant = pose === 'clavier' || pose === 'frappe';
  // Avant-bras puis bras, pour que le coude passe devant
  trait(ctx, SWEAT.ombre, px(coude[0]), oy + coude[1], px(main[0]), oy + main[1] + (avant ? 2 : 1), 5);
  trait(ctx, SWEAT.base, px(12), oy + 6, px(coude[0]), oy + coude[1], 6);
  trait(ctx, SWEAT.clair, px(14), oy + 4, px(coude[0]), oy + coude[1] - 2, 2);
  // Main
  rect(ctx, '#e6ab86', px(main[0]) - 2, oy + main[1] - 2, 4, 4);
  rect(ctx, '#b97e5e', px(main[0]) - 2, oy + main[1] + 1, 4, 1);
}

export function perso({ gauche = 'clavier', droite = 'clavier', tete = [0, 0], buste = 0 } = {}) {
  const ctx = toile(PERSO.l, PERSO.h);
  const ox = PERSO.x;
  const oy = PERSO.y - BUSTE.length + buste;
  const mainsDevant = gauche === 'tete' || droite === 'tete';
  if (!mainsDevant) {
    bras(ctx, -1, gauche, ox, oy);
    bras(ctx, 1, droite, ox, oy);
  }
  // Buste
  BUSTE.forEach((demi, j) => {
    const y = oy + j;
    if (y >= PERSO.y) return;
    rect(ctx, SWEAT.base, ox - demi, y, demi * 2, 1);
    rect(ctx, SWEAT.ombre, ox - demi, y, 3, 1);
    rect(ctx, SWEAT.ombre, ox + demi - 3, y, 3, 1);
  });
  for (let j = 12; j < 40; j += 1) if (j % 7 < 5) rect(ctx, SWEAT.ombre, ox - 9 + Math.floor(j / 9), oy + j, 1, 1);
  for (let j = 14; j < 40; j += 1) if (j % 6 < 4) rect(ctx, SWEAT.ombre, ox + 8 - Math.floor(j / 10), oy + j, 1, 1);
  rect(ctx, SWEAT.ombre, ox - 13, oy + 40, 26, 1);
  // Motif « </> » dans le dos
  dessin(ctx, { r: '#ff4a58' }, [
    '..r...r.r..',
    '.r....r..r.',
    'r....r....r',
    '.r...r...r.',
    '..r.r...r..',
  ], ox - 6, oy + 19);
  // Capuche
  bloc(ctx, SWEAT.ombre, ox - 9, oy + 1, 18, 9, 3);
  bloc(ctx, SWEAT.clair, ox - 8, oy + 1, 16, 2, 1);
  bloc(ctx, '#373c57', ox - 6, oy + 2, 12, 4, 2);
  // Tête
  dessin(ctx, COULEURS_TETE, TETE, ox - 9 + tete[0], oy - 17 + tete[1]);
  if (mainsDevant) {
    bras(ctx, -1, gauche, ox, oy);
    bras(ctx, 1, droite, ox, oy);
  }
  return ctx;
}

/* Chaises : une par niveau */

export const CHAISE = { l: 72, h: 104, x: 36, y: 100 };

function pietement(ctx, couleur, clair, ombre) {
  const { x, y } = CHAISE;
  rect(ctx, ombre, x - 2, y - 24, 5, 16);
  rect(ctx, clair, x - 2, y - 24, 1, 16);
  trait(ctx, couleur, x, y - 9, x - 17, y - 4, 3);
  trait(ctx, couleur, x, y - 9, x + 17, y - 4, 3);
  trait(ctx, couleur, x, y - 9, x - 6, y - 2, 3);
  trait(ctx, couleur, x, y - 9, x + 6, y - 2, 3);
  trait(ctx, clair, x - 15, y - 6, x, y - 10, 1);
  for (const dx of [-19, -8, 5, 16]) bloc(ctx, '#17141f', x + dx, y - 4 + (Math.abs(dx) < 10 ? 1 : 0), 4, 4, 1);
}

const dossierArrondi = (ctx, couleur, y0, y1, demi, rogne) =>
  bloc(ctx, couleur, CHAISE.x - demi, y0, demi * 2, y1 - y0, rogne);

const CHAISES = [
  // 0 : tabouret de cuisine
  (ctx) => {
    const { x, y } = CHAISE;
    trait(ctx, '#7c5038', x - 11, y - 30, x - 15, y - 1, 3);
    trait(ctx, '#7c5038', x + 11, y - 30, x + 15, y - 1, 3);
    trait(ctx, '#5f3b29', x, y - 30, x, y - 4, 3);
    rect(ctx, '#8f5f44', x - 13, y - 13, 27, 2);
    bloc(ctx, '#9c6a4c', x - 16, y - 33, 32, 6, 2);
    rect(ctx, '#bd8662', x - 14, y - 33, 28, 1);
  },
  // 1 : chaise de bureau d'occasion, rafistolée
  (ctx) => {
    const { x, y } = CHAISE;
    pietement(ctx, '#4b4860', '#6a6684', '#353248');
    rect(ctx, '#353248', x - 2, y - 44, 4, 14);
    bloc(ctx, '#3d6b63', x - 16, y - 32, 32, 8, 2);
    rect(ctx, '#57897f', x - 14, y - 32, 28, 1);
    dossierArrondi(ctx, '#3d6b63', y - 60, y - 40, 13, 3);
    dossierArrondi(ctx, '#4a7d74', y - 58, y - 43, 11, 2);
    rect(ctx, '#d9d4e6', x + 2, y - 57, 8, 3);
    rect(ctx, '#bcb6cf', x + 2, y - 55, 8, 1);
    trait(ctx, '#2c4f49', x - 8, y - 46, x - 4, y - 50, 1);
  },
  // 2 : siège ergonomique en maille
  (ctx) => {
    const { x, y } = CHAISE;
    pietement(ctx, '#9a96b4', '#c2bed8', '#6d6987');
    rect(ctx, '#6d6987', x - 2, y - 40, 4, 10);
    bloc(ctx, '#565173', x - 17, y - 33, 34, 8, 2);
    rect(ctx, '#746f94', x - 15, y - 33, 30, 1);
    dossierArrondi(ctx, '#a5a1bf', y - 72, y - 36, 15, 4);
    dossierArrondi(ctx, '#37324c', y - 69, y - 38, 13, 3);
    for (let j = 0; j < 30; j += 1) {
      for (let i = -12; i < 12; i += 1) {
        if ((i + j) % 2 === 0) rect(ctx, '#5a5478', x + i, y - 68 + j, 1, 1);
      }
    }
    bloc(ctx, '#a5a1bf', x - 11, y - 50, 22, 4, 1);
    for (const cote of [-1, 1]) {
      rect(ctx, '#6d6987', x + cote * 19 - 1, y - 46, 2, 14);
      bloc(ctx, '#37324c', x + cote * 19 - 3, y - 48, 6, 3, 1);
    }
  },
  // 3 : fauteuil gamer
  (ctx) => {
    const { x, y } = CHAISE;
    pietement(ctx, '#3a3548', '#ff4a58', '#2a2636');
    bloc(ctx, '#2c2838', x - 19, y - 34, 38, 9, 3);
    rect(ctx, '#ff3d4c', x - 17, y - 27, 34, 1);
    dossierArrondi(ctx, '#2c2838', y - 78, y - 32, 15, 4);
    bloc(ctx, '#2c2838', x - 18, y - 70, 36, 18, 4);
    bloc(ctx, '#ff3d4c', x - 17, y - 68, 5, 14, 2);
    bloc(ctx, '#ff3d4c', x + 12, y - 68, 5, 14, 2);
    trait(ctx, '#ff3d4c', x - 12, y - 52, x - 10, y - 34, 2);
    trait(ctx, '#ff3d4c', x + 12, y - 52, x + 10, y - 34, 2);
    bloc(ctx, '#3d3850', x - 9, y - 74, 18, 38, 3);
    for (let j = 0; j < 5; j += 1) rect(ctx, '#2c2838', x - 7, y - 62 + j * 6, 14, 1);
    bloc(ctx, '#ff3d4c', x - 6, y - 73, 5, 3, 1);
    bloc(ctx, '#ff3d4c', x + 1, y - 73, 5, 3, 1);
    for (const cote of [-1, 1]) {
      rect(ctx, '#3a3548', x + cote * 21 - 1, y - 46, 3, 14);
      bloc(ctx, '#2c2838', x + cote * 21 - 3, y - 49, 7, 4, 1);
    }
  },
  // 4 : fauteuil de PDG en cuir
  (ctx) => {
    const { x, y } = CHAISE;
    pietement(ctx, '#c9c4dc', '#f1eefb', '#8f8aa8');
    bloc(ctx, '#6e3d2a', x - 20, y - 36, 40, 11, 3);
    rect(ctx, '#945a40', x - 17, y - 36, 34, 1);
    dossierArrondi(ctx, '#5b3122', y - 80, y - 33, 19, 6);
    dossierArrondi(ctx, '#7f4a33', y - 78, y - 35, 17, 5);
    for (let j = 0; j < 4; j += 1) {
      const by = y - 72 + j * 10;
      rect(ctx, '#5b3122', x - 14, by + 5, 28, 1);
      for (let i = -2; i <= 2; i += 1) {
        rect(ctx, '#e0b95c', x + i * 6 + (j % 2 ? 3 : 0) - (j % 2 && i === 2 ? 30 : 0), by, 1, 1);
      }
    }
    rect(ctx, '#a96b4e', x - 12, y - 78, 24, 1);
    for (const cote of [-1, 1]) {
      bloc(ctx, '#6e3d2a', x + cote * 22 - 4, y - 50, 8, 7, 2);
      rect(ctx, '#945a40', x + cote * 22 - 3, y - 50, 6, 1);
      rect(ctx, '#8f8aa8', x + cote * 22 - 1, y - 43, 3, 10);
    }
  },
  // 5 : trône du code
  (ctx) => {
    const { x, y } = CHAISE;
    const or = '#e9b949';
    const clair = '#ffe08a';
    const ombre = '#a87722';
    for (const cote of [-1, 1]) {
      rect(ctx, ombre, x + cote * 17 - 2, y - 30, 5, 29);
      rect(ctx, or, x + cote * 17 - 2, y - 30, 3, 29);
      bloc(ctx, or, x + cote * 17 - 4, y - 4, 9, 4, 1);
      rect(ctx, ombre, x + cote * 21 - 2, y - 92, 5, 62);
      rect(ctx, or, x + cote * 21 - 2, y - 92, 3, 62);
      rect(ctx, clair, x + cote * 21 - 2, y - 92, 1, 62);
      ellipse(ctx, or, x + cote * 21, y - 95, 3, 3);
      rect(ctx, '#ff3d4c', x + cote * 21, y - 96, 2, 2);
      bloc(ctx, or, x + cote * 24 - 4, y - 50, 9, 5, 1);
      rect(ctx, ombre, x + cote * 24 - 1, y - 45, 3, 14);
    }
    bloc(ctx, ombre, x - 21, y - 36, 42, 11, 2);
    bloc(ctx, or, x - 21, y - 36, 42, 9, 2);
    rect(ctx, clair, x - 19, y - 36, 38, 1);
    rect(ctx, '#c42537', x - 17, y - 33, 34, 3);
    bloc(ctx, or, x - 19, y - 80, 38, 46, 4);
    rect(ctx, clair, x - 15, y - 80, 30, 1);
    bloc(ctx, '#8f1826', x - 15, y - 76, 30, 39, 3);
    bloc(ctx, '#c42537', x - 14, y - 75, 28, 37, 3);
    for (let j = 0; j < 4; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const bx = x + i * 9 + (j % 2 ? 4 : 0);
        if (Math.abs(bx - x) < 12) rect(ctx, clair, bx, y - 69 + j * 8, 2, 2);
      }
    }
    dessin(ctx, { o: clair }, ['..o...o...', '.o...o..o.', 'o....o...o', '.o..o...o.', '..o.o..o..'], x - 5, y - 45);
  },
];

export function chaise(niveau) {
  const ctx = toile(CHAISE.l, CHAISE.h);
  CHAISES[niveau](ctx);
  return ctx;
}

/* Codeur IA : cinq robots de plus en plus sûrs d'eux */

export const ROBOT = { l: 48, h: 72, x: 24, y: 68, images: 2 };

const METAL = { base: '#a9a4c4', clair: '#d8d3ee', ombre: '#6f6a8c', sombre: '#3a3652' };

function oeil(ctx, x, y, l, h) {
  rect(ctx, '#14111d', x - 1, y - 1, l + 2, h + 2);
  rect(ctx, '#ff2e3e', x, y, l, h);
}

const ROBOTS = [
  // 1 : stagiaire, posé sur sa caisse
  (ctx, image) => {
    const { x, y } = ROBOT;
    rect(ctx, '#a87a4c', x - 11, y - 14, 22, 14);
    rect(ctx, '#d1a26e', x - 11, y - 14, 22, 2);
    rect(ctx, '#8d6640', x - 1, y - 14, 2, 14);
    bloc(ctx, METAL.base, x - 7, y - 28, 14, 13, 2);
    rect(ctx, METAL.clair, x - 5, y - 28, 10, 1);
    oeil(ctx, x - 3, y - 24, 6, 3);
    rect(ctx, METAL.ombre, x, y - 32, 1, 4);
    rect(ctx, '#ff2e3e', x - 1, y - 33 + image, 2, 2);
    rect(ctx, METAL.ombre, x - 9, y - 21 + image, 2, 4);
    rect(ctx, METAL.ombre, x + 7, y - 20 - image, 2, 4);
    rect(ctx, '#2a2738', x - 6, y - 17, 12, 2);
  },
  // 2 : junior
  (ctx, image) => {
    const { x, y } = ROBOT;
    rect(ctx, '#a87a4c', x - 12, y - 12, 24, 12);
    rect(ctx, '#d1a26e', x - 12, y - 12, 24, 2);
    bloc(ctx, METAL.ombre, x - 8, y - 26, 16, 14, 2);
    bloc(ctx, METAL.base, x - 7, y - 26, 14, 12, 2);
    rect(ctx, '#ff2e3e', x - 2, y - 21, 4, 2);
    bloc(ctx, METAL.base, x - 9, y - 41, 18, 14, 3);
    rect(ctx, METAL.clair, x - 6, y - 41, 12, 1);
    oeil(ctx, x - 6, y - 36, 4, 4);
    oeil(ctx, x + 2, y - 36, 4, 4);
    trait(ctx, METAL.ombre, x + 4, y - 41, x + 7, y - 47, 1);
    rect(ctx, '#ff2e3e', x + 6, y - 49, 3, 3);
    trait(ctx, METAL.clair, x - 9, y - 24, x - 13, y - 16 + image * 2, 2);
    trait(ctx, METAL.clair, x + 9, y - 24, x + 13, y - 14 - image * 2, 2);
    rect(ctx, '#2a2738', x - 10, y - 14, 20, 2);
  },
  // 3 : confirmé, il tient debout
  (ctx, image) => {
    const { x, y } = ROBOT;
    for (const cote of [-1, 1]) {
      rect(ctx, METAL.ombre, x + cote * 5 - 2, y - 14, 4, 11);
      bloc(ctx, METAL.sombre, x + cote * 5 - 3, y - 4, 7, 4, 1);
    }
    bloc(ctx, METAL.ombre, x - 11, y - 34, 22, 21, 3);
    bloc(ctx, METAL.base, x - 10, y - 34, 20, 18, 3);
    rect(ctx, METAL.sombre, x - 6, y - 30, 12, 8);
    rect(ctx, '#ff2e3e', x - 5, y - 28 + image, 7, 1);
    rect(ctx, '#ff8a93', x - 5, y - 26 + image, 4, 1);
    bloc(ctx, METAL.base, x - 10, y - 51, 20, 15, 4);
    rect(ctx, METAL.clair, x - 6, y - 51, 12, 1);
    oeil(ctx, x - 7, y - 46, 14, 4);
    rect(ctx, '#ffd2d5', x - 6 + image * 8, y - 46, 3, 4);
    rect(ctx, METAL.ombre, x - 3, y - 36, 6, 2);
    trait(ctx, METAL.clair, x - 12, y - 31, x - 17, y - 22 + image * 2, 3);
    trait(ctx, METAL.clair, x + 12, y - 31, x + 17, y - 20 - image * 2, 3);
    rect(ctx, '#ff2e3e', x - 19, y - 21 + image * 2, 4, 2);
    rect(ctx, '#ff2e3e', x + 15, y - 19 - image * 2, 4, 2);
  },
  // 4 : senior, quatre bras
  (ctx, image) => {
    const { x, y } = ROBOT;
    for (const cote of [-1, 1]) {
      rect(ctx, METAL.ombre, x + cote * 6 - 2, y - 16, 5, 13);
      rect(ctx, '#ff2e3e', x + cote * 6 - 1, y - 11, 3, 1);
      bloc(ctx, METAL.sombre, x + cote * 6 - 4, y - 4, 9, 4, 1);
      trait(ctx, METAL.base, x + cote * 12, y - 36, x + cote * 19, y - 28 + (cote > 0 ? image : 1 - image) * 2, 3);
      trait(ctx, METAL.clair, x + cote * 12, y - 24, x + cote * 18, y - 17 - (cote > 0 ? image : 1 - image) * 2, 3);
      rect(ctx, '#ff2e3e', x + cote * 20 - 1, y - 28 + (cote > 0 ? image : 1 - image) * 2, 3, 3);
      rect(ctx, '#ff2e3e', x + cote * 19 - 1, y - 17 - (cote > 0 ? image : 1 - image) * 2, 3, 3);
    }
    bloc(ctx, METAL.ombre, x - 13, y - 41, 26, 27, 4);
    bloc(ctx, METAL.base, x - 12, y - 41, 24, 24, 4);
    ellipse(ctx, METAL.sombre, x, y - 29, 6, 6);
    ellipse(ctx, '#ff2e3e', x, y - 29, 4, 4);
    ellipse(ctx, image ? '#ffd2d5' : '#ff8a93', x, y - 29, 2, 2);
    bloc(ctx, METAL.base, x - 11, y - 60, 22, 17, 5);
    rect(ctx, METAL.clair, x - 6, y - 60, 12, 1);
    rect(ctx, METAL.ombre, x - 4, y - 43, 8, 2);
    oeil(ctx, x - 8, y - 54, 16, 5);
    rect(ctx, '#ffd2d5', x - 7 + image * 9, y - 54, 4, 5);
    // Cernes : il a déjà vu du code hérité
    rect(ctx, METAL.ombre, x - 6, y - 47, 4, 1);
    rect(ctx, METAL.ombre, x + 2, y - 47, 4, 1);
    rect(ctx, METAL.ombre, x - 13, y - 55, 2, 6);
    rect(ctx, METAL.ombre, x + 11, y - 55, 2, 6);
  },
  // 5 : architecte, il lévite
  (ctx, image) => {
    const { x, y } = ROBOT;
    ellipse(ctx, '#5a1220', x, y - 2, 13, 2);
    ellipse(ctx, '#ff2e3e', x, y - 2, 9 + image, 1);
    const h = y - image;
    bloc(ctx, METAL.ombre, x - 7, h - 20, 14, 10, 4);
    rect(ctx, '#ff8a93', x - 4, h - 10, 8, 2);
    rect(ctx, '#ff2e3e', x - 3, h - 8, 6, 2);
    for (const cote of [-1, 1]) {
      const b = cote > 0 ? image : 1 - image;
      trait(ctx, '#e9b949', x + cote * 13, h - 41, x + cote * 20, h - 48 + b, 3);
      trait(ctx, METAL.base, x + cote * 13, h - 34, x + cote * 21, h - 30 + b * 2, 3);
      trait(ctx, METAL.clair, x + cote * 12, h - 26, x + cote * 19, h - 18 - b * 2, 3);
      ellipse(ctx, '#ff2e3e', x + cote * 21, h - 50 + b, 1, 1);
      ellipse(ctx, '#ff2e3e', x + cote * 22, h - 30 + b * 2, 1, 1);
      ellipse(ctx, '#ff2e3e', x + cote * 20, h - 17 - b * 2, 1, 1);
    }
    bloc(ctx, '#d8d3ee', x - 14, h - 46, 28, 28, 6);
    bloc(ctx, '#f5f2ff', x - 12, h - 46, 24, 24, 6);
    ellipse(ctx, '#e9b949', x, h - 32, 8, 8);
    ellipse(ctx, '#5a1220', x, h - 32, 6, 6);
    ellipse(ctx, '#ff2e3e', x, h - 32, 5, 5);
    ellipse(ctx, image ? '#ffffff' : '#ffb3b9', x, h - 32, 2, 2);
    bloc(ctx, '#f5f2ff', x - 12, h - 65, 24, 17, 7);
    rect(ctx, '#e9b949', x - 7, h - 66, 14, 2);
    oeil(ctx, x - 9, h - 59, 18, 5);
    rect(ctx, '#ffffff', x - 8 + image * 11, h - 59, 4, 5);
    rect(ctx, METAL.ombre, x - 4, h - 48, 8, 2);
  },
];

export function robot(niveau, image) {
  const ctx = toile(ROBOT.l, ROBOT.h);
  ROBOTS[niveau - 1](ctx, image);
  return ctx;
}

/* Chat : il ne code pas, il supervise */

export function chat(image) {
  const ctx = toile(28, 16);
  const c = { n: '#4a4560', o: '#363148', r: '#ff3d4c', b: '#8d87a8', y: '#1d1a29' };
  dessin(ctx, c, image === 0 ? [
    '............................',
    '............................',
    '..n....n....................',
    '..nn..nn....nnnnnnn.........',
    '..nnnnnn..nnnnnnnnnnnn......',
    '.nnnnnnnnnnnnnnnnnnnnnnn....',
    '.nyynnyynnnnnnnnnnnnnnnnn...',
    '.nnnbbnnnnnnnnnnnnnnnnnnnn..',
    '.nnnnnnnrnnnnnnnnnnnnnnnnn..',
    '..nnnnnrrnnnnonnnnnnnonnnno.',
    '..onnnooonnnnoonnnnnooonnoo.',
    '.nnnoonnnnnnoooooooooooooo..',
    '.oooooooooooooooooooooooo...',
  ] : [
    '............................',
    '............................',
    '............................',
    '..n....n....................',
    '..nn..nn...nnnnnnnnn........',
    '..nnnnnnnnnnnnnnnnnnnnn.....',
    '.nnnnnnnnnnnnnnnnnnnnnnnn...',
    '.nyynnyynnnnnnnnnnnnnnnnnn..',
    '.nnnbbnnrnnnnnnnnnnnnnnnnn..',
    '..nnnnnrrnnnnonnnnnnnonnnno.',
    '..onnnooonnnnoonnnnnooonnoo.',
    '.nnnoonnnnnnoooooooooooooo..',
    '.oooooooooooooooooooooooo...',
  ], 0, 2);
  return ctx;
}
