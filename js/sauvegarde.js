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

/** Ce que cet onglet a lu ou écrit en dernier. */
let connue = null;

export function charger(stockage = stockageParDefaut()) {
  try {
    const texte = stockage?.getItem(CONFIG.sauvegarde.cle);
    connue = texte ?? null;
    return texte ? restaurerEtat(JSON.parse(texte)) : null;
  } catch {
    return null;
  }
}

export function enregistrer(etat, stockage = stockageParDefaut()) {
  try {
    if (!stockage) return false;
    const texte = JSON.stringify(etat);
    stockage.setItem(CONFIG.sauvegarde.cle, texte);
    connue = texte;
    return true;
  } catch {
    return false;
  }
}

/** Un autre onglet a-t-il continué la partie depuis notre dernière sauvegarde ? */
export function depassee(stockage = stockageParDefaut()) {
  try {
    const texte = stockage?.getItem(CONFIG.sauvegarde.cle);
    return Boolean(texte) && texte !== connue;
  } catch {
    return false;
  }
}

/** Réglages de l'appareil : ils survivent à une nouvelle partie. */
const CLE_REGLAGES = 'ia-factory:reglages';

export function chargerReglages(stockage = stockageParDefaut()) {
  try {
    const r = JSON.parse(stockage?.getItem(CLE_REGLAGES) ?? '{}');
    return { muet: r.muet === true, vibrations: r.vibrations !== false, sensibilite: typeof r.sensibilite === 'number' ? Math.min(3, Math.max(0.3, r.sensibilite)) : 1 };
  } catch {
    return { muet: false, vibrations: true, sensibilite: 1 };
  }
}

export function enregistrerReglages(reglages, stockage = stockageParDefaut()) {
  try {
    stockage?.setItem(CLE_REGLAGES, JSON.stringify(reglages));
  } catch {
    // Sans stockage, le réglage vaut pour la session en cours.
  }
}

/*
 * Sur iPhone, le jeu posé sur l'écran d'accueil a son propre stockage, vide au départ.
 * La partie voyage donc dans l'adresse de la page, et n'est lue que s'il n'y en a pas déjà une.
 */
const MARQUE = '#partie=';

export function versAdresse(etat) {
  const octets = new TextEncoder().encode(JSON.stringify(etat));
  let binaire = '';
  for (const o of octets) binaire += String.fromCharCode(o);
  return MARQUE + btoa(binaire).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function depuisAdresse(ancre) {
  if (!ancre?.startsWith(MARQUE)) return null;
  try {
    const binaire = atob(ancre.slice(MARQUE.length).replaceAll('-', '+').replaceAll('_', '/'));
    return restaurerEtat(JSON.parse(new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0)))));
  } catch {
    return null;
  }
}
