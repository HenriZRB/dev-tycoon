import { CONFIG } from '../config.js';
import { avecArticle, complete, consomme, manquantes, tourPleine, vaDans, watts } from '../logique/machines.js';
import { APPART as A, COMMERCES, EMPLACEMENTS, HANGARS, lieuDe, OBJETS, PORTE, quartierDe, quartierDuLieu } from '../monde/plan.js';
import { entier, euros } from '../ui/dom.js';

/**
 * Prochaine chose à faire : une phrase courte et un point à suivre.
 * On doit toujours pouvoir la suivre à la lettre : ce qu'elle fait prendre se monte, ce qu'elle fait allumer s'allume.
 */

const au = ({ x, y, z }, dy) => ({ x, y: y + dy, z });
const ordi = (lieu) => au(OBJETS[lieu].ordi, lieu === 'appart' ? 0.35 : 1.55);
const tableau = (lieu) => au(OBJETS[lieu].tableau, 0.55);
const bac = (lieu) => au(OBJETS[lieu].bac, 0.9);
const emplacement = (lieu, rang) => au(EMPLACEMENTS[lieu][rang], lieu === 'appart' ? 0.62 : 1.9);
const portail = (id) => ({ x: HANGARS[id].cx, y: 2.4, z: HANGARS[id].zf });
/** La porte de l'appartement, vue du palier ou de la rue. */
const ENTREE = { x: PORTE.x, y: A.y + 1.5, z: (PORTE.de + PORTE.a) / 2 };

const FLOTTIN = { x: COMMERCES.flottin.porte.x, y: 2, z: COMMERCES.flottin.facade };

const TOUR = CONFIG.packsTour[0];
const WATTS_TOUR = watts(tourPleine(TOUR));
/** L'installation de ce lieu, poussée au maximum, porterait-elle ces watts en plus ? */
const tient = (partie, id, plus) => partie.charge(id) + plus <= partie.capacite(id, CONFIG.lieux[id].electricite.length - 1);

/** Le lieu où l'on se trouve d'abord, puis les autres lieux achetés. */
const lieuxDepuis = (partie, lieu) => [lieu, ...Object.keys(partie.etat.lieux).filter((id) => id !== lieu)].filter((id) => partie.etat.lieux[id].achete);

/** quartier : celui où l'on se trouve. */
export function guide(partie, lieu, { quartier = quartierDuLieu(lieu), ...ou }) {
  const etape = suite(partie, lieu, { quartier, ...ou });
  const { cible, phrase } = etape;
  if (!cible || quartierDe(cible) === quartier) return etape;
  // Dans un autre quartier, on n'y va pas à pied : pas de point à suivre, mais on dit où c'est.
  const { nom, au } = CONFIG.lieux[lieuDe(cible)];
  const dit = [nom, au, 'chez toi', 'laptop'].some((mot) => phrase.includes(mot)) || etape.achat;
  return { ...etape, cible: null, phrase: dit ? phrase : `${phrase} ${au}` };
}

function suite(partie, lieu, { porteOuverte, dedans, quartier }) {
  const { etat } = partie;
  if (partie.main) return enMain(partie, lieu, dedans);
  const lieux = lieuxDepuis(partie, lieu);
  // Ce qui se fait tout de suite, ici puis ailleurs. Ce qui demande un achat attend.
  let achat = null;
  for (const id of lieux) {
    // Les robots s'en occupent : on ne presse pas le joueur.
    if (partie.robots.confie(id)) continue;
    for (const rang of etat.lieux[id].emplacements.keys()) {
      const etape = finir(partie, id, rang);
      if (etape && !etape.achat) return etape;
      achat ??= etape;
    }
    const etape = ramasser(partie, id, dedans && !porteOuverte);
    if (etape) return etape;
  }
  const attendus = etat.enRoute.filter((c) => !partie.robots.confie(c.lieu));
  if (attendus.length) {
    const { lieu: vers, reste } = attendus.reduce((a, b) => (b.reste < a.reste ? b : a));
    return { phrase: reste > 10 ? 'Le livreur est en route…' : vers === 'appart' ? 'Le livreur monte chez toi…' : 'Le livreur arrive…', cible: null };
  }
  if (lieux.some((id) => partie.robots.occupes(id)) && !partie.machines().some((m) => m.marche)) return { phrase: 'Tes robots s’occupent de tout…', cible: null };
  if (!partie.machines().some((m) => m.marche)) return achat ?? { phrase: 'Va sur ton laptop et commande un PC', cible: ordi('appart') };
  const debute = etat.stats.contrats === 0 && !etat.contrats.actifs.length;
  if (debute && etat.contrats.offres.length && !partie.robots.signe()) return { phrase: 'Tu as un mail : un contrat t’attend', cible: ordi(lieu) };
  if (achat) return achat;
  if (debute) return { phrase: 'Ton IA gagne de l’argent. Un client va t’écrire…', cible: null };
  return prochainAchat(partie, lieu, lieux, !dedans, quartier);
}

/* Les mains prises */

function enMain(partie, lieu, dedans) {
  const { main } = partie;
  if (main.boisson || main.repas) return { phrase: '', cible: null };
  if (main.deco) return dedans ? { phrase: 'Choisis sa place, puis pose-le', cible: null } : { phrase: 'Rentre le poser chez toi', cible: ENTREE };
  if (main.colis?.[0]?.deco) return { phrase: 'Ouvre le colis chez toi', cible: dedans ? null : ENTREE };
  if (main.colis?.[0]?.chat) return { phrase: dedans ? 'Ouvre la caisse' : `Rentre avec ${CONFIG.chats.liste[main.colis[0].chat].nom}`, cible: dedans ? null : ENTREE };
  if (main.colis?.[0]?.robot) return dedans || HANGARS[lieu] ? { phrase: 'Ouvre la caisse où tu veux', cible: null } : { phrase: 'Rentre ouvrir la caisse chez toi', cible: ENTREE };
  if (main.cable) {
    const rang = partie.etat.lieux.appart.emplacements.findIndex((_, i) => partie.verifier('appart', i).ok);
    return rang < 0 ? { phrase: 'Tout est branché : range le câble', cible: bac(lieu) } : { phrase: 'Branche-le sur le PC', cible: emplacement('appart', rang) };
  }
  const colis = Boolean(main.colis);
  const place = destination(partie, lieu, main.colis ?? [main]);
  if (!place && colis) return lieu === 'appart' && !dedans ? emporter(lieu, { lieu, rang: 0 }, colis) : { phrase: 'Ouvre le colis', cible: null };
  if (!place) return sansPlace(partie, lieu, dedans);
  if (place.lieu !== lieu || (lieu === 'appart' && !dedans)) return emporter(lieu, place, colis);
  const cible = emplacement(lieu, place.rang);
  if (colis) return { phrase: lieu === 'appart' ? 'Ouvre le colis près de l’établi' : 'Ouvre le colis près de cet emplacement', cible };
  if (place.ok) return { phrase: lieu === 'appart' ? 'Pose la pièce : vise l’établi et appuie sur FIT' : 'Vise l’emplacement et appuie sur FIT', cible };
  // Pas encore le moment : on ne conseille surtout pas de la revendre.
  return { phrase: `Pose ça par terre : il faut d’abord ${place.attendre}`, cible: null };
}

/**
 * Où servirait ce qu'on tient ? Ici d'abord, même s'il faut attendre une autre pièce, ailleurs ensuite.
 * Un colis suit sa première pièce utile, le boîtier ou la tour. null si rien ne se monte nulle part.
 */
function destination(partie, lieu, articles) {
  // La machine en chantier passe avant celle qui tourne déjà, et une place libre avant un échange.
  const urgence = ({ lieu: id, rang, base }) => {
    const m = partie.emplacement(id, rang).machine;
    return m && !complete(m) ? 0 : base ? 1 : 2;
  };
  const premier = (essais) => essais.filter((e) => e.ok).sort((a, b) => urgence(a) - urgence(b))[0];
  for (const a of articles) {
    const essais = partie.essais(a);
    const ici = essais.filter((e) => e.lieu === lieu);
    const place = premier(ici) ?? ici.find((e) => e.attendre) ?? premier(essais)
      // Elle n'a rien à faire dans ce genre de lieu : elle attendra là où elle servira.
      ?? (a.type && !vaDans(CONFIG.lieux[lieu].machine, a) ? essais.find((e) => e.attendre) : null);
    if (place) return place;
  }
  return null;
}

/** Ça ne se monte pas ici : où le porter. */
function emporter(lieu, { lieu: id, rang, ok }, colis = false) {
  if (id !== 'appart') return { phrase: `Emporte ${colis ? 'le colis' : 'ça'} ${CONFIG.lieux[id].au}`, cible: portail(id) };
  return { phrase: colis ? 'Rentre ouvrir le colis chez toi' : ok ? 'Rentre monter ça chez toi' : 'Rapporte ça chez toi', cible: lieu === 'appart' ? emplacement(id, rang) : ENTREE };
}

/** Ça ne se monte nulle part : il manque une place, un hangar, ou l'on a déjà mieux. */
function sansPlace(partie, lieu, dedans) {
  const { main, etat } = partie;
  const va = (genre) => (main.pc ? genre === 'pc' : vaDans(genre, main));
  const ici = CONFIG.lieux[lieu].machine;
  const genre = va(ici) ? ici : ici === 'pc' ? 'tour' : 'pc';
  const lieux = lieuxDepuis(partie, lieu).filter((id) => CONFIG.lieux[id].machine === genre);
  if (!lieux.length) return dedans ? { phrase: 'Pose ça par terre : il faut d’abord un hangar', cible: null } : emporter(lieu, { lieu: 'appart', rang: 0 });
  if (genre === 'tour' || main.pc || main.type === 'boitier') {
    const id = lieux.find((x) => (genre === 'pc' || tient(partie, x, WATTS_TOUR)) && etat.lieux[x].emplacements.some((e) => !e.ouvert));
    if (id) {
      const rang = etat.lieux[id].emplacements.findIndex((e) => !e.ouvert);
      if (id !== lieu || (id === 'appart' && !dedans)) return emporter(lieu, { lieu: id, rang });
      return { phrase: 'Tout est plein : pose ça et débloque un emplacement', cible: emplacement(id, rang) };
    }
  }
  if (main.pc) return { phrase: 'Tous tes emplacements sont pris : pose ce PC par terre', cible: null };
  return { phrase: genre === 'tour' ? 'Tout est plein : revends ça au bac vert' : 'Tu as déjà mieux : revends ça au bac vert', cible: bac(lieu) };
}

/* Les mains vides */

/** Ce qu'il reste à faire sur une machine arrêtée, ou null. achat : il manque une pièce ou de l'argent. */
function finir(partie, id, rang) {
  const m = partie.emplacement(id, rang).machine;
  if (!m || m.marche) return null;
  if (!complete(m)) return completer(partie, id, rang, m);
  const cible = emplacement(id, rang);
  // Même au maximum, l'installation ne la porterait pas : inutile d'insister.
  if (!tient(partie, id, watts(m))) return null;
  if (!m.courant || !m.reseau) {
    if (m.genre === 'tour') return { phrase: 'Branche ta tour', cible };
    const { cables } = OBJETS.appart;
    return m.courant
      ? { phrase: 'Prends le câble Ethernet sur le mur', cible: { x: cables.x + 0.115, y: cables.y + 0.12, z: cables.z } }
      : { phrase: 'Prends le câble de courant sur le mur', cible: { x: cables.x - 0.115, y: cables.y + 0.12, z: cables.z } };
  }
  if (partie.charge(id) + watts(m) > partie.capacite(id)) {
    const { prix } = partie.electriciteSuivante(id);
    return { phrase: `Il faut plus de courant : améliore le tableau électrique, ${euros(prix)}`, cible: tableau(id), achat: partie.etat.argent < prix };
  }
  return { phrase: m.genre === 'pc' ? 'Allume ton PC' : 'Allume ta tour', cible };
}

/** Une machine à terminer : avec les pièces qu'on a déjà, sinon avec ce qu'il faut commander. */
function completer(partie, id, rang, m) {
  const { pieces } = partie.etat;
  const manque = manquantes(m);
  const essai = (p) => partie.verifier(id, rang, null, p);
  const piece = manque.map((type) => pieces.find((p) => p.type === type && essai(p).ok && aMonter(partie, p))).find(Boolean);
  if (piece) return prendre(piece, m.genre);
  if (m.genre === 'tour') return { phrase: `Commande des ${manque[0] === 'palette' ? 'palettes' : 'cartes graphiques'} pour ta tour`, cible: ordi(id), achat: true };
  // L'alimentation se choisit selon ce qu'elle doit porter, y compris une carte trop gourmande qui attend par terre.
  const besoins = pieces.filter((p) => manque.includes(p.type)).map((p) => essai(p).besoin ?? Infinity);
  const besoin = manque[0] === 'alimentation' ? watts(m) : Math.min(...besoins);
  if (besoin === Infinity) return { phrase: `Commande ${avecArticle(manque[0])} sur ton laptop`, cible: ordi('appart'), achat: true };
  const { modeles } = CONFIG.pieces.alimentation;
  const alim = pieces.find((p) => p.type === 'alimentation' && modeles[p.niveau].watts >= besoin && essai(p).ok);
  if (alim) return prendre(alim);
  return { phrase: `Commande une alimentation d’au moins ${entier(modeles.find((a) => a.watts >= besoin).watts)} W sur ton laptop`, cible: ordi('appart'), achat: true };
}

/** Où cette pièce posée par terre se monterait tout de suite. null si elle doit attendre, ou si le courant ne suivrait jamais. */
function aMonter(partie, p) {
  const place = destination(partie, lieuDe(p), [p]);
  return place?.ok && tient(partie, place.lieu, consomme(p.type, p.niveau) * p.qte) ? place : null;
}

const NOMS = { boitier: 'le boîtier', tour: 'la tour', palette: 'les palettes' };
const prendre = (p, genre = 'pc') => ({ phrase: `Prends ${NOMS[p.type] ?? (genre === 'tour' ? 'les cartes graphiques' : avecArticle(p.type))}`, cible: au(p, p.type === 'tour' ? 1.5 : 0.75) });

/** Ce qui attend par terre dans ce lieu et a sa place quelque part. sonne : la porte est fermée devant le livreur. */
function ramasser(partie, id, sonne) {
  const { colis, pieces } = partie.etat;
  for (const c of colis) {
    const [{ pc, repas, chat } = {}] = c.articles;
    // Un PC posé par terre ne retourne sur l'établi que s'il y a de la place.
    if (lieuDe(c) !== id || repas || (c.nu && !destination(partie, id, [{ pc }]))) continue;
    if (c.nu) return { phrase: 'Repose ton PC sur l’établi', cible: au(c, 0.8) };
    if (sonne && c.x > PORTE.x && c.y > 2) return { phrase: 'On a sonné ! Ouvre la porte', cible: ENTREE };
    return { phrase: chat ? `${CONFIG.chats.liste[chat].nom} t’attend dans sa caisse` : 'Va chercher ton colis', cible: au(c, 0.8) };
  }
  const ici = pieces.filter((p) => lieuDe(p) === id);
  const piece = ['tour', 'palette', ...CONFIG.montage].map((type) => ici.find((p) => p.type === type && aMonter(partie, p))).find(Boolean);
  return piece ? prendre(piece, CONFIG.lieux[aMonter(partie, piece).lieu].machine) : null;
}

/** Le prochain achat intéressant : le moins cher parmi ceux qui font avancer. */
function prochainAchat(partie, lieu, lieux, dehors, quartier) {
  const { etat } = partie;
  // Le premier robot. Le joueur regarde la page « Robots », ou pas : on n'insiste plus.
  if (!etat.equipe.vu && etat.argent >= CONFIG.robots.conseil && partie.robots.prochain() === Object.keys(CONFIG.robots.noms)[0]) {
    return { phrase: 'Achète un robot : il montera tes PC à ta place', cible: ordi(lieu) };
  }
  // Flottin et ses pouvoirs en bocal : une invitation, jusqu'à ce qu'on pousse sa porte.
  if (!etat.pouvoirs.vu && etat.argent >= CONFIG.pouvoirs.conseil) return { phrase: 'Une drôle de boutique a ouvert dans ta rue', cible: FLOTTIN };
  const idees = [];
  // Des robots agrandissent l'affaire : lieux, emplacements, machines et courant, c'est leur travail. Au joueur, il reste son IA.
  const servi = partie.robots.equipe().length > 0;
  for (const id of servi ? [] : lieux) {
    const { emplacements } = etat.lieux[id];
    const { nom } = CONFIG.lieux[id];
    const libre = emplacements.findIndex((e) => e.ouvert && !e.machine);
    const ferme = emplacements.findIndex((e) => !e.ouvert);
    if (id === 'appart' && libre >= 0) {
      const pack = CONFIG.packs[Math.min(CONFIG.packs.length - 1, libre)];
      idees.push({ prix: partie.prixPack(pack), avant: `Prochain but : ${pack.nom}`, pret: `Commande ton prochain PC : ${pack.nom}`, cible: ordi('appart') });
    } else if (id !== 'appart' && !tient(partie, id, WATTS_TOUR)) {
      // Tout le courant est pris : une tour de plus ne s'allumerait jamais.
    } else if (libre >= 0) {
      idees.push({ prix: partie.prixTour(TOUR), avant: `Prochain but : ${TOUR.nom}`, pret: `Commande une tour pour : ${nom}`, cible: ordi(id) });
    } else if (ferme >= 0) {
      idees.push({ prix: CONFIG.lieux[id].emplacements[ferme], avant: `Prochain but : un emplacement (${nom})`, pret: `Débloque un emplacement (${nom})`, cible: emplacement(id, ferme) });
    }
    const courant = partie.electriciteSuivante(id);
    if (courant && partie.charge(id) > partie.capacite(id) * 0.6) idees.push({ prix: courant.prix, avant: `Prochain but : ${entier(courant.watts)} W (${nom})`, pret: `Améliore le tableau électrique (${nom})`, cible: tableau(id) });
  }
  const version = partie.versionSuivante();
  // Sans réserve, ils dépenseraient l'argent avant lui.
  const garde = !servi || etat.equipe.garder > 0;
  if (version && etat.ia.travail === null) idees.push({ prix: version.prix, avant: `${garde ? 'Prochain but :' : 'Demande à tes robots de garder de l’argent de côté pour'} ton IA ${version.nom}`, pret: `Entraîne ton IA ${version.nom}`, cible: ordi(lieu) });
  const prochain = Object.keys(HANGARS).find((id) => !etat.lieux[id].achete);
  if (prochain && !servi) {
    const { nom, prix } = CONFIG.lieux[prochain];
    idees.push({ prix, avant: `Prochain but : ${nom.toLowerCase()}`, pret: `Tu peux déménager : ${nom.toLowerCase()}`, cible: lieu === 'appart' && dehors && quartierDuLieu(prochain) === quartier ? portail(prochain) : ordi(lieu) });
  }
  if (!idees.length) return { phrase: servi ? 'Tes robots s’occupent de tout…' : '', cible: null };
  const but = idees.sort((a, b) => a.prix - b.prix)[0];
  // En attendant l'argent du prochain achat : des investisseurs écoutent déjà.
  if (etat.argent < but.prix && !etat.capital.vu && etat.capital.sommet >= CONFIG.investisseurs.liste.claire.seuil) {
    const { porte, facade } = COMMERCES.horizon;
    return { phrase: 'Des investisseurs t’attendent chez Horizon Capital, l’immeuble d’à côté', cible: lieu === 'appart' ? (dehors ? { x: porte.x, y: 1.7, z: facade } : ENTREE) : null };
  }
  return etat.argent >= but.prix ? { phrase: but.pret, cible: but.cible } : { phrase: `${but.avant}, ${euros(but.prix)}`, cible: null };
}
