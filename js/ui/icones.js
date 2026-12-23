import { toile, rect, bloc, trait, ellipse } from '../chambre/pixels.js';

/** Icônes en pixel art. Les petites suivent la couleur du texte, les grandes ont leurs couleurs. */

const PETITES = {
  chambre: [
    '.....##.....',
    '....####....',
    '...######...',
    '..########..',
    '.##########.',
    '############',
    '..########..',
    '..###..###..',
    '..###..###..',
    '..###..###..',
    '..###..###..',
    '............',
  ],
  editeur: [
    '............',
    '############',
    '#..........#',
    '############',
    '#..........#',
    '#.#........#',
    '#..#.......#',
    '#.#..####..#',
    '#..........#',
    '#..........#',
    '############',
    '............',
  ],
  boutique: [
    '....####....',
    '...#....#...',
    '...#....#...',
    '.##########.',
    '.##########.',
    '.##.####.##.',
    '.##.####.##.',
    '.###....###.',
    '.##########.',
    '.##########.',
    '.##########.',
    '............',
  ],
  commandes: [
    '............',
    '############',
    '##........##',
    '#.##....##.#',
    '#...#..#...#',
    '#....##....#',
    '#..........#',
    '#..........#',
    '#..........#',
    '############',
    '............',
    '............',
  ],
  nouvelle: [
    '....####..#.',
    '..##....###.',
    '.#......###.',
    '.#.....####.',
    '#...........',
    '#...........',
    '#..........#',
    '.#........#.',
    '.#........#.',
    '..##....##..',
    '....####....',
    '............',
  ],
  son: [
    '.....#......',
    '....##...#..',
    '...###....#.',
    '######.#..#.',
    '######..#.#.',
    '######..#.#.',
    '######..#.#.',
    '######.#..#.',
    '...###....#.',
    '....##...#..',
    '.....#......',
    '............',
  ],
  muet: [
    '.....#......',
    '....##......',
    '...###......',
    '######.#...#',
    '######..#.#.',
    '######...#..',
    '######..#.#.',
    '######.#...#',
    '...###......',
    '....##......',
    '.....#......',
    '............',
  ],
};

/** Icône monochrome : un SVG fait de carrés, qui prend la couleur du texte. */
export function petiteIcone(nom) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('class', 'icone');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('shape-rendering', 'crispEdges');
  const trace = document.createElementNS(ns, 'path');
  let d = '';
  PETITES[nom].forEach((ligne, y) => {
    for (const { index, 0: suite } of ligne.matchAll(/#+/g)) d += `M${index} ${y}h${suite.length}v1h-${suite.length}z`;
  });
  trace.setAttribute('d', d);
  trace.setAttribute('fill', 'currentColor');
  svg.append(trace);
  return svg;
}

const GRANDES = {
  ram(ctx) {
    rect(ctx, '#7a1420', 1, 7, 22, 10);
    rect(ctx, '#c42537', 1, 7, 22, 8);
    rect(ctx, '#ff5a66', 1, 7, 22, 1);
    for (const x of [3, 8, 13, 18]) {
      rect(ctx, '#1b1826', x, 9, 4, 5);
      rect(ctx, '#4a4660', x, 9, 4, 1);
    }
    for (let x = 2; x < 22; x += 2) if (x !== 12) rect(ctx, '#e9b949', x, 17, 1, 2);
  },
  cpu(ctx) {
    for (let i = 0; i < 5; i += 1) {
      for (const [x, y, l, h] of [[6 + i * 3, 2, 1, 20], [2, 6 + i * 3, 20, 1]]) rect(ctx, '#e9b949', x, y, l, h);
    }
    bloc(ctx, '#3a3652', 4, 4, 16, 16, 1);
    rect(ctx, '#57527a', 5, 4, 14, 1);
    bloc(ctx, '#c9c4dc', 7, 7, 10, 10, 1);
    rect(ctx, '#ff2e3e', 10, 10, 4, 4);
    rect(ctx, '#ff8a93', 10, 10, 4, 1);
  },
  chaise(ctx) {
    bloc(ctx, '#ff3d4c', 6, 1, 12, 12, 2);
    bloc(ctx, '#c42537', 8, 3, 8, 8, 1);
    rect(ctx, '#ff8a93', 8, 1, 8, 1);
    bloc(ctx, '#ff3d4c', 5, 13, 14, 4, 1);
    rect(ctx, '#8a86a0', 11, 17, 2, 3);
    trait(ctx, '#b6b3c2', 6, 21, 17, 21, 1);
    rect(ctx, '#b6b3c2', 11, 20, 2, 2);
    for (const x of [5, 11, 17]) rect(ctx, '#6d6987', x, 22, 2, 2);
  },
  ecran(ctx) {
    bloc(ctx, '#8a86a0', 1, 2, 22, 16, 1);
    rect(ctx, '#0b1020', 3, 4, 18, 11);
    rect(ctx, '#ff5a66', 5, 6, 5, 1);
    rect(ctx, '#dfe6ff', 11, 6, 7, 1);
    rect(ctx, '#8fb4ff', 7, 8, 8, 1);
    rect(ctx, '#dfe6ff', 7, 10, 4, 1);
    rect(ctx, '#ff9aa2', 12, 10, 5, 1);
    rect(ctx, '#ff2e3e', 5, 12, 2, 2);
    rect(ctx, '#6d6987', 10, 18, 4, 3);
    rect(ctx, '#8a86a0', 7, 21, 10, 1);
  },
  codeur(ctx) {
    rect(ctx, '#6f6a8c', 11, 1, 2, 4);
    rect(ctx, '#ff2e3e', 10, 0, 4, 2);
    bloc(ctx, '#a9a4c4', 3, 5, 18, 13, 3);
    rect(ctx, '#d8d3ee', 6, 5, 12, 1);
    rect(ctx, '#14111d', 5, 9, 14, 5);
    rect(ctx, '#ff2e3e', 6, 10, 12, 3);
    rect(ctx, '#ffd2d5', 7, 10, 3, 3);
    rect(ctx, '#6f6a8c', 1, 9, 2, 5);
    rect(ctx, '#6f6a8c', 21, 9, 2, 5);
    rect(ctx, '#6f6a8c', 9, 18, 6, 2);
    bloc(ctx, '#a9a4c4', 5, 20, 14, 4, 1);
  },
  cafe(ctx) {
    trait(ctx, '#b6b3c2', 7, 1, 8, 5, 1);
    trait(ctx, '#b6b3c2', 12, 0, 11, 5, 1);
    trait(ctx, '#b6b3c2', 15, 1, 16, 5, 1);
    bloc(ctx, '#ff3d4c', 3, 7, 15, 14, 2);
    rect(ctx, '#4a2a1c', 5, 7, 11, 2);
    rect(ctx, '#ff8a93', 4, 10, 1, 8);
    rect(ctx, '#ff3d4c', 18, 10, 4, 2);
    rect(ctx, '#ff3d4c', 20, 10, 2, 7);
    rect(ctx, '#ff3d4c', 18, 15, 4, 2);
    rect(ctx, '#b01c2a', 5, 20, 11, 1);
    ellipse(ctx, '#6d6987', 10, 22, 9, 1);
  },
};

/** Icône couleur de 24 pixels, affichée deux fois plus grande. */
export function grandeIcone(nom) {
  const ctx = toile(24, 24);
  GRANDES[nom](ctx);
  ctx.canvas.className = 'grande-icone';
  ctx.canvas.setAttribute('aria-hidden', 'true');
  return ctx.canvas;
}
