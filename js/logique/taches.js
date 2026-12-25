import { CONFIG } from '../config.js';
import { APPART as A, dansAppart, EMPLACEMENTS, HANGARS, OBJETS, PASSAGE } from '../monde/plan.js';
import { contexte, destin, deTrop, encombrement, estBase, genreDe, lourd, placeColis, proche } from './contexte.js';
import { complete, prete, watts } from './machines.js';
import { devant, ecart, etroit, hauteur, place } from './trajets.js';

/**
 * Le montage : ce qu'un robot fait ensuite des colis, des pièces et des machines. Une tâche : { faire, point: { x, z, cap }, duree, moment, cles, type, rang, chantier, valide(), agir() }.
 * Il marche jusqu'au point, agit au bout de « moment » secondes et finit son geste. cles : ce qu'il se réserve, les autres n'y touchent pas.
 * Tout se décide d'après l'état de la partie, à chaque étape : le joueur peut s'en mêler quand il veut.
 * Un robot laisse éteint ce que le joueur a éteint. Il ne remplace et ne revend que ce que son équipe a commandé : « pour » y dit l'emplacement qui l'attend.
 */

/** À quelle distance il se tient de ce qu'il prend, pose ou monte. */
const RECUL = { colis: 0.56, lourd: 0.9, caisse: 0.6, tour: 0.92, palette: 0.78, boitier: 0.5, piece: 0.44 };
/** À quelle distance d'une machine : un PC sur l'établi, une tour. */
const [ETABLI, TOUR] = [0.74, 1.02];
/** cote : décalé de tant de mètres, à côté d'un autre. recul : un peu plus loin. Il regarde toujours la machine. */
export function devantMachine(lieu, rang, cote = 0, recul = 0) {
  const p = devant(lieu, rang, (lieu === 'appart' ? ETABLI : TOUR) + recul, cote);
  const { x, z } = EMPLACEMENTS[lieu][rang];
  return { ...p, cap: Math.atan2(x - p.x, z - p.z) };
}
/** Combien de robots tiennent autour d'une machine sans se gêner. */
export const BRAS = { pc: 2, tour: 3 };
/** Où se tenir pour décrocher un câble du mur : [x, z]. */
const CABLES = [[-0.74, -12.25], [-1.3, -12.25], [-1.0, -11.75]];

export const geste = (faire, nom, point, { cles = [], ...details } = {}) => {
  const [duree, moment] = CONFIG.robots.gestes[nom];
  return { faire, point, duree, moment, cles, ...details };
};

/** Ces endroits restent libres : la porte, le devant de la cuisine et de l'établi, le carré du livreur. */
function interdit({ lieu }, { x, z }, r) {
  if (lieu === 'appart') return !dansAppart({ x: x + r, y: A.y, z }) || z < -11.95 + r || (x > PASSAGE[0] - r && z < PASSAGE[3] + r);
  const { x: lx, z: lz } = place(lieu, HANGARS[lieu].livraison);
  return Math.abs(x - lx) < 1.15 + r && Math.abs(z - lz) < 1.05 + r;
}

/** Des places par terre, les plus proches d'un point, sans rien recouvrir ni gêner. rayons : la place de chaque chose. */
function semer(c, centre, rayons) {
  const { robots, robot, lieu, objets } = c;
  const { liste, sols } = robots;
  const pas = lieu === 'appart' ? 0.15 : 0.3;
  // Ce qui est déjà par terre, et ce que les autres s'apprêtent à y poser.
  const prises = [...objets.map((o) => ({ x: o.x, z: o.z, r: encombrement(o) })), ...liste.flatMap((r) => (r !== robot && r.lieu === lieu && r.main ? robots.vie(r.id).tache?.depot ?? [] : []))];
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

/** La plus proche de ces places devant une machine où personne n'est déjà. places : [côté, recul], des deux côtés. */
function placeLibre(c, rang, places) {
  const { robots, robot, lieu, ici } = c;
  const occupes = robots.places(robot, lieu);
  return places.flatMap(([cote, recul]) => [devantMachine(lieu, rang, cote, recul), devantMachine(lieu, rang, -cote, recul)]).sort((a, b) => ecart(a, ici) - ecart(b, ici))
    .find((p) => !occupes.some((o) => ecart(o, p) < 0.52) && ecart(robots.sols.libre(lieu, p), p) < 0.02);
}
/** Devant elle, ou juste à côté de celui qui y est déjà. */
const devantElle = (c, rang) => placeLibre(c, rang, [[0, 0], [0.6, 0]]) ?? devantMachine(c.lieu, rang);
/** Prêt à servir, mais en retrait : celui qui apporte la tour ou le boîtier doit pouvoir passer. */
const enRetrait = (c, rang) => placeLibre(c, rang, c.lieu === 'appart' ? [[0.6, 0.5], [0.6, 1]] : [[1, 0.4], [1.1, 1], [1, 1.8]]) ?? devantMachine(c.lieu, rang, 0, 1.8);

/* Les gestes du montage */

/** Ce qu'on va chercher sur le palier réserve aussi le palier. */
export const palier = (c, o) => (etroit(c.lieu, o) ? ['palier'] : []);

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

/** Va chercher un colis, ou l'ouvre s'il est déjà bien placé. rang : l'emplacement qu'il servira, null pour la caisse d'un robot ou un carton à revendre. */
export function prendreColis(c, colis, rang) {
  const { robots, robot, partie } = c;
  const [{ pc, robot: caisse }] = colis.articles;
  const ouvre = !pc && (caisse || rang !== null || deTrop(c, colis)) && (surPlace(c, colis, rang) || (caisse && c.lieu !== 'appart'));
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
      // Une tour se déballe en face de sa place. Un carton d'une seule sorte s'ouvre là où il est.
      const vers = rang === null || (articles.length === 1 && c.lieu !== 'appart') ? colis : c.lieu === 'appart' ? { x: (EMPLACEMENTS.appart[rang].x + x) / 2, z: Math.min(z, -11.6) } : devant(c.lieu, rang, 2.5);
      const points = semer(la, vers, articles.map((a) => encombrement(a)));
      c.vie.kit = articles.map((a, i) => partie.poserPiece(a, { ...points[i], cap: Math.atan2(c.vie.x - points[i].x, c.vie.z - points[i].z) }).id);
    }),
  });
}

const ORDRE = ['tour', 'palette', ...CONFIG.montage];
const ordre = (type) => ORDRE.indexOf(type);
/**
 * La prochaine pièce à monter sur cette machine, dans l'ordre du montage. Celles du carton d'abord, et la plus petite alimentation qui suffit.
 * Quand un autre y travaille déjà, on prend de l'avance : la pièce sera là dès que la sienne sera en place.
 */
function pieceDe(c, rang) {
  const place = EMPLACEMENTS[c.lieu][rang];
  const note = (p) => (destin(c, p).pret ? 0 : 5000) + ordre(p.type) * 100 - (c.kit.includes(p.id) ? 50 : 0) + (p.type === 'alimentation' ? p.niveau * 10 : 0) + Math.min(9, ecart(p, place));
  return c.pieces.filter((p) => destin(c, p)?.rang === rang && (destin(c, p).pret || c.aide)).sort((a, b) => note(a) - note(b))[0] ?? null;
}

/** Un câble du mur, pour le prochain PC à brancher. */
function prendreCable(c, cable, rang) {
  const { robots, robot, partie } = c;
  const occupes = robots.places(robot, 'appart');
  const { x: mur, z: fond } = OBJETS.appart.cables;
  const points = CABLES.map(([x, z]) => ({ ...robots.sols.libre('appart', { x, z }), cap: Math.atan2(mur - x, fond - z) }));
  return geste('cable', 'cable', points.find((p) => !occupes.some((o) => ecart(o, p) < 0.45)) ?? points[0], {
    type: cable, rang, chantier: rang, cles: [`${cable}appart/${rang}`], agir: () => robots.agir(robot, 'cable', () => partie.prendreCable(cable)),
  });
}

/** L'étape suivante sur cette machine : une pièce, un colis, les câbles, l'allumage. null s'il n'y a rien à y faire pour l'instant. */
function etape(c, rang) {
  const { robots, robot, partie, lieu, emplacements, permis } = c;
  const { machine: m } = emplacements[rang];
  if (m?.repos) return null;
  const piece = pieceDe(c, rang);
  const colis = proche(c, c.colis.filter((k) => (c.chantier === rang || !k.articles.some(estBase)) && placeColis(c, k.articles) === rang));
  // Un carton passe d'abord s'il contient ce qui se monte avant.
  if (piece && !colis?.articles.some((a) => ordre(a.type) < ordre(piece.type))) return prendrePiece(c, piece, rang);
  if (colis) return prendreColis(c, colis, rang);
  if (!m || !complete(m) || m.marche) return null;
  const cle = (nom) => `${nom}${lieu}/${rang}`;
  if (!prete(m)) {
    if (m.genre === 'pc') {
      const cable = ['courant', 'reseau'].find((nom) => !m[nom] && permis(cle(nom)));
      return cable ? prendreCable(c, cable, rang) : null;
    }
    return permis(cle('b')) ? geste('brancher', 'cables', devantElle(c, rang), { type: 'tour', rang, chantier: rang, cles: [cle('b')], agir: () => robots.agir(robot, 'brancher', () => partie.brancher(lieu, rang)) }) : null;
  }
  if (!permis(cle('f')) || partie.charge(lieu) + watts(m) > partie.capacite(lieu)) return null;
  return geste('allumer', 'allumer', devantElle(c, rang), {
    type: m.genre, rang, chantier: rang, cles: [cle('f')],
    agir: () => {
      if (!robots.agir(robot, 'allumer', () => partie.allumer(lieu, rang))) return;
      robot.chantier = null;
      robot.bilan.montes += 1;
    },
  });
}

/** Personne n'a besoin d'une nouvelle machine : il donne un coup de main sur celle d'un autre, la moins entourée d'abord. */
function aider({ robots, robot, lieu, chantier }) {
  const bras = new Map();
  for (const r of robots.liste) if (r !== robot && r.lieu === lieu && r.chantier !== null && robots.monteur(r)) bras.set(r.chantier, (bras.get(r.chantier) ?? 0) + 1);
  for (const [rang, n] of [...bras].sort((a, b) => a[1] - b[1])) {
    if (rang === chantier || n >= BRAS[CONFIG.lieux[lieu].machine]) continue;
    const tache = etape(contexte(robots, robot, lieu, rang), rang);
    if (tache) return tache;
  }
  return null;
}

/** Ce que l'équipe a commandé et dont plus personne n'a besoin part au bac de recyclage. */
function ecouler(c) {
  const piece = proche(c, c.pieces.filter((p) => deTrop(c, p)));
  if (piece) return prendrePiece(c, piece, null);
  const colis = proche(c, c.colis.filter((k) => deTrop(c, k)));
  return colis ? prendreColis(c, colis, null) : null;
}

/** Les machines : la sienne d'abord, puis celles qui attendent, puis une nouvelle, puis un coup de main aux autres. */
export function monter(c) {
  const { lieu, emplacements, permis, chantier } = c;
  const rangs = emplacements.map((_, rang) => rang).filter((rang) => (emplacements[rang].machine || rang === chantier) && permis(`e${lieu}/${rang}`)).sort((a, b) => (b === chantier) - (a === chantier));
  for (const rang of rangs) {
    const tache = etape(c, rang);
    if (tache) return tache;
  }
  const base = proche(c, c.pieces.filter((p) => estBase(p) && destin(c, p)?.pret));
  if (base) return prendrePiece(c, base, destin(c, base).rang);
  const utiles = c.colis.filter((k) => placeColis(c, k.articles) !== null);
  const colis = proche(c, utiles.filter((k) => k.articles.some(estBase))) ?? proche(c, utiles);
  if (colis) return prendreColis(c, colis, placeColis(c, colis.articles));
  return aider(c) ?? ecouler(c);
}

/** Rien de plus à apporter sur leur machine : il la tient pendant que les autres finissent, prêt à brancher ou à allumer. */
export function seconder(c) {
  const { lieu, chantier, emplacements, aide } = c;
  const point = aide && !emplacements[chantier].machine?.marche && placeLibre(c, chantier, [[0.6, 0], [1, 0.4]]);
  return point && { faire: 'tenir', raison: 'equipe', type: CONFIG.lieux[lieu].machine, rang: chantier, chantier, point, duree: 0.3, cles: [] };
}

/** Va jeter au bac ce qui ne sert plus à personne : c'est repris au prix habituel. */
function revendre(c) {
  const { robots, robot, partie, lieu } = c;
  const { main } = robot;
  const { x, z } = OBJETS[lieu].bac;
  return geste('poser', 'poser', acote(c, { x, z, cap: 0 }, main.type === 'tour' ? 1.05 : 0.72), { raison: 'revendre', type: main.type, chantier: null, agir: () => robots.agir(robot, 'revendre', () => partie.recycler()) });
}

/** Les mains prises : là où ça va, au bac si l'équipe n'en a plus besoin, ou par terre. */
export function employer(c) {
  const { robots, robot, partie, lieu, vie, emplacements, permis, chantier } = c;
  const { main } = robot;
  if (main.colis) {
    const caisse = Boolean(main.colis[0]?.robot);
    const rang = placeColis(c, main.colis);
    if (rang === null && !caisse) return deposer(c);
    // Le chemin de la tour reste libre : les palettes d'un côté, les cartes de l'autre.
    const cote = { palette: -1.5, carteGraphique: 1.4 }[main.colis[0].type] ?? 0;
    const centre = lieu !== 'appart' ? devant(lieu, rang ?? 0, lourd(main.colis) ? 2.9 : 2.2, cote) : caisse ? { x: 0.6, z: -10.6 } : { x: EMPLACEMENTS.appart[rang].x, z: -11.4 };
    return { ...deposer(c, centre), faire: 'apporter', rang, chantier: rang };
  }
  if (main.cable) {
    const manque = (r) => emplacements[r]?.machine && !emplacements[r].machine[main.cable] && complete(emplacements[r].machine) && permis(`e${lieu}/${r}`);
    const rang = manque(chantier) ? chantier : emplacements.findIndex((_, r) => manque(r));
    if (rang < 0) return geste('poser', 'poser', { x: vie.x, z: vie.z, cap: vie.cap }, { agir: () => robots.agir(robot, 'poser', () => partie.viderMain()) });
    return geste('brancher', 'brancher', devantElle(c, rang), { type: main.cable, rang, chantier: rang, valide: () => manque(rang), agir: () => robots.agir(robot, 'brancher', () => partie.monter(lieu, rang)) });
  }
  const la = destin(c, main);
  if (!la) return deTrop(c, main) ? revendre(c) : deposer(c);
  const { rang } = la;
  if (!la.pret) {
    // La pièce d'avant est dans les bras d'un autre : il attend devant la machine. Sinon, il pose celle-ci tout près et s'occupe du reste.
    if (c.aide) return { faire: 'attendre', raison: 'equipe', type: main.type, rang, chantier: rang, point: enRetrait(c, rang), duree: 0.2, cles: [] };
    return deposer(c, devant(lieu, rang, lieu === 'appart' ? 1.7 : 2.4));
  }
  const lot = main.type === 'palette' || (lieu !== 'appart' && main.type === 'carteGraphique');
  return geste('monter', main.type === 'tour' ? 'tour' : lot ? 'lot' : 'monter', estBase(main) ? devantMachine(lieu, rang) : devantElle(c, rang), {
    type: main.pc ? 'pc' : main.type, rang, chantier: rang,
    valide: () => { const ici = destin(contexte(robots, robot, lieu, rang), main); return ici?.rang === rang && ici.pret; },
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
export function deposer(c, centre = c.lieu === 'appart' ? { x: 2.3, z: -11.3 } : c.ici) {
  const { robots, robot } = c;
  const { main } = robot;
  const [p] = semer(c, centre, [encombrement(main)]);
  const point = acote(c, { ...p, cap: 0 }, RECUL[genreDe(main)]);
  return geste('poser', 'poser', point, { type: main.type ?? 'colis', chantier: null, depot: { x: p.x, z: p.z, r: encombrement(main) }, agir: () => robots.agir(robot, 'poser', () => relacher(c, { ...p, cap: point.cap + Math.PI })) });
}
