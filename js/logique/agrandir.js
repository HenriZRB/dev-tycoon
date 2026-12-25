import { CONFIG } from '../config.js';
import { offres, tourne, vide } from './compositions.js';
import { cible, enAttente, estBase } from './contexte.js';
import { catalogue, infos, placesGpu, plusFaible, prixPiece, puissance, rang as force, vaDans, watts } from './machines.js';

/**
 * Le plan des robots « Agrandir » : leur prochain achat, le même pour toute l'équipe : { but, lieu, rang, articles, cout, etape }.
 * but : 'machine' (neuve), 'finir', 'ameliorer', 'emplacement', 'electricite' ou 'lieu'. etape : 'economiser' tant que l'argent manque,
 * 'monter' s'il reste trop de cartons à ouvrir là-bas, puis 'commander'.
 * On compare tout ce qui est possible, partout : le mieux est ce qui se rembourse le plus vite, attente comprise.
 */

const ORDRE = ['tour', 'palette', ...CONFIG.montage];

/**
 * Monte une pièce de plus, sans souci de l'ordre ni du courant : seul compte le résultat. Faux si elle n'a pas sa place ici.
 * Comme pour de vrai, seul ce que l'équipe a commandé (achat) prend la place d'une pièce moins bonne.
 */
function ajouter(m, { type, niveau }, achat) {
  const accepte = (actuelle) => (actuelle ?? null) === null || (achat && force(type, niveau) > force(type, actuelle));
  /** Une place libre dans cette liste, sinon celle de la moins bonne. */
  const mettre = (liste, places) => {
    const i = liste.length < places ? liste.length : liste.indexOf(plusFaible(liste));
    if (!accepte(liste[i])) return false;
    liste[i] = niveau;
    return true;
  };
  if (!vaDans(m.genre, { type, niveau })) return false;
  if (m.genre === 'pc') {
    if (type === 'carteGraphique') return mettre(m.gpu, m.pieces.boitier === null ? 1 : placesGpu(m));
    if (!accepte(m.pieces[type])) return false;
    m.pieces[type] = niveau;
    return true;
  }
  if (type === 'tour') {
    if (!accepte(m.niveau)) return false;
    m.niveau = niveau;
    return true;
  }
  const places = (p) => infos('palette', p.niveau).gpu;
  if (type === 'palette') {
    const libre = m.palettes.indexOf(null);
    const i = libre < 0 ? m.palettes.reduce((min, p, k) => (p.niveau < m.palettes[min].niveau ? k : min), 0) : libre;
    if (!accepte(m.palettes[i]?.niveau)) return false;
    m.palettes[i] = { niveau, gpu: m.palettes[i]?.gpu ?? [] };
    return true;
  }
  const libre = m.palettes.find((p) => p && p.gpu.length < places(p));
  if (libre) return mettre(libre.gpu, places(libre));
  const garnies = m.palettes.filter((p) => p?.gpu.length);
  if (!garnies.length) return false;
  const faible = garnies.reduce((a, b) => (force(type, plusFaible(b.gpu)) < force(type, plusFaible(a.gpu)) ? b : a));
  return mettre(faible.gpu, 0);
}

const copier = (m) => (m.genre === 'pc'
  ? { ...m, pieces: { ...m.pieces }, gpu: [...m.gpu] }
  : { ...m, palettes: m.palettes.map((p) => p && { niveau: p.niveau, gpu: [...p.gpu] }) });
const commencee = (m) => (m.genre === 'pc' ? m.gpu.length > 0 || Object.values(m.pieces).some((n) => n !== null) : m.niveau !== null || m.palettes.some(Boolean));

/**
 * Ce que deviendra ce lieu une fois monté tout ce qui attend. places : les emplacements ouverts, et le prochain à ouvrir, chacun
 * { rang, acces, machine, attend, vive, tf, watts }. acces : ce qu'il coûte encore. attend : quelque chose arrive pour lui.
 * vive : elle tournera. watts : tout ce que le lieu consommera alors.
 */
function prevision(partie, lieu) {
  const { emplacements } = partie.etat.lieux[lieu];
  const { machine: genre, emplacements: prix } = CONFIG.lieux[lieu];
  const ferme = emplacements.findIndex((e) => !e.ouvert);
  const places = emplacements.flatMap((e, rang) => (e.ouvert || rang === ferme ? [{ rang, acces: e.ouvert ? 0 : prix[rang], machine: e.machine ?? vide(genre), attend: false }] : []));
  /** Une de plus sur cette machine. Commandée pour une autre, elle ne doit pas la priver de courant. */
  const monter = (place, a, pour) => {
    const m = copier(place.machine);
    if (!ajouter(m, a, pour !== null) || (place.rang !== pour && tourne(place.machine) && !tourne(m))) return false;
    Object.assign(place, { machine: m, attend: true });
    return true;
  };
  const attente = enAttente(partie, lieu).sort((a, b) => estBase(b) - estBase(a) || ORDRE.indexOf(a.type) - ORDRE.indexOf(b.type));
  for (const a of attente) {
    if (a.pc) {
      const libre = places.find((p) => !commencee(p.machine));
      if (genre === 'pc' && libre) Object.assign(libre, { machine: copier(a.pc), attend: true });
      continue;
    }
    // Sa place d'abord, puis une machine commencée, puis les autres, puis un emplacement vide.
    const pour = cible(lieu, a);
    const note = (p) => (p.rang === pour ? 0 : !commencee(p.machine) ? 3 : tourne(p.machine) ? 2 : 1);
    let { qte = 1 } = a;
    for (const place of [...places].sort((p, q) => note(p) - note(q))) {
      while (qte && monter(place, a, pour)) qte -= 1;
      if (!qte) break;
    }
  }
  for (const p of places) {
    p.vive = !p.acces && !emplacements[p.rang].machine?.repos && tourne(p.machine);
    p.tf = p.vive ? puissance(p.machine) : 0;
    p.watts = p.vive ? watts(p.machine) : 0;
  }
  return { places, watts: places.reduce((s, p) => s + p.watts, 0) };
}

/** Les paliers électriques à prendre pour fournir tant de watts dans ce lieu, à partir de celui-ci : { prix, combien }. null si c'est impossible. */
function courant(partie, lieu, palier, besoin) {
  const paliers = CONFIG.lieux[lieu].electricite;
  let prix = 0;
  for (let n = palier; n < paliers.length; n += 1) {
    if (n > palier) prix += paliers[n].prix;
    if (partie.capacite(lieu, n) >= besoin) return { prix, combien: n - palier };
  }
  return null;
}

/** Ce que vaut ici la place d'une seule carte graphique, avec l'emplacement et de quoi la monter : plus elle est chère, plus elle mérite une bonne carte. */
function prixPlace(lieu) {
  const { emplacements, machine } = CONFIG.lieux[lieu];
  const ouvrir = emplacements.reduce((s, p) => s + p, 0) / emplacements.length;
  if (machine === 'pc') return ouvrir + socle(CONFIG.packs[0]);
  const [tour, palette] = ['tour', 'palette'].map((type) => catalogue(type)[0]);
  return (ouvrir + tour.prix) / CONFIG.palettesParTour / palette.gpu + palette.prix / palette.gpu;
}
/** Un PC sans carte graphique ni alimentation. */
const socle = ({ pieces: { carteGraphique, alimentation, ...pieces } }) => Object.entries(pieces).reduce((s, [type, niveau]) => s + prixPiece(type, niveau), 0);

/** Le point sur toute l'affaire : { previsions, plan }. Sans personne pour agrandir, il n'y a rien à prévoir. */
export function faireLePoint(robots) {
  const { partie } = robots;
  const equipe = robots.equipe();
  if (!equipe.length) return { previsions: new Map(), plan: null };
  const aSoi = Object.keys(partie.etat.lieux).filter((l) => partie.etat.lieux[l].achete);
  const previsions = new Map(aSoi.map((l) => [l, prevision(partie, l)]));
  // Ceux qui vont partout peuvent aussi acheter un nouveau lieu.
  const partout = equipe.some((r) => !r.poste);
  const plan = planifier(partie, previsions, {
    budget: robots.budget(), ailleurs: partout, lieux: partout ? aSoi : aSoi.filter((l) => equipe.some((r) => r.poste === l)),
    chantiers: Math.max(2, robots.liste.filter((r) => robots.monteur(r)).length),
  });
  return { previsions, plan };
}

/** Le prochain achat. budget : ce que l'équipe peut dépenser. lieux : ceux où elle travaille. ailleurs : peut-elle en acheter un autre ? chantiers : combien de machines peuvent attendre leurs pièces dans un lieu. */
function planifier(partie, previsions, { budget, lieux, ailleurs, chantiers }) {
  const { etat, robots } = partie;
  const { envie, neuf } = CONFIG.robots;
  const actuelle = [...previsions.values()].flatMap((v) => v.places).reduce((s, p) => s + p.tf, 0);
  let choix = null;
  /** Le mieux de ce qui doit attendre qu'on ait monté les cartons déjà arrivés. On n'y pense que s'il n'y a rien d'autre à faire. */
  let plusTard = null;
  /** gain : la puissance en plus. net : ce que ça coûte vraiment, une fois l'ancien revendu. envie : on compte cette idée tant de fois moins cher. bloque : trop de cartons attendent là-bas. */
  const comparer = (prix, net, gain, etape, { envie = 1, bloque = false } = {}) => {
    if (gain <= 0) return;
    // Rien ne tourne encore : le plus fort de ce qu'on peut payer, sinon le moins cher.
    const note = actuelle > 0 ? (Math.max(0, prix - budget) + net / ((1 + gain / actuelle) ** CONFIG.ia.exposant - 1)) / envie : prix > budget ? prix : -gain;
    if (bloque && (!plusTard || note < plusTard.note)) plusTard = { note, etape };
    if (!bloque && (!choix || note < choix.note)) choix = { note, etape };
  };
  const debordes = new Set(lieux.filter((lieu) => previsions.get(lieu).places.filter((p) => p.attend && p.vive).length >= chantiers));
  /** Compare tout ce qu'on peut acheter pour cette machine. Renvoie le prix de la moins chère, Infinity si le courant du lieu ne permet plus rien. */
  const machine = (lieu, place, palier, conso, entree = 0) => {
    let moinsCher = Infinity;
    const { rang, acces } = place;
    const valeur = prixPlace(lieu);
    // Une machine qui attend seulement qu'on lui ouvre un emplacement ne coûte plus rien d'autre.
    const prete = place.acces && tourne(place.machine) ? [{ articles: [], prix: 0, reprise: 0, cartes: 0, tf: puissance(place.machine), watts: watts(place.machine) }] : [];
    for (const o of [...prete, ...offres(place.machine)]) {
      const elec = courant(partie, lieu, palier, conso + o.watts - place.watts);
      if (!elec) continue;
      const prix = entree + acces + elec.prix + o.prix;
      moinsCher = Math.min(moinsCher, prix);
      comparer(prix, prix - o.reprise + o.cartes * valeur, o.tf - place.tf, () => {
        if (entree) return { but: 'lieu', lieu, rang: 0, articles: [], cout: entree };
        if (acces) return { but: 'emplacement', lieu, rang, articles: [], cout: acces };
        if (elec.combien) return { but: 'electricite', lieu, rang: null, articles: [], cout: CONFIG.lieux[lieu].electricite[palier + 1].prix };
        const but = place.vive ? 'ameliorer' : commencee(place.machine) ? 'finir' : 'machine';
        return { but, lieu, rang, articles: o.articles.map((a) => ({ ...a, pour: `${lieu}/${rang}` })), cout: o.prix };
      }, { envie: place.vive ? 1 : previsions.get(lieu)?.places.some((p) => p.vive) ? envie : neuf, bloque: !entree && !acces && !elec.combien && debordes.has(lieu) });
    }
    return moinsCher;
  };
  /** Remplir les emplacements ouverts passe avant le lieu suivant, sauf si ça coûte plus cher que lui : on n'attend pas des heures une carte hors de portée. */
  // Un seul lieu à la fois : celui d'avant doit déjà tourner.
  const suivants = ailleurs && [...previsions.keys()].every((lieu) => !robots.neuf(lieu)) ? Object.entries(CONFIG.lieux).filter(([lieu]) => !etat.lieux[lieu].achete).sort(([, a], [, b]) => a.prix - b.prix) : [];
  const prixSuivant = suivants[0]?.[1].prix ?? Infinity;
  let complet = true;
  for (const lieu of lieux) {
    const { places, watts: conso } = previsions.get(lieu);
    const palier = etat.lieux[lieu].electricite;
    const manque = courant(partie, lieu, palier, conso);
    // Des machines finies attendent du courant.
    if (manque?.combien) {
      const eteintes = places.filter((p) => p.vive && !etat.lieux[lieu].emplacements[p.rang].machine?.marche).reduce((s, p) => s + p.tf, 0);
      const prix = CONFIG.lieux[lieu].electricite[palier + 1].prix;
      comparer(prix, prix, eteintes, () => ({ but: 'electricite', lieu, rang: null, articles: [], cout: prix }));
    }
    // On finit d'abord ce qui est en cours.
    if (etat.enRoute.some((c) => c.lieu === lieu) || robots.liste.some((r) => r.lieu === lieu && r.chantier !== null)) complet = false;
    const vues = new Set();
    for (const place of places) {
      // Rien de plus pour une machine qui attend déjà des pièces, ni pour celle que le joueur a éteinte ou qu'il est en train de monter.
      if ((place.attend && place.vive) || etat.lieux[lieu].emplacements[place.rang].machine?.repos || robots.touche(lieu, place.rang)) continue;
      // Deux machines pareilles se valent : la première suffit.
      const liste = offres(place.machine);
      if (vues.has(liste)) continue;
      vues.add(liste);
      if (machine(lieu, place, palier, conso) <= prixSuivant && !place.acces && !place.vive) complet = false;
    }
  }
  if (complet) for (const [lieu, { prix, machine: genre }] of suivants) machine(lieu, { rang: 0, acces: 0, machine: vide(genre), watts: 0, tf: 0 }, 0, 0, prix);
  let plan = (choix ?? plusTard)?.etape();
  // Quand le prochain achat coûte plus cher qu'un nouveau lieu, on s'offre d'abord le lieu : il y aura toujours de la place pour la suite.
  if (plan && prixSuivant <= plan.cout) plan = { but: 'lieu', lieu: suivants[0][0], rang: 0, articles: [], cout: prixSuivant };
  return plan ? { ...plan, etape: plan.cout > budget ? 'economiser' : choix ? 'commander' : 'monter' } : null;
}

/** Une tour part en plusieurs cartons, s'il y a assez de bras pour elle : la tour, les palettes, les cartes. */
function cartons(articles, bras) {
  if (bras < 2 || !articles.some((a) => a.type === 'palette' || a.type === 'tour')) return [articles];
  const lots = articles.map((a) => [a]);
  // À deux : la tour et ses cartes d'un côté, les palettes de l'autre.
  while (lots.length > bras) lots[0].push(...lots.pop());
  return lots;
}

/** Passe à l'achat. Vrai si c'est fait. */
export function acheter(partie, { but, lieu, rang, articles, cout }) {
  if (but === 'lieu') return partie.acheterLieu(lieu);
  if (but === 'emplacement') return partie.debloquer(lieu, rang);
  if (but === 'electricite') return partie.ameliorerElectricite(lieu);
  const { robots } = partie;
  return partie.commander(lieu, articles, cout, cartons(articles, robots.bras(lieu) / (1 + robots.chantiers(lieu))));
}
