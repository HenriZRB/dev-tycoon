import { CONFIG } from './config.js';

/** Ce que font les robots, en toutes lettres. */

/** Ce qu'apporte la maintenance d'un lieu : « +1,5 % » */
export const BONUS = `+${(CONFIG.robots.maintenance * 100).toLocaleString('fr-FR')}\u00a0%`;

/** Ce qu'on peut confier à un robot. */
export const TACHES = {
  tout: { nom: 'Tout faire', texte: 'Colis, montage, contrats : il fait ce qui se présente.' },
  montage: { nom: 'Colis et montage', texte: 'Il va chercher les colis, monte les machines et les allume.' },
  contrats: { nom: 'Contrats', texte: 'Il guette les mails et accepte le meilleur contrat.' },
  maintenance: { nom: 'Maintenance', texte: `Il entretient les machines d’un lieu sans les arrêter : ${BONUS} de gains. Un seul robot par lieu.` },
};

export const nomRobot = (id) => CONFIG.robots.noms[id];
/** « à l'appartement », « au petit hangar », « au data center » */
export const auLieu = (lieu) => (lieu === 'appart' ? 'à l’appartement' : `au ${CONFIG.lieux[lieu].nom.toLowerCase()}`);
const versLieu = (lieu) => (lieu === 'appart' ? 'l’appartement' : `le ${CONFIG.lieux[lieu].nom.toLowerCase()}`);

const PIECES = {
  boitier: 'le boîtier', carteMere: 'la carte mère', processeur: 'le processeur', ventirad: 'le refroidisseur', memoire: 'la mémoire',
  carteGraphique: 'la carte graphique', alimentation: 'l’alimentation', ventilateurs: 'les ventilateurs', tour: 'la tour', palette: 'les palettes', pc: 'le PC',
};

/** Ce qu'il est en train de faire, en une ligne : sur sa page, et au-dessus de lui quand on le vise. */
export function activite(partie, id) {
  const { lieu, actif, role } = partie.robots.robot(id);
  const { ko, absent, tache } = partie.robots.vie(id);
  if (ko) return 'Par terre. Il va se relever';
  if (!actif) return tache?.faire === 'eteint' ? 'Éteint' : 'S’éteint';
  if (absent) return `En route vers ${versLieu(lieu)}`;
  if (!tache) return 'Réfléchit à la suite';
  const { faire, type, rang, raison } = tache;
  const appart = lieu === 'appart';
  const machine = `${appart ? 'PC' : 'tour'} ${(rang ?? 0) + 1}`;
  const de = appart ? `du ${machine}` : `de la ${machine}`;
  const le = appart ? `le ${machine}` : `la ${machine}`;
  const piece = !appart && type === 'carteGraphique' ? 'les cartes graphiques' : PIECES[type];
  switch (faire) {
    case 'chercher': return 'Va chercher un colis';
    case 'apporter': return 'Apporte un colis';
    case 'ouvrir': return 'Ouvre un carton';
    case 'prendre': return `Va chercher ${piece} ${type === 'tour' || type === 'boitier' ? '' : de}`.trim();
    case 'monter': return type === 'tour' || type === 'pc' ? `Installe ${le}` : `Monte ${piece} ${de}`;
    case 'cable': return 'Décroche un câble';
    case 'brancher': return `Branche ${le}`;
    case 'allumer': return `Allume ${le}`;
    case 'poser': return 'Pose ce qu’il tient';
    case 'contrat': return 'Répond à un client';
    case 'controler': return `Vérifie ${le}`;
    case 'nettoyer': return `Dépoussière ${le}`;
    case 'verifier': case 'visser': case 'depoussierer': case 'valider': return 'Fait la maintenance';
    case 'voyager': return `Part vers ${versLieu(tache.vers)}`;
    default:
  }
  if (role === 'contrats') return 'Attend un mail';
  if (role === 'maintenance') return 'Attend qu’une machine tourne ici';
  return { livraison: 'Attend le livreur', courant: `Attend plus de courant pour ${le}`, pieces: `Attend des pièces pour ${le}`, place: 'Attend un emplacement libre' }[raison] ?? 'Attend du travail';
}

/** Ce qu'il a fait depuis qu'il est là. */
export function bilan({ bilan: { montes, contrats } }) {
  const faits = [];
  if (montes) faits.push(montes > 1 ? `${montes} machines montées` : 'une machine montée');
  if (contrats) faits.push(contrats > 1 ? `${contrats} contrats pris` : 'un contrat pris');
  const texte = faits.join(', ');
  return texte && texte[0].toUpperCase() + texte.slice(1);
}

/** Ce qui arrête les robots, pour prévenir le joueur où qu'il soit. */
export const blocage = (partie, { lieu, raison, rang }) => {
  const machine = lieu === 'appart' ? `le PC ${rang + 1}` : `la tour ${rang + 1}`;
  return {
    courant: partie.electriciteSuivante(lieu) ? `Il faut plus de courant ${auLieu(lieu)} pour allumer ${machine}.` : `Le tableau électrique est au maximum ${auLieu(lieu)} : ${machine} attend.`,
    pieces: `Il manque une pièce pour finir ${machine} ${auLieu(lieu)}.`,
    place: `Tes robots n’ont plus de place ${auLieu(lieu)} : débloque un emplacement.`,
  }[raison];
};
