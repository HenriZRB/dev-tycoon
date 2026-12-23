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

/** Le bouton muet a sa propre clé : il survit à une nouvelle partie. */
const CLE_MUET = 'dev-tycoon:muet';

export function chargerMuet(stockage = stockageParDefaut()) {
  try {
    return stockage?.getItem(CLE_MUET) === '1';
  } catch {
    return false;
  }
}

export function enregistrerMuet(muet, stockage = stockageParDefaut()) {
  try {
    stockage?.setItem(CLE_MUET, muet ? '1' : '0');
  } catch {
    // Sans stockage, le réglage vaut pour la session en cours.
  }
}
