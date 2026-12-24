import { CONFIG } from '../config.js';
import { APPART as A, dansAppart, EMPLACEMENTS, HANGARS, OBJETS, PASSAGE } from '../monde/plan.js';
import { complete, consomme, manquantes, plusFaible, prete, prevoir, rang as force, watts } from './machines.js';
import { devant, ecart, estDans, etroit, hauteur, pauses, place, seuil, surPalier } from './trajets.js';

/**
 * Ce qu'un robot fait ensuite. Une tâche : { faire, point: { x, z, cap }, duree, moment, cles, type, rang, chantier, valide(), agir() }.
 * Il marche jusqu'au point, agit au bout de « moment » secondes et finit son geste. cles : ce qu'il se réserve, les autres n'y touchent pas.
 * Tout se décide d'après l'état de la partie, à chaque étape : le joueur peut s'en mêler quand il veut.
 * Un robot ne remplace jamais une pièce, ne vend rien, et laisse éteint ce que le joueur a éteint.
 */

/** À quelle distance il se tient de ce qu'il prend, pose ou monte. */
const RECUL = { colis: 0.56, lourd: 0.9, caisse: 0.6, tour: 0.92, palette: 0.78, boitier: 0.5, piece: 0.44 };
const ETABLI = 0.74;
const DEVANT = { appart: ETABLI, tour: 1.02 };
/** Où se tenir pour décrocher un câble du mur : [x, z]. */
const CABLES = [[-0.74, -12.25], [-1.3, -12.25], [-1.0, -11.75]];

/** Un gros carton : il le porte à bout de bras, il lui faut de la place. */
export const lourd = (articles) => articles.some((a) => a.type === 'tour' || a.type === 'palette');
const estBase = (a) => Boolean(a.pc) || a.type === 'boitier' || a.type === 'tour';
const genreDe = (o) => (o.articles ?? o.colis ? (lourd(o.articles ?? o.colis) ? 'lourd' : (o.articles ?? o.colis)[0]?.robot ? 'caisse' : 'colis') : o.pc ? 'colis' : RECUL[o.type] ? o.type : 'piece');
/** La place que prend une chose par terre : un rayon. */
const RAYONS = { colis: 0.36, lourd: 0.62, caisse: 0.36, tour: 0.72, palette: 0.6, boitier: 0.27, piece: 0.21 };
export const encombrement = (o) => RAYONS[genreDe(o)];

const geste = (faire, nom, point, { cles = [], ...details } = {}) => {
  const [duree, moment] = CONFIG.robots.gestes[nom];
  return { faire, point, duree, moment, cles, ...details };
};

/** Ce qu'il faut savoir pour décider : ce robot, ce lieu, ce qui s'y trouve et ce qu'il a le droit de toucher. */
export function contexte(robots, robot, lieu = robot.lieu) {
  const { partie } = robots;
  const { pieces, colis, lieux } = partie.etat;
  const permis = robots.disponible(robot);
  const objets = [...pieces, ...colis].filter((o) => estDans(lieu, o));
  // Quelqu'un est déjà sur le palier : on attend son tour.
  const atteint = (o) => !etroit(lieu, o) || permis('palier');
  const seul = (c) => !colis.some((o) => o.y > c.y && ecart(o, c) < 0.34);
  return {
    robots, partie, robot, lieu, permis, objets,
    vie: robots.vie(robot.id),
    ici: lieu === robot.lieu ? robots.vie(robot.id) : seuil(lieu),
    emplacements: lieux[lieu].emplacements,
    pieces: objets.filter((o) => o.type && permis(`p${o.id}`) && atteint(o)),
    // Un PC posé nu par terre est au joueur, sauf si c'est un robot qui l'a lâché.
    colis: objets.filter((o) => o.articles && (!o.nu || o.laisse) && permis(`c${o.id}`) && atteint(o) && seul(o)),
  };
}

/* Où vont les choses */

/** Monter ce lot ici ne ferait-il que remplir des places vides ? */
const remplit = (m, { type, niveau }) => m.genre === 'pc' || type !== 'carteGraphique' || m.palettes.every((p) => !p?.gpu.length || force(type, plusFaible(p.gpu)) >= force(type, niveau));

/** Une machine commencée, ou une base qui a sa place, aura-t-elle besoin de cette pièce ? On n'en garnit pas une autre qui tourne déjà. */
const promise = ({ emplacements, objets }, { type }) => emplacements.some(({ machine: m }) => m && !complete(m) && manquantes(m).includes(type))
  || (emplacements.some((e) => e.ouvert && !e.machine) && objets.some((o) => (o.articles ?? [o]).some(estBase)));

/** L'emplacement où monter cet objet sans rien remplacer ni rien faire sauter : son chantier, une machine commencée, puis une place vide. */
function placePour(c, objet) {
  const { partie, lieu, emplacements, permis, robot } = c;
  const possibles = emplacements.flatMap(({ machine: m }, rang) => {
    if (!permis(`e${lieu}/${rang}`) || m?.repos || (m && complete(m) && rang !== robot.chantier && promise(c, objet))) return [];
    const essai = partie.verifier(lieu, rang, null, objet);
    if (!essai.ok || essai.echange || (m && ((essai.remplace ?? null) !== null || !remplit(m, objet)))) return [];
    // L'alimentation se choisit une fois la carte graphique en place : elle doit suffire pour tout.
    if (objet.type === 'alimentation' && !m.gpu.length) return [];
    const ajout = m?.marche ? (m.genre === 'tour' ? prevoir(m, objet).length : 1) * consomme(objet.type, objet.niveau) : 0;
    return ajout && partie.charge(lieu) + ajout > partie.capacite(lieu) ? [] : [rang];
  });
  if (possibles.includes(robot.chantier)) return robot.chantier;
  return possibles.find((rang) => emplacements[rang].machine && !complete(emplacements[rang].machine)) ?? possibles[0] ?? null;
}

/** Où sert ce colis : là où va sa base, sinon sa première pièce utile. */
function placeColis(c, articles) {
  const base = articles.find(estBase);
  for (const a of base ? [base] : articles.filter((x) => x.type)) {
    const rang = placePour(c, a);
    if (rang !== null) return rang;
  }
  return null;
}

/** Ces endroits restent libres : la porte, le devant de la cuisine et de l'établi, le carré du livreur. */
function interdit({ lieu }, { x, z }, r) {
  if (lieu === 'appart') return !dansAppart({ x: x + r, y: A.y, z }) || z < -11.95 + r || (x > PASSAGE[0] - r && z < PASSAGE[3] + r);
  const { x: lx, z: lz } = place(lieu, HANGARS[lieu].livraison);
  return Math.abs(x - lx) < 1.15 + r && Math.abs(z - lz) < 1.05 + r;
}

/** Des places par terre, les plus proches d'un point, sans rien recouvrir ni gêner. rayons : la place de chaque chose. */
function semer(c, centre, rayons) {
  const { robots: { sols }, lieu, objets } = c;
  const pas = lieu === 'appart' ? 0.15 : 0.3;
  const prises = objets.map((o) => ({ x: o.x, z: o.z, r: encombrement(o) }));
  const points = [];
  for (let i = -20; i <= 20; i += 1) for (let j = -20; j <= 20; j += 1) points.push({ x: centre.x + i * pas, z: centre.z + j * pas, d: Math.hypot(i, j) });
  points.sort((a, b) => a.d - b.d);
  return rayons.map((r, n) => {
    const libre = (p) => !interdit(c, p, r) && !prises.some((o) => ecart(o, p) < o.r + r) && sols.tient(lieu, p, r);
    const { x, z } = points.find((p) => libre(p) && !sols.surTapis(lieu, p, r)) ?? points.find(libre) ?? { x: centre.x + n * 0.04, z: centre.z + n * 0.03 };
    prises.push({ x, z, r });
    return { x, y: hauteur(lieu), z };
  });
}

/**
 * Un endroit où se tenir près d'une chose, plutôt du côté d'où l'on vient, sans gêner les autres. On la regarde.
 * faces : une tour se prend par sa face avant ou arrière, un gros carton aussi.
 */
function acote(c, objet, r, faces = false) {
  const { robots, robot, lieu, ici } = c;
  const base = Math.atan2(ici.x - objet.x, ici.z - objet.z);
  const autour = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.6, -2.6, Math.PI].map((k) => base + k);
  const droites = faces ? [objet.cap, objet.cap + Math.PI].sort((a, b) => Math.cos(b - base) - Math.cos(a - base)) : [];
  const points = [...droites, ...autour].map((k) => ({ x: objet.x + Math.sin(k) * r, z: objet.z + Math.cos(k) * r, cap: k + Math.PI }));
  const occupes = robots.places(robot, lieu);
  const tenable = points.filter((p) => ecart(robots.sols.libre(lieu, p), p) < 0.02);
  const choix = tenable.find((p) => !occupes.some((o) => ecart(o, p) < 0.55)) ?? tenable[0];
  if (choix) return choix;
  const p = robots.sols.libre(lieu, points[0]);
  return { ...p, cap: Math.atan2(objet.x - p.x, objet.z - p.z) };
}

/* Les gestes du montage */

/** Ce qu'on va chercher sur le palier réserve aussi le palier. */
const palier = (c, o) => (etroit(c.lieu, o) ? ['palier'] : []);

function prendrePiece(c, p, rang) {
  const { robots, robot, partie } = c;
  const genre = genreDe(p);
  return geste('prendre', 'piece', acote(c, p, RECUL[genre], genre === 'tour' || genre === 'palette'), {
    type: p.type, rang, chantier: rang, cles: [`p${p.id}`, ...palier(c, p)],
    valide: () => partie.etat.pieces.includes(p), agir: () => robots.agir(robot, 'prendre', () => partie.prendrePiece(p.id)),
  });
}

/** Ce colis est-il déjà là où l'on peut l'ouvrir ? Près de la machine, et pas dans le passage. */
function surPlace(c, colis, rang) {
  if (colis.y > hauteur(c.lieu) + 0.05 || interdit(c, colis, 0.1)) return false;
  return c.lieu === 'appart' || rang === null || ecart(colis, EMPLACEMENTS[c.lieu][rang]) < 4.4;
}

/** Va chercher un colis, ou l'ouvre s'il est déjà bien placé. rang : l'emplacement qu'il servira, null pour la caisse d'un robot. */
function prendreColis(c, colis, rang) {
  const { robots, robot, partie } = c;
  const [{ pc, robot: caisse }] = colis.articles;
  const ouvre = !pc && (caisse || rang !== null) && (surPlace(c, colis, rang) || (caisse && c.lieu !== 'appart'));
  const genre = genreDe(colis);
  const details = { type: 'colis', rang, chantier: rang, cles: [`c${colis.id}`, ...palier(c, colis)], valide: () => partie.etat.colis.includes(colis) };
  const point = acote(c, colis, RECUL[genre], genre === 'lourd');
  if (!ouvre) return geste('chercher', 'colis', point, { ...details, agir: () => robots.agir(robot, 'prendre', () => partie.prendreColis(colis.id)) });
  return geste('ouvrir', 'ouvrir', point, {
    ...details,
    agir: () => robots.agir(robot, 'ouvrir', () => {
      if (!partie.prendreColis(colis.id)) return;
      const { x, z, cap } = colis;
      if (caisse) {
        partie.deballerRobot({ x, y: hauteur(c.lieu), z, cap });
        return;
      }
      const { colis: articles } = partie.viderMain();
      const la = contexte(robots, robot);
      const vers = c.lieu === 'appart' ? { x: (EMPLACEMENTS.appart[rang].x + x) / 2, z: Math.min(z, -11.6) } : devant(c.lieu, rang, 2.5);
      const points = semer(la, vers, articles.map((a) => encombrement(a)));
      c.vie.kit = articles.map((a, i) => partie.poserPiece(a, { ...points[i], cap: Math.atan2(c.vie.x - points[i].x, c.vie.z - points[i].z) }).id);
    }),
  });
}

/** Les pièces par terre qui vont sur cette machine, dans l'ordre du montage. Les siennes d'abord, et la plus petite alimentation qui suffit. */
function pieceDe(c, rang) {
  const { lieu, vie } = c;
  const ordre = (t) => (t === 'tour' ? 0 : t === 'palette' ? 1 : CONFIG.montage.indexOf(t) + 2);
  const place = EMPLACEMENTS[lieu][rang];
  const note = (p) => ordre(p.type) * 100 - (vie.kit.includes(p.id) ? 50 : 0) + (p.type === 'alimentation' ? p.niveau * 10 : 0) + Math.min(9, ecart(p, place));
  return c.pieces.filter((p) => placePour(c, p) === rang).sort((a, b) => note(a) - note(b))[0] ?? null;
}

const proche = (c, liste) => liste.sort((a, b) => ecart(a, c.ici) - ecart(b, c.ici))[0];

/** Un câble du mur, pour le prochain PC à brancher. */
function prendreCable(c, cable, rang) {
  const { robots, robot, partie } = c;
  const occupes = robots.places(robot, 'appart');
  const { x: mur, z: fond } = OBJETS.appart.cables;
  const points = CABLES.map(([x, z]) => ({ ...robots.sols.libre('appart', { x, z }), cap: Math.atan2(mur - x, fond - z) }));
  return geste('cable', 'cable', points.find((p) => !occupes.some((o) => ecart(o, p) < 0.45)) ?? points[0], { type: cable, rang, chantier: rang, agir: () => robots.agir(robot, 'cable', () => partie.prendreCable(cable)) });
}

/** L'étape suivante sur cette machine : une pièce, un colis, les câbles, l'allumage. null s'il n'y a rien à y faire pour l'instant. */
function etape(c, rang) {
  const { robots, robot, partie, lieu, emplacements } = c;
  const { machine: m } = emplacements[rang];
  if (!m || m.repos) return null;
  const piece = pieceDe(c, rang);
  if (piece) return prendrePiece(c, piece, rang);
  const colis = proche(c, c.colis.filter((k) => !k.articles.some(estBase) && placeColis(c, k.articles) === rang));
  if (colis) return prendreColis(c, colis, rang);
  if (!complete(m) || m.marche) return null;
  if (!prete(m)) {
    if (m.genre === 'pc') return prendreCable(c, m.courant ? 'reseau' : 'courant', rang);
    return geste('brancher', 'cables', devant(lieu, rang, DEVANT.tour), { type: 'tour', rang, chantier: rang, agir: () => robots.agir(robot, 'brancher', () => partie.brancher(lieu, rang)) });
  }
  if (partie.charge(lieu) + watts(m) > partie.capacite(lieu)) return null;
  return geste('allumer', 'allumer', devant(lieu, rang, DEVANT[lieu] ?? DEVANT.tour), {
    type: m.genre, rang, chantier: rang,
    agir: () => {
      if (!robots.agir(robot, 'allumer', () => partie.allumer(lieu, rang))) return;
      robot.chantier = null;
      robot.bilan.montes += 1;
    },
  });
}

/** Les machines : la sienne d'abord, puis celles qui attendent, puis une nouvelle. */
function monter(c) {
  const { robot, lieu, vie, emplacements, permis } = c;
  // Son colis est ouvert : d'abord le boîtier ou la tour.
  const sienne = c.pieces.find((p) => estBase(p) && vie.kit.includes(p.id));
  if (sienne && placePour(c, sienne) !== null) return prendrePiece(c, sienne, placePour(c, sienne));
  const rangs = emplacements.map((_, rang) => rang).filter((rang) => emplacements[rang].machine && permis(`e${lieu}/${rang}`)).sort((a, b) => (b === robot.chantier) - (a === robot.chantier));
  for (const rang of rangs) {
    const tache = etape(c, rang);
    if (tache) return tache;
  }
  const base = proche(c, c.pieces.filter((p) => estBase(p) && placePour(c, p) !== null));
  if (base) return prendrePiece(c, base, placePour(c, base));
  const colis = proche(c, c.colis.filter((k) => placeColis(c, k.articles) !== null));
  return colis ? prendreColis(c, colis, placeColis(c, colis.articles)) : null;
}

/** Les mains prises : là où ça va, ou par terre si ça ne sert plus. */
function employer(c) {
  const { robots, robot, partie, lieu, vie, emplacements, permis } = c;
  const { main } = robot;
  if (main.colis) {
    const caisse = Boolean(main.colis[0]?.robot);
    const rang = placeColis(c, main.colis);
    if (rang === null && !caisse) return deposer(c);
    const centre = lieu !== 'appart' ? devant(lieu, rang ?? 0, lourd(main.colis) ? 2.9 : 2.2) : caisse ? { x: 0.6, z: -10.6 } : { x: EMPLACEMENTS.appart[rang].x, z: -11.4 };
    return { ...deposer(c, centre), faire: 'apporter', rang, chantier: rang };
  }
  if (main.cable) {
    const manque = (r) => emplacements[r]?.machine && !emplacements[r].machine[main.cable] && complete(emplacements[r].machine) && permis(`e${lieu}/${r}`);
    const rang = manque(robot.chantier) ? robot.chantier : emplacements.findIndex((_, r) => manque(r));
    if (rang < 0) return geste('poser', 'poser', { x: vie.x, z: vie.z, cap: vie.cap }, { agir: () => robots.agir(robot, 'poser', () => partie.viderMain()) });
    return geste('brancher', 'brancher', devant(lieu, rang, ETABLI), { type: main.cable, rang, chantier: rang, valide: () => manque(rang), agir: () => robots.agir(robot, 'brancher', () => partie.monter(lieu, rang)) });
  }
  const rang = placePour(c, main);
  if (rang === null) return deposer(c);
  const lot = main.type === 'palette' || (lieu !== 'appart' && main.type === 'carteGraphique');
  return geste('monter', main.type === 'tour' ? 'tour' : lot ? 'lot' : 'monter', devant(lieu, rang, DEVANT[lieu] ?? DEVANT.tour), {
    type: main.pc ? 'pc' : main.type, rang, chantier: rang, valide: () => placePour(contexte(robots, robot), main) === rang,
    agir: () => robots.agir(robot, 'monter', () => partie.monter(lieu, rang)),
  });
}

/** Sort ce qu'il tient de ses mains, à cet endroit. Le câble retourne au mur. */
function relacher({ partie }, p) {
  const main = partie.viderMain();
  if (main?.colis) return partie.poserColis(main.colis, p);
  if (main?.pc) return partie.poserColis([{ pc: main.pc }], { ...p, nu: true, laisse: true });
  return main?.type ? partie.poserPiece(main, p) : null;
}

/** Il s'écroule : tout ce qu'il tient tombe à côté de lui, à un endroit libre. */
export function lacher(c) {
  const [p] = semer(c, c.vie, [encombrement(c.partie.main)]);
  relacher(c, { ...p, cap: c.vie.cap });
}

/** Pose ce qu'il tient par terre. Sans endroit précis : près de l'entrée dans l'appartement, sur place ailleurs. */
function deposer(c, centre = c.lieu === 'appart' ? { x: 2.3, z: -11.3 } : c.ici) {
  const { robots, robot } = c;
  const { main } = robot;
  const [p] = semer(c, centre, [encombrement(main)]);
  const point = acote(c, { ...p, cap: 0 }, RECUL[genreDe(main)]);
  return geste('poser', 'poser', point, { type: main.type ?? 'colis', chantier: null, agir: () => robots.agir(robot, 'poser', () => relacher(c, { ...p, cap: point.cap + Math.PI })) });
}

/* Le reste du travail */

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

/** À l'ordinateur du lieu : la meilleure annonce qui tient dans la puissance libre. */
function signer(c) {
  const { robots, robot, partie, lieu, permis } = c;
  if (!permis('contrat')) return null;
  const [offre] = partie.offresPrenables();
  // Celui qui monte une machine laisse ça à un autre, s'il y en a un de libre.
  if (!offre || (robot.chantier !== null && robots.autreSignataire(robot))) return null;
  return geste('contrat', 'contrat', devantOrdi(c, lieu === 'appart' ? [[0.15, 0.68], [0.65, 0.68], [0.15, 1.25]] : [[0, 0.78], [0.55, 0.75], [-0.55, 0.75]]), {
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

/** Part là où le joueur l'envoie, sinon, pour monter, dans un lieu où il y a du travail et personne pour le faire. */
function voyager(c) {
  const { robots, robot, partie } = c;
  if (c.lieu !== robot.lieu) return null;
  const { lieux, enRoute } = partie.etat;
  const besoin = (lieu) => {
    if (lieu === robot.lieu || !lieux[lieu].achete || robots.liste.some((r) => r.lieu === lieu && robots.monteur(r))) return false;
    const la = contexte(robots, robot, lieu);
    return Boolean(monter(la) ?? rentrer(la)) || enRoute.some((k) => k.lieu === lieu && placeColis(la, k.articles) !== null);
  };
  const vers = robot.poste ?? (robots.monteur(robot) ? Object.keys(lieux).find(besoin) : null);
  if (!vers || vers === robot.lieu || !c.permis('palier')) return null;
  return geste('voyager', 'voyager', seuilDe(robot.lieu), { vers, chantier: null, cles: palier(c, seuil(robot.lieu)), valide: () => (robot.poste ?? vers) === vers, agir: () => robots.partir(robot, vers) });
}
const seuilDe = (lieu) => ({ ...seuil(lieu), cap: seuil(lieu).cap + Math.PI });

const RONDE = Object.entries(CONFIG.robots.ronde);

/**
 * La maintenance : devant chaque machine allumée, la plus proche pas encore vue, il vérifie, visse, dépoussière et valide.
 * Il ne change rien à aucune machine : elles tournent pendant qu'il s'en occupe.
 */
function entretenir(c) {
  const { partie, lieu, vie, emplacements, permis } = c;
  const allumee = (rang) => emplacements[rang].machine?.marche === true && permis(`e${lieu}/${rang}`);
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
    faire, duree, moment: duree / 2, ronde, rang, type: CONFIG.lieux[lieu].machine, chantier: null, cles: [`s${lieu}/${rang}`], point: devant(lieu, rang, DEVANT[lieu] ?? DEVANT.tour),
    valide: () => partie.emplacement(lieu, rang).machine?.marche === true,
    agir: () => { if (fini) vie.vus = neuves.length ? [...vie.vus, rang] : [rang]; },
  };
}

/** Éteint : dans un coin, sans bouger, jusqu'à ce qu'on le rallume. */
const eteint = (c) => ({ ...patienter(c), faire: 'eteint', duree: Infinity });

/** Ce que chaque rôle fait, dans l'ordre. */
const METIERS = { tout: [signer, monter, rentrer, voyager], montage: [monter, rentrer, voyager], contrats: [signer], maintenance: [entretenir] };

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

/** Ce qui arrête tout le monde ici, et que seul le joueur peut arranger. */
function blocage({ partie, lieu, emplacements, permis, objets }) {
  const { enRoute } = partie.etat;
  for (const [rang, { machine: m }] of emplacements.entries()) {
    if (!m || m.marche || m.repos || !permis(`e${lieu}/${rang}`)) continue;
    if (complete(m)) return { raison: 'courant', rang };
    const [type] = manquantes(m);
    if (!enRoute.some((k) => k.lieu === lieu && k.articles.some((a) => a.type === type))) return { raison: 'pieces', rang, type };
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

/** En attendant : il guette le livreur, surveille une machine, donne un coup de chiffon, ou patiente dans son coin. */
export function loisir(c) {
  const { robots, robot, partie, lieu, vie, emplacements, permis } = c;
  if (robot.role === 'contrats') return patienter(c, devantOrdi(c, lieu === 'appart' ? [[1.1, 0.7], [1.1, 1.3]] : [[1.05, 0.5], [-1.05, 0.5]]));
  if (robot.role === 'maintenance') return patienter(c);
  const bloque = blocage(c);
  if (bloque) robots.bloquer(lieu, bloque);
  else robots.blocages.delete(lieu);
  const arrive = partie.etat.enRoute.some((k) => k.lieu === lieu && k.reste < CONFIG.robots.guet);
  if (arrive && permis(`g${lieu}`)) {
    const [u, v] = HANGARS[lieu]?.livraison ?? [];
    return patienter(c, lieu === 'appart' ? { ...robots.sols.libre(lieu, { x: 2.35, z: -11.45 }), cap: 2.4 } : place(lieu, [u, v + 2.2, 0]), { raison: 'livraison', duree: 0.8, cles: [`g${lieu}`] });
  }
  const allumees = emplacements.flatMap((e, rang) => (e.machine?.marche && permis(`s${lieu}/${rang}`) ? [rang] : []));
  // L'établi est petit : on n'y traîne pas quand un autre y travaille.
  const occupe = lieu === 'appart' && robots.liste.some((r) => r !== robot && r.lieu === lieu && (r.chantier !== null || r.role === 'maintenance'));
  if (allumees.length && !occupe && !['controler', 'nettoyer'].includes(vie.fait) && robots.hasard() < 0.7) {
    const rang = allumees[Math.floor(robots.hasard() * allumees.length)];
    return { faire: robots.hasard() < 0.5 ? 'controler' : 'nettoyer', loisir: true, chantier: null, rang, duree: 2.5 + robots.hasard() * 2.5, point: devant(lieu, rang, DEVANT[lieu] ?? DEVANT.tour), cles: [`s${lieu}/${rang}`] };
  }
  return patienter(c, null, bloque ?? {});
}
