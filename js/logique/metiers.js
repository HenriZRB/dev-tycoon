import { CONFIG } from '../config.js';
import { EMPLACEMENTS, HANGARS, OBJETS } from '../monde/plan.js';
import { complete, manquantes, watts } from './machines.js';
import { cible, contexte, enAttente, estBase, placeColis, proche } from './contexte.js';
import { deposer, devantMachine, employer, geste, monter, palier, prendreColis, seconder } from './taches.js';
import { ecart, estDans, pauses, place, seuil, surPalier } from './trajets.js';

/**
 * Le métier de chaque robot : ce qu'il choisit de faire selon la tâche que le joueur lui a confiée.
 * Le montage lui-même est dans taches.js ; ici, les contrats, les achats de l'équipe, les voyages, la maintenance, et ce qu'on fait en attendant.
 */

/** Une place libre devant l'ordinateur du lieu, tourné vers lui. places : [à côté, devant] en mètres. */
function devantOrdi({ robots, robot, lieu }, places) {
  const { x, z, cap } = OBJETS[lieu].ordi;
  // À l'appartement, on s'en sert depuis le nord, dos à la pièce.
  const [s, c] = lieu === 'appart' ? [0, -1] : [Math.sin(cap), Math.cos(cap)];
  const occupes = robots.places(robot, lieu);
  const points = places.map(([cote, d]) => ({ x: x + s * d + Math.abs(c) * cote, z: z + c * d - s * cote }));
  const p = robots.sols.libre(lieu, points.find((q) => !occupes.some((o) => ecart(o, q) < 0.6)) ?? points[0]);
  return { ...p, cap: Math.atan2(x - p.x, z - p.z) };
}

/** Les places devant l'ordinateur pour taper quelque chose. */
const clavier = (lieu) => (lieu === 'appart' ? [[0.15, 0.68], [0.65, 0.68], [0.15, 1.25]] : [[0, 0.78], [0.55, 0.75], [-0.55, 0.75]]);

/** L'argent suffit : il passe à l'ordinateur la commande de toute l'équipe. Celui qui monte une machine la finit d'abord, ou laisse ça à un autre. */
function commander({ robots, robot, lieu, permis, ...c }) {
  const { plan } = robots;
  if (plan?.etape !== 'commander' || robot.chantier !== null || !permis('commande')) return null;
  return geste('commander', 'commander', devantOrdi({ robots, robot, lieu, ...c }, clavier(lieu)), {
    type: plan.but, rang: plan.rang ?? undefined, chantier: null, cles: ['commande'],
    valide: () => robots.plan?.etape === 'commander', agir: () => robots.acheter(robot),
  });
}

/** À l'ordinateur du lieu : la meilleure annonce qui tient dans la puissance libre. */
function signer(c) {
  const { robots, robot, partie, lieu, permis } = c;
  if (!permis('contrat')) return null;
  const [offre] = partie.offresPrenables();
  // Celui qui monte une machine laisse ça à un autre, s'il y en a un de libre.
  if (!offre || (robot.chantier !== null && robots.autreSignataire(robot))) return null;
  return geste('contrat', 'contrat', devantOrdi(c, clavier(lieu)), {
    cles: ['contrat'], valide: () => partie.offresPrenables().includes(offre),
    agir: () => { if (robots.agir(robot, 'contrat', () => partie.accepterContrat(offre.id))) robot.bilan.contrats += 1; },
  });
}

/** Une caisse de robot à ouvrir, puis ce qui encombre le palier et qu'on rentre sans l'ouvrir. */
function rentrer(c) {
  const caisse = proche(c, c.colis.filter((k) => k.articles[0]?.robot));
  if (caisse) return prendreColis(c, caisse, null);
  const dehors = c.lieu === 'appart' ? proche(c, c.colis.filter(surPalier)) : null;
  return dehors ? prendreColis(c, dehors, null) : null;
}

/** Y a-t-il quelque chose à faire dans ce lieu, pour un robot de plus ? */
function besoin({ robots, robot, partie }, lieu) {
  const { lieux, enRoute, colis, pieces } = partie.etat;
  if (lieu === robot.lieu || !lieux[lieu].achete || robots.bras(lieu) >= robots.embauche(lieu)) return false;
  const arrivent = enRoute.filter((k) => k.lieu === lieu);
  // Rien ne traîne et tout tourne : inutile d'y regarder de plus près.
  if (!arrivent.length && ![...colis, ...pieces].some((o) => estDans(lieu, o)) && lieux[lieu].emplacements.every(({ machine: m }) => !m || m.marche || m.repos)) return false;
  const la = contexte(robots, robot, lieu);
  return Boolean(monter(la) ?? rentrer(la)) || arrivent.some((k) => k.articles.some((a) => cible(lieu, a) !== null || placeColis(la, [a]) !== null));
}

function partirVers(c, vers) {
  const { robots, robot } = c;
  if (!vers || vers === robot.lieu || (robot.lieu === 'appart' && !c.permis('palier'))) return null;
  return geste('voyager', 'voyager', seuilDe(robot.lieu), { vers, chantier: null, cles: palier(c, seuil(robot.lieu)), valide: () => (robot.poste ?? vers) === vers, agir: () => robots.partir(robot, vers) });
}

/** Un autre lieu attend et personne n'y est : il y va avant de continuer ici, si un autre reste, ou pour lancer un lieu neuf depuis un lieu qui tourne déjà. */
function renforcer(c) {
  const { robots, robot, partie } = c;
  if (c.lieu !== robot.lieu || robot.poste || robot.chantier !== null || !robots.monteur(robot)) return null;
  const ici = robots.neuf(robot.lieu);
  const reste = robots.bras(robot.lieu) > 1;
  return partirVers(c, Object.keys(partie.etat.lieux).find((lieu) => !robots.bras(lieu) && (reste || (robots.neuf(lieu) && !ici)) && besoin(c, lieu)));
}

/** Part là où le joueur l'envoie, sinon, pour monter, dans le lieu qui manque le plus de bras, un lieu neuf d'abord. */
function voyager(c) {
  const { robots, robot, partie } = c;
  if (c.lieu !== robot.lieu) return null;
  if (robot.poste || !robots.monteur(robot)) return partirVers(c, robot.poste);
  // Le livreur arrive ici : on l'attend, au lieu de courir ailleurs et de revenir.
  if (partie.etat.enRoute.some((k) => k.lieu === robot.lieu && placeColis(c, k.articles) !== null)) return null;
  const presse = (lieu) => (robots.neuf(lieu) ? 0 : 1) + robots.bras(lieu) / robots.embauche(lieu);
  return partirVers(c, Object.keys(partie.etat.lieux).filter((lieu) => besoin(c, lieu)).sort((a, b) => presse(a) - presse(b))[0]);
}
const seuilDe = (lieu) => ({ ...seuil(lieu), cap: seuil(lieu).cap + Math.PI });

const RONDE = Object.entries(CONFIG.robots.ronde);

/**
 * La maintenance : devant chaque machine allumée, la plus proche pas encore vue, il vérifie, visse, dépoussière et valide.
 * Il ne change rien à aucune machine : elles tournent pendant qu'il s'en occupe.
 */
function entretenir(c) {
  const { partie, lieu, vie, emplacements, permis } = c;
  const allumee = (rang) => emplacements[rang].machine?.marche === true && permis(`e${lieu}/${rang}`) && permis(`s${lieu}/${rang}`);
  const { tache } = vie;
  const suite = tache?.ronde !== undefined && vie.t >= tache.duree && tache.ronde + 1 < RONDE.length && allumee(tache.rang);
  const toutes = emplacements.map((_, rang) => rang).filter(allumee);
  const neuves = toutes.filter((rang) => !vie.vus.includes(rang));
  // Le tour est fini : il en refait un, sans revenir tout de suite devant la même.
  const choix = neuves.length ? neuves : toutes.filter((rang) => toutes.length === 1 || rang !== vie.vus.at(-1));
  const rang = suite ? tache.rang : choix.sort((a, b) => ecart(EMPLACEMENTS[lieu][a], vie) - ecart(EMPLACEMENTS[lieu][b], vie))[0];
  if (rang === undefined) return null;
  const ronde = suite ? tache.ronde + 1 : 0;
  const [faire, duree] = RONDE[ronde];
  const fini = ronde === RONDE.length - 1;
  return {
    faire, duree, moment: duree / 2, ronde, rang, type: CONFIG.lieux[lieu].machine, chantier: null, cles: [`s${lieu}/${rang}`], point: devantMachine(lieu, rang),
    valide: () => partie.emplacement(lieu, rang).machine?.marche === true,
    agir: () => { if (fini) vie.vus = neuves.length ? [...vie.vus, rang] : [rang]; },
  };
}

/** Éteint : dans un coin, sans bouger, jusqu'à ce qu'on le rallume. */
const eteint = (c) => ({ ...patienter(c), faire: 'eteint', duree: Infinity });

/** Ce que chaque rôle fait, dans l'ordre. */
const METIERS = {
  tout: [signer, renforcer, monter, seconder, rentrer, voyager],
  agrandir: [commander, signer, renforcer, monter, seconder, rentrer, voyager],
  montage: [renforcer, monter, seconder, rentrer, voyager],
  contrats: [signer],
  maintenance: [entretenir],
};

/** Ce qu'il y a d'utile à faire tout de suite. null s'il peut souffler. */
export function travail(c) {
  const { robot } = c;
  if (!robot.actif) return robot.main ? deposer(c, c.ici) : eteint(c);
  if (robot.main) return employer(c);
  if (robot.poste && robot.poste !== robot.lieu) return voyager(c);
  for (const metier of METIERS[robot.role]) {
    const tache = metier(c);
    if (tache) return tache;
  }
  return null;
}

/* Rien à faire */

/** Ce qui arrête tout le monde ici, et que seul le joueur peut arranger : du courant, une pièce ou une place qui manque. L'équipe, elle, l'achète. */
function blocage({ robots, partie, lieu, emplacements, permis, objets }) {
  if (robots.equipe().some((r) => !r.poste || r.poste === lieu)) return null;
  const arrivent = enAttente(partie, lieu);
  for (const [rang, { machine: m }] of emplacements.entries()) {
    if (!m || m.marche || m.repos || !permis(`e${lieu}/${rang}`)) continue;
    if (complete(m) && partie.charge(lieu) + watts(m) > partie.capacite(lieu)) return { raison: 'courant', rang };
    const [type] = complete(m) ? [] : manquantes(m);
    if (type && !arrivent.some((a) => a.type === type)) return { raison: 'pieces', rang, type };
  }
  const bases = objets.flatMap((o) => (o.nu && !o.laisse ? [] : o.articles ?? [o])).filter(estBase);
  return bases.length && emplacements.every((e) => !e.ouvert || e.machine) ? { raison: 'place' } : null;
}

/** Attendre quelque part : dans le coin libre le plus proche, sauf si l'on sait où. */
function patienter(c, point = null, details = {}) {
  const { robots, lieu, vie, permis } = c;
  const attente = { faire: 'attendre', raison: 'rien', loisir: true, chantier: null, duree: 1.5 + robots.hasard() * 2, cles: [], ...details };
  if (point) return { ...attente, point };
  const coins = pauses(lieu).map((p, i) => ({ ...p, i })).filter((p) => permis(`a${lieu}/${p.i}`));
  if (!coins.length) return { ...attente, point: { x: vie.x, z: vie.z, cap: vie.cap } };
  const { i, cap, ...p } = proche(c, coins);
  return { ...attente, point: { ...robots.sols.libre(lieu, p), cap }, cles: [`a${lieu}/${i}`] };
}

/** Près de la porte de l'appartement, sans boucher le passage. */
const GUETS = [{ x: 2.35, z: -11.45 }, { x: 1.7, z: -11.1 }, { x: 2.3, z: -10.6 }];

/** En attendant : il guette le livreur, surveille une machine, donne un coup de chiffon, ou patiente dans son coin. */
export function loisir(c) {
  const { robots, robot, partie, lieu, vie, emplacements, permis } = c;
  if (robot.role === 'contrats') return patienter(c, devantOrdi(c, lieu === 'appart' ? [[1.1, 0.7], [1.1, 1.3]] : [[1.05, 0.5], [-1.05, 0.5]]));
  if (robot.role === 'maintenance') return patienter(c);
  const bloque = blocage(c);
  if (bloque) robots.bloquer(lieu, bloque);
  else robots.blocages.delete(lieu);
  // Autant de robots que de cartons, trois au plus : chacun aura le sien.
  const arrivent = partie.etat.enRoute.filter((k) => k.lieu === lieu && k.reste < CONFIG.robots.guet).length;
  const guet = [0, 1, 2].find((i) => i < arrivent && permis(`g${lieu}/${i}`));
  if (guet !== undefined) {
    const [u, v] = HANGARS[lieu]?.livraison ?? [];
    const point = lieu === 'appart' ? { ...robots.sols.libre(lieu, GUETS[guet]), cap: 2.4 } : place(lieu, [u + [0, -1.1, 1.1][guet], v + 2.2, 0]);
    return patienter(c, point, { raison: 'livraison', duree: 0.8, cles: [`g${lieu}/${guet}`] });
  }
  const allumees = emplacements.flatMap((e, rang) => (e.machine?.marche && permis(`s${lieu}/${rang}`) ? [rang] : []));
  // L'établi est petit : on n'y traîne pas quand un autre y travaille.
  const occupe = lieu === 'appart' && robots.liste.some((r) => r !== robot && r.lieu === lieu && (r.chantier !== null || r.role === 'maintenance'));
  if (allumees.length && !occupe && !['controler', 'nettoyer'].includes(vie.fait) && robots.hasard() < 0.7) {
    const rang = allumees[Math.floor(robots.hasard() * allumees.length)];
    return { faire: robots.hasard() < 0.5 ? 'controler' : 'nettoyer', loisir: true, chantier: null, rang, duree: 2.5 + robots.hasard() * 2.5, point: devantMachine(lieu, rang), cles: [`s${lieu}/${rang}`] };
  }
  return patienter(c, null, bloque ?? {});
}
