import { MARCHE } from '../../../textes.js';
import { ETALS } from './plan.js';

/** Ceux du marché : derrière chaque étal, un marchand ; devant, un client ou deux. repos : ce qu'il fait en attendant. */
const MARCHANDS = {
  primeur: { tenue: ['court', 'casquette', 'moustache', 'tablier'], couleurs: { haut: '#e9e2d2', manche: '#d9a27c', bas: '#4a5568', cheveux: '#4a3122', accent: '#2c6b48', peau: '#d9a27c', chaussures: '#5a3b2a' }, taille: 1.03, repos: 'debout' },
  fleuriste: { tenue: ['chignon', 'lunettes', 'tablier'], couleurs: { haut: '#f3ece0', manche: '#f3ece0', bas: '#3b4a3f', cheveux: '#93442a', accent: '#cf6480', peau: '#f2c9a8', chaussures: '#2a2c31' }, taille: 0.96, repos: 'debout' },
  crepier: { tenue: ['court', 'bonnet', 'barbe', 'tablier'], couleurs: { haut: '#23303f', manche: '#23303f', bas: '#2e3440', cheveux: '#7a5230', accent: '#2c5f94', peau: '#e8b48f', chaussures: '#2a2c31' }, taille: 1.01, repos: 'petrir' },
  brocante: { tenue: ['boucles', 'lunettes', 'veste', 'echarpe'], couleurs: { haut: '#e2ab3f', bas: '#54404a', cheveux: '#d3d0ca', accent: '#8a4a58', peau: '#8a5636', chaussures: '#5a3b2a' }, taille: 0.98, repos: 'debout' },
};

const CLIENTS = {
  primeur: [{ tenue: ['long', 'sac', 'echarpe'], couleurs: { haut: '#2f6470', bas: '#6b5a48', cheveux: '#1c1a1c', accent: '#e2ab3f', peau: '#b57a52', chaussures: '#f1efe9' }, taille: 0.97 }],
  fleuriste: [{ tenue: ['court', 'barbe', 'veste'], couleurs: { haut: '#8a8f96', bas: '#2e3440', cheveux: '#2a1c16', accent: '#c9553a', peau: '#d39c74', chaussures: '#5a3b2a' }, taille: 1.04 }],
  crepier: [
    { tenue: ['chignon', 'jupe', 'veste'], couleurs: { haut: '#d98f86', bas: '#4d5b7c', jambe: '#e8b48f', cheveux: '#b98a4a', accent: '#f0ece2', peau: '#e8b48f', chaussures: '#f1efe9' }, taille: 0.94 },
    { tenue: ['court', 'casquette', 'sac'], couleurs: { haut: '#7a8f63', bas: '#4a5568', cheveux: '#1c1a1c', accent: '#c9553a', peau: '#6b4029', chaussures: '#f1efe9' }, taille: 0.99, mange: true },
  ],
  brocante: [{ tenue: ['court', 'lunettes', 'echarpe'], couleurs: { haut: '#31363d', bas: '#8a8f96', cheveux: '#8a8580', accent: '#2f6470', peau: '#f2c9a8', chaussures: '#2a2c31' }, taille: 1.0 }],
};

/** Installe tout le monde. Rend { vendeurs, equipe }, comme les attend Commerces3D. */
export function installerMarche(gens) {
  const [vendeurs, equipe] = [{}, []];
  for (const [id, { marchand, clients }] of Object.entries(ETALS)) {
    const { repos, ...modele } = MARCHANDS[id];
    const personne = Object.assign(gens.ajouter(modele), { x: marchand.x, z: marchand.z, cap: marchand.cap, attitude: repos, lieu: 'marche' });
    vendeurs[id] = { personne, accueil: marchand, axe: marchand.axe, bornes: marchand.bornes, repos, bonjour: MARCHE[id].bonjour, etat: 'attend', reste: 0, salue: false };
    equipe.push(personne);
    clients.forEach(({ x, z, cap }, i) => {
      const { mange, ...habits } = CLIENTS[id][i];
      const p = Object.assign(gens.ajouter(habits), { x, z, cap, lieu: 'marche' });
      // Celui du tonneau mange sa crêpe : de temps en temps, une bouchée.
      if (mange) p.vivre = (temps) => { p.attitude = temps % 7 < 1.8 ? 'boire' : 'debout'; };
      equipe.push(p);
    });
  }
  return { vendeurs, equipe };
}
