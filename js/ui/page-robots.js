import { CONFIG } from '../config.js';
import { ROLES } from '../logique/etat.js';
import { activite, auLieu, bilan, BONUS, delai, GARDER, nomAchat, nomRobot, TACHES } from '../textes-robots.js';
import { cache, classe, creer, euros, nombre, typo } from './dom.js';

/**
 * La page « Robots » du laptop : en acheter un, et régler chacun. On touche un robot pour lui choisir une tâche et un lieu.
 * outils : ce que le laptop prête à ses pages. ici() : le lieu où l'on se trouve. chezSoi() : les lieux achetés.
 */

const { prix, noms } = CONFIG.robots;
const ids = Object.keys(noms);

export function creerPageRobots(partie, { page, bouton, suivre, veiller, livrer, ouvrir, ici, chezSoi }) {
  const { robots } = partie;
  // Où livrer le prochain : sans choix, là où l'on se trouve. Et le robot dont on voit les réglages.
  let vers = null;
  let ouvert = null;
  // Beaucoup de lieux : on n'en montre que les utiles, et tous quand on le demande.
  let tous = false;

  /** Un bouton par choix, celui qui est pris est souligné. */
  const choisir = (nom, choix, pris, faire) => creer('div', { classe: 'livrer' }, creer('span', { texte: nom }), ...choix.map(([valeur, texte]) => creer('button', {
    type: 'button', classe: valeur === pris ? 'actif' : '', 'aria-pressed': valeur === pris, 'data-choix': valeur ?? 'partout', texte, clic: () => { faire(valeur); ouvrir('robots'); },
  })));

  const interrupteur = (allume, attributs, clic) => creer('button', { type: 'button', role: 'switch', 'aria-checked': allume, ...attributs, clic: () => { clic(); ouvrir('robots'); } }, creer('i'));

  /** Le premier se présente en grand ; ensuite, une ligne suffit : la place est pour ceux qu'on a. */
  function achat(prochain) {
    const n = ids.indexOf(prochain);
    const acheter = bouton('Acheter un robot', null, () => partie.acheterRobot(vers ?? ici()), { classe: 'achat plein', 'data-robot': '' });
    veiller(acheter, () => classe(acheter, 'trop-cher', partie.etat.argent < prix));
    return creer('section', { classe: n ? 'robot-achat encore' : 'robot-achat' },
      n ? null : creer('img', { src: 'assets/vignettes/robot.webp', alt: '', width: 320, height: 240, decoding: 'async' }),
      creer('div', {},
        creer('strong', { texte: `${euros(prix)}, une seule fois` }),
        creer('p', { texte: `Jamais de salaire. ${n ? `Tu en as ${n} sur ${ids.length}.` : 'Il va chercher tes colis, monte tes PC et tes tours, prend les contrats à ta place et entretient tes machines.'}` })),
      acheter);
  }

  function reglages({ id, role, poste }) {
    const entretien = role === 'maintenance';
    const lieux = chezSoi();
    const visibles = lieux.length > 4 && !tous ? lieux.filter((l) => l === poste || l === ici()) : lieux;
    const nom = (l) => {
      const autre = entretien && robots.mainteneur(l) !== id ? robots.mainteneur(l) : null;
      return (lieux.length > 3 ? CONFIG.lieux[l].court : CONFIG.lieux[l].nom) + (autre ? ` (${nomRobot(autre)})` : '');
    };
    const ou = lieux.length > 1 ? choisir('Lieu', [...(entretien ? [] : [[null, 'Partout']]), ...visibles.map((l) => [l, nom(l)])], poste, (l) => { tous = false; robots.regler(id, { poste: l }); }) : null;
    if (visibles.length < lieux.length) ou.append(creer('button', { type: 'button', 'data-lieux': '', texte: 'Ailleurs', clic: () => { tous = true; ouvrir('robots'); } }));
    return creer('div', { classe: 'robot-reglages' },
      choisir('Tâche', ROLES.map((r) => [r, TACHES[r].nom]), role, (r) => robots.regler(id, { role: r })),
      creer('p', { texte: typo(TACHES[role].texte) }), ou);
  }

  const portrait = (id) => creer('img', { src: `assets/vignettes/robot-${id}.webp`, alt: '', width: 240, height: 240, decoding: 'async' });

  function ligne(id) {
    const robot = robots.robot(id);
    if (!robot) {
      const attente = () => {
        const { lieu, reste } = robots.caisse(id) ?? {};
        return reste === undefined ? 'Dans sa caisse. Ouvre-la, il se met au travail' : `Arrive ${auLieu(lieu)} dans ${Math.max(1, Math.ceil(reste))} s`;
      };
      return creer('li', { classe: 'robot' }, portrait(id), creer('div', { classe: 'robot-nom' }, creer('b', { texte: nomRobot(id) }), suivre(creer('span'), attente)));
    }
    const deplie = ouvert === id;
    const consigne = `${TACHES[robot.role].nom}, ${robot.poste ? CONFIG.lieux[robot.poste].nom.toLowerCase() : 'partout'}`;
    const enPlace = () => (robot.role === 'maintenance' && robots.entretenu(robot.poste) ? BONUS : '');
    return creer('li', { classe: robot.actif ? 'robot' : 'robot eteint' }, portrait(id),
      creer('button', { type: 'button', classe: 'robot-nom', 'aria-expanded': deplie, 'data-regler': id, clic: () => { ouvert = deplie ? null : id; tous = false; ouvrir('robots'); } },
        creer('b', {}, nomRobot(id), suivre(creer('span', { classe: 'robot-bonus' }), enPlace)),
        suivre(creer('span', { classe: 'activite' }), () => activite(partie, id)),
        creer('span', { classe: 'consigne', texte: consigne })),
      interrupteur(robot.actif, { classe: 'robot-marche', 'data-basculer': id, 'aria-label': `${nomRobot(id)}, ${robot.actif ? 'allumé' : 'éteint'}` }, () => robots.basculer(id)),
      deplie ? reglages(robot) : null,
      deplie && bilan(robot) ? creer('p', { classe: 'robot-bilan', texte: bilan(robot) }) : null);
  }

  /** Ce que la maintenance rapporte en tout, et le bouton pour tout le monde. */
  function ensemble() {
    const allumes = robots.liste.some((r) => r.actif);
    const gains = () => typo(robots.gain() > 1 ? `Maintenance : +${nombre((robots.gain() - 1) * 100)} % de gains` : `Maintenance : ${BONUS} par lieu`);
    return creer('div', { classe: 'robot-tous' }, suivre(creer('p'), gains),
      creer('button', { type: 'button', classe: 'lien', 'data-tous': '', texte: allumes ? 'Tout éteindre' : 'Tout allumer', clic: () => { for (const r of robots.liste) robots.basculer(r.id, !allumes); ouvrir('robots'); } }));
  }

  /** Ceux qui agrandissent l'affaire : leur prochain achat, ce qu'ils laissent au joueur, et leurs trois derniers achats. */
  function projets() {
    const prochain = () => {
      if (robots.plan) return typo(`Prochain achat : ${nomAchat(robots.plan)}`);
      return robots.liste.some((r) => r.chantier !== null) ? 'Ils finissent de monter ce qui est arrivé.' : 'Tout est plein : plus rien à acheter pour l’instant.';
    };
    const quand = suivre(creer('span', { classe: 'quand' }), () => (robots.plan ? `${euros(robots.plan.cout)}, ${delai(partie)}` : ''));
    const cote = suivre(creer('p'), () => (partie.etat.equipe.garder ? `${euros(partie.etat.equipe.cote)} de côté pour toi. Ils n’y touchent pas.` : 'Ils dépensent tout ce qui rentre.'));
    const derniers = [0, 1, 2].map((i) => {
      const achat = () => partie.etat.equipe.achats[i];
      const li = creer('li', {}, suivre(creer('span'), () => (achat() ? nomAchat(achat()) : '')), suivre(creer('span'), () => (achat() ? euros(achat().cout) : '')));
      veiller(li, () => cache(li, !achat()));
      return li;
    });
    const titre = creer('h3', { texte: 'Derniers achats' });
    veiller(titre, () => cache(titre, !partie.etat.equipe.achats.length));
    return creer('section', { classe: 'robot-projets' },
      creer('p', { classe: 'prochain' }, suivre(creer('b'), prochain), quand),
      choisir('Garder de côté', CONFIG.robots.garder.map((part, i) => [part, GARDER[i]]), partie.etat.equipe.garder, (part) => robots.garder(part)), cote,
      titre, creer('ul', {}, ...derniers));
  }

  /** neuve : la page vient de s'ouvrir. */
  return (neuve) => {
    partie.etat.equipe.vu = true;
    const connus = () => ids.filter((id) => robots.robot(id) || robots.caisse(id));
    // Un seul robot : ses réglages sont déjà dépliés.
    if (neuve) ouvert = robots.liste.length === 1 ? robots.liste[0].id : null;
    const prochain = robots.prochain();
    const boite = page('robots', prochain ? achat(prochain) : null,
      prochain && chezSoi().length > 1 ? livrer(chezSoi(), vers ?? ici(), (id) => { vers = id; ouvrir('robots'); }) : null,
      robots.liste.length ? ensemble() : null,
      creer('ul', {}, ...connus().map(ligne)),
      robots.equipe().length ? projets() : null);
    // Une caisse s'ouvre ou un robot est commandé pendant qu'on regarde : la liste change.
    const etat = () => `${robots.liste.length}/${connus().length}`;
    const avant = etat();
    veiller(boite, () => { if (etat() !== avant) ouvrir('robots', true); });
    return boite;
  };
}
