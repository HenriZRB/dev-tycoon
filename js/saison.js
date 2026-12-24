/** Les fêtes, à la date de l'appareil : du 1er décembre au 6 janvier. */
export function cestNoel(date = new Date()) {
  const [mois, jour] = [date.getMonth(), date.getDate()];
  return mois === 11 || (mois === 0 && jour <= 6);
}

/** L'année du Noël en cours : début janvier, c'est encore celui d'avant. */
export const anneeNoel = (date = new Date()) => date.getFullYear() - (date.getMonth() === 0 ? 1 : 0);
