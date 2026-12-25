/**
 * Le temps qu'il fait. Il ne dépend que de l'heure du jeu et du mois réel : rien à sauvegarder, et tout le monde a le même.
 * L'hiver il neige, le reste de l'année il pleut parfois. Un temps dure sept heures du jeu, un peu plus de deux minutes.
 */

const DUREE = 7;
/** Heures du jeu pour passer d'un temps à l'autre, et pour que la rue sèche. */
const [PASSAGE, SECHAGE] = [1.1, 3.5];
/** Chaque temps : [ciel bouché, ce qui tombe, éclairs]. */
const TEMPS = { beau: [0, 0, 0], gris: [0.75, 0, 0], averse: [1, 1, 0], orage: [1, 1, 1] };

/** Un hasard entre 0 et 1, toujours le même pour un même rang. */
function hasard(n) {
  let a = Math.imul(n ^ 0x2f6e2b1, 0x9e3779b1);
  a = Math.imul(a ^ (a >>> 15), 0x85ebca6b);
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296;
}

export const estHiver = (mois) => mois === 11 || mois <= 1;

/** Le temps d'une période. Les mauvais temps ne se suivent jamais : la rue respire. */
function periode(n, hiver) {
  if (n < 0) return 'beau';
  // La toute première soirée : la neige l'hiver, le soleil le reste de l'année.
  if (n === Math.floor(17 / DUREE)) return hiver ? 'averse' : 'beau';
  const tire = (k) => {
    const r = hasard(k);
    if (r < (hiver ? 0.4 : 0.55)) return 'beau';
    if (r < (hiver ? 0.55 : 0.7)) return 'gris';
    return r > 0.92 && !hiver ? 'orage' : 'averse';
  };
  const t = tire(n);
  return TEMPS[t][1] && TEMPS[tire(n - 1)][1] ? 'gris' : t;
}

const lisse = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * heure : celle du jeu, sans revenir à zéro à minuit. mois : 0 à 11. fete : le sol reste blanc toute la période de Noël.
 * Renvoie, de 0 à 1 : couvert, pluie, neige (ce qui tombe), orage, mouille (le sol), tapis (la neige au sol).
 */
export function meteo(heure, mois, fete = false) {
  const hiver = estHiver(mois);
  const n = Math.floor(heure / DUREE);
  const depuis = heure - n * DUREE;
  const [avant, ici] = [periode(n - 1, hiver), periode(n, hiver)].map((t) => TEMPS[t]);
  const t = lisse(depuis / PASSAGE);
  const [couvert, tombe, orage] = ici.map((v, i) => avant[i] + (v - avant[i]) * t);
  // Le sol garde ce qui est tombé, puis sèche ou fond.
  const monte = lisse(depuis / (PASSAGE * 2.2));
  const reste = avant[1] * (1 - lisse(depuis / SECHAGE));
  const sol = Math.max(reste, ici[1] * Math.max(monte, reste));
  return {
    couvert,
    pluie: hiver ? 0 : tombe,
    neige: hiver ? tombe : 0,
    orage,
    mouille: hiver ? 0 : sol,
    tapis: hiver ? Math.max(sol, fete ? 0.62 : 0) : 0,
  };
}
