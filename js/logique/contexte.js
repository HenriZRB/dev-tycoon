import { complete, consomme, manquantes, plusFaible, prevoir, rang as force } from './machines.js';
import { ecart, estDans, etroit, seuil } from './trajets.js';

/**
 * Ce qu'un robot sait au moment de décider : ce qui se trouve dans un lieu, ce qu'il a le droit de toucher, et où va chaque chose.
 * Rien ici ne change la partie.
 */

/** Un gros carton : il le porte à bout de bras, il lui faut de la place. */
export const lourd = (articles) => articles.some((a) => a.type === 'tour' || a.type === 'palette');
/** Ce qui commence une machine : un boîtier, une tour, ou un PC entier. */
export const estBase = (a) => Boolean(a.pc) || a.type === 'boitier' || a.type === 'tour';
/** Le genre d'une chose, par terre ou dans des mains, pour savoir la place qu'elle prend. */
export function genreDe(o) {
  const articles = o.articles ?? o.colis;
  if (articles) return lourd(articles) ? 'lourd' : articles[0]?.robot ? 'caisse' : 'colis';
  return o.pc ? 'colis' : ['tour', 'palette', 'boitier'].includes(o.type) ? o.type : 'piece';
}
/** La place que prend une chose par terre : un rayon. */
const RAYONS = { colis: 0.36, lourd: 0.62, caisse: 0.36, tour: 0.72, palette: 0.6, boitier: 0.27, piece: 0.21 };
export const encombrement = (o) => RAYONS[genreDe(o)];

/** Tout ce qui attend d'être monté dans ce lieu : en route, en carton, par terre ou dans des mains. */
export function enAttente({ etat, robots: { joueur } }, lieu) {
  const mains = etat.robots.filter((r) => r.lieu === lieu).map((r) => r.main);
  if (!joueur || joueur.lieu === lieu) mains.push(etat.main);
  const colis = etat.colis.filter((c) => estDans(lieu, c) && (!c.nu || c.laisse));
  return [...etat.enRoute.filter((c) => c.lieu === lieu), ...colis, ...etat.pieces.filter((p) => estDans(lieu, p)), ...mains.filter(Boolean)]
    .flatMap((o) => o.articles ?? o.colis ?? [o]).filter((a) => a.type || a.pc);
}

/**
 * Ce qu'il faut savoir pour décider : ce robot, ce lieu, ce qui s'y trouve et ce qu'il a le droit de toucher.
 * chantier : l'emplacement auquel il travaille, seul ou avec d'autres. Ses équipiers y partagent tout, chacun prend une chose différente.
 */
export function contexte(robots, robot, lieu = robot.lieu, chantier = lieu === robot.lieu ? robot.chantier : null) {
  const { partie } = robots;
  const { pieces, colis, lieux } = partie.etat;
  const permis = robots.disponible(robot, lieu, chantier);
  const equipiers = chantier === null ? [] : robots.liste.filter((r) => r !== robot && r.lieu === lieu && r.chantier === chantier && robots.monteur(r));
  const objets = [...pieces, ...colis].filter((o) => estDans(lieu, o));
  // Quelqu'un est déjà sur le palier : on attend son tour.
  const atteint = (o) => !etroit(lieu, o) || permis('palier');
  const seul = (c) => !colis.some((o) => o.y > c.y && ecart(o, c) < 0.34);
  return {
    robots, partie, robot, lieu, permis, objets, chantier,
    destins: new Map(),
    // Les pièces sorties du carton de ce chantier. aide : un autre y travaille en ce moment même.
    kit: [robot, ...equipiers].flatMap((r) => (r === robot && robot.chantier !== chantier ? [] : robots.vie(r.id).kit)),
    aide: equipiers.some((r) => { const { tache } = robots.vie(r.id); return tache && !tache.loisir && tache.raison !== 'equipe'; }),
    vie: robots.vie(robot.id),
    ici: lieu === robot.lieu ? robots.vie(robot.id) : seuil(lieu),
    emplacements: lieux[lieu].emplacements,
    pieces: objets.filter((o) => o.type && permis(`p${o.id}`) && atteint(o)),
    // Un PC posé nu par terre est au joueur, sauf si c'est un robot qui l'a lâché.
    colis: objets.filter((o) => o.articles && (!o.nu || o.laisse) && permis(`c${o.id}`) && atteint(o) && seul(o)),
  };
}

/** Le plus proche d'une liste, ou undefined. */
export const proche = (c, liste) => liste.sort((a, b) => ecart(a, c.ici) - ecart(b, c.ici))[0];

/* Où vont les choses */

/** Monter ce lot ici ne ferait-il que remplir des places vides ? */
const remplit = (m, { type, niveau }) => m.genre === 'pc' || type !== 'carteGraphique' || m.palettes.every((p) => !p?.gpu.length || force(type, plusFaible(p.gpu)) >= force(type, niveau));

/** Une machine commencée, ou une base qui a sa place, aura-t-elle besoin de cette pièce ? On n'en garnit pas une autre qui tourne déjà. */
const promise = ({ emplacements, objets }, { type }) => emplacements.some(({ machine: m }) => m && !complete(m) && manquantes(m).includes(type))
  || (emplacements.some((e) => e.ouvert && !e.machine) && objets.some((o) => (o.articles ?? [o]).some(estBase)));

/** Ce que cette pièce ferait consommer en plus à une machine, une fois l'ancienne sortie. */
const surcroit = (m, objet, { remplace = null }) => (m.genre === 'tour' ? prevoir(m, objet) : [{ remplace }])
  .reduce((s, p) => s + consomme(objet.type, objet.niveau) - (p.remplace === null ? 0 : consomme(objet.type, p.remplace)), 0);

/** L'emplacement de ce lieu pour lequel l'équipe a commandé cet objet, ou null. */
export const cible = (lieu, { pour }) => (pour?.startsWith(`${lieu}/`) ? Number(pour.slice(lieu.length + 1)) : null);

/**
 * Cet objet va-t-il sur cette machine ? 'oui' ; 'avant' s'il faut d'abord y monter autre chose ; 'tard' si le courant manque ou si le
 * joueur l'a éteinte ; null s'il n'y sert à rien. Seul ce que l'équipe a commandé remplace une pièce moins bonne.
 */
function convient(c, rang, objet) {
  const { partie, lieu, emplacements, chantier } = c;
  const { machine: m } = emplacements[rang];
  const achat = cible(lieu, objet);
  if (m?.repos) return achat === rang ? 'tard' : null;
  if (achat === null && m && complete(m) && rang !== chantier && promise(c, objet)) return null;
  const essai = partie.verifier(lieu, rang, null, objet);
  if (!essai.ok) return essai.attendre ? 'avant' : null;
  if (achat === null && (essai.echange || (m && ((essai.remplace ?? null) !== null || !remplit(m, objet))))) return null;
  // L'alimentation se choisit une fois la carte graphique en place : elle doit suffire pour tout.
  if (objet.type === 'alimentation' && !m.gpu.length) return 'avant';
  const plus = m?.marche && !essai.echange ? surcroit(m, objet, essai) : 0;
  return plus > 0 && partie.charge(lieu) + plus > partie.capacite(lieu) ? 'tard' : 'oui';
}

/**
 * Où va cet objet : { rang, pret }. pret est faux tant qu'autre chose doit être monté avant, ou que le courant manque.
 * null s'il n'a pas sa place ici, ou si quelqu'un s'occupe déjà de cette machine.
 */
export function destin(c, objet) {
  if (!c.destins.has(objet)) c.destins.set(objet, choisirPlace(c, objet));
  return c.destins.get(objet);
}
function choisirPlace(c, objet) {
  const { partie, lieu, emplacements, permis, chantier, kit, aide } = c;
  const { id } = objet;
  const pour = cible(lieu, objet);
  const libre = (rang) => permis(`e${lieu}/${rang}`);
  c.attendus ??= enAttente(partie, lieu).map((a) => ({ ...a, pour: cible(lieu, a) })).filter((a) => a.pour !== null);
  // Commandé pour une machine, il y va. Ce qu'il tient ou qui sort du carton va sur son chantier.
  const voulu = pour ?? (id === undefined || kit.includes(id) ? chantier : null);
  if (emplacements[voulu]) {
    const la = convient(c, voulu, objet);
    if (la === 'oui') return libre(voulu) ? { rang: voulu, pret: true } : null;
    const suit = pour === null ? la === 'avant' && aide : la === 'tard' || (la === 'avant' && c.attendus.some((a) => a.pour === pour && a.type !== objet.type));
    if (suit) return libre(voulu) ? { rang: voulu, pret: false } : null;
  }
  // Un emplacement vide peut attendre la tour ou le boîtier d'un autre carton.
  const promis = (rang) => estBase(objet) && c.attendus.some((a) => a.pour === rang && estBase(a));
  const possibles = emplacements.map((_, rang) => rang).filter((rang) => rang !== voulu && libre(rang) && !promis(rang) && convient(c, rang, objet) === 'oui');
  const commencee = (rang) => emplacements[rang].machine && !complete(emplacements[rang].machine);
  const rang = possibles.find((r) => r === chantier) ?? possibles.find(commencee) ?? possibles[0];
  return rang === undefined ? null : { rang, pret: true };
}

/** Où sert ce colis : là où va sa base, sinon sa première pièce utile. */
export function placeColis(c, articles) {
  const base = articles.find(estBase);
  for (const a of base ? [base] : articles.filter((x) => x.type)) {
    const la = destin(c, a);
    if (la && (la.pret || cible(c.lieu, a) !== null)) return la.rang;
  }
  return null;
}

/** Commandé par l'équipe, et plus aucune machine n'en veut, ni tout de suite ni plus tard : c'est à revendre. Un carton entier peut attendre qu'on ouvre un emplacement. */
export const deTrop = (c, o) => (o.articles ?? [o]).every((a) => cible(c.lieu, a) !== null && !c.emplacements.some((e, rang) => (o.articles && estBase(a) && !e.ouvert) || convient(c, rang, a)));
