import { CONFIG } from '../config.js';
import { placesGpu } from './machines.js';

/** Ce qu'on peut confier à un robot : tout ; faire grandir l'affaire en achetant lui-même ; colis et montage ; contrats seulement ; la maintenance d'un lieu. */
export const ROLES = ['tout', 'agrandir', 'montage', 'contrats', 'maintenance'];

/** Une partie neuve : uniquement des données simples, prêtes pour JSON. */
export function nouvelEtat() {
  return {
    version: CONFIG.sauvegarde.version,
    temps: 0,
    // Heures du jeu écoulées depuis minuit du premier jour.
    heure: CONFIG.temps.heureDepart,
    argent: CONFIG.depart.argent,
    ia: { version: 0, travail: null },
    lieux: Object.fromEntries(Object.entries(CONFIG.lieux).map(([id, lieu]) => [id, {
      achete: lieu.prix === 0,
      electricite: 0,
      emplacements: lieu.emplacements.map((prix) => ({ ouvert: prix === 0, machine: null })),
    }])),
    // Commandes en route, colis livrés, pièces sorties des colis.
    enRoute: [],
    colis: [],
    pieces: [],
    main: null,
    // Effet du dernier repas : { nom, gain, reste } en secondes, ou null.
    regal: null,
    // Occasion du jour à la boutique de composants : { jour, type, niveau, vendue }, ou null avant la première.
    occasion: null,
    // Trouvailles du brocanteur : { jour, lots: [{ modele, vendu }] }, ou null avant la première.
    brocante: null,
    // Déco posée dans l'appartement
    deco: [],
    // Années où le cadeau de Noël a été donné
    cadeaux: [],
    // Chats adoptés, et secondes de bonne humeur qui restent après un câlin
    chats: [],
    calin: 0,
    contrats: { offres: [], actifs: [], prochain: CONFIG.contrats.premier, numero: 1 },
    // Investisseurs : parts vendues [{ qui, part, montant, objectif: { revenu, reste } | null }], meilleurs gains atteints, rendez-vous.
    capital: { parts: [], sommet: 0, attentes: {}, vu: false },
    // Robots au travail (voir robots.js).
    robots: [],
    // Ceux qui agrandissent l'affaire : la part de l'argent qu'ils laissent au joueur, combien ça fait, et leurs derniers achats. vu : le joueur connaît leur page.
    equipe: { garder: 0, cote: 0, achats: [], vu: false },
    // Pouvoirs : le niveau de ceux qu'on a, celui qu'on a en main, l'énergie. vu : le joueur est déjà entré chez Flottin.
    pouvoirs: { niveaux: {}, choisi: null, energie: CONFIG.pouvoirs.energie.max, vu: false },
    joueur: null,
    numero: 1,
    stats: { gagne: 0, contrats: 0, machines: 0, pieces: 0 },
    // Tout ce qu'on compte pour les défis : { kick: 12, pas: 840, 'plat croissant': 3… }, et ceux déjà réussis.
    compteurs: {},
    defis: [],
    // Neurones pas encore placés, et le niveau de chaque branche du cerveau.
    neurones: 0,
    cerveau: Object.fromEntries(Object.keys(CONFIG.cerveau.branches).map((id) => [id, 0])),
    // Étoiles : combien de fois il a tout revendu, et ce qu'il avait gagné en tout à ce moment-là.
    /** Les coups appris au dojo (voir CONFIG.bagarre.coups). */
    coups: [],
    etoiles: { nombre: 0, depuis: 0, seuil: CONFIG.etoiles.seuil },
    // Cartes graphiques payées avant une hausse de prix, par modèle : { 49: 8 }. Elles se revendent d'après ce qu'elles ont coûté.
    anciennes: {},
  };
}

const estObjet = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const nombre = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const entier = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= min && v <= max;
const niveau = (type, v) => entier(v, 0, CONFIG.pieces[type].modeles.length - 1);

function exiger(condition) {
  if (!condition) throw new Error('sauvegarde invalide');
}

/** « petitHangar/2 » : un emplacement qui existe. */
function estPlace(v) {
  const [lieu, rang] = typeof v === 'string' ? v.split('/') : [];
  return Object.hasOwn(CONFIG.lieux, lieu ?? '') && entier(Number(rang), 0, CONFIG.lieux[lieu].emplacements.length - 1);
}

function lirePiece(p) {
  exiger(estObjet(p) && Object.hasOwn(CONFIG.pieces, p.type) && niveau(p.type, p.niveau) && entier(p.qte, 1, 999));
  return { type: p.type, niveau: p.niveau, qte: p.qte, ...(estPlace(p.pour) ? { pour: p.pour } : {}) };
}

const estDeco = (v) => typeof v === 'string' && Object.hasOwn(CONFIG.deco, v);
const estRepas = (v) => typeof v === 'string' && Object.hasOwn(CONFIG.repas, v);
const estChat = (v) => typeof v === 'string' && Object.hasOwn(CONFIG.chats.liste, v);
const estRobot = (v) => typeof v === 'string' && Object.hasOwn(CONFIG.robots.noms, v);

function lireArticle(a) {
  if (a?.deco) {
    exiger(estDeco(a.deco));
    return { deco: a.deco };
  }
  if (a?.repas) {
    exiger(estRepas(a.repas));
    return { repas: a.repas };
  }
  if (a?.pc) return { pc: lireMachine(a.pc, 'pc') };
  if (a?.chat) {
    exiger(estChat(a.chat));
    return { chat: a.chat };
  }
  if (a?.robot) {
    exiger(estRobot(a.robot));
    return { robot: a.robot };
  }
  return lirePiece(a);
}

function lireMachine(m, genre) {
  if (m === null || m === undefined) return null;
  exiger(estObjet(m) && m.genre === genre);
  const commun = { courant: m.courant === true, reseau: m.reseau === true, marche: m.marche === true, ...(m.repos === true ? { repos: true } : {}) };
  if (genre === 'pc') {
    exiger(estObjet(m.pieces) && Array.isArray(m.gpu));
    const pieces = {};
    for (const type of ['boitier', 'carteMere', 'processeur', 'ventirad', 'memoire', 'alimentation', 'ventilateurs']) {
      const v = m.pieces[type] ?? null;
      exiger(v === null ? type !== 'boitier' : niveau(type, v));
      pieces[type] = v;
    }
    exiger(m.gpu.every((n) => niveau('carteGraphique', n)));
    const machine = { genre, pieces, gpu: [...m.gpu], ...commun };
    exiger(machine.gpu.length <= placesGpu(machine));
    return machine;
  }
  exiger(niveau('tour', m.niveau) && Array.isArray(m.palettes) && m.palettes.length === CONFIG.palettesParTour);
  const palettes = m.palettes.map((p) => {
    if (p === null) return null;
    exiger(estObjet(p) && niveau('palette', p.niveau) && Array.isArray(p.gpu));
    exiger(p.gpu.length <= CONFIG.pieces.palette.modeles[p.niveau].gpu && p.gpu.every((n) => niveau('carteGraphique', n)));
    return { niveau: p.niveau, gpu: [...p.gpu] };
  });
  return { genre, niveau: m.niveau, palettes, ...commun };
}

const lirePosition = (o) => {
  exiger(['x', 'y', 'z'].every((k) => nombre(o[k], -5000, 5000)));
  return { x: o.x, y: o.y, z: o.z, cap: nombre(o.cap, -100, 100) ? o.cap : 0 };
};

function lireContrat(c) {
  exiger(estObjet(c) && entier(c.id, 0) && entier(c.client, 0, 999) && entier(c.part, 1, 100));
  exiger(nombre(c.heures, 0.1, 100) && nombre(c.paie) && nombre(c.reste, 0, 1000));
  // Les contrats d'avant la « marge » prennent la plus petite.
  const marge = nombre(c.marge, 1, 50) ? c.marge : CONFIG.contrats.margeMin;
  return { id: c.id, client: c.client, part: c.part, heures: Math.min(c.heures, Math.max(...CONFIG.contrats.heures)), marge, paie: c.paie, reste: c.reste, lu: c.lu === true };
}

/** Les investisseurs sont arrivés plus tard dans le jeu : une ancienne partie n'en a pas. */
function lireCapital(b, capital) {
  const connu = (qui) => typeof qui === 'string' && Object.hasOwn(CONFIG.investisseurs.liste, qui);
  if (nombre(b.sommet)) capital.sommet = b.sommet;
  capital.vu = b.vu === true;
  for (const [qui, t] of Object.entries(estObjet(b.attentes) ? b.attentes : {})) if (connu(qui) && nombre(t)) capital.attentes[qui] = t;
  for (const p of Array.isArray(b.parts) ? b.parts : []) {
    exiger(estObjet(p) && connu(p.qui) && nombre(p.part, 0.1, CONFIG.investisseurs.liste[p.qui].part) && nombre(p.montant));
    exiger(!capital.parts.some((x) => x.qui === p.qui));
    const objectif = estObjet(p.objectif) && nombre(p.objectif.revenu) && nombre(p.objectif.reste, 0, 36000) ? { revenu: p.objectif.revenu, reste: p.objectif.reste } : null;
    capital.parts.push({ qui: p.qui, part: p.part, montant: p.montant, objectif });
  }
}

/** Ce qu'un robot tenait. Illisible, il repart les mains vides, sans perdre la partie. */
function lireMains(m) {
  try {
    if (['courant', 'reseau'].includes(m?.cable)) return { cable: m.cable };
    if (Array.isArray(m?.colis)) return { colis: m.colis.map(lireArticle) };
    if (m?.pc) return { pc: lireMachine(m.pc, 'pc') };
    return m ? lirePiece(m) : null;
  } catch {
    return null;
  }
}

/** Les robots sont arrivés plus tard : une ancienne partie n'en a pas. Un inconnu ou un double ne bloque rien, et chacun vit dans un lieu à soi. */
function lireRobots(liste, e) {
  const chez = (lieu) => Object.hasOwn(CONFIG.lieux, lieu ?? '') && e.lieux[lieu].achete;
  for (const r of Array.isArray(liste) ? liste : []) {
    if (!estObjet(r) || !estRobot(r.id) || e.robots.some((x) => x.id === r.id)) continue;
    const lieu = chez(r.lieu) ? r.lieu : 'appart';
    const bilan = Object.fromEntries(['montes', 'contrats'].map((cle) => [cle, entier(r.bilan?.[cle], 0) ? r.bilan[cle] : 0]));
    const poste = chez(r.poste) ? r.poste : null;
    // Un seul à la maintenance par lieu, et jamais « partout ».
    const libre = poste && !e.robots.some((x) => x.role === 'maintenance' && x.poste === poste);
    const role = ROLES.includes(r.role) && (r.role !== 'maintenance' || libre) ? r.role : 'tout';
    e.robots.push({ id: r.id, lieu, actif: r.actif !== false, role, poste, main: lireMains(r.main), chantier: entier(r.chantier, 0, e.lieux[lieu].emplacements.length - 1) ? r.chantier : null, bilan });
  }
}

/** Les pouvoirs sont arrivés après tout le reste : ce qu'on ne reconnaît pas est oublié, sans jamais gêner la partie. */
function lirePouvoirs(brut, e) {
  if (!estObjet(brut)) return;
  const { liste, energie } = CONFIG.pouvoirs;
  for (const id of Object.keys(liste)) if (entier(brut.niveaux?.[id], 1, liste[id].prix.length)) e.niveaux[id] = brut.niveaux[id];
  const acquis = Object.keys(e.niveaux);
  e.choisi = acquis.includes(brut.choisi) ? brut.choisi : acquis[0] ?? null;
  if (nombre(brut.energie, 0, energie.max)) e.energie = brut.energie;
  e.vu = brut.vu === true;
}

/** Les cartes payées avant la hausse. Une partie qui ne les a jamais comptées n'a que celles-là : on compte tout ce qu'elle possède. */
function lireAnciennes(brut, e) {
  const { modeles } = CONFIG.pieces.carteGraphique;
  const compter = (n, combien = 1) => { if (modeles[n]?.avant) e.anciennes[n] = (e.anciennes[n] ?? 0) + combien; };
  if (estObjet(brut.anciennes)) {
    for (const [n, combien] of Object.entries(brut.anciennes)) if (entier(combien, 1)) compter(Number(n), combien);
    return;
  }
  const machine = (m) => (m.genre === 'pc' ? m.gpu : m.palettes.flatMap((p) => p?.gpu ?? [])).forEach((n) => compter(n));
  const article = (a) => { if (a.pc) machine(a.pc); else if (a.type === 'carteGraphique') compter(a.niveau, a.qte); };
  for (const l of Object.values(e.lieux)) for (const { machine: m } of l.emplacements) if (m) machine(m);
  for (const m of [e.main, ...e.robots.map((r) => r.main)]) if (m) (m.colis ?? [m]).forEach(article);
  for (const c of [...e.enRoute, ...e.colis]) c.articles.forEach(article);
  e.pieces.forEach(article);
}

/** Défis et cerveau sont arrivés plus tard : une ancienne partie reçoit les neurones des versions déjà entraînées. */
function lireProgres(brut, e) {
  const { branches, cout, versions } = CONFIG.cerveau;
  if (estObjet(brut.compteurs)) for (const [cle, v] of Object.entries(brut.compteurs).slice(0, 200)) if (cle.length < 40 && nombre(v)) e.compteurs[cle] = v;
  e.defis = [...new Set((Array.isArray(brut.defis) ? brut.defis : []).filter((id) => Object.hasOwn(CONFIG.defis, id)))];
  if (estObjet(brut.etoiles) && entier(brut.etoiles.nombre, 0, CONFIG.etoiles.gains.length) && nombre(brut.etoiles.depuis, 0, e.stats.gagne)) {
    // Une partie d'avant le nouveau seuil garde, pour cette vie, celui qu'elle affichait.
    const { nombre: n, depuis, seuil } = brut.etoiles;
    const { avant } = CONFIG.etoiles;
    e.etoiles = { nombre: n, depuis, seuil: nombre(seuil, 1) ? seuil : avant.seuil * avant.pas ** n };
  }
  if (Array.isArray(brut.coups)) e.coups = Object.keys(CONFIG.bagarre.coups).filter((id) => brut.coups.includes(id));
  if (!estObjet(brut.cerveau)) {
    e.neurones = versions.slice(0, e.ia.version + 1).reduce((s, n) => s + n, 0);
    return;
  }
  for (const id of Object.keys(branches)) if (entier(brut.cerveau[id], 0, cout.length)) e.cerveau[id] = brut.cerveau[id];
  if (entier(brut.neurones, 0, 999)) e.neurones = brut.neurones;
}

/**
 * Le réglage de l'équipe et ses trois derniers achats. Avant elle, un interrupteur « Achats automatiques » (automatique) valait pour tous :
 * allumé, les robots qui faisaient tout passent au rôle qui le remplace.
 */
function lireEquipe(brut, ancien, e) {
  e.equipe.vu = (brut ?? ancien)?.vu === true;
  if (ancien?.achats === true) for (const r of e.robots) if (r.role === 'tout') r.role = 'agrandir';
  if (!estObjet(brut)) return;
  if (CONFIG.robots.garder.includes(brut.garder)) e.equipe.garder = brut.garder;
  if (nombre(brut.cote, 0, e.argent)) e.equipe.cote = brut.cote;
  for (const a of Array.isArray(brut.achats) ? brut.achats.slice(0, 3) : []) {
    try {
      exiger(estObjet(a) && typeof a.but === 'string' && Object.hasOwn(CONFIG.lieux, a.lieu) && nombre(a.cout) && nombre(a.temps));
      e.equipe.achats.push({ but: a.but, lieu: a.lieu, rang: entier(a.rang, 0, 999) ? a.rang : null, articles: a.articles.map(lirePiece), cout: a.cout, temps: a.temps });
    } catch {
      // Un achat illisible manque au journal, rien de plus.
    }
  }
}

/** Relit une sauvegarde champ par champ. Renvoie null si elle est abîmée ou d'une autre version. */
export function restaurerEtat(brut) {
  try {
    exiger(estObjet(brut) && brut.version === CONFIG.sauvegarde.version);
    const e = nouvelEtat();
    exiger(nombre(brut.temps) && nombre(brut.heure) && nombre(brut.argent));
    Object.assign(e, { temps: brut.temps, heure: brut.heure, argent: brut.argent });

    exiger(estObjet(brut.ia) && entier(brut.ia.version, 0, CONFIG.ia.versions.length - 1));
    e.ia.version = brut.ia.version;
    if (nombre(brut.ia.travail)) e.ia.travail = brut.ia.travail;

    exiger(estObjet(brut.lieux));
    for (const [id, lieu] of Object.entries(CONFIG.lieux)) {
      const b = brut.lieux[id];
      if (b === undefined) continue;
      exiger(estObjet(b) && entier(b.electricite, 0, lieu.electricite.length - 1) && Array.isArray(b.emplacements));
      e.lieux[id].achete = lieu.prix === 0 || b.achete === true;
      e.lieux[id].electricite = b.electricite;
      b.emplacements.slice(0, lieu.emplacements.length).forEach((p, i) => {
        exiger(estObjet(p));
        e.lieux[id].emplacements[i] = { ouvert: lieu.emplacements[i] === 0 || p.ouvert === true, machine: lireMachine(p.machine, lieu.machine) };
      });
    }

    const liste = (v) => {
      exiger(Array.isArray(v ?? []));
      return v ?? [];
    };
    e.enRoute = liste(brut.enRoute).map((c) => {
      exiger(estObjet(c) && Object.hasOwn(CONFIG.lieux, c.lieu) && nombre(c.reste, 0, 600));
      return { lieu: c.lieu, reste: c.reste, articles: liste(c.articles).map(lireArticle) };
    });
    e.colis = liste(brut.colis).map((c) => {
      exiger(estObjet(c) && entier(c.id, 0));
      // nu : un PC ou un croissant posé tel quel, sans carton. laisse : un robot l'a lâché, un robot le reprendra.
      return { id: c.id, articles: liste(c.articles).map(lireArticle), ...lirePosition(c), ...(c.nu === true ? { nu: true } : {}), ...(c.laisse === true ? { laisse: true } : {}) };
    });
    e.pieces = liste(brut.pieces).map((p) => ({ id: entier(p?.id, 0) ? p.id : 0, ...lirePiece(p), ...lirePosition(p) }));
    if (brut.main) {
      if (estObjet(brut.main) && brut.main.cable && ['courant', 'reseau'].includes(brut.main.cable)) e.main = { cable: brut.main.cable };
      else if (Array.isArray(brut.main?.colis)) e.main = { colis: brut.main.colis.map(lireArticle) };
      else if (brut.main.boisson) {
        exiger(Object.hasOwn(CONFIG.boissons.liste, brut.main.boisson));
        e.main = { boisson: brut.main.boisson };
      } else if (brut.main.deco || brut.main.repas) e.main = lireArticle(brut.main);
      else if (brut.main?.pc) e.main = { pc: lireMachine(brut.main.pc, 'pc') };
      else e.main = lirePiece(brut.main);
    }

    if (estObjet(brut.regal) && estRepas(brut.regal.nom) && nombre(brut.regal.gain, 0, 1) && nombre(brut.regal.reste, 0, CONFIG.regalMax)) {
      e.regal = { nom: brut.regal.nom, gain: brut.regal.gain, reste: brut.regal.reste };
    }

    const { occasion } = brut;
    if (estObjet(occasion) && entier(occasion.jour, 0) && Object.hasOwn(CONFIG.pieces, occasion.type) && niveau(occasion.type, occasion.niveau)) {
      e.occasion = { jour: occasion.jour, type: occasion.type, niveau: occasion.niveau, vendue: occasion.vendue === true };
    }

    const { brocante } = brut;
    if (estObjet(brocante) && entier(brocante.jour, 0) && Array.isArray(brocante.lots) && brocante.lots.length === 3 && brocante.lots.every((l) => estObjet(l) && estDeco(l.modele))) {
      e.brocante = { jour: brocante.jour, lots: brocante.lots.map((l) => ({ modele: l.modele, vendu: l.vendu === true })) };
    }

    e.deco = liste(brut.deco).map((d) => {
      exiger(estObjet(d) && entier(d.id, 0) && estDeco(d.modele));
      exiger([undefined, null, 'nord', 'sud', 'est', 'ouest'].includes(d.mur));
      return { id: d.id, modele: d.modele, ...lirePosition(d), mur: d.mur ?? null, sur: entier(d.sur, 0) ? d.sur : null, eteint: d.eteint === true };
    });

    e.chats = [...new Set(liste(brut.chats).filter(estChat))].slice(0, CONFIG.chats.max);
    if (nombre(brut.calin, 0, CONFIG.chats.calin.duree)) e.calin = brut.calin;
    e.cadeaux = liste(brut.cadeaux).filter((annee) => entier(annee, 2026, 2200));

    exiger(estObjet(brut.contrats));
    e.contrats.offres = liste(brut.contrats.offres).map(lireContrat);
    e.contrats.actifs = liste(brut.contrats.actifs).map(lireContrat);
    if (nombre(brut.contrats.prochain, 0, 600)) e.contrats.prochain = brut.contrats.prochain;
    if (entier(brut.contrats.numero, 1)) e.contrats.numero = brut.contrats.numero;
    if (entier(brut.numero, 1)) e.numero = brut.numero;

    if (estObjet(brut.capital)) lireCapital(brut.capital, e.capital);
    lireRobots(brut.robots, e);
    lirePouvoirs(brut.pouvoirs, e.pouvoirs);
    lireEquipe(brut.equipe, brut.automatique, e);

    if (estObjet(brut.joueur)) {
      try {
        e.joueur = { ...lirePosition(brut.joueur), tangage: nombre(brut.joueur.tangage, -2, 2) ? brut.joueur.tangage : 0 };
      } catch {
        e.joueur = null;
      }
    }
    for (const cle of Object.keys(e.stats)) if (nombre(brut.stats?.[cle])) e.stats[cle] = brut.stats[cle];
    lireProgres(brut, e);
    lireAnciennes(brut, e);
    return e;
  } catch {
    return null;
  }
}
