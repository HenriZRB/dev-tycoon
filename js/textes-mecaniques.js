/** Les défis, le cerveau et les événements, en toutes lettres. */

/** [titre, ce qu'il faut faire] */
export const DEFIS = {
  demarrage: ['Ça démarre', 'Allume ta première machine'],
  quatuor: ['Quatuor', 'Fais tourner quatre PC à l’appartement'],
  hangar: ['Voir plus grand', 'Allume une tour dans un hangar'],
  dixTours: ['Petite forêt', 'Fais tourner dix tours'],
  foret: ['Grande forêt', 'Fais tourner quarante tours'],
  cent: ['Ça chauffe', 'Atteins 100 TF'],
  mille: ['Gros moteur', 'Atteins 1 000 TF'],
  dixMille: ['Centrale', 'Atteins 10 000 TF'],
  centMille: ['On t’entend de loin', 'Atteins 100 000 TF'],
  million: ['Le million', 'Atteins un million de TF'],
  mainsNoires: ['Les mains dans le cambouis', 'Monte 60 pièces toi-même'],
  tirelire: ['Tirelire', 'Gagne 10 000 € en tout'],
  coffre: ['Coffre-fort', 'Gagne un million en tout'],
  empire: ['Empire', 'Gagne cent millions en tout'],
  planete: ['La planète est à toi', 'Gagne dix milliards en tout'],
  contrat: ['Premier client', 'Termine un contrat'],
  commercial: ['Bon commercial', 'Termine 10 contrats'],
  requin: ['Requin', 'Termine 50 contrats'],
  legendeMails: ['Légende des mails', 'Termine 250 contrats'],
  bagarre: ['Premier round', 'Gagne une bagarre avec un passant'],
  champion: ['Champion du quartier', 'Gagne quinze bagarres'],
  etoile: ['Nouvelle vie', 'Revends toute ton entreprise contre une étoile'],
  constellation: ['Constellation', 'Aie trois étoiles'],
  associe: ['Associés', 'Convaincs un investisseur'],
  maitre: ['Seul maître à bord', 'Rachète la part d’un investisseur'],
  collegue: ['Nouveau collègue', 'Mets un robot au travail'],
  equipe: ['Équipe au complet', 'Aie cinq robots'],
  entretien: ['Tout brille', 'Un robot à la maintenance dans trois lieux'],
  kick: ['Pardon, c’est parti tout seul', 'Mets un kick à un robot'],
  kicks: ['Pied d’or', 'Mets 50 kicks'],
  claque: ['La première claque', 'Mets un slap à un robot'],
  claques: ['Main de fer', 'Mets 50 slaps'],
  jongleur: ['Jongleur', 'Trois coups de suite au même robot, sans le laisser souffler'],
  ronron: ['Ronron', 'Fais dix câlins à un chat'],
  moustaches: ['Double moustache', 'Adopte deux chats'],
  gourmand: ['Fin gourmet', 'Goûte huit choses différentes'],
  soif: ['Grand soif', 'Vide dix canettes'],
  sieste: ['Sieste de champion', 'Passe trois minutes au lit'],
  deco: ['Chez toi', 'Pose dix décos'],
  musee: ['Musée', 'Pose vingt-cinq décos'],
  pigeons: ['Coucou les pigeons', 'Fais s’envoler 30 pigeons'],
  marcheur: ['Bonnes chaussures', 'Marche cinq kilomètres'],
  ressort: ['Monté sur ressort', 'Saute 200 fois'],
  hibou: ['Hibou', 'Promène-toi dans la rue à trois heures du matin'],
  pluie: ['Pêche aux billets', 'Attrape 250 billets'],
  parachute: ['Tombé du ciel', 'Ouvre trois caisses parachutées'],
  decollage: ['Décollage', 'Vole cent mètres'],
  longCourrier: ['Long-courrier', 'Vole dix kilomètres en tout'],
  casse: ['Casse auto', 'Fais sauter dix voitures'],
};

/** Les rubriques de la page, dans l'ordre. */
export const RUBRIQUES = [
  ['Ton usine', ['demarrage', 'quatuor', 'hangar', 'dixTours', 'foret', 'mainsNoires', 'cent', 'mille', 'dixMille', 'centMille', 'million']],
  ['Tes affaires', ['tirelire', 'coffre', 'empire', 'planete', 'contrat', 'commercial', 'requin', 'legendeMails', 'associe', 'maitre', 'etoile', 'constellation']],
  ['Tes robots', ['collegue', 'equipe', 'entretien', 'kick', 'kicks', 'claque', 'claques', 'jongleur']],
  ['Ta vie', ['ronron', 'moustaches', 'gourmand', 'soif', 'sieste', 'deco', 'musee', 'pigeons', 'marcheur', 'ressort', 'hibou', 'pluie', 'parachute', 'bagarre', 'champion', 'casse', 'decollage', 'longCourrier']],
];

const pourcent = (v) => `+${Math.round(v * 100)}\u00a0%`;
/** Chaque branche : [nom, ce qu'elle change, comment écrire son effet]. */
export const BRANCHES = {
  flair: ['Flair', 'Ton IA gagne plus', pourcent],
  bagou: ['Bagou', 'Tes contrats paient mieux', pourcent],
  carnet: ['Carnet d’adresses', 'Plus de mails, plus souvent', (v) => `+${v} mail${v > 1 ? 's' : ''}`],
  jus: ['Bon jus', 'Tes tableaux électriques tiennent plus de courant', pourcent],
  fidelite: ['Client fidèle', 'Une partie de tes commandes t’est rendue', (v) => `${Math.round(v * 100)}\u00a0% rendus`],
  entrain: ['Entrain', 'Tes robots marchent et travaillent plus vite', pourcent],
};

/** Ce qui part avec l'entreprise quand on la revend contre une étoile, et ce qui reste. */
export const REVENTE = {
  laisse: ['Tes machines et tes hangars', 'Ton argent et tes contrats', 'Ton IA repart à la v1'],
  garde: ['Tes robots et tes chats', 'Ta déco', 'Ton cerveau, tes défis et tes pouvoirs'],
};

/** Ce qu'on annonce quand ça arrive, et la consigne qui reste. */
export const EVENEMENTS = {
  buzz: ['Ton IA fait le buzz ! Tes gains doublent.', ''],
  pluie: ['Il pleut des billets dans la rue !', 'Attrape les billets dans la rue'],
  largage: ['Un avion a perdu une caisse au-dessus de ta rue !', 'Va ouvrir la caisse tombée du ciel'],
};
