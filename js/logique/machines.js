import { CONFIG } from '../config.js';

/**
 * Calculs sur les machines : montage, puissance, consommation, chaleur.
 * Fonctions pures, sans affichage.
 *
 * PC   : { genre: 'pc', pieces: { boitier, carteMere, ... }, gpu: [], courant, reseau, marche }
 * Tour : { genre: 'tour', niveau, palettes: [null | { niveau, gpu: [] }], courant, reseau, marche }
 */

export const infos = (type, niveau) => CONFIG.pieces[type].modeles[niveau];

/** Pour savoir si une pièce est meilleure qu'une autre : la puissance pour les cartes graphiques, le niveau pour le reste. */
export const rang = (type, niveau) => (type === 'carteGraphique' ? infos(type, niveau).tf : niveau);
/** La carte la plus faible d'un lot. */
export const plusFaible = (cartes) => cartes.reduce((a, b) => (rang('carteGraphique', b) < rang('carteGraphique', a) ? b : a));

/** Modèles d'une pièce, du moins cher au plus cher : [{ niveau, ...infos }]. */
export const catalogue = (type) => CONFIG.pieces[type].modeles.map((m, niveau) => ({ niveau, ...m })).sort((a, b) => a.prix - b.prix);

export const nomPiece = (type, niveau) => infos(type, niveau).nom;

const SOCLE = ['boitier', 'carteMere', 'processeur', 'ventirad', 'memoire', 'alimentation', 'ventilateurs'];

/** Pièce qui doit déjà être en place avant d'en monter une autre. */
const AVANT = {
  carteMere: 'boitier', processeur: 'carteMere', ventirad: 'processeur', memoire: 'carteMere',
  carteGraphique: 'carteMere', alimentation: 'boitier', ventilateurs: 'boitier',
};

/** Ce qu'il faut retirer d'un PC avant cette pièce : sa voisine du dessus, ou null si elle vient toute seule. */
export function retenue(m, type) {
  const presente = (t) => (t === 'carteGraphique' ? m.gpu.length > 0 : m.pieces[t] !== null);
  return ['ventirad', 'carteGraphique', 'memoire', 'processeur', 'carteMere', 'alimentation', 'ventilateurs'].find((t) => AVANT[t] === type && presente(t)) ?? null;
}

export const nouveauPC = (niveauBoitier) => ({
  genre: 'pc',
  pieces: { boitier: niveauBoitier, carteMere: null, processeur: null, ventirad: null, memoire: null, alimentation: null, ventilateurs: null },
  gpu: [],
  courant: false,
  reseau: false,
  marche: false,
});

export const nouvelleTour = (niveau) => ({
  genre: 'tour', niveau, palettes: Array(CONFIG.palettesParTour).fill(null), courant: false, reseau: false, marche: false,
});

/** Une tour remplie comme dans ce pack, pas encore branchée. */
export function tourPleine({ tour, palette, carte }) {
  const m = nouvelleTour(tour);
  m.palettes = m.palettes.map(() => ({ niveau: palette, gpu: Array(infos('palette', palette).gpu).fill(carte) }));
  return m;
}

export const placesGpu = (m) => infos('boitier', m.pieces.boitier).gpu;

/** Toutes les pièces d'une machine, sous forme [type, niveau]. */
export function piecesDe(m) {
  if (m.genre === 'pc') {
    return [...SOCLE.filter((t) => m.pieces[t] !== null).map((t) => [t, m.pieces[t]]), ...m.gpu.map((n) => ['carteGraphique', n])];
  }
  return [['tour', m.niveau], ...m.palettes.filter(Boolean).flatMap((p) => [['palette', p.niveau], ...p.gpu.map((n) => ['carteGraphique', n])])];
}

export const complete = (m) => (m.genre === 'pc'
  ? SOCLE.every((t) => m.pieces[t] !== null) && m.gpu.length > 0
  : m.palettes.some((p) => p && p.gpu.length > 0));

export const prete = (m) => complete(m) && m.courant && m.reseau;

/** Types de pièces qui manquent pour que la machine soit complète, dans l'ordre de montage. */
export function manquantes(m) {
  if (m.genre === 'pc') return CONFIG.montage.filter((t) => (t === 'carteGraphique' ? m.gpu.length === 0 : m.pieces[t] === null));
  if (!m.palettes.some(Boolean)) return ['palette', 'carteGraphique'];
  return complete(m) ? [] : ['carteGraphique'];
}

export const pieceManquante = (m) => manquantes(m)[0] ?? null;

/** Consommation d'une pièce, en watts. Une alimentation et une tour en fournissent : elles n'en prennent pas. */
export const consomme = (type, niveau) => (type === 'alimentation' || type === 'tour' ? 0 : infos(type, niveau).watts ?? 0);

/** Consommation en watts quand la machine tourne. Les tours se comptent par centaines : pas de liste intermédiaire. */
export function watts(m) {
  if (m.genre === 'pc') return piecesDe(m).reduce((somme, [type, niveau]) => somme + consomme(type, niveau), 0);
  let somme = 0;
  for (const p of m.palettes) {
    if (!p) continue;
    somme += infos('palette', p.niveau).watts;
    for (const n of p.gpu) somme += infos('carteGraphique', n).watts;
  }
  return somme;
}

export function temperature(m) {
  const { base, pente } = CONFIG.chaleur;
  if (m.genre === 'tour') return base + pente * 0.75 * Math.min(1.2, watts(m) / infos('tour', m.niveau).watts);
  const froid = ['boitier', 'ventirad', 'ventilateurs'].reduce((s, t) => s + (m.pieces[t] === null ? 0 : infos(t, m.pieces[t]).froid), 0);
  return base + (pente * watts(m)) / Math.max(1, froid);
}

/** Une machine trop chaude ralentit au lieu de tomber en panne. */
export function allure(m) {
  const { base, seuil, ralentiMin } = CONFIG.chaleur;
  const t = temperature(m);
  return t <= seuil ? 1 : Math.max(ralentiMin, (seuil - base) / (t - base));
}

/** Puissance de calcul en TF, machine allumée. */
export function puissance(m) {
  if (m.genre === 'pc') {
    if (!complete(m)) return 0;
    const bonus = ['carteMere', 'processeur', 'memoire'].reduce((b, t) => b * infos(t, m.pieces[t]).bonus, 1);
    return m.gpu.reduce((s, n) => s + infos('carteGraphique', n).tf, 0) * bonus * allure(m);
  }
  let total = 0;
  for (const p of m.palettes) {
    if (!p) continue;
    let tf = 0;
    for (const n of p.gpu) tf += infos('carteGraphique', n).tf;
    total += tf * infos('palette', p.niveau).bonus;
  }
  return total;
}

/** Cette pièce se monte-t-elle dans ce genre de machine, « pc » ou « tour » ? Une carte de joueur va dans les deux. */
export const vaDans = (genre, { type, niveau }) => (genre === 'pc'
  ? type !== 'tour' && type !== 'palette' && !infos(type, niveau).pro
  : ['tour', 'palette', 'carteGraphique'].includes(type));

/** « attendre » : ce qu'il faut avoir avant. La pièce servira donc plus tard. */
const refus = (raison, attendre = null) => ({ ok: false, raison, attendre });
/** « besoin » : les watts que l'alimentation devrait fournir. */
const alimFaible = (besoin) => ({ ...refus(`Alimentation trop faible : il faut ${besoin} W.`, 'une alimentation plus puissante'), besoin });

const NOM_AVEC_ARTICLE = {
  boitier: 'un boîtier', carteMere: 'la carte mère', processeur: 'le processeur', ventirad: 'le refroidisseur', memoire: 'la mémoire',
  carteGraphique: 'la carte graphique', alimentation: 'l’alimentation', ventilateurs: 'les ventilateurs', tour: 'une tour', palette: 'une palette',
};
export const avecArticle = (type) => NOM_AVEC_ARTICLE[type];

/** Les watts qu'il faudrait avec cette pièce en plus, ou à la place de l'ancienne. null si l'alimentation suffit. */
function alimentationSuffit(m, type, niveau, place) {
  const alim = type === 'alimentation' ? niveau : m.pieces.alimentation;
  if (alim === null) return null;
  const ancien = type === 'carteGraphique' ? m.gpu[place] ?? null : m.pieces[type];
  const besoin = watts(m) + consomme(type, niveau) - (ancien === null ? 0 : consomme(type, ancien));
  return besoin <= infos('alimentation', alim).watts ? null : besoin;
}

/**
 * La pièce tenue en main peut-elle aller sur cette machine ?
 * Renvoie { ok, place, remplace } ou { ok: false, raison }.
 * « palette » : numéro de la palette visée dans une tour.
 */
export function essayer(m, piece, palette = null) {
  const { type, niveau } = piece;
  if (m.genre === 'tour') return essayerTour(m, piece, palette);
  if (type === 'tour' || type === 'palette') return refus('Ça se monte dans un hangar.');
  if (type === 'boitier') return refus('Il y a déjà un boîtier ici.');
  const avant = AVANT[type];
  if (m.pieces[avant] === null) return refus(`Il faut d’abord ${avecArticle(avant)}.`, avecArticle(avant));
  if (type === 'carteGraphique') {
    if (infos(type, niveau).pro) return refus('Cette carte va dans une palette de data center.');
    const libre = m.gpu.length < placesGpu(m);
    // Tout est pris : on remplace la carte la plus faible, si la nouvelle est meilleure.
    const place = libre ? m.gpu.length : m.gpu.indexOf(plusFaible(m.gpu));
    if (!libre && rang(type, m.gpu[place]) >= rang(type, niveau)) return refus('Tu as déjà aussi bien dans ce PC.');
    const besoin = alimentationSuffit(m, type, niveau, place);
    if (besoin) return alimFaible(besoin);
    return { ok: true, place, remplace: libre ? null : m.gpu[place] };
  }
  const actuel = m.pieces[type];
  if (actuel !== null && actuel >= niveau) return refus('Tu as déjà aussi bien dans ce PC.');
  const besoin = alimentationSuffit(m, type, niveau);
  if (besoin) return alimFaible(besoin);
  return { ok: true, place: 0, remplace: actuel };
}

/**
 * Dans une tour, une place libre d'abord, sinon à la place de ce qu'elle a de moins bon.
 * Appelée à chaque image tant qu'on vise une tour : pas de liste intermédiaire.
 */
function essayerTour(m, { type, niveau }, palette) {
  if (type !== 'palette' && type !== 'carteGraphique') return refus('Une tour reçoit des palettes et des cartes graphiques.');
  if (type === 'carteGraphique' && !m.palettes.some(Boolean)) return refus('Il faut d’abord une palette.', 'une palette');
  const valeur = (n) => (n === null ? -1 : rang(type, n));
  const consomme = (n) => (n === null ? 0 : infos(type, n).watts);
  const trop = watts(m) + consomme(niveau) - infos('tour', m.niveau).watts;
  let choix = null;
  let faible = false;
  const regarder = (place, remplace, rangCarte) => {
    if (valeur(remplace) >= valeur(choix ? choix.remplace : niveau)) return;
    if (consomme(remplace) < trop) faible = true;
    else choix = { place, rang: rangCarte, remplace };
  };
  m.palettes.forEach((p, place) => {
    if (palette !== null && palette !== place) return;
    if (type === 'palette') regarder(place, p ? p.niveau : null);
    else if (p) {
      p.gpu.forEach((n, i) => regarder(place, n, i));
      if (p.gpu.length < infos('palette', p.niveau).gpu) regarder(place, null, p.gpu.length);
    }
  });
  if (choix) return { ok: true, ...choix };
  if (faible) return refus('Cette tour ne fournit pas assez de courant.', 'une tour plus puissante');
  if (type === 'palette') return refus('Cette tour a déjà des palettes aussi bonnes.');
  return refus('Plus de place pour cette carte.', m.palettes.includes(null) ? 'une autre palette' : null);
}

/** Toutes les places qu'un lot remplirait dans une tour, dans l'ordre : [{ place, rang, palette, remplace }]. */
export function prevoir(tour, { type, niveau, qte = 1 }) {
  const essai = structuredClone(tour);
  const places = [];
  while (places.length < qte) {
    const r = essayerTour(essai, { type, niveau }, null);
    if (!r.ok) break;
    if (type === 'palette') {
      essai.palettes[r.place] = { niveau, gpu: essai.palettes[r.place]?.gpu ?? [] };
      places.push({ place: r.place, rang: 0, palette: niveau, remplace: r.remplace });
    } else {
      essai.palettes[r.place].gpu[r.rang] = niveau;
      places.push({ place: r.place, rang: r.rang, palette: essai.palettes[r.place].niveau, remplace: r.remplace });
    }
  }
  return places;
}

/** Cartes posées et places totales d'une tour. */
export const remplissage = (m) => m.palettes.reduce((s, p) => (p ? { cartes: s.cartes + p.gpu.length, places: s.places + infos('palette', p.niveau).gpu } : s), { cartes: 0, places: 0 });

/** Valeur neuve d'une pièce. */
export const prixPiece = (type, niveau) => infos(type, niveau).prix;
