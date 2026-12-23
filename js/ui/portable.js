import { CONFIG } from '../config.js';
import { allure, complete, nomPiece, piecesDe, puissance, remplissage, temperature, watts } from '../logique/machines.js';
import { CATEGORIES, CATEGORIES_TOUR, client } from '../textes.js';
import { $, cache, creer, entier, euros, heureTexte, nombre, texte } from './dom.js';
import { icone } from './icones.js';

/** Le laptop : un accueil très simple, puis Navigateur, Mail et Mon IA. */

const APPLIS = [['navigateur', 'Navigateur'], ['mail', 'Mail'], ['ia', 'Mon IA'], ['lieux', 'Déménager']];

const vignette = (nom, alt) => creer('img', { src: `assets/vignettes/${nom}.webp`, alt, width: 320, height: 240, decoding: 'async' });

/** Points forts d'un modèle, en quelques mots. */
function arguments_(type, m) {
  switch (type) {
    case 'carteGraphique': return [`${nombre(m.tf)} TF`, `${m.watts} W`];
    case 'processeur': return [`Puissance ×${nombre(m.bonus)}`, `${m.watts} W`];
    case 'memoire': return [`Puissance ×${String(m.bonus).replace('.', ',')}`];
    case 'carteMere': return [m.bonus > 1 ? `Puissance ×${String(m.bonus).replace('.', ',')}` : 'Pour tout PC'];
    case 'ventirad':
    case 'ventilateurs': return [`Évacue ${m.froid} W de chaleur`];
    case 'alimentation': return [`${entier(m.watts)} W disponibles`];
    case 'boitier': return [m.gpu > 1 ? `${m.gpu} cartes graphiques` : '1 carte graphique', `Évacue ${m.froid} W`];
    case 'tour': return [`${entier(m.watts)} W disponibles`, `${CONFIG.palettesParTour} palettes`];
    case 'palette': return [`${m.gpu} cartes`, `Puissance ×${String(m.bonus).replace('.', ',')}`];
    default: return [];
  }
}

export function creerPortable(partie, { lieu, surFermer, surPartir }) {
  const racine = $('portable');
  const corps = $('portable-corps');
  const titre = $('portable-titre');
  let appli = 'accueil';
  let precedente = null;
  let categorie = 'packs';
  // Partie data center de la boutique
  let rayon = 'pc';
  let categorieTour = 'packsTour';
  let quantite = 4;
  let destination = null;
  let vivant = [];

  $('portable-retour').append(icone('retour'));
  $('portable-fermer').append(icone('fermer'));
  $('portable-retour').addEventListener('click', () => ouvrir('accueil'));
  $('portable-fermer').addEventListener('click', () => surFermer());

  /** Éléments à tenir à jour chaque image : [élément, fonction]. */
  const suivre = (element, fonction) => {
    vivant.push([element, fonction]);
    texte(element, fonction());
    return element;
  };

  /** Une page d'application : tout le contenu tient dans une colonne centrée. */
  const page = (style, ...contenu) => creer('div', { classe: `fenetre ${style}` }, creer('div', { classe: 'contenu-page' }, ...contenu));

  function bouton(libelle, prix, action, attributs = {}) {
    const b = creer('button', { type: 'button', classe: 'achat', clic: action, ...attributs }, creer('b', { texte: libelle }), prix === null ? null : creer('span', { texte: euros(prix) }));
    if (prix !== null) vivant.push([b, null, () => { b.classList.toggle('trop-cher', partie.etat.argent < prix); }]);
    return b;
  }

  function accueil() {
    const grille = creer('div', { classe: 'applis' });
    for (const [id, nom] of APPLIS) {
      const image = creer('img', { src: `assets/vignettes/appli-${id}.webp`, alt: '', width: 256, height: 256 });
      const b = creer('button', { type: 'button', classe: `appli appli-${id}`, clic: () => ouvrir(id) }, creer('span', { classe: 'appli-image' }, image), creer('span', { texte: nom }));
      if (id === 'mail') {
        const pastille = creer('i', { classe: 'pastille' });
        suivre(pastille, () => String(partie.etat.contrats.offres.length || ''));
        b.firstElementChild.append(pastille);
      }
      grille.append(b);
    }
    corps.replaceChildren(grille);
  }

  /* Navigateur : la boutique de pièces */

  const hangars = () => Object.keys(CONFIG.lieux).filter((id) => id !== 'appart' && partie.etat.lieux[id].achete);

  function onglets(liste, actif, choisir) {
    const nav = creer('nav', { classe: 'onglets rayons', 'aria-label': 'Rayons' });
    for (const [id, nom] of liste) nav.append(creer('button', { type: 'button', classe: id === actif ? 'actif' : '', clic: () => { choisir(id); ouvrir('navigateur'); }, texte: nom }));
    return nav;
  }

  function boutique() {
    const bascule = creer('div', { classe: 'onglets' });
    for (const [id, nom] of [['pc', 'PC'], ['tour', 'Data center']]) bascule.append(creer('button', { type: 'button', classe: id === rayon ? 'actif' : '', 'data-rayon': id, clic: () => { rayon = id; ouvrir('navigateur'); }, texte: nom }));
    const boite = page('boutique', creer('header', { classe: 'magasin' }, creer('strong', { texte: 'composants.shop' }), bascule));
    const contenu = boite.firstElementChild;
    if (rayon === 'pc') {
      contenu.append(onglets(CATEGORIES, categorie, (id) => { categorie = id; }), categorie === 'packs' ? packs() : produits(categorie));
    } else if (!hangars().length) {
      contenu.append(creer('div', { classe: 'verrou' }, creer('strong', { texte: 'Il te faut un hangar' }),
        creer('p', { texte: `Les tours ne rentrent pas dans un appartement. Le petit hangar est juste à côté de chez toi : ${euros(CONFIG.lieux.petitHangar.prix)}, dans « Déménager ».` })));
    } else {
      dataCenter(contenu);
    }
    corps.replaceChildren(boite);
    const rangee = boite.querySelector('.rayons');
    const actif = rangee?.querySelector('.actif');
    if (actif) rangee.scrollLeft = actif.offsetLeft - (rangee.clientWidth - actif.offsetWidth) / 2;
  }

  /** Tours, palettes et cartes, livrées dans un hangar. */
  function dataCenter(contenu) {
    const possibles = hangars();
    const ici = lieu();
    if (ici !== 'appart') destination = ici;
    else if (!possibles.includes(destination)) destination = possibles.at(-1);
    contenu.append(onglets(CATEGORIES_TOUR, categorieTour, (id) => { categorieTour = id; }));
    const choix = creer('div', { classe: 'livrer' });
    if (possibles.length > 1 && ici === 'appart') {
      choix.append(creer('span', { texte: 'Livrer à' }));
      for (const id of possibles) choix.append(creer('button', { type: 'button', classe: id === destination ? 'actif' : '', clic: () => { destination = id; ouvrir('navigateur'); }, texte: CONFIG.lieux[id].nom }));
    } else {
      choix.append(creer('span', { texte: `Livré ici : ${CONFIG.lieux[destination].nom}` }));
    }
    const parLot = categorieTour === 'palette' || categorieTour === 'carteGraphique';
    if (parLot) {
      choix.append(creer('span', { classe: 'espace', texte: 'Quantité' }));
      for (const n of CONFIG.quantites) choix.append(creer('button', { type: 'button', classe: n === quantite ? 'actif' : '', 'data-quantite': n, clic: () => { quantite = n; ouvrir('navigateur'); }, texte: `×${n}` }));
    }
    contenu.append(choix);
    if (categorieTour === 'packsTour') contenu.append(toursCompletes());
    else contenu.append(produits(categorieTour, { vers: destination, qte: parLot ? quantite : 1, pro: true }));
  }

  function toursCompletes() {
    const liste = creer('ul', { classe: 'packs' });
    const libres = partie.etat.lieux[destination].emplacements.some((e) => e.ouvert && !e.machine);
    for (const pack of CONFIG.packsTour) {
      const prix = partie.prixTour(pack);
      const tf = CONFIG.palettesParTour * CONFIG.pieces.palette.modeles[pack.palette].gpu * CONFIG.pieces.carteGraphique.modeles[pack.carte].tf * CONFIG.pieces.palette.modeles[pack.palette].bonus;
      const contenu = partie.articlesTour(pack).map((a) => nomPiece(a.type, a.niveau) + (a.qte > 1 ? ` ×${a.qte}` : '')).join(', ');
      liste.append(creer(
        'li', { classe: 'pack' },
        vignette(`packtour-${pack.id}`, ''),
        creer('div', { classe: 'pack-texte' }, creer('h3', { texte: pack.nom }), creer('p', { texte: `${nombre(tf)} TF. ${pack.texte}` }), creer('p', { classe: 'contenu', texte: contenu })),
        creer('div', { classe: 'pack-achats' },
          bouton('En pièces', prix, () => { if (partie.commanderTour(destination, pack)) surFermer(); }, { classe: 'achat plein', 'data-tour': pack.id }),
          libres
            ? bouton('Installée', Math.round(prix * (1 + CONFIG.installation)), () => { if (partie.installerTour(destination, pack)) surFermer(); }, { 'data-installer': pack.id })
            : creer('p', { classe: 'contenu', texte: 'Installation : aucun emplacement libre' })),
      ));
    }
    return liste;
  }

  function packs() {
    const liste = creer('ul', { classe: 'packs' });
    for (const pack of CONFIG.packs) {
      const prix = partie.prixPack(pack);
      const monte = Math.round(prix * (1 + CONFIG.montageInclus));
      const contenu = CONFIG.montage.map((type) => nomPiece(type, pack.pieces[type]).replace('Carte mère ', '').replace('Processeur ', '')).join(', ');
      liste.append(creer(
        'li', { classe: 'pack' },
        vignette(`pack-${pack.id}`, ''),
        creer('div', { classe: 'pack-texte' }, creer('h3', { texte: pack.nom }), creer('p', { texte: pack.texte }), creer('p', { classe: 'contenu', texte: contenu })),
        creer('div', { classe: 'pack-achats' },
          bouton('En pièces', prix, () => { if (partie.commanderPack('appart', pack, false)) surFermer(); }, { classe: 'achat plein', 'data-pack': pack.id }),
          bouton('Déjà monté', monte, () => { if (partie.commanderPack('appart', pack, true)) surFermer(); })),
      ));
    }
    return liste;
  }

  function produits(type, { vers = 'appart', qte = 1, pro = false } = {}) {
    const liste = creer('ul', { classe: 'produits' });
    CONFIG.pieces[type].modeles.forEach((m, niveau) => {
      if (m.pro && !pro) return;
      const prix = m.prix * qte;
      const acheter = creer('button', { type: 'button', classe: 'achat', 'data-produit': `${type}-${niveau}`, texte: 'Acheter', clic: () => { if (partie.commander(vers, [{ type, niveau, qte }], prix)) surFermer(); } });
      vivant.push([acheter, null, () => { acheter.classList.toggle('trop-cher', partie.etat.argent < prix); }]);
      liste.append(creer(
        'li', { classe: 'produit' },
        vignette(`${type}-${niveau}`, ''),
        creer('h3', { texte: qte > 1 ? `${m.nom} ×${qte}` : m.nom }),
        creer('p', { texte: arguments_(type, m).join(', ') }),
        creer('div', { classe: 'produit-pied' }, creer('strong', { texte: euros(prix) }), acheter),
      ));
    });
    return liste;
  }

  /* Mail : les contrats */

  function mail() {
    const { offres, actifs } = partie.etat.contrats;
    const boite = page('courrier');
    const zone = boite.firstElementChild;
    if (actifs.length) {
      zone.append(creer('h3', { texte: 'Contrats en cours' }));
      const liste = creer('ul', { classe: 'encours' });
      for (const c of actifs) {
        const barre = creer('i');
        const reste = creer('span');
        suivre(reste, () => `encore ${nombre(Math.max(0, c.reste))} h`);
        vivant.push([barre, null, () => { barre.style.width = `${((1 - c.reste / c.heures) * 100).toFixed(1)}%`; }]);
        liste.append(creer('li', {}, creer('b', { texte: client(c.client)[0] }), creer('span', { texte: `${c.part} % de ta puissance` }), reste, creer('strong', { texte: `+${euros(c.paie)}` }), creer('div', { classe: 'barre' }, barre)));
      }
      zone.append(liste);
    }
    zone.append(creer('h3', { texte: offres.length ? 'Nouvelles propositions' : 'Boîte de réception' }));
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
      zone.append(creer(
        'article', { classe: 'lettre' },
        creer('p', { classe: 'de' }, creer('b', { texte: nom }), reste),
        creer('div', {}, creer('h4', { texte: sujet }), creer('p', { texte: message }),
          creer('p', { classe: 'demande' }, creer('b', { texte: `${o.part} %` }), ' de ta puissance pendant ', creer('b', { texte: `${o.heures} h` }))),
        creer('div', { classe: 'reponse' },
          creer('button', { type: 'button', classe: 'lien', texte: 'Refuser', clic: () => { partie.refuserContrat(o.id); ouvrir('mail'); } }),
          creer('button', { type: 'button', classe: 'achat plein', 'data-contrat': o.id, clic: () => { if (partie.accepterContrat(o.id)) ouvrir('mail'); } }, creer('b', { texte: 'Accepter' }), creer('span', { texte: `+${euros(o.paie)}` }))),
      ));
    }
    corps.replaceChildren(boite);
  }

  /* Mon IA : revenus, version, machines */

  function monIA() {
    const suivante = partie.versionSuivante();
    const boite = page('ia');
    const zone = boite.firstElementChild;
    const chiffre = (nom, valeur) => creer('div', {}, creer('dt', { texte: nom }), suivre(creer('dd'), valeur));
    zone.append(creer('dl', { classe: 'releve' },
      chiffre('Ton IA gagne', () => `${nombre(partie.revenu())} €/s`),
      chiffre('Puissance', () => `${nombre(partie.puissance())} TF`),
      chiffre('Louée aux contrats', () => `${partie.partReservee()} %`)));

    const version = CONFIG.ia.versions[partie.etat.ia.version];
    const bloc = creer('section', { classe: 'version' }, creer('strong', { texte: `Ton IA est en ${version.nom}, gains ×${String(version.bonus).replace('.', ',')}` }));
    if (!suivante) {
      bloc.append(creer('p', { texte: 'Ton IA est au sommet. Elle commence à te donner des conseils.' }));
    } else if (partie.etat.ia.travail === null) {
      bloc.append(creer('p', { texte: `La version ${suivante.nom} gagne ×${String(suivante.bonus).replace('.', ',')}. Plus tu as de puissance, plus l’entraînement est rapide.` }),
        bouton(`Entraîner la ${suivante.nom}`, suivante.prix, () => { if (partie.entrainerIA()) ouvrir('ia'); }, { classe: 'achat plein', 'data-entrainer': '' }));
    } else {
      const barre = creer('i');
      vivant.push([barre, null, () => { barre.style.width = `${(Math.min(1, partie.etat.ia.travail / suivante.travail) * 100).toFixed(1)}%`; }]);
      const reste = creer('p');
      suivre(reste, () => {
        const v = partie.puissance();
        return v > 0 ? `Entraînement de la ${suivante.nom} : encore ${Math.ceil(Math.max(0, suivante.travail - partie.etat.ia.travail) / v)} s` : 'Entraînement en pause : aucune machine allumée.';
      });
      bloc.append(reste, creer('div', { classe: 'barre' }, barre));
    }
    zone.append(bloc, creer('h3', { texte: 'Tes machines' }));

    const liste = creer('ul', { classe: 'machines' });
    for (const id of hangars()) {
      const { emplacements } = partie.etat.lieux[id];
      const pleins = emplacements.filter((e) => e.machine);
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

  /* Déménager : les lieux qu'on a, ceux qu'on peut acheter */

  function lieux() {
    const boite = page('lieux', creer('p', { classe: 'conseil', texte: 'Tes machines restent où elles sont et continuent de gagner de l’argent. Dans le nouveau local tu repars à vide : commande ce qu’il te faut sur place.' }));
    const liste = creer('ul');
    for (const [id, { nom, prix, emplacements, electricite, machine }] of Object.entries(CONFIG.lieux)) {
      const { achete } = partie.etat.lieux[id];
      const allumees = partie.machines(id).filter((m) => m.marche).length;
      const quoi = machine === 'pc' ? 'PC' : allumees > 1 || !achete ? 'tours' : 'tour';
      const max = electricite.at(-1).watts;
      const etat = achete
        ? (allumees ? `${allumees} ${quoi} en marche, ${nombre(partie.puissance(id))} TF` : 'Aucune machine en marche')
        : `Jusqu’à ${emplacements.length} ${quoi}, ${entier(max)} W`;
      const partir = () => { if (partie.etat.lieux[id].achete || partie.acheterLieu(id)) surPartir(id); };
      liste.append(creer(
        'li', { classe: 'lieu' },
        vignette(`lieu-${id}`, ''),
        creer('div', {}, creer('h3', { texte: nom }), creer('p', { texte: etat })),
        id === lieu() ? creer('span', { classe: 'ici', texte: 'Tu es ici' })
          : bouton(achete ? 'Y aller' : 'Déménager', achete ? null : prix, partir, achete ? { 'data-aller': id } : { classe: 'achat plein', 'data-demenager': id }),
      ));
    }
    boite.firstElementChild.append(liste);
    corps.replaceChildren(boite);
  }

  const ECRANS = { accueil: [accueil, 'Bureau'], navigateur: [boutique, 'Navigateur'], mail: [mail, 'Mail'], ia: [monIA, 'Mon IA'], lieux: [lieux, 'Déménager'] };

  function ouvrir(nom) {
    if (nom !== appli) precedente = appli;
    const defile = nom === appli ? corps.firstElementChild?.scrollTop ?? 0 : 0;
    appli = nom;
    vivant = [];
    racine.dataset.appli = nom;
    texte(titre, ECRANS[nom][1]);
    cache($('portable-retour'), nom === 'accueil');
    ECRANS[nom][0]();
    if (defile && corps.firstElementChild) corps.firstElementChild.scrollTop = defile;
  }

  for (const [signal, ecran] of [['mail', 'mail'], ['contrat-fini', 'mail'], ['ia-amelioree', 'ia'], ['machine', 'ia']]) {
    partie.sur(signal, () => { if (!racine.hidden && appli === ecran) ouvrir(ecran); });
  }

  return {
    ouvrir(nom = 'accueil') {
      racine.hidden = false;
      // Sur la borne d'un hangar, la boutique s'ouvre au bon rayon.
      rayon = lieu() === 'appart' ? 'pc' : 'tour';
      precedente = null;
      appli = 'accueil';
      ouvrir(nom);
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
      return [appli, rayon, categorie, categorieTour].join('/');
    },
    /** Premier bouton à proposer sur cette page, à la manette. */
    depart: () => corps.querySelector(appli === 'accueil' ? `.appli-${precedente ?? 'navigateur'}` : '.achat') ?? corps.querySelector('.lien, .onglets .actif') ?? $('portable-retour'),
    /** Un cran en arrière : l'application, puis le laptop. */
    reculer() {
      if (appli === 'accueil') surFermer();
      else ouvrir('accueil');
    },
    rendre() {
      if (racine.hidden) return;
      texte($('portable-argent'), euros(partie.etat.argent));
      texte($('portable-heure'), heureTexte(partie.etat.heure));
      for (const [element, lire, agir] of vivant) {
        if (lire) texte(element, lire());
        agir?.();
      }
    },
  };
}
