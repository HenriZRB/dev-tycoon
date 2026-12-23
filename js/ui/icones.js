/** Icônes au trait, 24 x 24. */
const TRACES = {
  navigateur: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  ia: '<circle cx="12" cy="12" r="3.4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  retour: '<path d="M14.5 5 8 12l6.5 7"/>',
  fermer: '<path d="m6 6 12 12M18 6 6 18"/>',
  main: '<path d="M8 13V5.8a1.6 1.6 0 0 1 3.2 0V11m0-.6V4.6a1.6 1.6 0 0 1 3.2 0V11m0-4.4a1.6 1.6 0 0 1 3.2 0V15a6 6 0 0 1-6 6h-1.2a5.6 5.6 0 0 1-4.5-2.3L3.8 14.4a1.6 1.6 0 0 1 2.4-2.1L8 14"/>',
  saut: '<path d="M12 20V6M6 11.5 12 5l6 6.5"/>',
  poser: '<path d="M12 4v12M6.5 11 12 16.5 17.5 11M5 20h14"/>',
  son: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  muet: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  eclair: '<path d="M13 3 5.5 13.5H11L10 21l7.5-10.5H12z"/>',
  puce: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/><path d="M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21"/>',
  cible: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6"/>',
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
