import { CONFIG } from '../config.js';
import { placesGpu } from './machines.js';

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
    // Déco posée dans l'appartement
    deco: [],
    contrats: { offres: [], actifs: [], prochain: CONFIG.contrats.premier, numero: 1 },
    joueur: null,
    numero: 1,
    stats: { gagne: 0, contrats: 0, machines: 0, pieces: 0 },
  };
}

const estObjet = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const nombre = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const entier = (v, min, max = Number.MAX_SAFE_INTEGER) => Number.isInteger(v) && v >= min && v <= max;
const niveau = (type, v) => entier(v, 0, CONFIG.pieces[type].modeles.length - 1);

function exiger(condition) {
  if (!condition) throw new Error('sauvegarde invalide');
}

function lirePiece(p) {
  exiger(estObjet(p) && Object.hasOwn(CONFIG.pieces, p.type) && niveau(p.type, p.niveau) && entier(p.qte, 1, 999));
  return { type: p.type, niveau: p.niveau, qte: p.qte };
}

const estDeco = (v) => typeof v === 'string' && Object.hasOwn(CONFIG.deco, v);

function lireArticle(a) {
  if (a?.deco) {
    exiger(estDeco(a.deco));
    return { deco: a.deco };
  }
  if (a?.pc) return { pc: lireMachine(a.pc, 'pc') };
  return lirePiece(a);
}

function lireMachine(m, genre) {
  if (m === null || m === undefined) return null;
  exiger(estObjet(m) && m.genre === genre);
  const commun = { courant: m.courant === true, reseau: m.reseau === true, marche: m.marche === true };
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
  exiger(['x', 'y', 'z'].every((k) => nombre(o[k], -500, 500)));
  return { x: o.x, y: o.y, z: o.z, cap: nombre(o.cap, -100, 100) ? o.cap : 0 };
};

function lireContrat(c) {
  exiger(estObjet(c) && entier(c.id, 0) && entier(c.client, 0, 999) && entier(c.part, 1, 100));
  exiger(nombre(c.heures, 0.1, 100) && nombre(c.paie) && nombre(c.reste, 0, 1000));
  // Les contrats d'avant la « marge » prennent la plus petite.
  const marge = nombre(c.marge, 1, 50) ? c.marge : CONFIG.contrats.margeMin;
  return { id: c.id, client: c.client, part: c.part, heures: Math.min(c.heures, Math.max(...CONFIG.contrats.heures)), marge, paie: c.paie, reste: c.reste, lu: c.lu === true };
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
      // nu : un PC posé tel quel, sans carton.
      return { id: c.id, articles: liste(c.articles).map(lireArticle), ...lirePosition(c), ...(c.nu === true ? { nu: true } : {}) };
    });
    e.pieces = liste(brut.pieces).map((p) => ({ id: entier(p?.id, 0) ? p.id : 0, ...lirePiece(p), ...lirePosition(p) }));
    if (brut.main) {
      if (estObjet(brut.main) && brut.main.cable && ['courant', 'reseau'].includes(brut.main.cable)) e.main = { cable: brut.main.cable };
      else if (Array.isArray(brut.main?.colis)) e.main = { colis: brut.main.colis.map(lireArticle) };
      else if (brut.main.boisson) {
        exiger(Object.hasOwn(CONFIG.boissons.liste, brut.main.boisson));
        e.main = { boisson: brut.main.boisson };
      } else if (brut.main.deco) e.main = lireArticle(brut.main);
      else if (brut.main?.pc) e.main = { pc: lireMachine(brut.main.pc, 'pc') };
      else e.main = lirePiece(brut.main);
    }

    e.deco = liste(brut.deco).map((d) => {
      exiger(estObjet(d) && entier(d.id, 0) && estDeco(d.modele));
      exiger([undefined, null, 'nord', 'sud', 'est', 'ouest'].includes(d.mur));
      return { id: d.id, modele: d.modele, ...lirePosition(d), mur: d.mur ?? null, sur: entier(d.sur, 0) ? d.sur : null, eteint: d.eteint === true };
    });

    exiger(estObjet(brut.contrats));
    e.contrats.offres = liste(brut.contrats.offres).map(lireContrat);
    e.contrats.actifs = liste(brut.contrats.actifs).map(lireContrat);
    if (nombre(brut.contrats.prochain, 0, 600)) e.contrats.prochain = brut.contrats.prochain;
    if (entier(brut.contrats.numero, 1)) e.contrats.numero = brut.contrats.numero;
    if (entier(brut.numero, 1)) e.numero = brut.numero;

    if (estObjet(brut.joueur)) {
      try {
        e.joueur = { ...lirePosition(brut.joueur), tangage: nombre(brut.joueur.tangage, -2, 2) ? brut.joueur.tangage : 0 };
      } catch {
        e.joueur = null;
      }
    }
    for (const cle of Object.keys(e.stats)) if (nombre(brut.stats?.[cle])) e.stats[cle] = brut.stats[cle];
    return e;
  } catch {
    return null;
  }
}
