import { CONFIG } from '../config.js';
import { allure, complete, nomPiece, piecesDe, puissance, temperature, watts } from '../logique/machines.js';
import { CATEGORIES, client } from '../textes.js';
import { $, cache, creer, entier, euros, heureTexte, nombre, texte } from './dom.js';
import { icone } from './icones.js';

/** Le laptop : un accueil très simple, puis Navigateur, Mail et Mon IA. */

const APPLIS = [
  ['navigateur', 'Navigateur', 'navigateur'],
  ['mail', 'Mail', 'mail'],
  ['ia', 'Mon IA', 'ia'],
];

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
    default: return [];
  }
}

export function creerPortable(partie, { lieu, surFermer }) {
  const racine = $('portable');
  const corps = $('portable-corps');
  const titre = $('portable-titre');
  let appli = 'accueil';
  let categorie = 'packs';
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

  function bouton(libelle, prix, action, attributs = {}) {
    const b = creer('button', { type: 'button', classe: 'achat', clic: action, ...attributs }, creer('b', { texte: libelle }), prix === null ? null : creer('span', { texte: euros(prix) }));
    if (prix !== null) vivant.push([b, null, () => { b.classList.toggle('trop-cher', partie.etat.argent < prix); }]);
    return b;
  }

  function accueil() {
    const grille = creer('div', { classe: 'applis' });
    for (const [id, nom, image] of APPLIS) {
      const b = creer('button', { type: 'button', classe: `appli appli-${id}`, clic: () => ouvrir(id) }, creer('span', { classe: 'appli-image' }, icone(image, 46)), creer('span', { texte: nom }));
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

  function boutique() {
    const onglets = creer('nav', { classe: 'rayons', 'aria-label': 'Rayons' });
    for (const [id, nom] of CATEGORIES) {
      onglets.append(creer('button', { type: 'button', classe: id === categorie ? 'actif' : '', clic: () => { categorie = id; ouvrir('navigateur'); }, texte: nom }));
    }
    const adresse = creer('div', { classe: 'adresse' }, icone('navigateur', 16), creer('span', { texte: 'www.composants.shop' }));
    const page = creer('div', { classe: 'page' }, creer('header', { classe: 'magasin' }, creer('strong', { texte: 'composants.shop' }), creer('span', { texte: 'Livré à ta porte en quelques secondes' })), onglets);
    page.append(categorie === 'packs' ? packs() : produits(categorie));
    corps.replaceChildren(creer('div', { classe: 'fenetre navigateur' }, adresse, page));
    onglets.querySelector('.actif')?.scrollIntoView({ block: 'nearest', inline: 'center' });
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
          bouton('En pièces', prix, () => { if (partie.commanderPack(lieu(), pack, false)) surFermer(); }, { 'data-pack': pack.id }),
          bouton('Déjà monté', monte, () => { if (partie.commanderPack(lieu(), pack, true)) surFermer(); }, { classe: 'achat second' })),
      ));
    }
    return liste;
  }

  function produits(type) {
    const liste = creer('ul', { classe: 'produits' });
    CONFIG.pieces[type].modeles.forEach((m, niveau) => {
      if (m.pro) return;
      liste.append(creer(
        'li', { classe: 'produit' },
        vignette(`${type}-${niveau}`, ''),
        creer('h3', { texte: m.nom }),
        creer('p', { texte: arguments_(type, m).join(', ') }),
        bouton('Acheter', m.prix, () => { if (partie.commander(lieu(), [{ type, niveau, qte: 1 }], m.prix)) surFermer(); }, { 'data-produit': `${type}-${niveau}` }),
      ));
    });
    return liste;
  }

  /* Mail : les contrats */

  function mail() {
    const { offres, actifs } = partie.etat.contrats;
    const zone = creer('div', { classe: 'fenetre courrier' });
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
        creer('span', { classe: 'avatar', texte: nom[0], style: `--teinte:${(o.client * 47) % 360}` }),
        creer('div', {}, creer('h4', { texte: sujet }), creer('p', { classe: 'de' }, creer('b', { texte: nom }), reste), creer('p', { texte: message }),
          creer('p', { classe: 'demande' }, creer('b', { texte: `${o.part} %` }), ' de ta puissance pendant ', creer('b', { texte: `${o.heures} h` }))),
        creer('div', { classe: 'reponse' },
          creer('button', { type: 'button', classe: 'achat vert', 'data-contrat': o.id, clic: () => { if (partie.accepterContrat(o.id)) ouvrir('mail'); } }, creer('b', { texte: 'Accepter' }), creer('span', { texte: `+${euros(o.paie)}` })),
          creer('button', { type: 'button', classe: 'lien', texte: 'Refuser', clic: () => { partie.refuserContrat(o.id); ouvrir('mail'); } })),
      ));
    }
    corps.replaceChildren(zone);
  }

  /* Mon IA : revenus, version, machines */

  function monIA() {
    const suivante = partie.versionSuivante();
    const zone = creer('div', { classe: 'fenetre ia' });
    const chiffre = (nom, valeur) => creer('div', {}, creer('dt', { texte: nom }), suivre(creer('dd'), valeur));
    zone.append(creer('dl', { classe: 'chiffres' },
      chiffre('Ton IA gagne', () => `${nombre(partie.revenu())} €/s`),
      chiffre('Puissance', () => `${nombre(partie.puissance())} TF`),
      chiffre('Louée aux contrats', () => `${partie.partReservee()} %`)));

    const version = CONFIG.ia.versions[partie.etat.ia.version];
    const bloc = creer('section', { classe: 'version' }, creer('div', { classe: 'version-nom' }, creer('strong', { texte: `IA ${version.nom}` }), creer('span', { texte: `gains ×${String(version.bonus).replace('.', ',')}` })));
    if (!suivante) {
      bloc.append(creer('p', { texte: 'Ton IA est au sommet. Elle commence à te donner des conseils.' }));
    } else if (partie.etat.ia.travail === null) {
      bloc.append(creer('p', { texte: `La version ${suivante.nom} gagne ×${String(suivante.bonus).replace('.', ',')}. Plus tu as de puissance, plus l’entraînement est rapide.` }),
        bouton(`Entraîner la ${suivante.nom}`, suivante.prix, () => { if (partie.entrainerIA()) ouvrir('ia'); }, { 'data-entrainer': '' }));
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
    for (const [id, l] of Object.entries(partie.etat.lieux)) {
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
    corps.replaceChildren(zone);
  }

  const ECRANS = { accueil: [accueil, 'Bureau'], navigateur: [boutique, 'Navigateur'], mail: [mail, 'Mail'], ia: [monIA, 'Mon IA'] };

  function ouvrir(nom) {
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
      ouvrir(nom);
    },
    fermer() {
      racine.hidden = true;
      vivant = [];
    },
    get ouvert() {
      return !racine.hidden;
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
