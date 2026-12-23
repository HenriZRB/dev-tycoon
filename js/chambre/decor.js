import { toile, rect, bloc, ellipse, trait, dessin, graine, eclairer, tramer } from './pixels.js';
import { LARGEUR, HAUTEUR, CX, SOL, AMBIANCE, LAMPES, PLACES } from './plan.js';

/** Décor fixe de la chambre : murs, fenêtre, meubles et bureau. */

const FENETRE = { x: CX - 60, y: SOL - 200, l: 120, h: 88 };

/** Fenêtres allumées de la ville que la scène fait scintiller. */
export const LUMIERES_VILLE = [];

function mur(ctx) {
  rect(ctx, '#6a5f92', 0, 0, LARGEUR, SOL);
  for (let x = 4; x < LARGEUR; x += 14) {
    rect(ctx, '#61578a', x, 48, 1, SOL - 48);
    rect(ctx, '#7369a0', x + 1, 48, 1, SOL - 48);
  }
  rect(ctx, '#463e66', 0, 0, LARGEUR, 42);
  rect(ctx, '#857bb0', 0, 42, LARGEUR, 2);
  rect(ctx, '#584e80', 0, 44, LARGEUR, 4);
  rect(ctx, '#8a80b4', 0, SOL - 9, LARGEUR, 1);
  rect(ctx, '#7a709f', 0, SOL - 8, LARGEUR, 6);
  rect(ctx, '#3a3358', 0, SOL - 2, LARGEUR, 2);
}

function plancher(ctx) {
  const alea = graine(11);
  let y = SOL;
  let rang = 0;
  while (y < HAUTEUR) {
    const h = 5 + rang * 2;
    rect(ctx, rang % 2 ? '#8d5d47' : '#94644c', 0, y, LARGEUR, h);
    rect(ctx, '#a87558', 0, y, LARGEUR, 1);
    rect(ctx, '#684030', 0, y + h - 1, LARGEUR, 1);
    let x = Math.floor(alea() * 60);
    while (x < LARGEUR) {
      rect(ctx, '#684030', x, y, 1, h);
      rect(ctx, '#7d513d', x + 6 + Math.floor(alea() * 20), y + 2, 6 + Math.floor(alea() * 10), 1);
      x += 44 + Math.floor(alea() * 50);
    }
    y += h;
    rang += 1;
  }
}

function tapis(ctx) {
  ellipse(ctx, '#5e1a30', CX, SOL + 24, 76, 17);
  ellipse(ctx, '#a8364a', CX, SOL + 23, 75, 16);
  ellipse(ctx, '#7a2238', CX, SOL + 23, 70, 14);
  ellipse(ctx, '#a8364a', CX, SOL + 23, 56, 10);
  ellipse(ctx, '#8a2a40', CX, SOL + 23, 53, 9);
}

function rideaux(ctx) {
  const { x, y, l } = FENETRE;
  rect(ctx, '#b9a9d6', x - 20, y - 7, l + 40, 2);
  ellipse(ctx, '#d6c8ee', x - 21, y - 6, 2, 2);
  ellipse(ctx, '#d6c8ee', x + l + 20, y - 6, 2, 2);
  const plis = ['#8c2f45', '#a33a52', '#7a273b', '#96344b', '#6b2033', '#8c2f45'];
  for (const [gauche, sens] of [[x - 18, 1], [x + l + 17, -1]]) {
    for (let i = 0; i < 18; i += 1) {
      const longueur = 128 - (i > 13 ? (i - 13) * 3 : 0);
      rect(ctx, plis[Math.floor(i / 2) % plis.length], gauche + sens * i, y - 5, 1, longueur);
    }
    rect(ctx, '#d8b26a', gauche + (sens > 0 ? 0 : -15), y + 74, 16, 2);
  }
}

function cadreFenetre(ctx) {
  const { x, y, l, h } = FENETRE;
  rect(ctx, '#a79bcb', x - 4, y - 4, l + 8, h + 8);
  rect(ctx, '#7d719f', x - 1, y - 1, l + 2, h + 2);
  rect(ctx, '#c2b7e2', x - 4, y - 4, l + 8, 1);
  rect(ctx, '#c2b7e2', x - 7, y + h + 3, l + 14, 2);
  rect(ctx, '#8a7eae', x - 7, y + h + 5, l + 14, 2);
}

/** Ciel et ville : ils brillent d'eux-mêmes, on les peint donc après l'éclairage. */
function vue(ctx) {
  const { x, y, l, h } = FENETRE;
  const alea = graine(42);
  const ciel = [
    [12, 14, 44], [18, 18, 60], [30, 24, 78], [54, 32, 94], [92, 42, 98], [142, 54, 92],
  ];
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < l; i += 1) {
      const position = tramer((j / h) * 1.12, x + i, y + j, ciel.length - 1) * (ciel.length - 1);
      const [r, v, b] = ciel[Math.min(ciel.length - 1, Math.round(position))];
      ctx.fillStyle = `rgb(${r},${v},${b})`;
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
  for (let n = 0; n < 46; n += 1) {
    const sx = x + Math.floor(alea() * l);
    const sy = y + Math.floor(alea() * h * 0.55);
    rect(ctx, alea() > 0.7 ? '#ffffff' : '#8f97d8', sx, sy, 1, 1);
  }
  // Lune
  ellipse(ctx, '#3a3f86', x + 94, y + 18, 13, 13);
  ellipse(ctx, '#f6f1dc', x + 94, y + 18, 9, 9);
  ellipse(ctx, '#ddd6bd', x + 91, y + 15, 2, 2);
  ellipse(ctx, '#ddd6bd', x + 97, y + 21, 2, 1);
  rect(ctx, '#ddd6bd', x + 95, y + 13, 2, 1);
  rect(ctx, '#ddd6bd', x + 90, y + 22, 1, 1);

  // Immeubles, du plus lointain au plus proche
  const plans = [
    { couleur: '#3b2459', fenetre: '#8a4a72', base: 40, ecart: 14, min: 7, max: 12, taux: 0.25 },
    { couleur: '#21173f', fenetre: '#ffb35c', base: 28, ecart: 18, min: 10, max: 17, taux: 0.4 },
    { couleur: '#110d25', fenetre: '#ffd98a', base: 14, ecart: 16, min: 12, max: 22, taux: 0.45 },
  ];
  LUMIERES_VILLE.length = 0;
  plans.forEach((plan, rang) => {
    let bx = x - Math.floor(alea() * 6);
    while (bx < x + l) {
      const bl = plan.min + Math.floor(alea() * (plan.max - plan.min));
      const bh = plan.base + Math.floor(alea() * plan.ecart);
      const x0 = Math.max(x, bx);
      const x1 = Math.min(x + l, bx + bl);
      rect(ctx, plan.couleur, x0, y + h - bh, x1 - x0, bh);
      if (rang === 1 && alea() > 0.6 && bx + 3 < x + l && bx + 3 > x) {
        rect(ctx, plan.couleur, bx + 3, y + h - bh - 6, 1, 6);
        rect(ctx, '#ff2e3e', bx + 3, y + h - bh - 7, 1, 1);
        LUMIERES_VILLE.push({ x: bx + 3, y: y + h - bh - 7, balise: true });
      }
      for (let fy = y + h - bh + 2; fy < y + h - 1; fy += 3) {
        for (let fx = bx + 2; fx < bx + bl - 1; fx += 3) {
          if (alea() < plan.taux && fx > x && fx < x + l - 1) {
            rect(ctx, plan.fenetre, fx, fy, 1, rang === 2 ? 2 : 1);
            if (rang > 0 && alea() > 0.86) LUMIERES_VILLE.push({ x: fx, y: fy, ombre: plan.couleur });
          }
        }
      }
      bx += bl + (alea() > 0.7 ? 2 : 0);
    }
  });
  // Reflets sur la vitre et montant central
  ctx.fillStyle = 'rgba(190, 200, 255, 0.10)';
  for (let j = 0; j < h; j += 1) {
    const dx = Math.floor((h - j) * 0.45);
    ctx.fillRect(x + 8 + dx, y + j, 7, 1);
    ctx.fillRect(x + 19 + dx, y + j, 2, 1);
  }
}

function montants(ctx) {
  const { x, y, l, h } = FENETRE;
  rect(ctx, '#8d82b2', x + l / 2 - 1, y, 3, h);
  rect(ctx, '#aba0cf', x + l / 2 - 1, y, 1, h);
}

function lit(ctx) {
  const x = CX - 226;
  // Tête de lit et sommier
  bloc(ctx, '#7a4b38', x, SOL - 62, 10, 70, 2);
  rect(ctx, '#96604a', x + 1, SOL - 60, 2, 66);
  rect(ctx, '#6b402f', x + 8, SOL - 16, 116, 14);
  rect(ctx, '#85543f', x + 8, SOL - 16, 116, 2);
  bloc(ctx, '#7a4b38', x + 122, SOL - 26, 6, 34, 1);
  rect(ctx, '#4d2c20', x + 10, SOL - 2, 112, 6);
  // Matelas et oreiller
  rect(ctx, '#c9c3df', x + 9, SOL - 30, 114, 14);
  bloc(ctx, '#f1eefb', x + 12, SOL - 41, 28, 13, 3);
  bloc(ctx, '#d6d0ea', x + 14, SOL - 33, 25, 4, 1);
  // Couette
  bloc(ctx, '#4a5aa6', x + 34, SOL - 37, 90, 30, 3);
  rect(ctx, '#6474c4', x + 36, SOL - 37, 85, 2);
  rect(ctx, '#e4e0f4', x + 34, SOL - 35, 6, 26);
  rect(ctx, '#3a478a', x + 40, SOL - 9, 82, 2);
  for (let i = 0; i < 6; i += 1) {
    trait(ctx, '#3f4d94', x + 48 + i * 13, SOL - 34, x + 45 + i * 13, SOL - 10, 1);
    const px = x + 52 + i * 13;
    const py = SOL - 28 + (i % 2) * 9;
    rect(ctx, '#ff6b77', px - 1, py, 3, 1);
    rect(ctx, '#ff6b77', px, py - 1, 1, 3);
  }
  // Ce qui traîne sous le lit
  rect(ctx, '#37304f', x + 18, SOL - 1, 14, 6);
  rect(ctx, '#9b8f5a', x + 60, SOL + 1, 22, 4);
}

function affiches(ctx) {
  // Fusée
  const fx = CX - 204;
  const fy = SOL - 158;
  rect(ctx, '#f2ead6', fx, fy, 34, 46);
  rect(ctx, '#2a2f6b', fx + 2, fy + 2, 30, 42);
  ellipse(ctx, '#ff5a4d', fx + 17, fy + 20, 11, 11);
  dessin(ctx, { b: '#f2ead6', o: '#c8bfa8', r: '#ff2e3e', v: '#7fd0ff', j: '#ffd166' }, [
    '....b....',
    '...bbb...',
    '...bbo...',
    '..bbbbo..',
    '..bvvbo..',
    '..bvvbo..',
    '..bbbbo..',
    '..bbbbo..',
    '.rbbbbor.',
    'rrbbbborr',
    'rr.bbo.rr',
    'r..jj...r',
    '...jjj...',
    '....j....',
  ], fx + 13, fy + 11);
  rect(ctx, '#f2ead6', fx + 7, fy + 36, 20, 1);
  rect(ctx, '#f2ead6', fx + 10, fy + 39, 14, 1);
  // Accolades
  const ax = CX - 156;
  const ay = SOL - 150;
  rect(ctx, '#17131f', ax, ay, 32, 38);
  rect(ctx, '#ff2e3e', ax, ay, 32, 1);
  rect(ctx, '#ff2e3e', ax, ay + 37, 32, 1);
  const accolade = ['..rr', '.r..', '.r..', '.r..', 'r...', '.r..', '.r..', '.r..', '..rr'];
  dessin(ctx, { r: '#ff5a66' }, accolade, ax + 7, ay + 11);
  dessin(ctx, { r: '#ff5a66' }, accolade, ax + 21, ay + 11, true);
  dessin(ctx, { b: '#f3f1f4' }, ['b..b..b'], ax + 13, ay + 17);
  // Scotch
  rect(ctx, '#d8d2c0', fx + 13, fy - 2, 8, 3);
  rect(ctx, '#d8d2c0', ax + 12, ay - 2, 8, 3);
}

function chevet(ctx) {
  const x = CX - 102;
  rect(ctx, '#85543f', x, SOL - 27, 22, 3);
  rect(ctx, '#a06a4e', x, SOL - 27, 22, 1);
  rect(ctx, '#6b402f', x + 1, SOL - 24, 20, 24);
  rect(ctx, '#7a4b38', x + 3, SOL - 21, 16, 8);
  rect(ctx, '#7a4b38', x + 3, SOL - 11, 16, 8);
  rect(ctx, '#d8b26a', x + 9, SOL - 18, 4, 1);
  rect(ctx, '#d8b26a', x + 9, SOL - 8, 4, 1);
  bloc(ctx, '#2a2636', x + 2, SOL - 35, 18, 8, 1);
  rect(ctx, '#0c0a12', x + 4, SOL - 33, 14, 5);
}

function etagere(ctx) {
  const x = CX + 94;
  const haut = SOL - 136;
  rect(ctx, '#7a4b38', x, haut, 62, 136);
  rect(ctx, '#96604a', x, haut, 62, 2);
  rect(ctx, '#96604a', x, haut, 2, 136);
  rect(ctx, '#3d2219', x + 4, haut + 5, 54, 126);
  const planches = [haut + 34, haut + 65, haut + 98];
  for (const y of planches) {
    rect(ctx, '#85543f', x + 3, y, 56, 4);
    rect(ctx, '#a06a4e', x + 3, y, 56, 1);
  }
  const livres = ['#ff5a66', '#5e7bd6', '#e8dcc0', '#4aa88f', '#c98a4a', '#8a6fc0', '#d65e8a', '#8fd0e8'];
  const alea = graine(7);
  const rangee = (x0, x1, base, hauteurMax) => {
    let lx = x0;
    while (lx < x1 - 2) {
      const l = 3 + Math.floor(alea() * 3);
      const h = hauteurMax - Math.floor(alea() * 7);
      const couleur = livres[Math.floor(alea() * livres.length)];
      rect(ctx, couleur, lx, base - h, l, h);
      rect(ctx, '#f3efe2', lx + 1, base - h + 3, Math.max(1, l - 2), 1);
      rect(ctx, '#2a1812', lx + l, base - h, 1, h);
      lx += l + 1;
    }
  };
  rangee(x + 6, x + 36, haut + 34, 24);
  rangee(x + 24, x + 57, haut + 65, 23);
  rangee(x + 6, x + 30, haut + 98, 25);
  // Plante
  bloc(ctx, '#c56a4a', x + 42, haut + 25, 12, 9, 1);
  rect(ctx, '#de8562', x + 41, haut + 24, 14, 2);
  for (const [dx, dy] of [[-6, -8], [-3, -13], [2, -15], [6, -11], [8, -6], [0, -9]]) {
    trait(ctx, '#3f9a62', x + 48, haut + 24, x + 48 + dx, haut + 24 + dy, 2);
    rect(ctx, '#66c587', x + 47 + dx, haut + 23 + dy, 2, 2);
  }
  // Coupe et rubik (sans couleurs officielles)
  dessin(ctx, { o: '#ffd166', s: '#c99432', n: '#3a2a1a' }, [
    'oooooooo', 'o.oooo.o', 'o.oooo.o', '.ooooso.', '..ooso..', '...os...', '...os...', '..nnnn..', '..nnnn..',
  ], x + 9, haut + 56);
  // Vieille manette
  bloc(ctx, '#d9d4e6', x + 36, haut + 88, 18, 9, 2);
  rect(ctx, '#3a3548', x + 39, haut + 92, 5, 1);
  rect(ctx, '#3a3548', x + 41, haut + 90, 1, 5);
  rect(ctx, '#ff2e3e', x + 48, haut + 91, 2, 2);
  rect(ctx, '#ff2e3e', x + 51, haut + 93, 2, 2);
  // Cartons du bas
  rect(ctx, '#b98a5a', x + 7, haut + 112, 24, 19);
  rect(ctx, '#d1a26e', x + 7, haut + 112, 24, 3);
  rect(ctx, '#8d6640', x + 18, haut + 112, 2, 19);
  rect(ctx, '#a87a4c', x + 34, haut + 118, 20, 13);
  rect(ctx, '#d1a26e', x + 34, haut + 118, 20, 2);
}

function porte(ctx) {
  const x = CX + 176;
  rect(ctx, '#9c8fc0', x - 4, SOL - 132, 56, 132);
  rect(ctx, '#7c4f3c', x, SOL - 128, 48, 128);
  rect(ctx, '#935f48', x, SOL - 128, 48, 1);
  for (const y of [SOL - 120, SOL - 62]) {
    rect(ctx, '#6a4030', x + 7, y, 34, 50);
    rect(ctx, '#8c5a44', x + 9, y + 2, 32, 48);
  }
  ellipse(ctx, '#e0b95c', x + 6, SOL - 60, 2, 2);
  // Panneau « compilation en cours »
  rect(ctx, '#f2ead6', x + 12, SOL - 108, 24, 14);
  rect(ctx, '#ff2e3e', x + 12, SOL - 108, 24, 4);
  rect(ctx, '#4b4356', x + 15, SOL - 101, 18, 1);
  rect(ctx, '#4b4356', x + 15, SOL - 98, 12, 1);
  rect(ctx, '#ffcf8a', x, SOL - 1, 48, 1);
}

function bureau(ctx) {
  const g = CX - 70;
  const l = 140;
  // Ombre sous le plateau
  rect(ctx, '#2c2440', g + 4, SOL - 50, l - 8, 50);
  // Caisson à tiroirs
  rect(ctx, '#7a4c37', CX + 36, SOL - 50, 30, 54);
  rect(ctx, '#935f48', CX + 36, SOL - 50, 1, 54);
  for (let i = 0; i < 3; i += 1) {
    const y = SOL - 47 + i * 16;
    rect(ctx, '#8d5c45', CX + 38, y, 26, 14);
    rect(ctx, '#a87258', CX + 38, y, 26, 1);
    rect(ctx, '#d8b26a', CX + 48, y + 6, 6, 1);
  }
  // Pied gauche
  rect(ctx, '#7a4c37', g + 4, SOL - 50, 6, 54);
  rect(ctx, '#935f48', g + 4, SOL - 50, 1, 54);
  // Plateau
  rect(ctx, '#b87c5c', g, SOL - 58, l, 5);
  rect(ctx, '#d09672', g, SOL - 58, l, 1);
  rect(ctx, '#8a573f', g, SOL - 53, l, 4);
  rect(ctx, '#6b402e', g, SOL - 50, l, 1);
  // Tapis de souris
  rect(ctx, '#3a3548', CX - 27, SOL - 57, 54, 3);
}

function fouillis(ctx) {
  // Corbeille et boulettes de papier
  const x = CX + 48;
  bloc(ctx, '#5d6a86', x, SOL - 6, 15, 18, 1);
  for (let i = 0; i < 4; i += 1) rect(ctx, '#47526b', x + 2 + i * 3, SOL - 3, 1, 13);
  rect(ctx, '#7c8aa8', x - 1, SOL - 7, 17, 2);
  ellipse(ctx, '#ece8f5', x + 4, SOL - 9, 3, 2);
  ellipse(ctx, '#cfc9de', x + 10, SOL - 9, 3, 2);
  ellipse(ctx, '#ece8f5', x + 21, SOL + 10, 2, 2);
  // Cartons de pizza
  const p = CX + 92;
  rect(ctx, '#c9a071', p, SOL + 14, 34, 5);
  rect(ctx, '#e6c08f', p, SOL + 14, 34, 1);
  rect(ctx, '#b98a5a', p + 2, SOL + 9, 32, 5);
  rect(ctx, '#e6c08f', p + 2, SOL + 9, 32, 1);
  rect(ctx, '#ff5a4d', p + 12, SOL + 11, 10, 2);
  // Chaussettes
  dessin(ctx, { a: '#d65e6e', b: '#f1eefb' }, ['bbb...', 'aaa...', 'aaaaa.', '.aaaaa'], CX - 100, SOL + 14);
  dessin(ctx, { a: '#d65e6e', b: '#f1eefb' }, ['bbb...', 'aaaaa.', '.aaaaa'], CX - 112, SOL + 22);
  // Câbles
  trait(ctx, '#1d1828', CX + 52, SOL - 58, CX + 60, SOL - 49, 1);
  trait(ctx, '#1d1828', CX - 40, SOL - 48, CX - 20, SOL - 40, 1);
  trait(ctx, '#1d1828', CX - 20, SOL - 40, CX + 10, SOL - 44, 1);
}

function lueurs(ctx) {
  // Ruban lumineux sous le plateau
  rect(ctx, '#ff2e3e', CX - 62, SOL - 49, 96, 1);
  rect(ctx, '#8c1523', CX - 62, SOL - 48, 96, 1);
  // Réveil : 3:42, l'heure raisonnable
  const x = CX - 102;
  dessin(ctx, { r: '#ff2e3e' }, [
    'rr...r.r.rr',
    '.r.r.r.r..r',
    'rr...rrr.rr',
    '.r.r...r.r.',
    'rr.....r.rr',
  ], x + 5, SOL - 33);
  // Jour sous la porte
  rect(ctx, '#ffd9a0', CX + 176, SOL - 1, 48, 1);
}

/** Tube néon « </> » : base éteinte, la scène ajoute le halo et le tremblement. */
export const NEON = [
  '......rr...........rr..rr......',
  '....rrr............rr..rrr.....',
  '...rr.............rr.....rr....',
  '..rr..............rr......rr...',
  '.rr..............rr........rr..',
  'rr...............rr.........rr.',
  '.rr.............rr.........rr..',
  '..rr............rr........rr...',
  '...rr..........rr........rr....',
  '....rrr........rr......rrr.....',
  '......rr......rr.......rr......',
];

function supportNeon(ctx) {
  const { x, y } = PLACES.neon;
  rect(ctx, '#3c3454', x - 4, y - 4, 39, 19);
  rect(ctx, '#544a72', x - 4, y - 4, 39, 1);
  trait(ctx, '#2a2440', x + 34, y + 14, x + 40, y + 34, 1);
}

/** Peint tout le décor fixe, éclairé selon le matériel installé. */
export function peindreDecor({ deuxiemeEcran = false } = {}, ctx = toile(LARGEUR, HAUTEUR)) {
  mur(ctx);
  plancher(ctx);
  tapis(ctx);
  affiches(ctx);
  cadreFenetre(ctx);
  rideaux(ctx);
  lit(ctx);
  chevet(ctx);
  etagere(ctx);
  porte(ctx);
  supportNeon(ctx);
  bureau(ctx);
  fouillis(ctx);

  const { ecran, ecranBis, neon, bureau: ruban, reveil, porte: jour } = LAMPES;
  const lampes = [ecran, neon, ruban, reveil, jour];
  if (deuxiemeEcran) lampes.push(ecranBis);
  eclairer(ctx, { ambiance: AMBIANCE, lampes });

  vue(ctx);
  const cadre = toile(LARGEUR, HAUTEUR);
  montants(cadre);
  eclairer(cadre, { ambiance: AMBIANCE, lampes });
  ctx.drawImage(cadre.canvas, 0, 0);
  lueurs(ctx);
  return ctx;
}
