import { creer } from './dom.js';

/** Icônes au trait, 24 x 24. Il y en a peu : le reste est écrit en toutes lettres. */
const TRACES = {
  retour: '<path d="M14.5 5 8 12l6.5 7"/>',
  fermer: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  saut: '<path d="M12 18.5v-13M7 10.5l5-5 5 5"/>',
  menu: '<path d="M4.5 8h15M4.5 16h15"/>',
  etoile: '<path d="M12.0 3.2 L14.4 9.4 L21.1 9.8 L15.9 14.1 L17.6 20.6 L12.0 17.0 L6.4 20.6 L8.1 14.1 L2.9 9.8 L9.6 9.4z"/>',
  // Boutons de manette : une forme simple dans un cercle
  croix: '<circle cx="12" cy="12" r="10.2"/><path d="m8.3 8.3 7.4 7.4M15.7 8.3l-7.4 7.4"/>',
  rond: '<circle cx="12" cy="12" r="10.2"/><circle cx="12" cy="12" r="4.5"/>',
  carre: '<circle cx="12" cy="12" r="10.2"/><path d="M8 8h8v8H8z"/>',
  triangle: '<circle cx="12" cy="12" r="10.2"/><path d="M12 7.1 16.6 15H7.4z"/>',
  stickGauche: '<circle cx="12" cy="12" r="10.2"/><path d="M10.4 8v7.6h4"/>',
  stickDroit: '<circle cx="12" cy="12" r="10.2"/><path d="M9.6 16V8h2.9a2.3 2.3 0 0 1 0 4.6H9.6m2.6 0 2.7 3.4"/>',
};

export function icone(nom, taille = 24) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', taille);
  svg.setAttribute('height', taille);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icone');
  svg.innerHTML = TRACES[nom];
  return svg;
}

/** Ce qui est écrit sur les manettes sans symboles. */
const LETTRES = { croix: 'A', rond: 'B', carre: 'X', triangle: 'Y', l1: 'LB', r1: 'RB', l2: 'LT', r2: 'RT', options: 'Menu' };
const NOMS = { croix: 'croix', rond: 'rond', carre: 'carré', triangle: 'triangle', stickGauche: 'stick gauche', stickDroit: 'stick droit' };

/** Bouton de manette tel qu'il est dessiné dessus : symbole Sony, ou lettre. */
export function touche(nom, famille = 'playstation', taille = 20) {
  const lettre = famille === 'xbox' && LETTRES[nom];
  if (TRACES[nom] && !lettre) return creer('span', { classe: 'touche', role: 'img', 'aria-label': NOMS[nom] ?? nom }, icone(nom, taille));
  const court = lettre || nom.toUpperCase();
  return creer('span', { classe: court.length === 1 ? 'touche lettre' : 'touche mot', texte: nom === 'options' && !lettre ? 'Options' : court });
}

/** Suite « bouton, ce qu'il fait ». liste : [[bouton, texte], ...] */
export const aideManette = (liste, famille) => liste.flatMap(([boutons, texte]) => [creer('span', { classe: 'geste' }, ...[boutons].flat().map((b) => touche(b, famille)), texte)]);
