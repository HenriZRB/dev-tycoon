import { CONFIG } from '../config.js';
import { niveauMax } from './etat.js';

/** Calculs purs sur l'état : production, revenus et prix. Rien ici ne modifie l'état. */

export const projetCourant = (etat) => CONFIG.projets[etat.publies] ?? null;

export const projetsPublies = (etat) => CONFIG.projets.slice(0, etat.publies);

export const ramTotale = (etat) => CONFIG.boutique.ram[etat.materiel.ram].go;

export const cpuTotal = (etat) => CONFIG.boutique.cpu[etat.materiel.cpu].puissance;

/** Deuxième écran et café, appliqués à toute la production de code. */
export function multiplicateurCode(etat) {
  const { ecran, cafe } = CONFIG.boutique;
  return (etat.materiel.ecran > 0 ? ecran.multiplicateur : 1)
    * (etat.cafe.effet > 0 ? cafe.multiplicateur : 1);
}

export function lignesParClic(etat) {
  const base = CONFIG.clic.lignes + etat.materiel.chaise * CONFIG.boutique.chaise.lignes;
  return base * multiplicateurCode(etat);
}

/** Lignes par seconde écrites par le codeur IA. */
export function lignesAuto(etat) {
  const niveau = etat.materiel.codeur;
  if (niveau === 0) return 0;
  return CONFIG.boutique.codeur.lignes[niveau - 1] * multiplicateurCode(etat);
}

/** Euros par seconde rapportés par les applis publiées. */
export function revenuPassif(etat) {
  return projetsPublies(etat).reduce((somme, projet) => somme + projet.revenu, 0);
}

export function prixCafe(etat) {
  const { secondesDeRevenu, prixMin } = CONFIG.boutique.cafe;
  return Math.max(prixMin, Math.ceil(revenuPassif(etat) * secondesDeRevenu));
}

/** Prix du prochain niveau d'un article, ou null s'il est au maximum. */
export function prixSuivant(etat, article) {
  if (article === 'cafe') return prixCafe(etat);
  const niveau = etat.materiel[article];
  if (niveau >= niveauMax(article)) return null;
  const { ram, cpu, chaise, ecran, codeur } = CONFIG.boutique;
  switch (article) {
    case 'ram': return ram[niveau + 1].prix;
    case 'cpu': return cpu[niveau + 1].prix;
    case 'chaise': return chaise.prix[niveau];
    case 'ecran': return ecran.prix;
    case 'codeur': return codeur.prix[niveau];
    default: return null;
  }
}

export const projetPret = (etat) => {
  const projet = projetCourant(etat);
  return projet !== null && etat.lignesProjet >= projet.lignes;
};
