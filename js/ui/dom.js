/** Petites aides pour le DOM : on ne touche à la page que si quelque chose a changé. */

export const $ = (id) => document.getElementById(id);

export function creer(balise, attributs = {}, ...enfants) {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) {
    if (nom === 'classe') element.className = valeur;
    else if (nom === 'texte') element.textContent = valeur;
    else if (nom === 'clic') element.addEventListener('click', valeur);
    else if (nom === 'inactif') element.disabled = valeur;
    else element.setAttribute(nom, valeur);
  }
  element.append(...enfants.filter((e) => e !== null && e !== undefined && e !== false));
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

/* Nombres à la française, espaces insécables compris */

const entiers = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const fins = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const centiemes = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

export const entier = (n) => entiers.format(Math.floor(n + 1e-6));

/** Au-delà du million : 1,25 M, puis 3,6 Md. */
const abrege = (n) => (n >= 1e9 ? `${centiemes.format(Math.floor(n / 1e7) / 100)}\u00a0Md` : `${centiemes.format(Math.floor(n / 1e4) / 100)}\u00a0M`);

export const nombre = (n) => {
  if (n >= 1e6) return abrege(n);
  return n >= 100 ? entiers.format(Math.round(n)) : fins.format(n);
};

/** 1 234 €, puis 1,25 M€ au-delà du million. */
export const euros = (n) => (n >= 1e6 ? `${abrege(n)}€` : `${entier(n)}\u00a0€`);

/** Espaces insécables avant « : ; ! ? € % » et autour des guillemets : la ponctuation ne passe jamais seule à la ligne. */
export const typo = (phrase) => phrase.replace(/ (?=[:;!?€%»])/g, '\u00a0').replace(/« /g, '«\u00a0');

/** Petit prix de boutique : 1,20 €. */
export const prixTexte = (n) => (Number.isInteger(n) ? euros(n) : `${n.toFixed(2).replace('.', ',')}\u00a0€`);

/** 95 donne « 1 min 35 », 120 donne « 2 min ». */
export const dureeTexte = (s) => {
  const n = Math.max(0, Math.ceil(s));
  if (n < 60) return `${n}\u00a0s`;
  return `${Math.floor(n / 60)}\u00a0min${n % 60 ? `\u00a0${String(n % 60).padStart(2, '0')}` : ''}`;
};

export const heureTexte = (h) => {
  const minutes = Math.floor(((h % 24) + 24) % 24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60 - (minutes % 60) % 5).padStart(2, '0')}`;
};
