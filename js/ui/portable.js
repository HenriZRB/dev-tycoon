import { adresseFond, adresseIcone, APPLIS, fondDe, imageDe } from '../bureau.js';
import { CONFIG } from '../config.js';
import { allure, catalogue, complete, nomPiece, piecesDe, puissance, remplissage, temperature, watts } from '../logique/machines.js';
import { cestNoel } from '../saison.js';
import { CATEGORIES, CATEGORIES_DECO, CATEGORIES_TOUR, client } from '../textes.js';
import { $, cache, classe, creer, entier, euros, heureTexte, nombre, texte } from './dom.js';
import { pointsForts } from './fiches.js';
import { Gains } from './gains.js';
import { icone } from './icones.js';
import { creerPageLieux } from './page-lieux.js';
import { creerPagePouvoirs } from './page-pouvoirs.js';
import { creerPageProgres } from './page-progres.js';
import { creerPageRobots } from './page-robots.js';
import { creerRayonCartes } from './rayon-cartes.js';

/**
 * Le laptop. Sur le bureau, les icônes des applications sont au milieu ; quand on en ouvre une,
 * elles glissent sur le côté (ou en bas, téléphone debout) et forment le dock.
 */

/** Les sites ouverts dans le Navigateur, un onglet chacun : [onglet, adresse]. */
const SITES = { pc: ['PC', 'composants.shop'], tour: ['Data center', 'datacenter.shop'], deco: ['Déco', 'maison.shop'], refuge: ['Refuge', 'refuge-des-moustaches.fr'], pouvoirs: ['Pouvoirs', 'bocaux-flottin.fr'] };

/** « Cartes graphiques » donne « cartes-graphiques », pour la barre d'adresse. */
const enAdresse = (nom) => nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll(' ', '-');

const calme = matchMedia('(prefers-reduced-motion: reduce)');
const ELAN = 'cubic-bezier(0.25, 0.8, 0.3, 1)';

const secondes = (s) => (s >= 90 ? `${Math.ceil(s / 60)} min` : `${Math.max(1, Math.ceil(s))} s`);

/** L'image n'est demandée qu'à l'approche de l'écran : certains rayons en ont cinquante. */
const vignette = (nom, alt) => creer('img', { loading: 'lazy', decoding: 'async', width: 320, height: 240, alt, src: `assets/vignettes/${nom}.webp` });

export function creerPortable(partie, { lieu, surFermer, surPartir, surRevendre }) {
  const racine = $('portable');
  const corps = $('portable-corps');
  const fenetre = $('portable-fenetre');
  const applis = $('portable-applis');
  const pages = $('portable-onglets');
  const encours = $('portable-encours');
  const gains = new Gains(partie);
  let appli = 'accueil';
  let precedente = null;
  let categorie = 'packs';
  // Site ouvert dans le Navigateur
  let rayon = 'pc';
  // Onglet ouvert dans « Mon IA »
  let voletIA = 'direct';
  let categorieTour = 'packsTour';
  let categorieDeco = 'mur';
  let quantite = 4;
  // Où livrer, pour chaque site. Rien de choisi : là où l'on se trouve.
  let destination = {};
  // Avec beaucoup de lieux, la liste des adresses ne se déplie qu'à la demande.
  let adresses = false;
  let vivant = [];
  let fond = '';
  let taches = '';
  let suivi = [];

  $('portable-retour').append(icone('fermer', 22));
  $('portable-retour').addEventListener('click', () => ouvrir('accueil'));
  $('portable-fermer').addEventListener('click', () => surFermer());

  const pastille = creer('i', { classe: 'pastille' });
  for (const [id, nom] of APPLIS) {
    const image = creer('span', { classe: 'appli-image' }, creer('img', { src: adresseIcone(id), alt: '', width: 256, height: 256 }), id === 'mail' ? pastille : null);
    applis.append(creer('button', { type: 'button', classe: `appli appli-${id}`, clic: () => ouvrir(id) }, image, creer('span', { classe: 'appli-nom', texte: nom })));
  }

  /*
   * Au doigt, relâcher l'écran envoie un clic à ce qui se trouve dessous à ce moment-là : quand le laptop
   * s'ouvre sous le doigt, une application s'ouvrirait toute seule. Un clic ne compte que s'il a commencé ici,
   * et pas sur une page qui vient de changer d'elle-même.
   */
  let appuiValable = false;
  let change = 0;
  addEventListener('pointerdown', (e) => { appuiValable = racine.contains(e.target) && Date.now() - change > 250; }, true);
  racine.addEventListener('click', (e) => {
    if (!e.isTrusted || e.detail === 0 || appuiValable) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  /** Éléments à tenir à jour chaque image : [élément, fonction]. */
  const suivre = (element, fonction) => {
    vivant.push([element, fonction]);
    texte(element, fonction());
    return element;
  };

  /** À refaire à chaque image, avec cet élément. */
  const veiller = (element, agir) => vivant.push([element, null, agir]);

  /** Une page d'application : tout le contenu tient dans une colonne centrée. */
  const page = (style, ...contenu) => creer('div', { classe: `fenetre ${style}` }, creer('div', { classe: 'contenu-page' }, ...contenu));

  function bouton(libelle, prix, action, attributs = {}) {
    const b = creer('button', { type: 'button', classe: 'achat', clic: action, ...attributs }, creer('b', { texte: libelle }), prix === null ? null : creer('span', { texte: euros(prix) }));
    if (prix !== null) veiller(b, () => classe(b, 'trop-cher', partie.etat.argent < prix));
    return b;
  }

  /** Ce qui tourne en ce moment, affiché en bas du bureau. */
  function enCours() {
    const { enRoute, contrats, ia } = partie.etat;
    const { secondesParHeure } = CONFIG.temps;
    const liste = enRoute.map((c, i) => ({ cle: `colis${i}`, nom: 'Colis en route', part: 1 - c.reste / CONFIG.livraison.delai, reste: c.reste, note: CONFIG.lieux[c.lieu].nom }));
    const suivante = partie.versionSuivante();
    const force = partie.puissance();
    if (ia.travail !== null && suivante && force > 0) liste.push({ cle: suivante.nom, nom: `Entraînement de la ${suivante.nom}`, part: ia.travail / suivante.travail, reste: (suivante.travail - ia.travail) / force, note: `gains ×${String(suivante.bonus).replace('.', ',')}` });
    for (const c of contrats.actifs) liste.push({ cle: c.id, nom: client(c.client)[0], part: 1 - c.reste / c.heures, reste: c.reste * secondesParHeure, note: `+${euros(c.paie)}` });
    return liste.slice(0, 3);
  }

  function rendreEnCours() {
    const liste = enCours();
    const cles = liste.map((t) => t.cle).join();
    if (cles !== taches) {
      taches = cles;
      suivi = liste.map(({ nom, note }) => {
        const barre = creer('i');
        const reste = creer('span');
        return { barre, reste, ligne: creer('li', {}, creer('b', { texte: nom }), reste, creer('span', { texte: note }), creer('div', { classe: 'barre' }, barre)) };
      });
      encours.replaceChildren(...suivi.map((t) => t.ligne));
    }
    liste.forEach((t, i) => {
      texte(suivi[i].reste, secondes(t.reste));
      suivi[i].barre.style.width = `${(Math.min(1, Math.max(0, t.part)) * 100).toFixed(1)}%`;
    });
  }

  /** Le fond d'écran suit le jour qui passe. « net » : sans fondu, à l'ouverture. */
  function rendreFond(net = false) {
    const nom = fondDe(partie.etat.heure);
    if (nom === fond) return;
    const adresse = adresseFond(nom);
    if (!imageDe(adresse, () => rendreFond()) && fond) return;
    fond = nom;
    const [a, b] = $('portable-fonds').children;
    const [devant, derriere] = a.classList.contains('la') ? [a, b] : [b, a];
    derriere.style.backgroundImage = `url(${adresse})`;
    derriere.classList.toggle('net', net);
    derriere.classList.add('la');
    devant.classList.remove('la');
  }

  /* Navigateur : la boutique de pièces */

  const rayonCartes = creerRayonCartes(partie, {
    vignette, veiller, suivre, rafraichir: () => ouvrir('navigateur'),
    commander: (niveau, qte, prix, vers) => { if (partie.commander(vers, [{ type: 'carteGraphique', niveau, qte }], prix)) surFermer(); },
  });

  const hangars = () => Object.keys(CONFIG.lieux).filter((id) => id !== 'appart' && partie.etat.lieux[id].achete);

  function onglets(liste, actif, choisir) {
    const nav = creer('nav', { classe: 'onglets rayons', 'aria-label': 'Rayons' });
    for (const [id, nom] of liste) nav.append(creer('button', { type: 'button', classe: id === actif ? 'actif' : '', clic: () => { choisir(id); ouvrir('navigateur'); }, texte: nom }));
    return nav;
  }

  function boutique() {
    pages.replaceChildren(...Object.entries(SITES).map(([id, [nom]]) => creer('button', { type: 'button', classe: id === rayon ? 'actif' : '', 'data-rayon': id, clic: () => { rayon = id; ouvrir('navigateur'); }, texte: nom })));
    const boite = page('boutique', creer('span'));
    const contenu = boite.firstElementChild;
    if (rayon === 'pc') {
      contenu.append(onglets(CATEGORIES, categorie, (id) => { categorie = id; }));
      const possibles = ['appart', ...hangars()];
      // Seules les cartes graphiques servent aussi dans un hangar : le reste arrive chez soi, sauf avis contraire.
      const vers = versOu(possibles, categorie === 'carteGraphique' ? lieu() : 'appart');
      if (possibles.length > 1) contenu.append(livrer(possibles, vers));
      if (categorie === 'packs') contenu.append(...annonce());
      if (vers !== 'appart' && categorie !== 'carteGraphique') contenu.append(creer('p', { classe: 'conseil', texte: 'Ça se monte dans un PC, à l’appartement. Pour un hangar, regarde plutôt les tours dans « Data center ».' }));
      if (categorie === 'carteGraphique') contenu.append(...rayonCartes('pc', { vers }));
      else contenu.append(categorie === 'packs' ? packs(vers) : produits(categorie, { vers }));
    } else if (rayon === 'deco') {
      if (partie.etat.stats.machines) decoration(contenu);
      else contenu.append(creer('div', { classe: 'verrou' }, creer('strong', { texte: 'D’abord un premier PC' }), creer('p', { texte: 'Fais tourner ton IA, puis reviens ici pour aménager ton appartement.' })));
    } else if (rayon === 'refuge') {
      refuge(contenu);
    } else if (rayon === 'pouvoirs') {
      pagePouvoirs(contenu);
    } else if (!hangars().length) {
      contenu.append(creer('div', { classe: 'verrou' }, creer('strong', { texte: 'Il te faut un hangar' }),
        creer('p', { texte: `Les tours ne rentrent pas dans un appartement. Le petit hangar est juste à côté de chez toi : ${euros(CONFIG.lieux.petitHangar.prix)}, dans « Lieux ».` })));
    } else {
      dataCenter(contenu);
    }
    corps.replaceChildren(boite);
    const rangee = boite.querySelector('.rayons');
    const actif = rangee?.querySelector('.actif');
    if (actif) rangee.scrollLeft = actif.offsetLeft - (rangee.clientWidth - actif.offsetWidth) / 2;
    texte($('portable-adresse'), `${SITES[rayon][1]}${actif ? `/${enAdresse(actif.textContent)}` : ''}`);
  }

  /** L'occasion du jour ne se vend que dans la rue : le site donne envie d'y passer. */
  function annonce() {
    const { occasion } = partie.etat;
    if (!occasion || occasion.vendue || !partie.etat.stats.machines) return [];
    const { type, niveau } = occasion;
    return [creer(
      'div', { classe: 'annonce' }, vignette(`${type}-${niveau}`, ''),
      creer('p', {}, creer('strong', { texte: `${nomPiece(type, niveau)} à ${euros(partie.prixOccasion())}` }), ` au lieu de ${euros(CONFIG.pieces[type].modeles[niveau].prix)}. Seulement aujourd’hui, dans notre boutique en face de chez toi.`),
    )];
  }

  /** Où livrer : l'adresse choisie, sinon celle qui convient. */
  function versOu(possibles, defaut) {
    return [destination[rayon], defaut].find((id) => possibles.includes(id)) ?? possibles.at(-1);
  }

  /** Choix de l'adresse de livraison. Au-delà de quatre, on montre celle qui est prise, celle d'ici, et « Ailleurs ». */
  function livrer(possibles, vers, choisir = (id) => { destination[rayon] = id; ouvrir('navigateur'); }) {
    const ici = lieu();
    const choix = creer('div', { classe: 'livrer' });
    if (possibles.length > 1) {
      const longue = possibles.length > 4;
      const visibles = longue && !adresses ? possibles.filter((id) => id === vers || id === ici) : possibles;
      choix.append(creer('span', { texte: 'Livrer à' }));
      for (const id of visibles) choix.append(creer('button', { type: 'button', classe: id === vers ? 'actif' : '', 'data-livrer': id, clic: () => { adresses = false; choisir(id); }, texte: `${longue ? CONFIG.lieux[id].court : CONFIG.lieux[id].nom}${id === ici ? ' (ici)' : ''}` }));
      if (visibles.length < possibles.length) choix.append(creer('button', { type: 'button', 'data-adresses': '', texte: 'Ailleurs', clic: () => { adresses = true; ouvrir(appli); } }));
    } else {
      choix.append(creer('span', { texte: `Livré ${vers === ici ? 'ici' : 'à'} : ${CONFIG.lieux[vers].nom}` }));
    }
    return choix;
  }

  /** Tout pour l'appartement. La page reste ouverte : on achète souvent plusieurs objets d'affilée. */
  function decoration(contenu) {
    contenu.append(onglets(CATEGORIES_DECO, categorieDeco, (id) => { categorieDeco = id; }));
    if (lieu() !== 'appart') contenu.append(creer('div', { classe: 'livrer' }, creer('span', { texte: 'Livré à : Appartement' })));
    // Les bouquets ne se vendent qu'au marché, les affaires de chat au refuge.
    contenu.append(objets((d) => d.pose === categorieDeco && !d.etal && (!d.saison || cestNoel())));
  }

  /** Des décos à commander, choisies par un filtre. */
  function objets(filtre) {
    const liste = creer('ul', { classe: 'produits' });
    for (const [id, d] of Object.entries(CONFIG.deco)) {
      if (!filtre(d)) continue;
      const { nom, prix, texte: description } = d;
      const acheter = creer('button', { type: 'button', classe: 'achat', 'data-deco': id, texte: 'Acheter', clic: () => {
        if (!partie.commanderDeco(id)) return;
        texte(acheter, 'En route');
        setTimeout(() => texte(acheter, 'Acheter'), 1400);
      } });
      veiller(acheter, () => classe(acheter, 'trop-cher', partie.etat.argent < prix));
      liste.append(creer('li', { classe: 'produit' }, vignette(`deco-${id}`, ''), creer('h3', { texte: nom }), creer('p', { texte: description }), creer('div', { classe: 'produit-pied' }, creer('strong', { texte: euros(prix) }), acheter)));
    }
    return liste;
  }

  /** Le refuge du quartier : on adopte, et le livreur apporte la caisse. */
  function refuge(contenu) {
    if (!partie.etat.stats.machines) {
      contenu.append(creer('div', { classe: 'verrou' }, creer('strong', { texte: 'D’abord un premier PC' }), creer('p', { texte: 'Un chat a besoin de calme, et d’un endroit chaud où dormir. Un PC allumé fera l’affaire.' })));
      return;
    }
    const { max, prix, liste: chats } = CONFIG.chats;
    const { chats: ici } = partie.etat;
    const place = partie.peutAdopter();
    const noms = ici.map((id) => chats[id].nom).join(' et ');
    contenu.append(creer('p', { classe: 'conseil', texte: place
      ? `${ici.length ? `Il reste de la place sur le lit, à côté de ${noms}.` : 'Ils cherchent tous une maison.'} L’adoption coûte ${euros(prix)}, vaccins et caisse compris.`
      : `Avec ${max} chats, ton appartement est complet. Merci pour eux !` }));
    const liste = creer('ul', { classe: 'produits' });
    for (const [id, { nom, texte: description }] of Object.entries(chats)) {
      const ou = partie.chat(id);
      const pied = creer('div', { classe: 'produit-pied' });
      if (ou || !place) pied.append(creer('strong', { texte: { ici: 'Vit chez toi', enRoute: 'Il arrive' }[ou] ?? 'Toujours au refuge' }));
      else pied.append(creer('strong', { texte: euros(prix) }), bouton('Adopter', null, () => { if (partie.adopter(id)) surFermer(); }, { classe: 'achat plein', 'data-chat': id }));
      liste.append(creer('li', { classe: 'produit' }, vignette(`chat-${id}`, ''), creer('h3', { texte: nom }), creer('p', { texte: description }), pied));
    }
    contenu.append(liste, creer('h3', { texte: 'Pour bien l’accueillir' }), objets((d) => d.etal === 'refuge'));
  }

  /** Tours, palettes et cartes, livrées dans un hangar. */
  function dataCenter(contenu) {
    contenu.append(onglets(CATEGORIES_TOUR, categorieTour, (id) => { categorieTour = id; }));
    const vers = versOu(hangars(), lieu());
    const choix = livrer(hangars(), vers);
    const parLot = categorieTour === 'palette' || categorieTour === 'carteGraphique';
    if (parLot) {
      choix.append(creer('div', { classe: 'quantites' }, creer('span', { texte: 'Quantité' }),
        ...CONFIG.quantites.map((n) => creer('button', { type: 'button', classe: n === quantite ? 'actif' : '', 'data-quantite': n, clic: () => { quantite = n; ouvrir('navigateur'); }, texte: `×${n}` }))));
    }
    contenu.append(choix);
    if (categorieTour === 'packsTour') contenu.append(toursCompletes(vers));
    else if (categorieTour === 'carteGraphique') contenu.append(...rayonCartes('tour', { vers, qte: quantite }));
    else contenu.append(produits(categorieTour, { vers, qte: parLot ? quantite : 1 }));
  }

  function toursCompletes(vers) {
    const liste = creer('ul', { classe: 'packs' });
    const libres = partie.etat.lieux[vers].emplacements.some((e) => e.ouvert && !e.machine);
    for (const pack of CONFIG.packsTour) {
      const prix = partie.prixTour(pack);
      const tf = CONFIG.palettesParTour * CONFIG.pieces.palette.modeles[pack.palette].gpu * CONFIG.pieces.carteGraphique.modeles[pack.carte].tf * CONFIG.pieces.palette.modeles[pack.palette].bonus;
      const contenu = partie.articlesTour(pack).map((a) => nomPiece(a.type, a.niveau) + (a.qte > 1 ? ` ×${a.qte}` : '')).join(', ');
      liste.append(creer(
        'li', { classe: 'pack' },
        vignette(`packtour-${pack.id}`, ''),
        creer('div', { classe: 'pack-texte' }, creer('h3', { texte: pack.nom }), creer('p', { texte: `${nombre(tf)} TF. ${pack.texte}` }), creer('p', { classe: 'contenu', texte: contenu })),
        creer('div', { classe: 'pack-achats' },
          bouton('En pièces', prix, () => { if (partie.commanderTour(vers, pack)) surFermer(); }, { classe: 'achat plein', 'data-tour': pack.id }),
          libres
            ? bouton('Installée', Math.round(prix * (1 + CONFIG.installation)), () => { if (partie.installerTour(vers, pack)) surFermer(); }, { 'data-installer': pack.id })
            : creer('p', { classe: 'contenu', texte: 'Installation : aucun emplacement libre' })),
      ));
    }
    return liste;
  }

  function packs(vers) {
    const liste = creer('ul', { classe: 'packs' });
    for (const pack of CONFIG.packs) {
      const prix = partie.prixPack(pack);
      const monte = partie.prixMonte(pack);
      const contenu = CONFIG.montage.map((type) => nomPiece(type, pack.pieces[type]).replace('Carte mère ', '').replace('Processeur ', '')).join(', ');
      liste.append(creer(
        'li', { classe: 'pack' },
        vignette(`pack-${pack.id}`, ''),
        creer('div', { classe: 'pack-texte' }, creer('h3', { texte: pack.nom }), creer('p', { texte: pack.texte }), creer('p', { classe: 'contenu', texte: contenu })),
        creer('div', { classe: 'pack-achats' },
          bouton('En pièces', prix, () => { if (partie.commanderPack(vers, pack, false)) surFermer(); }, { classe: 'achat plein', 'data-pack': pack.id }),
          bouton('Déjà monté', monte, () => { if (partie.commanderPack(vers, pack, true)) surFermer(); })),
      ));
    }
    return liste;
  }

  function produits(type, { vers, qte = 1 }) {
    const liste = creer('ul', { classe: 'produits' });
    catalogue(type).forEach(({ niveau, ...m }) => {
      const prix = m.prix * qte;
      const acheter = creer('button', { type: 'button', classe: 'achat', 'data-produit': `${type}-${niveau}`, texte: 'Acheter', clic: () => { if (partie.commander(vers, [{ type, niveau, qte }], prix)) surFermer(); } });
      veiller(acheter, () => classe(acheter, 'trop-cher', partie.etat.argent < prix));
      liste.append(creer(
        'li', { classe: 'produit' },
        vignette(`${type}-${niveau}`, ''),
        creer('h3', { texte: qte > 1 ? `${m.nom} ×${qte}` : m.nom }),
        creer('p', { texte: pointsForts(type, m).join(', ') }),
        creer('div', { classe: 'produit-pied' }, creer('strong', { texte: euros(prix) }), acheter),
      ));
    });
    return liste;
  }

  /* Mail : les contrats */

  function mail() {
    const { secondesParHeure } = CONFIG.temps;
    const { offres, actifs } = partie.etat.contrats;
    const boite = page('courrier');
    const zone = boite.firstElementChild;
    const prenables = partie.offresPrenables();
    if (prenables.length > 1) {
      const total = creer('span');
      suivre(total, () => `+${euros(prenables.reduce((s, o) => s + o.paie, 0))}`);
      zone.append(creer('div', { classe: 'tout' }, creer('p', { texte: `${offres.length} propositions` }),
        creer('button', { type: 'button', classe: 'achat plein', 'data-tout': '', clic: () => { for (const o of prenables) partie.accepterContrat(o.id); ouvrir('mail'); } }, creer('b', { texte: prenables.length < offres.length ? `Accepter les ${prenables.length} meilleures` : 'Tout accepter' }), total)));
    }
    if (!offres.length) {
      zone.append(creer('p', { classe: 'vide', texte: partie.puissance() > 0
        ? 'Rien pour l’instant. Les entreprises écrivent souvent, reviens dans un moment.'
        : 'Personne ne t’écrit encore. Allume un premier PC et les contrats arriveront.' }));
    }
    for (const o of offres) {
      o.lu = true;
      const [nom, sujet, message] = client(o.client);
      const reste = creer('span', { classe: 'expire' });
      suivre(reste, () => `expire dans ${Math.max(1, Math.ceil(o.reste))} h`);
      const paie = creer('span');
      suivre(paie, () => `+${euros(o.paie)}`);
      const mieux = creer('span');
      suivre(mieux, () => {
        const seule = partie.revenuPlein() * (o.part / 100) * o.heures * secondesParHeure;
        return seule > 0 ? `${Math.round(o.paie / seule)} fois ce que ton IA gagnerait avec` : '';
      });
      zone.append(creer(
        'article', { classe: 'lettre' },
        creer('p', { classe: 'de' }, creer('b', { texte: nom }), reste),
        creer('div', {}, creer('h4', { texte: sujet }), creer('p', { texte: message }),
          creer('p', { classe: 'demande' }, creer('b', { texte: `${o.part} %` }), ' de ta puissance pendant ', creer('b', { texte: `${o.heures} h` }), ` (${o.heures * secondesParHeure} s)`),
          creer('p', { classe: 'mieux' }, mieux)),
        creer('div', { classe: 'reponse' },
          creer('button', { type: 'button', classe: 'lien', texte: 'Refuser', clic: () => { partie.refuserContrat(o.id); ouvrir('mail'); } }),
          creer('button', { type: 'button', classe: 'achat plein', 'data-contrat': o.id, clic: () => { if (partie.accepterContrat(o.id)) ouvrir('mail'); } }, creer('b', { texte: 'Accepter' }), paie)),
      ));
    }
    if (actifs.length) {
      zone.append(creer('h3', { texte: 'En cours' }));
      const liste = creer('ul', { classe: 'encours' });
      for (const c of actifs) {
        const barre = creer('i');
        const reste = creer('span');
        suivre(reste, () => `encore ${secondes(c.reste * secondesParHeure)}`);
        veiller(barre, () => { barre.style.width = `${((1 - c.reste / c.heures) * 100).toFixed(1)}%`; });
        liste.append(creer('li', {}, creer('b', { texte: client(c.client)[0] }), creer('span', { texte: `${c.part} % de ta puissance` }), reste, creer('strong', { texte: `+${euros(c.paie)}` }), creer('div', { classe: 'barre' }, barre)));
      }
      zone.append(liste);
    }
    corps.replaceChildren(boite);
  }

  /* Mon IA : revenus, version, machines ; le cerveau, les défis et les étoiles ont leur onglet */

  function monIA() {
    const { neurones, defis, etoiles } = partie.etat;
    const volets = [['direct', 'En direct'], ['cerveau', neurones ? `Cerveau (${neurones})` : 'Cerveau'], ['defis', `Défis ${defis.length}/${Object.keys(CONFIG.defis).length}`], ['etoiles', etoiles.nombre ? `Étoiles (${etoiles.nombre})` : 'Étoiles']];
    pages.replaceChildren(...volets.map(([id, nom]) => creer('button', { type: 'button', classe: id === voletIA ? 'actif' : '', 'data-volet': id, clic: () => { voletIA = id; ouvrir('ia'); }, texte: nom })));
    if (voletIA !== 'direct') {
      corps.replaceChildren(pageProgres[voletIA]());
      return;
    }
    const suivante = partie.versionSuivante();
    const boite = page('ia');
    const zone = boite.firstElementChild;
    const chiffre = (nom, valeur) => creer('div', {}, creer('dt', { texte: nom }), suivre(creer('dd'), valeur));
    zone.append(creer('dl', { classe: 'releve' },
      chiffre('Ton IA gagne', () => `${nombre(partie.revenu())} €/s`),
      chiffre('Puissance', () => `${nombre(partie.puissance())} TF`),
      chiffre('En contrat', () => `${partie.partReservee()} %`),
      partie.etat.capital.vu ? chiffre('À toi', () => `${nombre(100 - partie.partInvestie())} %`) : null));
    const [graphique, tracer] = gains.dessiner();
    veiller(graphique, tracer);
    zone.append(graphique);

    const version = CONFIG.ia.versions[partie.etat.ia.version];
    const bloc = creer('section', { classe: 'version' }, creer('strong', { texte: `Ton IA est en ${version.nom}, gains ×${String(version.bonus).replace('.', ',')}` }));
    if (!suivante) {
      bloc.append(creer('p', { texte: 'Ton IA est au sommet. Elle commence à te donner des conseils.' }));
    } else if (partie.etat.ia.travail === null) {
      bloc.append(creer('p', { texte: `La version ${suivante.nom} gagne ×${String(suivante.bonus).replace('.', ',')}. Plus tu as de puissance, plus l’entraînement est rapide.` }),
        bouton(`Entraîner la ${suivante.nom}`, suivante.prix, () => { if (partie.entrainerIA()) ouvrir('ia'); }, { classe: 'achat plein', 'data-entrainer': '' }));
    } else {
      const barre = creer('i');
      veiller(barre, () => { barre.style.width = `${(Math.min(1, partie.etat.ia.travail / suivante.travail) * 100).toFixed(1)}%`; });
      const reste = creer('p');
      suivre(reste, () => {
        const v = partie.puissance();
        return v > 0 ? `Entraînement de la ${suivante.nom} : encore ${secondes((suivante.travail - partie.etat.ia.travail) / v)}` : 'Entraînement en pause : aucune machine allumée.';
      });
      bloc.append(reste, creer('div', { classe: 'barre' }, barre));
    }
    zone.append(bloc);
    if (partie.etat.capital.vu) zone.append(...capital());
    zone.append(creer('h3', { texte: 'Tes machines' }));

    const liste = creer('ul', { classe: 'machines' });
    for (const id of hangars()) {
      const { emplacements } = partie.etat.lieux[id];
      const pleins = emplacements.filter((e) => e.machine);
      if (!pleins.length) continue;
      const cartes = pleins.reduce((s, e) => s + remplissage(e.machine).cartes, 0);
      const arretees = pleins.filter((e) => !e.machine.marche).length;
      liste.append(creer('li', {}, creer('b', { texte: CONFIG.lieux[id].nom }), creer('span', { texte: `${pleins.length} tours sur ${emplacements.length}` }), creer('span', { texte: `${cartes} cartes graphiques` }),
        arretees ? creer('span', { texte: `${arretees} éteintes` }) : null, creer('strong', { texte: `${nombre(partie.puissance(id))} TF, ${entier(partie.charge(id))} W` })));
    }
    for (const [id, l] of [['appart', partie.etat.lieux.appart]]) {
      l.emplacements.forEach((e, i) => {
        if (!e.machine) return;
        const m = e.machine;
        const chaud = m.marche && allure(m) < 1;
        const etat = m.marche ? (chaud ? `trop chaud : ${Math.round(temperature(m))} °C, il ralentit` : `${Math.round(temperature(m))} °C`) : (complete(m) ? 'éteint' : 'à terminer');
        const gpu = piecesDe(m).filter(([t]) => t === 'carteGraphique').map(([t, n]) => nomPiece(t, n)).join(' + ') || 'sans carte graphique';
        liste.append(creer('li', { classe: chaud ? 'chaud' : '' }, creer('b', { texte: `${CONFIG.lieux[id].nom}, n° ${i + 1}` }), creer('span', { texte: gpu }), creer('span', { texte: etat }), creer('strong', { texte: m.marche ? `${nombre(puissance(m))} TF, ${entier(watts(m))} W` : '' })));
      });
    }
    if (!liste.children.length) liste.append(creer('li', { classe: 'vide', texte: 'Aucune machine pour l’instant. Commande un PC dans le Navigateur.' }));
    zone.append(liste);
    corps.replaceChildren(boite);
  }

  /** À qui appartient l'entreprise, et ce que chacun attend. */
  function capital() {
    const { parts } = partie.etat.capital;
    const titre = creer('h3', { texte: 'Investisseurs' });
    if (!parts.length) return [titre, creer('p', { classe: 'conseil', texte: `Personne n’a encore investi. Ton entreprise vaut ${euros(partie.valeur())} : passe chez Horizon Capital, l’immeuble d’à côté, pour en parler.` })];
    const liste = creer('ul', { classe: 'encours investisseurs' });
    for (const p of parts) {
      const { nom } = CONFIG.investisseurs.liste[p.qui];
      const prix = partie.prixRachat(p.qui);
      const suite = creer('span');
      const barre = creer('i');
      suivre(suite, () => (p.objectif ? `Objectif ${nombre(p.objectif.revenu)} €/s, encore ${secondes(p.objectif.reste)}` : `A mis ${euros(p.montant)}`));
      if (p.objectif) veiller(barre, () => { barre.style.width = `${(Math.min(1, partie.revenuPlein() / (p.objectif?.revenu ?? 1)) * 100).toFixed(1)}%`; });
      liste.append(creer('li', {}, creer('b', { texte: nom }), creer('span', { texte: `${nombre(p.part)} % de tes gains` }), suite,
        bouton('Racheter', prix, () => { if (partie.racheter(p.qui)) ouvrir('ia'); }, { 'data-racheter': p.qui }),
        p.objectif ? creer('div', { classe: 'barre' }, barre) : null));
    }
    return [titre, liste];
  }

  const pageRobots = creerPageRobots(partie, { page, bouton, suivre, veiller, livrer, ici: () => (partie.etat.lieux[lieu()].achete ? lieu() : 'appart'), chezSoi: () => ['appart', ...hangars()], ouvrir: (nom, seule) => (seule ? rafraichir(nom) : ouvrir(nom)) });

  const pageLieux = creerPageLieux(partie, { page, bouton, veiller, ici: lieu, partir: surPartir });
  const pagePouvoirs = creerPagePouvoirs(partie, { vignette, bouton, ouvrir });
  const pageProgres = creerPageProgres(partie, { page, suivre, veiller, ouvrir, surRevendre });

  const ECRANS = {
    navigateur: boutique, mail, ia: monIA,
    robots: (neuve) => corps.replaceChildren(pageRobots(neuve)),
    lieux: (neuve) => {
      const { boite, montrer } = pageLieux();
      corps.replaceChildren(boite);
      if (neuve) montrer();
    },
  };

  /** Les icônes glissent entre le milieu du bureau et le dock. */
  function glisser(avant) {
    [...applis.children].forEach(({ firstElementChild: image }, i) => {
      const a = avant[i];
      const b = image.getBoundingClientRect();
      const [dx, dy] = [a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2];
      image.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 280, easing: ELAN });
    });
  }

  /** La fenêtre s'ouvre depuis l'icône de son application. */
  function deployer(nom) {
    const f = fenetre.getBoundingClientRect();
    const i = applis.querySelector(`.appli-${nom}`).getBoundingClientRect();
    fenetre.style.transformOrigin = `${(i.x + i.width / 2 - f.x).toFixed()}px ${(i.y + i.height / 2 - f.y).toFixed()}px`;
    fenetre.animate([{ opacity: 0, transform: 'scale(0.86)' }, { opacity: 1, transform: 'none' }], { duration: 230, easing: ELAN });
  }

  function ouvrir(nom) {
    const autre = nom !== appli;
    const defile = autre ? 0 : corps.firstElementChild?.scrollTop ?? 0;
    const bouge = autre && !racine.hidden && !calme.matches;
    const avant = bouge && (nom === 'accueil' || appli === 'accueil') ? [...applis.children].map((b) => b.firstElementChild.getBoundingClientRect()) : null;
    if (autre) precedente = appli;
    appli = nom;
    vivant = [];
    racine.dataset.appli = nom;
    classe(racine, 'ouvre', nom !== 'accueil');
    for (const b of applis.children) b.toggleAttribute('data-ouverte', b.classList.contains(`appli-${nom}`));
    cache(fenetre, nom === 'accueil');
    cache(pages, nom !== 'navigateur' && nom !== 'ia');
    cache($('portable-adresse'), nom !== 'navigateur');
    texte($('portable-titre'), nom === 'navigateur' || nom === 'ia' ? '' : APPLIS.find(([id]) => id === nom)?.[1] ?? '');
    pages.replaceChildren();
    if (nom === 'accueil') corps.replaceChildren();
    else ECRANS[nom](autre);
    const onglet = pages.querySelector('.actif');
    if (onglet) pages.scrollLeft = onglet.offsetLeft - (pages.clientWidth - onglet.offsetWidth) / 2;
    if (defile && corps.firstElementChild) corps.firstElementChild.scrollTop = defile;
    if (avant) glisser(avant);
    if (avant && nom !== 'accueil') deployer(nom);
    else if (bouge && nom !== 'accueil') corps.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 170, easing: ELAN });
  }

  /** La page change d'elle-même, si elle est ouverte. */
  function rafraichir(ecran) {
    if (racine.hidden || appli !== ecran) return;
    change = Date.now();
    ouvrir(ecran);
  }

  for (const [signal, ecran] of [
    ['mail', 'mail'], ['mail-expire', 'mail'], ['contrat-fini', 'mail'], ['ia-amelioree', 'ia'], ['machine', 'ia'], ['objectif-atteint', 'ia'], ['objectif-manque', 'ia'], ['defi', 'ia'], ['neurones', 'ia'],
  ]) partie.sur(signal, () => rafraichir(ecran));

  return {
    ouvrir(nom = 'accueil') {
      // Sur la borne d'un hangar, la boutique s'ouvre au bon rayon.
      rayon = lieu() === 'appart' ? 'pc' : 'tour';
      precedente = null;
      voletIA = 'direct';
      appli = 'accueil';
      destination = {};
      adresses = false;
      rendreFond(true);
      ouvrir(nom);
      racine.hidden = false;
    },
    fermer() {
      racine.hidden = true;
      vivant = [];
    },
    get ouvert() {
      return !racine.hidden;
    },
    /** Ce qui est affiché : change quand le contenu de la page change. */
    get page() {
      return [appli, rayon, categorie, categorieTour, rayonCartes.page(), voletIA].join('/');
    },
    /** Premier bouton à proposer sur cette page, à la manette. */
    depart: () => (appli === 'accueil' ? applis.querySelector(`.appli-${precedente ?? 'navigateur'}`) : corps.querySelector('.achat, [data-regler]') ?? corps.querySelector('.lien, .onglets .actif') ?? $('portable-retour')),
    /** Un cran en arrière : l'application, puis le laptop. */
    reculer() {
      if (appli === 'accueil') surFermer();
      else ouvrir('accueil');
    },
    rendre() {
      gains.relever();
      if (racine.hidden) return;
      const argent = euros(partie.etat.argent);
      texte($('portable-argent'), argent);
      texte($('portable-solde'), argent);
      texte($('portable-heure'), heureTexte(partie.etat.heure));
      texte(pastille, String(partie.etat.contrats.offres.length || ''));
      rendreFond();
      if (appli === 'accueil') rendreEnCours();
      for (const [element, lire, agir] of vivant) {
        if (lire) texte(element, lire());
        agir?.();
      }
    },
  };
}
