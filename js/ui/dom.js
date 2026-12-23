/** Petites aides pour le DOM : on ne touche à la page que si quelque chose a changé. */

export const $ = (id) => document.getElementById(id);

export function creer(balise, attributs = {}, ...enfants) {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) {
    if (nom === 'classe') element.className = valeur;
    else if (nom === 'texte') element.textContent = valeur;
    else element.setAttribute(nom, valeur);
  }
  element.append(...enfants.filter(Boolean));
  return element;
}

export function texte(element, valeur) {
  if (element.textContent !== valeur) element.textContent = valeur;
}

export function classe(element, nom, active) {
  if (element.classList.contains(nom) !== active) element.classList.toggle(nom, active);
}

export function cache(element, oui) {
  if (element.hidden !== oui) element.hidden = oui;
}

export function attribut(element, nom, valeur) {
  if (element.getAttribute(nom) !== valeur) element.setAttribute(nom, valeur);
}

/** Remplit une jauge à crans. La largeur est arrondie pour éviter un rendu à chaque image. */
export function remplir(jauge, part) {
  const barre = jauge.firstElementChild;
  const largeur = `${(Math.max(0, Math.min(1, part)) * 100).toFixed(1)}%`;
  if (barre.style.width !== largeur) barre.style.width = largeur;
}

/**
 * Tape rapide, à plusieurs doigts ou à la souris : on réagit dès l'appui.
 * Le clavier et les lecteurs d'écran passent par « click », sans doublon.
 */
export function surTape(element, action) {
  let dernierAppui = -Infinity;
  element.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dernierAppui = performance.now();
    action(e.clientX, e.clientY);
  });
  element.addEventListener('click', () => {
    if (performance.now() - dernierAppui < 1000) return;
    const r = element.getBoundingClientRect();
    action(r.left + r.width / 2, r.top + r.height / 3);
  });
  // Laisser une touche enfoncée ne doit pas coder tout seul.
  element.addEventListener('keydown', (e) => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  });
}
