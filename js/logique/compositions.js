import { CONFIG } from '../config.js';
import { catalogue, complete, infos, nouveauPC, nouvelleTour, prixPiece, puissance, watts } from './machines.js';

/**
 * Ce qu'on peut acheter pour une machine avec les pièces du catalogue : de quoi la commencer, la finir ou l'améliorer.
 * Rien n'est supposé sur le nombre de modèles ni sur leur ordre. Une machine sans boîtier ni tour (null) est un emplacement
 * vide, avec les pièces qui l'attendent déjà.
 * Une offre : { articles, prix, reprise, cartes, tf, watts }. reprise : ce que rapportent les pièces remplacées. cartes : combien de neuves.
 * tf et watts : ceux de la machine une fois l'offre montée.
 */

export const vide = (genre) => (genre === 'pc' ? nouveauPC(null) : nouvelleTour(null));

/** Une fois montée telle quelle, cette machine tournerait-elle ? */
export function tourne(m) {
  if (!complete(m) || (m.genre === 'tour' && m.niveau === null)) return false;
  return watts(m) <= (m.genre === 'pc' ? infos('alimentation', m.pieces.alimentation) : infos('tour', m.niveau)).watts;
}

const tfDe = (carte) => infos('carteGraphique', carte).tf;
/** Une carte n'en remplace une autre que si elle est vraiment meilleure. */
const vautMieux = (carte, ancienne) => tfDe(carte) >= tfDe(ancienne) * CONFIG.robots.mieux;

/** L'alimentation ou la tour qu'il faut pour tant de watts : celle qu'on a si elle suffit, sinon la moins chère au-dessus. null s'il n'y en a pas. */
function suffisante(type, actuelle, besoin) {
  if (actuelle !== null && infos(type, actuelle).watts >= besoin) return actuelle;
  let choix = null;
  CONFIG.pieces[type].modeles.forEach((m, niveau) => { if (m.watts >= besoin && niveau > (actuelle ?? -1) && (choix === null || m.prix < infos(type, choix).prix)) choix = niveau; });
  return choix;
}
/** Les cartes qui valent leur prix : aucune autre n'est à la fois moins chère, plus forte et plus sobre. */
const bonnes = (cartes) => cartes.filter((a) => !cartes.some((b) => b !== a && b.prix <= a.prix && b.tf >= a.tf && b.watts <= a.watts));

/** Ce qu'il faut commander : seulement ce dont on a besoin d'au moins un. */
const panier = (...lots) => lots.filter(([, niveau, qte]) => niveau !== null && qte > 0).map(([type, niveau, qte]) => ({ type, niveau, qte }));
const total = (articles) => articles.reduce((s, a) => s + prixPiece(a.type, a.niveau) * a.qte, 0);

/** Une tour : ses « n » palettes les plus faibles passent à ce niveau, et leurs places reçoivent cette carte. n = 0 : elle garde ce qu'elle a. */
function tourAvec(m, palettes, n, niveau, carte) {
  let [tf, besoin, enPlus, neuves, cartes, repris] = [0, 0, 0, 0, 0, 0];
  palettes.forEach((p, i) => {
    const change = i < n;
    const ici = change ? Math.max(niveau, p.niveau ?? -1) : p.niveau;
    if (ici === null) return;
    const { gpu: places, bonus, watts: conso } = infos('palette', ici);
    if (ici !== p.niveau) {
      neuves += 1;
      if (p.niveau !== null) repris += prixPiece('palette', p.niveau);
    }
    let somme = 0;
    besoin += conso;
    for (const g of p.gpu) {
      const nouvelle = change && vautMieux(carte, g);
      if (nouvelle) {
        cartes += 1;
        repris += prixPiece('carteGraphique', g);
        // Tant que l'ancienne n'est pas sortie, la tour doit pouvoir la nourrir.
        enPlus += Math.max(0, infos('carteGraphique', g).watts - infos('carteGraphique', carte).watts);
      }
      const la = nouvelle ? carte : g;
      somme += tfDe(la);
      besoin += infos('carteGraphique', la).watts;
    }
    if (change) {
      const libres = places - p.gpu.length;
      cartes += libres;
      somme += libres * tfDe(carte);
      besoin += libres * infos('carteGraphique', carte).watts;
    }
    tf += somme * bonus;
  });
  const tour = suffisante('tour', m.niveau, besoin + enPlus);
  if (tour === null || !tf) return null;
  if (tour !== m.niveau && m.niveau !== null) repris += prixPiece('tour', m.niveau);
  const articles = panier(['tour', tour, Number(tour !== m.niveau)], ['palette', niveau, neuves], ['carteGraphique', carte, cartes]);
  return { articles, prix: total(articles), reprise: repris * CONFIG.reprise, cartes, tf, watts: besoin };
}

function offresTour(m) {
  const force = (p) => p.gpu.reduce((s, g) => s + tfDe(g), 0);
  const palettes = m.palettes.map((p) => p ?? { niveau: null, gpu: [] }).sort((a, b) => (a.niveau ?? -1) - (b.niveau ?? -1) || force(a) - force(b));
  const tailles = [1, 2, palettes.length];
  return [tourAvec(m, palettes, 0, null, null), ...bonnes(catalogue('carteGraphique')).flatMap(({ niveau: carte }) => (
    CONFIG.pieces.palette.modeles.flatMap((_, niveau) => tailles.map((n) => tourAvec(m, palettes, n, niveau, carte)))))];
}

/** Un PC : les pièces qui manquent viennent de ce pack, avec « n » cartes de ce modèle et l'alimentation qu'il faut. carte null : il garde les siennes. */
function pcAvec(m, pack, carte, n) {
  const pieces = { ...m.pieces };
  const neuves = [];
  for (const type of Object.keys(pieces)) {
    if (type === 'alimentation' || pieces[type] !== null) continue;
    pieces[type] = pack.pieces[type];
    neuves.push([type, pieces[type], 1]);
  }
  const gpu = [...m.gpu].sort((a, b) => tfDe(a) - tfDe(b));
  const { gpu: places } = infos('boitier', pieces.boitier);
  let [cartes, repris] = [0, 0];
  if (carte !== null) {
    while (cartes < n && gpu.length < places) {
      gpu.push(carte);
      cartes += 1;
    }
    for (let i = 0; cartes < n && i < m.gpu.length && vautMieux(carte, gpu[i]); i += 1) {
      repris += prixPiece('carteGraphique', gpu[i]);
      gpu[i] = carte;
      cartes += 1;
    }
  }
  if (!gpu.length || gpu.length > places || cartes < (carte === null ? 0 : n)) return null;
  const besoin = watts({ genre: 'pc', pieces, gpu });
  const alim = suffisante('alimentation', pieces.alimentation, besoin);
  if (alim === null) return null;
  if (alim !== pieces.alimentation && pieces.alimentation !== null) repris += prixPiece('alimentation', pieces.alimentation);
  const articles = panier(...neuves, ['carteGraphique', carte, cartes], ['alimentation', alim, Number(alim !== pieces.alimentation)]);
  return { articles, prix: total(articles), reprise: repris * CONFIG.reprise, cartes, tf: puissance({ genre: 'pc', pieces: { ...pieces, alimentation: alim }, gpu }), watts: besoin };
}

function offresPC(m) {
  const entier = Object.entries(m.pieces).every(([type, n]) => type === 'alimentation' || n !== null);
  const cartes = [null, ...bonnes(catalogue('carteGraphique').filter((c) => !c.pro)).map((c) => c.niveau)];
  return (entier ? CONFIG.packs.slice(0, 1) : CONFIG.packs).flatMap((pack) => cartes.flatMap((carte) => (carte === null ? [1] : [1, 2]).map((n) => pcAvec(m, pack, carte, n))));
}

/** Sans ce qu'une autre offre fait aussi bien pour moins cher, ni ce qui n'apporte rien. */
function trier(liste, actuelle) {
  const gardees = [];
  for (const o of liste.filter((x) => x?.articles.length && x.tf > actuelle).sort((a, b) => a.prix - b.prix || b.tf - a.tf)) {
    if (!gardees.some((g) => g.tf >= o.tf && g.watts <= o.watts && g.cartes <= o.cartes && g.prix - g.reprise <= o.prix - o.reprise)) gardees.push(o);
  }
  return gardees;
}

/** Deux machines pareilles ont les mêmes offres : on ne les cherche qu'une fois. */
const connues = new Map();
const cleDe = (m) => (m.genre === 'pc' ? `${Object.values(m.pieces)}/${m.gpu}` : `${m.niveau}/${m.palettes.map((p) => (p ? `${p.niveau}:${p.gpu}` : '')).join('/')}`);

/** Tout ce qui vaut la peine d'être commandé pour cette machine, du moins cher au plus cher. */
export function offres(m) {
  const cle = cleDe(m);
  if (!connues.has(cle)) {
    if (connues.size > 400) connues.clear();
    connues.set(cle, trier(m.genre === 'pc' ? offresPC(m) : offresTour(m), tourne(m) ? puissance(m) : 0));
  }
  return connues.get(cle);
}
