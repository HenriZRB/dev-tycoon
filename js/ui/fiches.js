import { CONFIG } from '../config.js';
import { entier, nombre } from './dom.js';

/** Points forts d'un modèle, en quelques mots. */
export function pointsForts(type, m) {
  switch (type) {
    case 'carteGraphique': return [`${nombre(m.tf)} TF`, `${entier(m.watts)} W`];
    case 'processeur': return [`Puissance ×${nombre(m.bonus)}`, `${m.watts} W`];
    case 'memoire': return [`Puissance ×${String(m.bonus).replace('.', ',')}`];
    case 'carteMere': return [m.bonus > 1 ? `Puissance ×${String(m.bonus).replace('.', ',')}` : 'Pour tout PC'];
    case 'ventirad':
    case 'ventilateurs': return [`Évacue ${m.froid} W de chaleur`];
    case 'alimentation': return [`${entier(m.watts)} W disponibles`];
    case 'boitier': return [m.gpu > 1 ? `${m.gpu} cartes graphiques` : '1 carte graphique', `Évacue ${m.froid} W`];
    case 'tour': return [`${entier(m.watts)} W disponibles`, `${CONFIG.palettesParTour} palettes`];
    case 'palette': return [`${m.gpu} cartes`, `Puissance ×${String(m.bonus).replace('.', ',')}`];
    default: return [];
  }
}
