import { CONFIG } from '../config.js';
import { BRANCHES } from '../logique/cerveau.js';
import { BRANCHES as TEXTES, DEFIS, REVENTE, RUBRIQUES } from '../textes-mecaniques.js';
import { classe, creer, euros, nombre } from './dom.js';
import { icone } from './icones.js';

/** Trois onglets de « Mon IA » : le cerveau, où l'on range ses neurones, les défis, et les étoiles, contre lesquelles on revend tout. */

const { branches, cout } = CONFIG.cerveau;
const neurones = (n) => (n > 1 ? `${n} neurones` : `${n} neurone`);

export function creerPageProgres(partie, { page, suivre, veiller, ouvrir, surRevendre }) {
  const { cerveau, defis, etoiles } = partie;

  /** Une branche : un fil et ses cinq nœuds, pleins quand le niveau est pris. */
  function branche(id) {
    const [nom, texte, ecrire] = TEXTES[id];
    const niveau = cerveau.niveau(id);
    const prix = cerveau.prix(id);
    const { effets } = branches[id];
    const fil = creer('div', { classe: 'fil', role: 'img', 'aria-label': `Niveau ${niveau} sur ${cout.length}` }, ...cout.map((_, i) => creer('i', { classe: i < niveau ? 'pris' : '' })));
    const effet = niveau ? ecrire(effets[niveau - 1]) : 'Rien pour l’instant';
    const placer = prix === null ? creer('span', { classe: 'plein-niveau', texte: 'Au maximum' })
      : creer('button', { type: 'button', classe: 'achat', 'data-branche': id, clic: () => { if (cerveau.placer(id)) ouvrir('ia'); } }, creer('b', { texte: ecrire(effets[niveau]) }), creer('span', { texte: neurones(prix) }));
    if (prix !== null) veiller(placer, () => classe(placer, 'trop-cher', partie.etat.neurones < prix));
    return creer('li', { classe: 'branche' },
      creer('div', {}, creer('h4', { texte: nom }), creer('p', { texte }), fil, creer('p', { classe: 'effet', texte: effet })), placer);
  }

  function pageCerveau() {
    const n = partie.etat.neurones;
    return page('cerveau',
      creer('div', { classe: 'reserve' }, creer('strong', { texte: n ? neurones(n) : 'Aucun neurone à placer' }),
        creer('p', { texte: 'Tu en gagnes à chaque version de ton IA et avec certains défis. Choisis bien : ce qui est placé reste placé.' })),
      creer('ul', { classe: 'branches' }, ...BRANCHES.map(branche)));
  }

  const prime = (euro, n) => [euro && `+${euros(euro)}`, n && neurones(n)].filter(Boolean).join(' et ');

  function defi(id) {
    const [titre, texte] = DEFIS[id];
    const { but, reussi, euros: montant, neurones: n } = defis.lire(id);
    const barre = creer('i');
    if (!reussi) veiller(barre, () => { barre.style.width = `${((defis.lire(id).fait / but) * 100).toFixed(1)}%`; });
    return creer('li', { classe: reussi ? 'defi reussi' : 'defi' },
      creer('b', { texte: titre }),
      reussi ? creer('span', { classe: 'fait', texte: 'Réussi' }) : creer('strong', { texte: prime(montant, n) }),
      creer('span', { texte }),
      reussi || but === 1 ? null : suivre(creer('span', { classe: 'compte' }), () => `${nombre(Math.floor(defis.lire(id).fait))} sur ${nombre(but)}`),
      reussi || but === 1 ? null : creer('div', { classe: 'barre' }, barre));
  }

  function pageDefis() {
    const faits = partie.etat.defis;
    // Ceux qu'on touche du doigt, d'abord.
    const proches = RUBRIQUES.flatMap(([, ids]) => ids).filter((id) => !faits.includes(id)).map((id) => [id, defis.lire(id).fait / defis.lire(id).but]).filter(([, part]) => part > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => id);
    const liste = (ids) => creer('ul', { classe: 'defis' }, ...ids.map(defi));
    return page('page-defis',
      creer('div', { classe: 'reserve' }, creer('strong', { texte: `${faits.length} défis réussis sur ${Object.keys(DEFIS).length}` }), creer('p', { texte: 'La récompense tombe toute seule, dès que c’est fait.' })),
      ...(proches.length ? [creer('h3', { texte: 'Presque !' }), liste(proches)] : []),
      ...RUBRIQUES.flatMap(([nom, ids]) => {
        const reste = ids.filter((id) => !proches.includes(id)).sort((a, b) => faits.includes(a) - faits.includes(b));
        return reste.length ? [creer('h3', { texte: nom }), liste(reste)] : [];
      }));
  }

  /** Le gros bouton demande deux fois : on ne revend pas son empire par erreur. */
  function revendre() {
    const gain = nombre(CONFIG.etoiles.gains[etoiles.nombre]);
    const dit = creer('b');
    const suite = creer('span');
    const b = creer('button', { type: 'button', classe: 'achat plein', 'data-revendre': '' }, dit, suite);
    const ecrire = (sur) => {
      dit.textContent = sur ? 'Sûr ? Tout part, sauf ce que tu gardes' : 'Tout revendre';
      suite.textContent = sur ? 'Oui' : `gains ×${gain}`;
      b.dataset.revendre = sur ? 'sur' : '';
    };
    b.addEventListener('click', () => {
      if (!etoiles.prete()) return;
      if (b.dataset.revendre) surRevendre();
      else ecrire(true);
    });
    ecrire(false);
    veiller(b, () => classe(b, 'trop-cher', !etoiles.prete()));
    return b;
  }

  function pageEtoiles() {
    const { gains } = CONFIG.etoiles;
    const n = etoiles.nombre;
    const seuil = etoiles.seuil();
    const ciel = creer('div', { classe: 'ciel', role: 'img', 'aria-label': `${n} étoile${n > 1 ? 's' : ''} sur ${gains.length}` }, ...gains.map((_, i) => {
      const e = icone('etoile', 28);
      e.classList.toggle('prise', i < n);
      return e;
    }));
    const tete = creer('div', { classe: 'reserve' }, ciel, creer('strong', { texte: n ? `Tous tes gains ×${nombre(etoiles.gain())}` : 'Revends tout, repars plus fort' }),
      creer('p', { texte: seuil === null ? 'Tu as toutes les étoiles. Il n’y a plus rien au-dessus de toi.' : 'Un géant de la tech est prêt à racheter toute ton entreprise. Tu repars de l’appartement, et tout ce que tu gagnes est multiplié, pour toujours.' }));
    if (seuil === null) return page('page-etoiles', tete);
    const barre = creer('i');
    veiller(barre, () => { barre.style.width = `${Math.min(100, (etoiles.gagne() / seuil) * 100).toFixed(1)}%`; });
    const liste = (titre, lignes) => creer('div', {}, creer('h4', { texte: titre }), creer('ul', {}, ...lignes.map((t) => creer('li', { texte: t }))));
    return page('page-etoiles', tete,
      creer('div', { classe: 'jauge' }, creer('span', { texte: n ? 'Gagné depuis ta dernière étoile' : 'Gagné depuis le début' }), suivre(creer('b'), () => `${euros(Math.min(seuil, etoiles.gagne()))} sur ${euros(seuil)}`), creer('div', { classe: 'barre' }, barre)),
      creer('div', { classe: 'echange' }, liste('Tu laisses', REVENTE.laisse), liste('Tu gardes', REVENTE.garde)),
      creer('p', { texte: `Tu repars avec ${euros(etoiles.pactole())}, de quoi aller vite.` }),
      revendre());
  }

  return { cerveau: pageCerveau, defis: pageDefis, etoiles: pageEtoiles };
}
