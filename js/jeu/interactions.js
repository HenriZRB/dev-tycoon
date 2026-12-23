import { Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { allure, avecArticle, complete, nomPiece, pieceManquante, prete, puissance, temperature, watts } from '../logique/machines.js';
import { APPART as A, EMPLACEMENTS, ETABLI, OBJETS, PORTE } from '../monde/plan.js';
import { CABLES } from '../textes.js';
import { entier, euros, nombre } from '../ui/dom.js';

/**
 * Ce que le joueur vise et ce qu'il peut en faire.
 * On choisit l'objet le plus proche du centre du regard, avec une tolérance large :
 * pas besoin de viser au pixel près.
 */

const PORTEE = 2.7;
const versCible = new Vector3();
const regard = new Vector3();

const nomTenu = (main) => {
  if (main.cable) return CABLES[main.cable].toLowerCase();
  if (main.colis) return 'colis';
  if (main.pc) return 'PC monté';
  return nomPiece(main.type, main.niveau) + (main.qte > 1 ? ` ×${main.qte}` : '');
};

export class Interactions {
  constructor({ partie, joueur, collisions, portables, porte, actions }) {
    Object.assign(this, { partie, joueur, collisions, portables, porte, actions });
  }

  #candidats(lieu) {
    const { partie, actions } = this;
    const { main } = partie;
    const liste = [];
    const ajouter = (x, y, z, rayon, decrire, bonus = 0) => liste.push({ point: new Vector3(x, y, z), rayon, decrire, bonus });

    // Emplacements de machines
    for (const [id, places] of Object.entries(EMPLACEMENTS)) {
      places.forEach((place, rang) => ajouter(place.x, place.y + 0.3, place.z + 0.08, 0.34, () => this.#emplacement(id, rang), main ? 0.35 : 0));
    }
    // Colis et pièces posés
    if (!main) {
      for (const cible of this.portables.cibles()) {
        const { chose, estColis, point, rayon } = cible;
        ajouter(point.x, point.y, point.z, rayon, () => (estColis
          ? { texte: chose.articles[0]?.pc ? 'Prendre le PC monté' : 'Prendre le colis', court: 'Prendre', agir: () => actions.prendreColis(chose.id) }
          : { texte: `Prendre ${nomPiece(chose.type, chose.niveau)}${chose.qte > 1 ? ` ×${chose.qte}` : ''}`, detail: CONFIG.pieces[chose.type].nom, court: 'Prendre', agir: () => actions.prendrePiece(chose.id) }), 0.1);
      }
    }
    if (lieu === 'appart') {
      const { laptop, tableau, bac, cables } = OBJETS;
      if (!main) {
        ajouter(laptop.x, laptop.y + 0.1, laptop.z, 0.24, () => ({ texte: 'Utiliser le laptop', court: 'Laptop', agir: () => actions.laptop() }));
        ajouter(cables.x - 0.115, cables.y, cables.z + 0.05, 0.13, () => ({ texte: CABLES.courant, detail: 'Prendre', court: 'Prendre', agir: () => actions.prendreCable('courant') }));
        ajouter(cables.x + 0.115, cables.y, cables.z + 0.05, 0.13, () => ({ texte: CABLES.reseau, detail: 'Prendre', court: 'Prendre', agir: () => actions.prendreCable('reseau') }));
        ajouter(tableau.x, tableau.y, tableau.z, 0.3, () => this.#tableau('appart'));
      } else {
        ajouter(bac.x, bac.y + 0.5, bac.z, 0.3, () => this.#bac());
      }
    }
    // Ouverte, la porte se vise sur son battant : l'ouverture reste libre pour le colis.
    const battant = this.porte.ouverte ? [PORTE.x + 0.5, PORTE.a + 0.08, 0.3] : [PORTE.x, (PORTE.de + PORTE.a) / 2, 0.42];
    ajouter(battant[0], A.y + 1.05, battant[1], battant[2], () => ({ texte: this.porte.ouverte ? 'Fermer la porte' : 'Ouvrir la porte', court: this.porte.ouverte ? 'Fermer' : 'Ouvrir', agir: () => actions.porte() }), -0.1);
    return liste;
  }

  #emplacement(lieu, rang) {
    const { partie, actions } = this;
    const { main } = partie;
    const e = partie.emplacement(lieu, rang);
    if (!e.ouvert) {
      // Les mains prises, on ne propose pas d'achat par accident.
      if (main || (rang > 0 && !partie.emplacement(lieu, rang - 1).ouvert)) return null;
      const prix = CONFIG.lieux[lieu].emplacements[rang];
      return { texte: 'Débloquer cet emplacement', detail: euros(prix), court: 'Débloquer', ok: true, agir: () => actions.debloquer(lieu, rang) };
    }
    if (main) {
      if (main.colis) return null;
      const essai = partie.verifier(lieu, rang);
      if (!essai.ok) return { texte: essai.raison, ok: false };
      if (essai.cable) return { texte: 'BRANCHER', detail: CABLES[main.cable], court: 'Brancher', fit: true, agir: () => actions.monter(lieu, rang) };
      const nom = nomTenu(main);
      const remplace = essai.remplace ?? null;
      const type = main.pc ? 'boitier' : main.type;
      return {
        texte: 'FIT',
        detail: remplace === null ? nom : `${nom} à la place de ${nomPiece(type, remplace)}`,
        court: 'FIT',
        fit: true,
        fantome: { type, niveau: main.pc ? main.pc.pieces.boitier : main.niveau, lieu, rang, place: essai.place ?? 0 },
        agir: () => actions.monter(lieu, rang),
      };
    }
    const m = e.machine;
    if (!m) return { texte: 'Emplacement libre', detail: 'Commande un PC sur ton laptop', ok: false };
    if (!complete(m)) return { texte: `Il manque ${avecArticle(pieceManquante(m))}`, ok: false };
    if (!prete(m)) return { texte: `Il manque le ${(m.courant ? CABLES.reseau : CABLES.courant).replace('Câble', 'câble')}`, detail: 'Il est accroché au mur, à gauche', ok: false };
    if (!m.marche) return { texte: 'Allumer', detail: `${entier(watts(m))} W`, court: 'Allumer', fit: true, agir: () => actions.allumer(lieu, rang) };
    const chaud = allure(m) < 1;
    return {
      texte: `${nombre(puissance(m))} TF`,
      detail: `${Math.round(temperature(m))} °C${chaud ? ', trop chaud : ajoute du refroidissement' : ''}, ${entier(watts(m))} W`,
      ok: false,
      info: true,
      eteindre: () => actions.eteindre(lieu, rang),
    };
  }

  #tableau(lieu) {
    const suivante = this.partie.electriciteSuivante(lieu);
    if (!suivante) return { texte: 'Installation au maximum', detail: `${entier(this.partie.capacite(lieu))} W`, ok: false };
    return { texte: `Passer à ${entier(suivante.watts)} W`, detail: euros(suivante.prix), court: 'Améliorer', agir: () => this.actions.electricite(lieu) };
  }

  #bac() {
    const { main } = this.partie;
    if (main.colis) return { texte: 'Ouvre d’abord le colis', ok: false };
    if (main.cable) return { texte: 'Ranger le câble', court: 'Ranger', agir: () => this.actions.recycler() };
    return { texte: `Revendre ${nomTenu(main)}`, detail: `+${euros(this.partie.valeurReprise())}`, court: 'Revendre', agir: () => this.actions.recycler() };
  }

  /** Meilleure cible du moment, ou null. */
  choisir(lieu) {
    const { joueur, collisions, partie, actions } = this;
    joueur.regard(regard);
    let meilleur = null;
    let note = Infinity;
    for (const c of this.#candidats(lieu)) {
      versCible.subVectors(c.point, joueur.yeux);
      const d = versCible.length();
      if (d > PORTEE + c.rayon) continue;
      const angle = Math.acos(Math.min(1, Math.max(-1, versCible.dot(regard) / d)));
      const tolerance = Math.atan(c.rayon / Math.max(0.3, d)) + 0.16;
      if (angle > tolerance) continue;
      const score = angle / tolerance + d * 0.09 - c.bonus;
      if (score >= note) continue;
      if (collisions.coupe(joueur.yeux, c.point, c.rayon + 0.12)) continue;
      const choix = c.decrire();
      if (!choix) continue;
      note = score;
      meilleur = { ok: true, ...choix, point: c.point };
    }
    const { main } = partie;
    if (main?.colis && !meilleur?.agir) return { ok: true, texte: 'Ouvrir le colis ici', court: 'Ouvrir', agir: () => actions.ouvrirColis(), point: null };
    return meilleur;
  }
}

/** Prochaine chose à faire : une phrase courte et un point à suivre. */
export function guide(partie, lieu, { porteOuverte, dedans }) {
  const { etat, main } = partie;
  const laptop = { x: OBJETS.laptop.x, y: OBJETS.laptop.y + 0.35, z: OBJETS.laptop.z };
  const cables = { x: OBJETS.cables.x, y: OBJETS.cables.y + 0.12, z: OBJETS.cables.z };
  const porte = { x: PORTE.x, y: A.y + 1.5, z: (PORTE.de + PORTE.a) / 2 };
  const etabli = (rang) => {
    const p = EMPLACEMENTS.appart[rang];
    return { x: p.x, y: p.y + 0.62, z: p.z };
  };
  const { emplacements } = etat.lieux.appart;
  const tourne = partie.machines().some((m) => m.marche);
  const enCours = emplacements.findIndex((e) => e.machine && !e.machine.marche);

  if (main?.colis) return { phrase: 'Ouvre le colis près de l’établi', cible: etabli(1) };
  if (main) {
    const rang = emplacements.findIndex((_, i) => partie.verifier('appart', i).ok);
    if (rang >= 0) return { phrase: main.cable ? 'Branche-le sur le PC' : 'Pose la pièce : vise l’établi et appuie sur FIT', cible: etabli(rang) };
    return { phrase: 'Rien où la mettre ? Revends-la au bac vert', cible: { x: OBJETS.bac.x, y: OBJETS.bac.y + 0.9, z: OBJETS.bac.z } };
  }
  if (enCours >= 0) {
    const m = emplacements[enCours].machine;
    const manque = pieceManquante(m);
    if (manque) {
      const piece = etat.pieces.find((p) => p.type === manque);
      if (piece) return { phrase: `Prends ${avecArticle(manque)}`, cible: { x: piece.x, y: piece.y + 0.75, z: piece.z } };
    } else {
      if (!m.courant) return { phrase: 'Prends le câble de courant sur le mur', cible: { ...cables, x: cables.x - 0.115 } };
      if (!m.reseau) return { phrase: 'Prends le câble Ethernet sur le mur', cible: { ...cables, x: cables.x + 0.115 } };
      return { phrase: 'Allume ton PC', cible: etabli(enCours) };
    }
  }
  if (etat.colis.length) {
    const c = etat.colis[0];
    const dehors = c.x > PORTE.x;
    if (dehors && dedans && !porteOuverte) return { phrase: 'On a sonné ! Ouvre la porte', cible: porte };
    return { phrase: 'Va chercher ton colis', cible: { x: c.x, y: c.y + 0.8, z: c.z } };
  }
  const libre = emplacements.findIndex((e) => e.ouvert && !e.machine);
  const boitier = etat.pieces.find((p) => p.type === 'boitier');
  if (boitier && libre >= 0) return { phrase: 'Prends le boîtier', cible: { x: boitier.x, y: boitier.y + 0.85, z: boitier.z } };
  if (etat.pieces.length && !tourne) {
    const p = etat.pieces[0];
    return { phrase: 'Prends les pièces par terre', cible: { x: p.x, y: p.y + 0.75, z: p.z } };
  }
  if (etat.enRoute.length) return { phrase: 'Le livreur arrive…', cible: null };
  if (!tourne) return { phrase: 'Va sur ton laptop et commande un PC', cible: laptop };
  if (etat.stats.contrats === 0 && !etat.contrats.actifs.length) {
    return etat.contrats.offres.length ? { phrase: 'Tu as un mail : un contrat t’attend', cible: laptop } : { phrase: 'Ton IA gagne de l’argent. Un client va t’écrire…', cible: null };
  }
  return prochainAchat(partie, { laptop, etabli });
}

/** Le prochain achat intéressant : le moins cher parmi ceux qui font avancer. */
function prochainAchat(partie, { laptop, etabli }) {
  const { etat } = partie;
  const { emplacements } = etat.lieux.appart;
  const tableau = { x: OBJETS.tableau.x, y: OBJETS.tableau.y + 0.55, z: OBJETS.tableau.z };
  const idees = [];
  const libre = emplacements.findIndex((e) => e.ouvert && !e.machine);
  const ferme = emplacements.findIndex((e) => !e.ouvert);
  if (libre >= 0) {
    const pack = CONFIG.packs[Math.min(CONFIG.packs.length - 1, libre)];
    idees.push({ prix: partie.prixPack(pack), avant: `Prochain but : ${pack.nom}`, pret: `Commande ton prochain PC : ${pack.nom}`, cible: laptop });
  } else if (ferme >= 0) {
    idees.push({ prix: CONFIG.lieux.appart.emplacements[ferme], avant: 'Prochain but : un nouvel emplacement', pret: 'Débloque un nouvel emplacement sur l’établi', cible: etabli(ferme) });
  }
  const version = partie.versionSuivante();
  if (version && etat.ia.travail === null) idees.push({ prix: version.prix, avant: `Prochain but : ton IA ${version.nom}`, pret: `Entraîne ton IA ${version.nom} sur le laptop`, cible: laptop });
  const courant = partie.electriciteSuivante('appart');
  if (courant && partie.charge('appart') > partie.capacite('appart') * 0.6) idees.push({ prix: courant.prix, avant: `Prochain but : ${entier(courant.watts)} W`, pret: 'Améliore ton tableau électrique', cible: tableau });
  if (!idees.length) return { phrase: '', cible: null };
  const but = idees.sort((a, b) => a.prix - b.prix)[0];
  return etat.argent >= but.prix ? { phrase: but.pret, cible: but.cible } : { phrase: `${but.avant}, ${euros(but.prix)}`, cible: null };
}

export { ETABLI, nomTenu };
