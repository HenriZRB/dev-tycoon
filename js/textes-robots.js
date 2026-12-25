import { CONFIG } from './config.js';
import { nomPiece } from './logique/machines.js';

/** Ce que font les robots, en toutes lettres. */

/** Ce qu'apporte la maintenance d'un lieu : « +1,5 % » */
export const BONUS = `+${(CONFIG.robots.maintenance * 100).toLocaleString('fr-FR')}\u00a0%`;

/** Ce qu'on peut confier à un robot. */
export const TACHES = {
  tout: { nom: 'Tout faire', texte: 'Colis, montage, contrats : il fait ce qui se présente.' },
  agrandir: { nom: 'Agrandir', texte: 'Dès que l’argent suffit, il achète ce qui rapporte le plus, le monte et l’allume. À plusieurs, ils s’organisent. Il prend aussi les contrats.' },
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
    case 'poser': return raison === 'revendre' ? 'Revend une ancienne pièce' : 'Pose ce qu’il tient';
    case 'commander': return { lieu: 'Achète un nouveau lieu', emplacement: 'Ouvre un emplacement', electricite: 'Commande plus de courant' }[type] ?? 'Passe la commande';
    case 'tenir': return `Tient ${le}`;
    case 'contrat': return 'Répond à un client';
    case 'controler': return `Vérifie ${le}`;
    case 'nettoyer': return `Dépoussière ${le}`;
    case 'verifier': case 'visser': case 'depoussierer': case 'valider': return 'Fait la maintenance';
    case 'voyager': return `Part vers ${versLieu(tache.vers)}`;
    default:
  }
  if (role === 'contrats') return 'Attend un mail';
  if (role === 'maintenance') return 'Attend qu’une machine tourne ici';
  if (raison === 'equipe') return `Attend pour monter ${piece}`;
  if (role === 'agrandir' && raison === 'rien') return 'Attend l’argent du prochain achat';
  return { livraison: 'Attend le livreur', courant: `Attend plus de courant pour ${le}`, pieces: `Attend des pièces pour ${le}`, place: 'Attend un emplacement libre' }[raison] ?? 'Attend du travail';
}

/** Ce que contient une commande de l'équipe : « Tour 10 kW, 4 palettes, 16 N100 », « PC avec GX 90 », « 2 GX 95, Alim 1200 W ». */
function contenu(articles) {
  const nom = ({ type, niveau, qte }) => (type === 'palette' ? `${qte} palette${qte > 1 ? 's' : ''}` : `${qte > 1 ? `${qte} ` : ''}${nomPiece(type, niveau)}`);
  if (!articles.some((a) => a.type === 'boitier')) return articles.map(nom).join(', ');
  const cartes = articles.find((a) => a.type === 'carteGraphique');
  return cartes ? `PC avec ${nom(cartes)}` : 'De quoi finir un PC';
}

/** Ce que l'équipe achète et pour où, puis ce qu'elle en dit au joueur. */
export const nomAchat = ({ but, lieu, articles }) => (but === 'lieu' ? CONFIG.lieux[lieu].nom : `${{ emplacement: 'Un emplacement', electricite: 'Plus de courant' }[but] ?? contenu(articles)} ${auLieu(lieu)}`);
export function annonceAchat(id, achat) {
  const { but, lieu } = achat;
  const ici = auLieu(lieu);
  return `${nomRobot(id)} ${{ lieu: `a acheté un lieu : ${nomAchat(achat).toLowerCase()}`, emplacement: `ouvre un emplacement ${ici}`, electricite: `fait monter le courant ${ici}` }[but] ?? `commande ${ici} : ${contenu(achat.articles)}`}.`;
}

/** Dans combien de temps ils pourront payer le prochain achat : « encore 40 s », « encore 3 min ». */
export function delai(partie) {
  const { robots } = partie;
  const s = robots.attente();
  if (robots.plan.etape === 'monter') return 'dès que les colis arrivés seront montés';
  if (robots.plan.etape === 'commander' || s < 1) return 'l’un d’eux passe la commande';
  if (s > 5400) return 'dans longtemps';
  return s <= 55 ? `encore ${Math.ceil(s / 5) * 5}\u00a0s` : `encore ${Math.round(s / 60)}\u00a0min`;
}

/** Ce que le joueur peut leur demander de garder de côté, dans l'ordre de CONFIG.robots.garder. */
export const GARDER = ['Rien', 'Un quart', 'La moitié'];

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
