import { CONFIG } from '../config.js';
import { avecArticle, manquantes, watts } from '../logique/machines.js';
import { APPART as A, COMMERCES, EMPLACEMENTS, HANGARS, OBJETS, PORTE } from '../monde/plan.js';
import { entier, euros } from '../ui/dom.js';

/** Prochaine chose à faire : une phrase courte et un point à suivre. */

const au = ({ x, y, z }, dy) => ({ x, y: y + dy, z });
const ordi = (lieu) => au(OBJETS[lieu].ordi, lieu === 'appart' ? 0.35 : 1.55);
const emplacement = (lieu, rang) => au(EMPLACEMENTS[lieu][rang], lieu === 'appart' ? 0.62 : 1.9);
const portail = (id) => ({ x: HANGARS[id].cx, y: 2.4, z: HANGARS[id].zf });
/** La porte de l'appartement, vue du palier ou de la rue. */
const ENTREE = { x: PORTE.x, y: A.y + 1.5, z: (PORTE.de + PORTE.a) / 2 };

export function guide(partie, lieu, { porteOuverte, dedans }) {
  const { etat, main } = partie;
  // Le lieu où l'on se trouve passe en premier, puis les autres lieux achetés.
  const lieux = [lieu, ...Object.keys(etat.lieux).filter((id) => id !== lieu)].filter((id) => etat.lieux[id].achete);
  const chercher = (test) => {
    for (const id of lieux) {
      const rang = etat.lieux[id].emplacements.findIndex((e, i) => test(e, id, i));
      if (rang >= 0) return { id, rang };
    }
    return null;
  };

  if (main?.boisson || main?.repas) return { phrase: '', cible: null };
  if (main?.deco) return { phrase: dedans ? 'Choisis sa place, puis pose-le' : 'Rentre le poser chez toi', cible: dedans ? null : ENTREE };
  if (main?.colis?.[0]?.deco) return { phrase: 'Ouvre le colis chez toi', cible: dedans ? null : ENTREE };
  if (main?.cable) {
    const place = chercher((_, id, rang) => partie.verifier(id, rang).ok);
    return place ? { phrase: 'Branche-le sur le PC', cible: emplacement(place.id, place.rang) } : { phrase: 'Tout est branché : range le câble', cible: au(OBJETS[lieu].bac, 0.9) };
  }
  if (main) {
    const colis = Boolean(main.colis);
    const place = destination(partie, lieu, main.colis ?? [main]);
    if (!place) return colis ? { phrase: 'Pose le colis et ouvre-le', cible: null } : sansPlace(partie, lieu, main);
    const { id, rang, ok, attendre } = place;
    if (id !== lieu || (id === 'appart' && !dedans)) {
      if (!ok) return { phrase: colis ? 'Pose le colis et ouvre-le' : `Pose ça par terre : il faut d’abord ${attendre}`, cible: null };
      if (id === 'appart') return { phrase: colis ? 'Rentre ouvrir le colis chez toi' : 'Rentre monter ça chez toi', cible: lieu === 'appart' ? emplacement(id, rang) : ENTREE };
      return { phrase: `Emporte ${colis ? 'le colis' : 'ça'} au ${CONFIG.lieux[id].nom.toLowerCase()}`, cible: portail(id) };
    }
    if (colis) return { phrase: id === 'appart' ? 'Ouvre le colis près de l’établi' : 'Pose le colis près de cet emplacement et ouvre-le', cible: emplacement(id, rang) };
    if (ok) return { phrase: id === 'appart' ? 'Pose la pièce : vise l’établi et appuie sur FIT' : 'Vise l’emplacement et appuie sur FIT', cible: emplacement(id, rang) };
    // Pas encore le moment : on ne conseille surtout pas de la revendre.
    return { phrase: `Pose ça par terre : il faut d’abord ${attendre}`, cible: null };
  }

  const chantier = chercher((e) => e.machine && !e.machine.marche);
  let aCommander = null;
  if (chantier) {
    const m = partie.emplacement(chantier.id, chantier.rang).machine;
    const manque = manquantes(m);
    if (manque.length) {
      const piece = manque.map((type) => etat.pieces.find((p) => p.type === type && partie.verifier(chantier.id, chantier.rang, null, p).ok)).find(Boolean);
      if (piece) return { phrase: m.genre === 'pc' ? `Prends ${avecArticle(piece.type)}` : piece.type === 'palette' ? 'Prends les palettes' : 'Prends les cartes graphiques', cible: au(piece, 0.75) };
      aCommander = m.genre === 'pc' ? `Commande ${avecArticle(manque[0])} sur ton laptop` : `Commande des ${manque[0] === 'palette' ? 'palettes' : 'cartes graphiques'} pour ta tour`;
    } else if (m.genre === 'tour' && !(m.courant && m.reseau)) {
      return { phrase: 'Branche ta tour', cible: emplacement(chantier.id, chantier.rang) };
    } else if (!m.courant || !m.reseau) {
      const { cables } = OBJETS.appart;
      return m.courant
        ? { phrase: 'Prends le câble Ethernet sur le mur', cible: { x: cables.x + 0.115, y: cables.y + 0.12, z: cables.z } }
        : { phrase: 'Prends le câble de courant sur le mur', cible: { x: cables.x - 0.115, y: cables.y + 0.12, z: cables.z } };
    } else {
      const courant = partie.electriciteSuivante(chantier.id);
      if (courant && partie.charge(chantier.id) + watts(m) > partie.capacite(chantier.id)) {
        return { phrase: `Il faut plus de courant : améliore le tableau électrique, ${euros(courant.prix)}`, cible: au(OBJETS[chantier.id].tableau, 0.55) };
      }
      return { phrase: m.genre === 'pc' ? 'Allume ton PC' : 'Allume ta tour', cible: emplacement(chantier.id, chantier.rang) };
    }
  }

  // Un PC posé par terre retourne sur l'établi, s'il y a de la place.
  const colis = etat.colis.filter((c) => !c.articles[0]?.repas && (!c.nu || chercher((e, id) => id === 'appart' && e.ouvert && !e.machine)));
  if (colis.length) {
    const c = colis[0];
    if (c.nu) return { phrase: 'Repose ton PC sur l’établi', cible: au(c, 0.8) };
    const palier = c.x > PORTE.x && c.y > 2;
    if (palier && dedans && !porteOuverte) return { phrase: 'On a sonné ! Ouvre la porte', cible: ENTREE };
    return { phrase: 'Va chercher ton colis', cible: au(c, 0.8) };
  }
  for (const [type, phrase] of [['boitier', 'Prends le boîtier'], ['tour', 'Prends la tour']]) {
    const piece = etat.pieces.find((p) => p.type === type);
    if (piece && chercher((e, id) => e.ouvert && !e.machine && (id === 'appart') === (type === 'boitier'))) return { phrase, cible: au(piece, 0.85) };
  }
  const tourne = partie.machines().some((m) => m.marche);
  if (etat.enRoute.length) return { phrase: 'Le livreur arrive…', cible: null };
  if (aCommander) return { phrase: aCommander, cible: ordi(chantier.id) };
  if (!tourne) return { phrase: 'Va sur ton laptop et commande un PC', cible: ordi('appart') };
  if (etat.stats.contrats === 0 && !etat.contrats.actifs.length) {
    return etat.contrats.offres.length ? { phrase: 'Tu as un mail : un contrat t’attend', cible: ordi(lieu) } : { phrase: 'Ton IA gagne de l’argent. Un client va t’écrire…', cible: null };
  }
  return prochainAchat(partie, lieu, lieux, !dedans);
}

/**
 * Où servirait ce qu'on tient ? Ici d'abord, même s'il faut attendre une autre pièce ;
 * ailleurs seulement ensuite. null si ça ne se monte nulle part.
 */
function destination(partie, lieu, articles) {
  const essais = articles.flatMap((a) => (a.type || a.pc ? partie.essais(a) : []));
  const ici = essais.filter((e) => e.lieu === lieu);
  const e = ici.find((x) => x.ok) ?? ici.find((x) => x.attendre) ?? essais.find((x) => x.ok) ?? essais.find((x) => x.attendre);
  return e ? { id: e.lieu, rang: e.rang, ok: e.ok, attendre: e.attendre } : null;
}

/** Ça ne se monte nulle part : tout est plein, ou on a déjà mieux. */
function sansPlace(partie, lieu, { pc }) {
  if (pc) return { phrase: 'Tous tes emplacements sont pris : pose ce PC par terre', cible: null };
  const cible = au(OBJETS[lieu].bac, 0.9);
  if (lieu === 'appart') return { phrase: 'Tu as déjà mieux : revends ça au bac vert', cible };
  const ferme = partie.etat.lieux[lieu].emplacements.findIndex((e) => !e.ouvert);
  if (ferme >= 0) return { phrase: 'Tout est plein ici : pose ça et débloque un emplacement', cible: emplacement(lieu, ferme) };
  return { phrase: 'Tout est plein ici : revends ça au bac vert', cible };
}

/** Le prochain achat intéressant : le moins cher parmi ceux qui font avancer. */
function prochainAchat(partie, lieu, lieux, dehors) {
  const { etat } = partie;
  const idees = [];
  for (const id of lieux) {
    const { emplacements } = etat.lieux[id];
    const { nom } = CONFIG.lieux[id];
    const libre = emplacements.findIndex((e) => e.ouvert && !e.machine);
    const ferme = emplacements.findIndex((e) => !e.ouvert);
    if (libre >= 0) {
      if (id === 'appart') {
        const pack = CONFIG.packs[Math.min(CONFIG.packs.length - 1, libre)];
        idees.push({ prix: partie.prixPack(pack), avant: `Prochain but : ${pack.nom}`, pret: `Commande ton prochain PC : ${pack.nom}`, cible: ordi('appart') });
      } else {
        const pack = CONFIG.packsTour[0];
        idees.push({ prix: partie.prixTour(pack), avant: `Prochain but : ${pack.nom}`, pret: `Commande une tour pour : ${nom}`, cible: ordi(id) });
      }
    } else if (ferme >= 0) {
      idees.push({ prix: CONFIG.lieux[id].emplacements[ferme], avant: `Prochain but : un emplacement (${nom})`, pret: `Débloque un emplacement (${nom})`, cible: emplacement(id, ferme) });
    }
    const courant = partie.electriciteSuivante(id);
    if (courant && partie.charge(id) > partie.capacite(id) * 0.6) idees.push({ prix: courant.prix, avant: `Prochain but : ${entier(courant.watts)} W (${nom})`, pret: `Améliore le tableau électrique (${nom})`, cible: au(OBJETS[id].tableau, 0.55) });
  }
  const version = partie.versionSuivante();
  if (version && etat.ia.travail === null) idees.push({ prix: version.prix, avant: `Prochain but : ton IA ${version.nom}`, pret: `Entraîne ton IA ${version.nom}`, cible: ordi(lieu) });
  const prochain = Object.keys(HANGARS).find((id) => !etat.lieux[id].achete);
  if (prochain) {
    const { nom, prix } = CONFIG.lieux[prochain];
    idees.push({ prix, avant: `Prochain but : ${nom.toLowerCase()}`, pret: `Tu peux déménager : ${nom.toLowerCase()}`, cible: lieu === 'appart' && dehors ? portail(prochain) : ordi(lieu) });
  }
  if (!idees.length) return { phrase: '', cible: null };
  const but = idees.sort((a, b) => a.prix - b.prix)[0];
  // En attendant l'argent du prochain achat : des investisseurs écoutent déjà.
  if (etat.argent < but.prix && !etat.capital.vu && etat.capital.sommet >= CONFIG.investisseurs.liste.claire.seuil) {
    const { porte, facade } = COMMERCES.horizon;
    return { phrase: 'Des investisseurs t’attendent chez Horizon Capital, l’immeuble d’à côté', cible: lieu === 'appart' ? (dehors ? { x: porte.x, y: 1.7, z: facade } : ENTREE) : null };
  }
  return etat.argent >= but.prix ? { phrase: but.pret, cible: but.cible } : { phrase: `${but.avant}, ${euros(but.prix)}`, cible: null };
}

