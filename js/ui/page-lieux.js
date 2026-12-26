import { CONFIG } from '../config.js';
import { HANGARS, quartierDuLieu } from '../monde/plan.js';
import { creer, classe, entier, nombre } from './dom.js';

/**
 * La page « Lieux » du laptop : tous les endroits où installer des machines, rangés par quartier.
 * Le prochain à acheter est en grand, les autres tiennent sur une ligne.
 * outils : ce que le laptop prête à ses pages. partir(id) : on y va, un lieu ou un quartier.
 */

/** [titre, quartiers, une phrase, ce qu'on propose tant qu'on n'y a rien]. */
const GROUPES = [
  ['Centre-ville', ['centre']],
  ['Port', ['port'], 'Huit hangars au bord de l’eau, avec des grues et des goélands.', 'Aller voir'],
  ['Ailleurs', ['lune'], 'Des endroits où personne n’a jamais posé de tour.'],
];

export function creerPageLieux(partie, { page, bouton, veiller, ici, partir }) {
  const { lieux } = CONFIG;
  const ids = Object.keys(lieux);
  const aMoi = (id) => partie.etat.lieux[id].achete;

  /** Ce qu'on y a, ou ce qu'on pourrait y mettre. */
  function etat(id) {
    const { machine, emplacements, electricite } = lieux[id];
    const place = emplacements.length;
    if (!aMoi(id)) return `${place} ${machine === 'pc' ? 'PC' : 'tours'}, ${entier(electricite.at(-1).watts / 1000)}\u00a0kW`;
    const posees = partie.machines(id);
    const marche = posees.filter((m) => m.marche).length;
    const quoi = machine === 'pc' ? 'PC' : place > 1 && posees.length > 1 ? 'tours' : 'tour';
    if (!posees.length) return `Vide, ${place} emplacements`;
    return `${posees.length} ${quoi} sur ${place}, ${marche ? `${nombre(partie.puissance(id))} TF` : 'rien en marche'}`;
  }

  /** Aller voir un quartier sans rien y acheter. */
  const lien = (texte, quartier) => creer('button', { type: 'button', classe: 'lien', 'data-visiter': quartier, texte, clic: () => partir(quartier) });

  function ligne(id, enGrand) {
    const { nom, texte, prix } = lieux[id];
    const la = id === ici();
    const quartier = quartierDuLieu(id);
    // Acheté sur place, on y est déjà.
    const acheter = () => { if (aMoi(id) || partie.acheterLieu(id)) partir(id); };
    const visiter = !HANGARS[id]?.facade && !la && id !== 'appart';
    return creer(
      'li', { classe: enGrand ? 'lieu prochain' : 'lieu' },
      creer('img', { src: `assets/vignettes/lieu-${id}.webp`, alt: '', width: 480, height: 300, decoding: 'async', loading: 'lazy' }),
      creer('div', {}, creer('h4', { texte: nom }), aMoi(id) ? null : creer('p', { classe: 'presentation', texte }), creer('p', { texte: etat(id) })),
      creer('div', { classe: 'lieu-choix' },
        ...(aMoi(id) ? [la ? creer('span', { classe: 'ici', texte: 'Tu es ici' }) : bouton(id === 'appart' ? 'Rentrer' : 'Y aller', null, acheter, { 'data-aller': id })]
          : [bouton('Acheter', prix, acheter, { classe: 'achat plein', 'data-demenager': id }), visiter ? lien('Visiter', quartier) : null])),
    );
  }

  return function pageLieux() {
    const prochain = ids.filter((id) => !aMoi(id)).sort((a, b) => lieux[a].prix - lieux[b].prix)[0];
    const siens = ids.filter(aMoi);
    const sections = GROUPES.map(([titre, [quartier, ...autres], phrase, voir]) => {
      const liste = ids.filter((id) => [quartier, ...autres].includes(quartierDuLieu(id)));
      const visite = voir && !liste.some(aMoi) && quartierDuLieu(ici()) !== quartier;
      return creer('section', { classe: 'quartier', 'data-quartier': quartier },
        creer('header', {}, creer('h3', { texte: titre }), phrase ? creer('p', { texte: phrase }) : null,
          visite ? lien(voir, quartier) : null),
        creer('ul', {}, ...liste.map((id) => ligne(id, id === prochain))));
    });
    const boite = page('lieux');
    const sauts = creer('nav', { classe: 'onglets rayons', 'aria-label': 'Quartiers' });
    const aller = (section, doux) => boite.scrollTo({ top: section.offsetTop - sauts.offsetHeight, behavior: doux ? 'smooth' : 'instant' });
    sauts.append(...sections.map((s, i) => creer('button', { type: 'button', texte: GROUPES[i][0], clic: () => aller(s, true) })));
    // L'onglet souligné est celui du quartier qu'on a sous les yeux.
    veiller(sauts, () => {
      const y = boite.scrollTop + boite.clientHeight * 0.4;
      const fin = boite.scrollTop + boite.clientHeight > boite.scrollHeight - 4;
      const vu = fin ? sections.length - 1 : Math.max(0, sections.findLastIndex((s) => s.offsetTop <= y));
      [...sauts.children].forEach((b, i) => classe(b, 'actif', i === vu));
    });
    boite.firstElementChild.append(sauts,
      ...(siens.length > 1 ? [] : [creer('p', { classe: 'conseil', texte: 'Tes machines restent où elles sont et continuent de gagner de l’argent. Dans un nouveau local tu repars à vide : commande ce qu’il te faut sur place.' })]),
      ...sections);
    /** On ouvre la page là où l'on se trouve. */
    const montrer = () => { const s = sections[GROUPES.findIndex(([, q]) => q.includes(quartierDuLieu(ici())))]; if (s && s !== sections[0]) aller(s, false); };
    return { boite, montrer };
  };
}
