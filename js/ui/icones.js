/** Icônes au trait, 24 x 24. Il y en a peu : le reste est écrit en toutes lettres. */
const TRACES = {
  retour: '<path d="M14.5 5 8 12l6.5 7"/>',
  fermer: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  saut: '<path d="M12 18.5v-13M7 10.5l5-5 5 5"/>',
  menu: '<path d="M4.5 8h15M4.5 16h15"/>',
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
