import { Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { allure, avecArticle, complete, nomPiece, pieceManquante, prete, prevoir, puissance, remplissage, temperature, watts } from '../logique/machines.js';
import { APPART as A, COMMERCES, commerceDe, EMPLACEMENTS, HANGARS, lieuDe, LIT, OBJETS, PORTE, VENTES } from '../monde/plan.js';
import { ETALS, etalDe } from '../monde/ville/marche/plan.js';
import { CABLES } from '../textes.js';
import { entier, euros, nombre, prixTexte } from '../ui/dom.js';
import { pointsForts } from '../ui/fiches.js';

/**
 * Ce que le joueur vise et ce qu'il peut en faire.
 * On choisit l'objet le plus proche du centre du regard, avec une tolérance large :
 * pas besoin de viser au pixel près.
 */

const PORTEE = 2.7;
/** Tolérance autour de l'objet, en radians : large au centre du regard, plus fine sous le doigt. */
const MARGES = { regard: 0.16, doigt: 0.07 };
/** Jusqu'où un objet touché du doigt répond « approche-toi ». */
const PORTEE_DOIGT = 11;
/** « +5 % de gains pendant 2 min » */
export const effet = ({ gain, duree }) => `+${Math.round(gain * 100)}\u00a0% de gains pendant ${duree % 60 ? `${duree}\u00a0s` : `${duree / 60}\u00a0min`}`;
const versCible = new Vector3();
const regard = new Vector3();

export const nomTenu = (main) => {
  if (main.cable) return CABLES[main.cable].toLowerCase();
  if (main.colis) return main.colis[0]?.chat || main.colis[0]?.robot ? 'la caisse' : 'colis';
  if (main.pc) return 'PC monté';
  if (main.boisson) return CONFIG.boissons.liste[main.boisson];
  if (main.deco) return CONFIG.deco[main.deco].nom.toLowerCase();
  if (main.repas) return CONFIG.repas[main.repas].article;
  return nomPiece(main.type, main.niveau) + (main.qte > 1 ? ` ×${main.qte}` : '');
};

/** Ouvrir la caisse tombée du ciel demande les deux mains. */
const MAINS_PRISES = 'Il te faut les mains libres.';

export class Interactions {
  constructor({ partie, joueur, collisions, portables, porte, frigo, deco, chats, robots, largage, placement, dedans, actions }) {
    Object.assign(this, { partie, joueur, collisions, portables, porte, frigo, deco, chats, robots, largage, placement, dedans, actions });
    /** Huitièmes de tour donnés à la déco tenue. */
    this.tours = 0;
  }

  /** Une dépense. Sans l'argent, on dit le prix et ce qui manque, sans proposer de bouton. montrer : touché du doigt, il vient au milieu. */
  #achat(prix, choix) {
    const manque = prix - this.partie.etat.argent;
    if (manque > 0) return { texte: choix.texte, detail: `${euros(prix)}, il te manque ${euros(Math.ceil(manque))}`, ok: false, montrer: true };
    return { detail: euros(prix), achat: true, montrer: true, ...choix };
  }

  #candidats(lieu) {
    const { partie, actions } = this;
    const { main } = partie;
    const liste = [];
    const commerce = commerceDe(this.joueur.position);
    // marge : ce qui touche la cible de si près ne la cache pas, par exemple son propre volume.
    const ajouter = (x, y, z, rayon, decrire, bonus = 0, marge = rayon + 0.12) => liste.push({ point: new Vector3(x, y, z), rayon, decrire, bonus, marge });
    const { ordi, tableau, bac, cables } = OBJETS[lieu];
    const appart = lieu === 'appart';
    // En visite dans un lieu qu'il n'a pas encore : il regarde, il peut l'acheter ou rentrer, rien d'autre.
    const visite = !partie.etat.lieux[lieu].achete;

    if (commerce) for (const [qui, p] of Object.entries(COMMERCES[commerce].gens ?? {})) ajouter(p.x, p.y + (p.attitude === 'debout' ? 1.35 : 1.0), p.z, 0.5, () => this.#siLibre(this.#parler(qui)), 0, 1.1);
    if (commerce) for (const p of COMMERCES[commerce].produits) ajouter(p.x, p.y, p.z, p.rayon ?? 0.3, () => this.#siLibre(this.#produit(p)), 0, 0.7);
    // Au marché, le volume de l'étal va jusqu'au bord : il ne cache pas ce qui est posé dessus.
    const etal = commerce || !appart ? null : etalDe(this.joueur.position, 8);
    if (etal) for (const p of ETALS[etal].produits) ajouter(p.x, p.y, p.z, p.rayon, () => this.#siLibre(this.#auMarche(p, etal)), 0, 1.7);
    const { reprise } = COMMERCES[commerce] ?? {};
    if (reprise && (main?.type || main?.pc || main?.deco)) ajouter(reprise.x, reprise.y, reprise.z, 0.5, () => this.#reprise(), 0.2, 0.8);
    // La caisse tombée du ciel
    const caisse = this.largage.cible;
    if (caisse) ajouter(caisse.x, caisse.y, caisse.z, 0.55, () => (main ? { texte: 'Caisse mystère', detail: MAINS_PRISES, ok: false, info: true } : { ok: true, texte: 'Ouvrir la caisse', court: 'Ouvrir', agir: () => this.actions.ouvrirCaisse() }), 0.2, 0.8);
    // Un robot : son nom et ce qu'il fait. Tout ce qui se prend ou s'utilise passe avant.
    if (!commerce) for (const r of this.robots.cibles()) ajouter(r.x, r.y, r.z, 0.34, () => ({ texte: r.nom, detail: r.parTerre ? 'Par terre' : this.robots.activite(r.id), ok: false, info: true }), -0.5, 0.6);
    // Emplacements de machines
    if (!commerce && !visite) EMPLACEMENTS[lieu].forEach((place, rang) => {
      if (appart) ajouter(place.x, place.y + 0.3, place.z + 0.08, 0.34, () => this.#emplacement(lieu, rang), main ? 0.35 : 0);
      else ajouter(place.x, 1.25, place.z, 0.75, () => this.#emplacement(lieu, rang), main ? 0.35 : 0);
    });
    // Colis et pièces posés
    if (!main) {
      for (const { chose, estColis, point, rayon } of this.portables.cibles()) {
        ajouter(point.x, point.y, point.z, rayon, () => {
          if (estColis) {
            const [{ pc, repas, chat, robot } = {}] = chose.articles;
            const dedans = CONFIG.chats.liste[chat]?.nom ?? CONFIG.robots.noms[robot];
            const quoi = pc ? 'le PC monté' : repas && chose.nu ? CONFIG.repas[repas].article : dedans ? 'la caisse' : 'le colis';
            return { texte: `Prendre ${quoi}`, detail: dedans ? `${dedans} est dedans` : '', court: 'Prendre', agir: () => actions.prendreColis(chose.id) };
          }
          const { id, type, niveau, qte } = partie.bonnePiece(chose.id);
          return { texte: `Prendre ${nomPiece(type, niveau)}${qte > 1 ? ` ×${qte}` : ''}`, detail: CONFIG.pieces[type].nom, court: 'Prendre', agir: () => actions.prendrePiece(id) };
        }, 0.1);
      }
    }
    if (commerce) return liste;
    ajouter(ordi.x, ordi.y + (appart ? 0.1 : 1.16), ordi.z, 0.26, () => this.#siLibre({ texte: appart ? 'Utiliser le laptop' : 'Utiliser la borne', court: appart ? 'Laptop' : 'Borne', agir: () => actions.ordi(lieu) }));
    if (visite) {
      const { x, z } = VENTES[lieu];
      const { nom, prix } = CONFIG.lieux[lieu];
      ajouter(x, 1.75, z, 0.95, () => this.#siLibre(this.#achat(prix, { texte: `Acheter : ${nom.toLowerCase()}`, court: 'Acheter', agir: () => actions.acheterLieu(lieu) })));
    } else ajouter(tableau.x, tableau.y, tableau.z, 0.32, () => this.#siLibre(this.#tableau(lieu)));
    if (main && !visite) ajouter(bac.x, bac.y + 0.5, bac.z, 0.3, () => this.#bac());
    const { sortie, point } = HANGARS[lieu] ?? {};
    if (sortie) {
      const p = point(0, sortie.v);
      ajouter(p.x, 1.5, p.z, 1.1, () => this.#siLibre({ texte: sortie.texte, court: 'Rentrer', agir: () => actions.rentrer() }), 0.1);
    }
    if (appart) {
      if (!main) {
        ajouter(LIT.x + 0.1, A.y + 0.56, LIT.z - 0.1, 0.62, () => ({ texte: 'T’allonger', detail: `Le temps passe ${CONFIG.lit.vitesse} fois plus vite`, court: 'Lit', agir: () => actions.lit() }), -0.1);
        for (const d of this.deco.cibles()) ajouter(d.x, d.y, d.z, d.rayon, () => this.#deco(d), d.infos.plat ? -0.45 : -0.2, Math.hypot(...d.infos.taille) / 2 + 0.1);
        // Un chat passe avant ce sur quoi il est couché.
        for (const c of this.chats.cibles()) ajouter(c.x, c.y, c.z, c.rayon, () => ({ texte: `Caresser ${c.nom}`, detail: c.dort ? 'En pleine sieste' : '', court: 'Caresser', agir: () => actions.caresser(c.id) }), 0.25, 0.4);
        const { ouvert, cibles } = this.frigo;
        ajouter(cibles.porte.x, cibles.porte.y, cibles.porte.z, ouvert ? 0.26 : 0.4, () => ({ texte: ouvert ? 'Fermer le frigo' : 'Ouvrir le frigo', court: ouvert ? 'Fermer' : 'Frigo', agir: () => actions.frigo() }), ouvert ? -0.3 : -0.1);
        for (const b of cibles.boissons) ajouter(b.x, b.y, b.z, 0.04, () => ({ texte: `Prendre ${CONFIG.boissons.liste[b.genre]}`, court: 'Prendre', agir: () => actions.prendreBoisson(b.place) }), 0.12);
        for (const [cable, dx] of [['courant', -0.115], ['reseau', 0.115]]) {
          ajouter(cables.x + dx, cables.y, cables.z + 0.05, 0.13, () => {
            const bon = partie.bonCable(cable);
            if (!bon) return { texte: CABLES[cable], detail: 'Tout est déjà branché', ok: false };
            return { texte: CABLES[bon], detail: 'Prendre', court: 'Prendre', agir: () => actions.prendreCable(bon) };
          });
        }
        for (const [id, h] of Object.entries(HANGARS)) {
          if (partie.etat.lieux[id].achete) continue;
          const { nom, prix } = CONFIG.lieux[id];
          ajouter(h.cx, 1.5, h.zf + h.vers * 0.05, 1.9, () => this.#achat(prix, { texte: `Déménager ici : ${nom.toLowerCase()}`, court: 'Acheter', agir: () => actions.acheterLieu(id) }));
        }
      }
      // Ouverte, la porte se vise sur son battant : l'ouverture reste libre pour le colis.
      const battant = this.porte.ouverte ? [PORTE.x + 0.5, PORTE.a + 0.08, 0.3] : [PORTE.x, (PORTE.de + PORTE.a) / 2, 0.42];
      ajouter(battant[0], A.y + 1.05, battant[1], battant[2], () => ({ texte: this.porte.ouverte ? 'Fermer la porte' : 'Ouvrir la porte', court: this.porte.ouverte ? 'Fermer' : 'Ouvrir', agir: () => actions.porte() }), -0.1);
    }
    return liste;
  }

  /** Les mains prises : la même chose sans l'action. On dit pourquoi, et rien ne s'achète par accident. */
  #siLibre(choix) {
    if (!this.partie.main || !choix.agir) return choix;
    return { texte: choix.texte, detail: 'Pose d’abord ce que tu tiens', ok: false };
  }

  #emplacement(lieu, rang) {
    const { partie, actions } = this;
    const { main } = partie;
    const e = partie.emplacement(lieu, rang);
    const appart = lieu === 'appart';
    if (!e.ouvert) {
      if (rang > 0 && !partie.emplacement(lieu, rang - 1).ouvert) return null;
      return this.#siLibre(this.#achat(CONFIG.lieux[lieu].emplacements[rang], { texte: 'Débloquer cet emplacement', court: 'Débloquer', agir: () => actions.debloquer(lieu, rang) }));
    }
    if (main) return main.colis ? null : this.#poser(lieu, rang, e);
    const m = e.machine;
    // Ce qui attend déjà par terre ne se recommande pas.
    const parTerre = (type) => partie.etat.pieces.some((p) => p.type === type && lieuDe(p) === lieu);
    if (!m) {
      const detail = parTerre(appart ? 'boitier' : 'tour') ? `Prends ${appart ? 'le boîtier' : 'la tour'} qui est par terre` : appart ? 'Commande un PC sur ton laptop' : 'Commande une tour sur la borne';
      return { texte: 'Emplacement libre', detail, ok: false };
    }
    if (!complete(m)) {
      const manque = pieceManquante(m);
      if (appart) return this.#regarder(rang, `Il manque ${avecArticle(manque)}`, 'Regarder dedans');
      return { texte: manque === 'palette' ? 'Ajoute des palettes' : 'Ajoute des cartes graphiques', detail: parTerre(manque) ? 'Prends celles qui sont par terre' : 'À commander sur la borne', ok: false };
    }
    if (!prete(m)) {
      if (!appart) return { texte: 'BRANCHER', detail: 'Courant et Ethernet', court: 'Brancher', fit: true, fantome: { cable: 'tour', lieu, rang }, agir: () => actions.brancher(lieu, rang) };
      return this.#regarder(rang, `Il manque le ${(m.courant ? CABLES.reseau : CABLES.courant).replace('Câble', 'câble')}`, 'Il est accroché au mur, à gauche');
    }
    if (!m.marche) return { texte: 'Allumer', detail: `${entier(watts(m))} W`, court: 'Allumer', fit: true, agir: () => actions.allumer(lieu, rang), second: appart ? { court: 'Voir', agir: () => actions.pencher(rang) } : null };
    const details = [`${Math.round(temperature(m))} °C`, `${entier(watts(m))} W`];
    if (m.genre === 'tour') {
      const { cartes, places } = remplissage(m);
      details.unshift(`${cartes} cartes sur ${places}`);
    }
    if (allure(m) < 1) details.push('trop chaud : ajoute du refroidissement');
    const second = { court: 'Éteindre', agir: () => actions.eteindre(lieu, rang) };
    if (appart) return { ...this.#regarder(rang, 'Regarder dedans', [`${nombre(puissance(m))} TF`, ...details].join(', ')), second };
    return { texte: `${nombre(puissance(m))} TF`, detail: details.join(', '), ok: false, info: true, second };
  }

  /** Se pencher sur un PC. « passif » : ce qui se fait vraiment passe avant. */
  #regarder(rang, texte, detail) {
    return { texte, detail, court: 'Voir', passif: true, agir: () => this.actions.pencher(rang) };
  }

  /** FIT : la pièce tenue sur cet emplacement. */
  #poser(lieu, rang, e) {
    const { partie, actions } = this;
    const { main } = partie;
    const essai = partie.verifier(lieu, rang);
    if (!essai.ok) return essai.raison ? { texte: essai.raison, ok: false } : null;
    const agir = () => actions.monter(lieu, rang);
    if (essai.cable) return { texte: 'BRANCHER', detail: CABLES[main.cable], court: 'Brancher', fit: true, fantome: { cable: main.cable, lieu, rang }, agir };
    const nom = nomTenu(main);
    const type = main.pc ? 'boitier' : main.type;
    const niveau = main.pc ? main.pc.pieces.boitier : main.niveau;
    const remplace = essai.remplace ?? null;
    let places = [[0, 0, null]];
    let detail = remplace === null ? nom : `${nom} à la place de ${nomPiece(type, remplace)}`;
    if (e.machine?.genre === 'tour' && type !== 'tour') {
      const prevues = prevoir(e.machine, main);
      places = prevues.map((p) => [p.place, p.rang, p.palette]);
      detail = `${nomPiece(type, niveau)} ×${prevues.length}${prevues.some((p) => p.remplace !== null) ? ', à la place des moins bonnes' : ''}`;
    }
    return { texte: 'FIT', detail, court: 'FIT', fit: true, fantome: { type, niveau, lieu, rang, place: essai.place ?? 0, places }, agir };
  }

  #parler(qui) {
    const { partie } = this;
    const { nom, role, part, seuil } = CONFIG.investisseurs.liste[qui];
    const actuelle = partie.partDe(qui);
    const detail = actuelle ? `Possède ${nombre(actuelle.part)} % de tes gains` : partie.etat.capital.sommet < seuil ? role : `Veut ${part} % de tes gains`;
    return { texte: `Parler à ${nom}`, detail, court: 'Parler', agir: () => this.actions.parler(qui) };
  }

  /** Ce qui se vend dans une boutique : on le touche et on l'a. */
  #produit(produit) {
    const { partie, actions } = this;
    const { repas, piece, niveau, pack, occasion, pouvoir } = produit;
    if (pouvoir) return this.#bocal(pouvoir);
    const acheter = { court: 'Acheter', agir: () => actions.acheterProduit(produit) };
    if (pack !== undefined) {
      const p = CONFIG.packs[pack];
      return this.#achat(partie.prixMonte(p), { ...acheter, texte: `${p.nom}, déjà monté` });
    }
    if (occasion) {
      const jour = partie.etat.occasion;
      if (!jour || jour.vendue) return { texte: 'Occasion du jour', detail: 'Vendue. Il y en aura une autre demain.', ok: false };
      return this.#achat(partie.prixOccasion(), { ...acheter, texte: `${nomPiece(jour.type, jour.niveau)}, occasion du jour` });
    }
    if (piece) {
      const m = CONFIG.pieces[piece].modeles[niveau];
      const [atout] = pointsForts(piece, m);
      const choix = this.#achat(m.prix, { ...acheter, texte: m.nom });
      return choix.agir ? { ...choix, detail: `${choix.detail}, ${atout.charAt(0).toLowerCase()}${atout.slice(1)}` } : choix;
    }
    const { nom, prix } = CONFIG.repas[repas];
    if (this.partie.etat.argent < prix) return { texte: nom, detail: `${prixTexte(prix)}, il te manque quelques pièces`, ok: false };
    return { texte: `${nom}, ${prixTexte(prix)}`, detail: effet(CONFIG.repas[repas]), court: 'Acheter', agir: () => actions.acheterRepas(repas) };
  }

  /** Un pouvoir en bocal : l'emporter, le rendre plus fort, ou l'essayer dehors. Sans assez d'argent, on peut quand même l'essayer. */
  #bocal(id) {
    const { partie: { etat, pouvoirs }, actions } = this;
    const { nom, texte } = CONFIG.pouvoirs.liste[id];
    const [niveau, prix] = [pouvoirs.niveau(id), pouvoirs.prix(id)];
    if (prix === null) return { texte: `${nom}, niveau ${niveau}`, detail: 'Il n’existe pas plus fort. Bravo.', ok: false, montrer: true };
    const titre = niveau ? `${nom}, niveau ${niveau + 1}` : nom;
    const essai = niveau ? null : { court: 'Essayer', agir: () => actions.essayerPouvoir(id) };
    if (etat.argent < prix) {
      const manque = `${euros(prix)}, il te manque ${euros(Math.ceil(prix - etat.argent))}`;
      return { texte: titre, detail: niveau ? manque : `${texte} ${manque}`, montrer: true, ...(essai ?? { ok: false }) };
    }
    return { texte: titre, detail: niveau ? euros(prix) : `${texte} ${euros(prix)}`, court: niveau ? 'Améliorer' : 'Acheter', achat: true, montrer: true, agir: () => actions.acheterPouvoir(id), second: essai };
  }

  /** Sur un étal. Le toucher montre le produit et son prix ; c'est le bouton qui achète, et on repart avec. */
  #auMarche({ repas, deco, lot }, etal) {
    const { partie } = this;
    const acheter = { court: 'Acheter', agir: () => this.actions.acheterAuMarche(etal, { repas, deco, lot }) };
    if (repas) {
      const choix = this.#produit({ repas });
      return { ...choix, ...(choix.agir ? { ...acheter, achat: true } : {}), montrer: true };
    }
    if (deco) return this.#achat(CONFIG.deco[deco].prix, { ...acheter, texte: CONFIG.deco[deco].nom });
    const { modele, vendu = true } = partie.etat.brocante?.lots[lot] ?? {};
    if (vendu) return { texte: 'Vendu', detail: 'Il y aura autre chose demain.', ok: false, montrer: true };
    const { nom, prix } = CONFIG.deco[modele];
    const choix = this.#achat(partie.prixTrouvaille(lot), { ...acheter, texte: nom });
    return choix.agir ? { ...choix, detail: `${choix.detail} au lieu de ${euros(prix)}` } : choix;
  }

  /** Une déco posée : on peut la reprendre, et éteindre celles qui brillent. */
  #deco({ objet, infos }) {
    const { actions } = this;
    let second = null;
    if (infos.lumiere) second = { court: objet.eteint ? 'Allumer' : 'Éteindre', agir: () => actions.basculerDeco(objet.id) };
    else if (infos.couine) second = { court: 'Appuyer', agir: () => actions.couiner(objet.id) };
    return { texte: 'Déplacer', detail: infos.nom, court: 'Déplacer', confirmer: true, agir: () => actions.deplacerDeco(objet.id), second };
  }

  /** La déco tenue : où elle irait, là où on regarde. */
  #placer(direction) {
    const { deco } = this.partie.main;
    const { nom, pose, rond } = CONFIG.deco[deco];
    const place = this.placement.chercher(deco, this.joueur.yeux, direction, this.tours);
    if (!place) return { texte: pose === 'mur' ? 'Vise un mur libre' : 'Pas la place ici', detail: nom, ok: false, point: null };
    return { ok: true, texte: 'Poser ici', detail: nom, court: 'Poser', point: null, tourner: pose !== 'mur' && !rond, fantome: { deco, lieu: 'deco', ...place }, agir: () => this.actions.poserDeco(place) };
  }

  #tableau(lieu) {
    const suivante = this.partie.electriciteSuivante(lieu);
    if (!suivante) return { texte: 'Installation au maximum', detail: `${entier(this.partie.capacite(lieu))} W`, ok: false };
    return this.#achat(suivante.prix, { texte: `Passer à ${entier(suivante.watts)} W`, court: 'Améliorer', agir: () => this.actions.electricite(lieu) });
  }

  /** Au comptoir de la boutique : une meilleure reprise qu'au bac. */
  #reprise() {
    const { main } = this.partie;
    const valeur = this.partie.valeurReprise(main, CONFIG.boutique.reprise);
    return { texte: `Faire reprendre ${nomTenu(main)}`, detail: `+${euros(valeur)}`, court: 'Revendre', achat: true, agir: () => this.actions.reprendre() };
  }

  #bac() {
    const { main } = this.partie;
    if (main.colis) return { texte: 'Ouvre d’abord le colis', ok: false };
    if (main.cable) return { texte: 'Ranger le câble', court: 'Ranger', agir: () => this.actions.recycler() };
    return { texte: `Revendre ${nomTenu(main)}`, detail: `+${euros(this.partie.valeurReprise())}`, court: 'Revendre', achat: true, agir: () => this.actions.recycler() };
  }

  /**
   * Un choix : { texte, detail, court, ok, agir }. « achat » : l'argent bouge, il faut passer par le bouton.
   * Meilleure cible du moment, ou null. « direction » : celle du doigt sur l'écran, sinon le centre du regard.
   * Un objet touché de trop loin renvoie { loin: true }.
   */
  choisir(lieu, direction = null) {
    const { joueur, collisions, partie, actions } = this;
    if (partie.main?.boisson) return { ok: true, texte: 'Boire', detail: CONFIG.boissons.liste[partie.main.boisson], court: 'Boire', agir: () => actions.boire(), point: null };
    if (partie.main?.repas) return { ok: true, texte: 'Manger', detail: effet(CONFIG.repas[partie.main.repas]), court: 'Manger', agir: () => actions.manger(), point: null };
    if (direction) regard.copy(direction);
    else joueur.regard(regard);
    if (partie.main?.deco && lieu === 'appart' && this.dedans()) {
      const { bac } = OBJETS.appart;
      versCible.set(bac.x, bac.y + 0.5, bac.z).sub(joueur.yeux);
      const d = versCible.length();
      if (d > PORTEE || versCible.angleTo(regard) > 0.2) return this.#placer(regard);
    }
    const marge = direction ? MARGES.doigt : MARGES.regard;
    let meilleur = null;
    let note = Infinity;
    let loin = false;
    for (const c of this.#candidats(lieu)) {
      versCible.subVectors(c.point, joueur.yeux);
      const d = versCible.length();
      const portee = d <= PORTEE + c.rayon;
      if (!portee && (!direction || d > PORTEE_DOIGT)) continue;
      const angle = Math.acos(Math.min(1, Math.max(-1, versCible.dot(regard) / d)));
      const tolerance = Math.atan(c.rayon / Math.max(0.3, d)) + (portee ? marge : 0.02);
      if (angle > tolerance) continue;
      const choix = c.decrire();
      if (!choix) continue;
      // Ce qui se fait passe avant ce qui ne fait qu'informer.
      const score = angle / tolerance + d * 0.09 - c.bonus + (choix.agir && !choix.passif ? 0 : 0.22);
      if (portee && score >= note) continue;
      if (collisions.coupe(joueur.yeux, c.point, c.marge)) continue;
      if (!portee) {
        loin ||= Boolean(choix.agir);
        continue;
      }
      note = score;
      meilleur = { ok: true, ...choix, point: c.point };
    }
    if (partie.main?.colis && !meilleur?.agir && !direction) {
      const { chat, robot } = partie.main.colis[0] ?? {};
      if (chat && !this.dedans()) return { ok: false, texte: 'Ramène la caisse chez toi', detail: `${CONFIG.chats.liste[chat].nom} découvrira sa nouvelle maison`, point: null };
      if (robot && lieu === 'appart' && !this.dedans()) return { ok: false, texte: 'Rentre la caisse chez toi', detail: `${CONFIG.robots.noms[robot]} a hâte de se mettre au travail`, point: null };
      return { ok: true, texte: chat || robot ? 'Ouvrir la caisse' : 'Ouvrir le colis ici', detail: CONFIG.chats.liste[chat]?.nom ?? CONFIG.robots.noms[robot] ?? '', court: 'Ouvrir', agir: () => actions.ouvrirColis(), point: null };
    }
    return meilleur ?? (loin ? { loin: true } : null);
  }
}
