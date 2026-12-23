import { CONFIG } from '../config.js';

/** Une partie neuve. L'état ne contient que des données simples, prêtes pour JSON. */
export function nouvelEtat() {
  return {
    version: CONFIG.sauvegarde.version,
    temps: 0,
    argent: CONFIG.depart.argent,
    // Nombre de projets publiés : ils le sont toujours dans l'ordre de CONFIG.projets.
    publies: 0,
    lignesProjet: 0,
    // Niveau de chaque matériel, 0 = matériel de départ.
    materiel: { ram: 0, cpu: 0, chaise: 0, ecran: 0, codeur: 0 },
    cafe: { effet: 0, recharge: 0 },
    stats: { clics: 0, lignes: 0, gagne: 0, cafes: 0 },
  };
}

const estObjet = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const estNombre = (v, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const estEntier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

export function niveauMax(article) {
  const { ram, cpu, chaise, codeur } = CONFIG.boutique;
  switch (article) {
    case 'ram': return ram.length - 1;
    case 'cpu': return cpu.length - 1;
    case 'chaise': return chaise.prix.length;
    case 'ecran': return 1;
    case 'codeur': return codeur.prix.length;
    default: return 0;
  }
}

/**
 * Relit une sauvegarde champ par champ.
 * Renvoie un état sain, ou null si quoi que ce soit cloche.
 */
export function restaurerEtat(brut) {
  if (!estObjet(brut) || brut.version !== CONFIG.sauvegarde.version) return null;
  const etat = nouvelEtat();

  if (!estNombre(brut.temps) || !estNombre(brut.argent)) return null;
  etat.temps = brut.temps;
  etat.argent = brut.argent;

  if (!estEntier(brut.publies, 0, CONFIG.projets.length)) return null;
  etat.publies = brut.publies;

  const projet = CONFIG.projets[etat.publies];
  if (!estNombre(brut.lignesProjet, 0, projet ? projet.lignes : 0)) return null;
  etat.lignesProjet = brut.lignesProjet;

  if (!estObjet(brut.materiel)) return null;
  for (const article of Object.keys(etat.materiel)) {
    if (!estEntier(brut.materiel[article], 0, niveauMax(article))) return null;
    etat.materiel[article] = brut.materiel[article];
  }

  const { duree, recharge } = CONFIG.boutique.cafe;
  if (!estObjet(brut.cafe)) return null;
  if (!estNombre(brut.cafe.effet, 0, duree) || !estNombre(brut.cafe.recharge, 0, recharge)) return null;
  etat.cafe = { effet: brut.cafe.effet, recharge: brut.cafe.recharge };

  // Une statistique absente n'invalide pas la partie, une statistique absurde si.
  const stats = brut.stats ?? {};
  if (!estObjet(stats)) return null;
  for (const cle of Object.keys(etat.stats)) {
    const valeur = stats[cle] ?? 0;
    if (!estNombre(valeur)) return null;
    etat.stats[cle] = valeur;
  }

  return etat;
}
