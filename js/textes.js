/** Textes du jeu. Clients et marques sont inventés. */

export const CLIENTS = [
  ['Météo Côte Sud', 'Prévoir la pluie avant qu’elle tombe', 'Nos modèles météo tournent trop lentement. On a besoin d’un coup de main.'],
  ['Boulangerie Martin', 'Une IA pour les croissants', 'On veut savoir combien de croissants cuire demain matin.'],
  ['Studio Nébula', 'Rendu de notre film', 'Il nous reste 400 images à calculer et le festival est lundi.'],
  ['Clinique du Parc', 'Analyse de radios', 'Nos médecins attendent les résultats. Tu peux aider ?'],
  ['Banque Rivage', 'Détection de fraude', 'On passe toutes les transactions du mois au peigne fin.'],
  ['Kubo Games', 'Personnages plus malins', 'On entraîne les adversaires de notre prochain jeu.'],
  ['Transports Vega', 'Tournées de livraison', 'Trouver le meilleur trajet pour 600 camions, c’est long.'],
  ['Université du Lac', 'Projet de recherche', 'On simule des protéines. Notre salle serveur est en travaux.'],
  ['Agence Lumen', 'Images pour une campagne', 'Il nous faut 2 000 visuels, et le client a déjà changé d’avis.'],
  ['Ferme des Tilleuls', 'Santé des tomates', 'Nos drones photographient les champs, à toi de repérer les malades.'],
  ['Radio Boréale', 'Sous-titres en direct', 'On transcrit toutes nos émissions depuis 1986.'],
  ['Orbite 9', 'Images satellite', 'On cartographie les forêts. Il y en a beaucoup.'],
  ['Mairie de Valmont', 'Feux de circulation', 'On veut des feux rouges un peu moins longs.'],
  ['Maison Aubert', 'Traduction du catalogue', 'Douze langues, 8 000 produits, une seule stagiaire.'],
  ['Énergie Delta', 'Prévision de consommation', 'Tout le monde allume son four à la même heure.'],
  ['Musée Océan', 'Chants de baleines', 'On classe 40 ans d’enregistrements sous-marins.'],
  ['Atelier Noro', 'Test de chaussures', 'On simule 10 000 pas avant de fabriquer la semelle.'],
  ['Festival Pulsar', 'Mur d’images', 'La scène fait 60 mètres et rien n’est prêt.'],
  ['Pharma Isis', 'Recherche de molécules', 'On trie un milliard de candidats. Littéralement.'],
  ['Taxi Lune', 'Conduite autonome', 'Notre voiture confond encore les plots et les poubelles. À corriger.'],
];

export const client = (numero) => CLIENTS[numero % CLIENTS.length];

export const CATEGORIES = [
  ['packs', 'Packs'],
  ['carteGraphique', 'Cartes graphiques'],
  ['processeur', 'Processeurs'],
  ['carteMere', 'Cartes mères'],
  ['memoire', 'Mémoire'],
  ['ventirad', 'Refroidisseurs CPU'],
  ['alimentation', 'Alimentations'],
  ['ventilateurs', 'Ventilateurs'],
  ['boitier', 'Boîtiers'],
];

/** Rayons de la partie data center. */
export const CATEGORIES_DECO = [['mur', 'Murs'], ['sol', 'Sol'], ['objet', 'Petits objets']];

export const CATEGORIES_TOUR = [
  ['packsTour', 'Tours complètes'],
  ['tour', 'Tours'],
  ['palette', 'Palettes'],
  ['carteGraphique', 'Cartes graphiques'],
];

/** Ce que dit le boulanger en rendant la monnaie. */
/** Ce que dit le vendeur de composants, selon ce qu'on emporte. */
export const VENTES = {
  carteGraphique: ['Elle va te plaire. Pense à l’alim !', 'Bonne pioche. Tu vises le PC, et FIT.', 'Tu me diras combien elle gagne.'],
  alimentation: ['Bien vu. On ne rogne jamais sur l’alim.'],
  boitier: ['Soulève avec les jambes, il est plus lourd qu’il n’en a l’air.'],
  pc: ['Testé ce matin. Doucement dans l’escalier !', 'Il est prêt. Tu le poses, tu branches, il tourne.'],
  occasion: ['Bien vu, c’était la seule !', 'À ce prix-là, je te comprends.'],
  tresor: ['Ça, on n’en vend pas tous les jours.', 'Tu sais que je ferme plus tôt, après une vente pareille ?'],
  autre: ['Et voilà ! Bon montage.', 'Reviens me montrer le résultat.', 'Bon choix. À bientôt !'],
  reprise: ['Je te la reprends. Merci !', 'Elle aura une seconde vie.', 'Parfait, je cherchais justement ça.'],
};
export const MERCIS = ['Et voilà, tout frais ! Bonne journée.', 'Merci ! Il sort du four.', 'Bon appétit, et à demain !', 'Excellent choix. Merci bien !'];

/** Ce que tient le joueur, en deux mots. */
export const CABLES = { courant: 'Câble de courant', reseau: 'Câble Ethernet' };
