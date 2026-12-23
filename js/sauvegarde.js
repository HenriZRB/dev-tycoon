import { CONFIG } from './config.js';
import { restaurerEtat } from './logique/etat.js';

/**
 * Sauvegarde dans localStorage. Toute erreur (stockage bloqué, données abîmées)
 * est absorbée : au pire, le jeu repart d'une partie neuve.
 */
function stockageParDefaut() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function charger(stockage = stockageParDefaut()) {
  try {
    const texte = stockage?.getItem(CONFIG.sauvegarde.cle);
    return texte ? restaurerEtat(JSON.parse(texte)) : null;
  } catch {
    return null;
  }
}

export function enregistrer(etat, stockage = stockageParDefaut()) {
  try {
    if (!stockage) return false;
    stockage.setItem(CONFIG.sauvegarde.cle, JSON.stringify(etat));
    return true;
  } catch {
    return false;
  }
}

/** Réglages de l'appareil : ils survivent à une nouvelle partie. */
const CLE_REGLAGES = 'ia-factory:reglages';

export function chargerReglages(stockage = stockageParDefaut()) {
  try {
    const r = JSON.parse(stockage?.getItem(CLE_REGLAGES) ?? '{}');
    return { muet: r.muet === true, sensibilite: typeof r.sensibilite === 'number' ? Math.min(3, Math.max(0.3, r.sensibilite)) : 1 };
  } catch {
    return { muet: false, sensibilite: 1 };
  }
}

export function enregistrerReglages(reglages, stockage = stockageParDefaut()) {
  try {
    stockage?.setItem(CLE_REGLAGES, JSON.stringify(reglages));
  } catch {
    // Sans stockage, le réglage vaut pour la session en cours.
  }
}
