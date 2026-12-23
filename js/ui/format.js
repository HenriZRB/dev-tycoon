/** Mise en forme française des nombres et des textes. */

const entiers = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const decimales = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** Nombre entier arrondi vers le bas : on n'affiche jamais plus que ce que le joueur possède. */
export const entier = (n) => entiers.format(Math.floor(n + 1e-6));

/** Une décimale au plus : 1 ; 2,5 ; 1 234,5. */
export const nombre = (n) => decimales.format(Math.round(n * 10) / 10);

export const euros = (n) => `${entier(n)}\u00a0€`;

export const eurosParSeconde = (n) => `+${n >= 100 ? entier(n) : nombre(n)}\u00a0€/s`;

export function duree(secondes) {
  const total = Math.floor(secondes);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}\u00a0h\u00a0${String(m).padStart(2, '0')}\u00a0min`;
  if (m > 0) return `${m}\u00a0min\u00a0${String(s).padStart(2, '0')}\u00a0s`;
  return `${s}\u00a0s`;
}

export const pluriel = (n, singulier, plusieurs = `${singulier}s`) => (Math.abs(n) >= 2 ? plusieurs : singulier);

/** Espaces insécables avant la ponctuation double et les unités, comme le veut l'usage. */
export const typo = (texte) => texte
  .replace(/ ([:;!?»€%])/g, '\u00a0$1')
  .replace(/« /g, '«\u00a0')
  .replace(/(\d) (Go|s|min|h|lignes?)\b/g, '$1\u00a0$2');
