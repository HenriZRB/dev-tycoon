/** n emplacements : le premier est compris, les suivants coûtent de plus en plus cher, de « de » à « a » euros. */
function rampe(n, de, a) {
  return Array.from({ length: n }, (_, i) => {
    if (!i) return 0;
    const prix = de * (a / de) ** ((i - 1) / (n - 2));
    const unite = 10 ** (Math.floor(Math.log10(prix)) - 1);
    return Math.round(prix / unite) * unite;
  });
}
/** Niveaux électriques : [watts, prix]. */
const courant = (...niveaux) => niveaux.map(([watts, prix]) => ({ watts, prix }));

/**
 * Toutes les valeurs d'équilibrage du jeu sont ici.
 * Argent en euros, puissance de calcul en TF, électricité en watts, durées en secondes réelles
 * sauf quand le nom dit « heures » (heures du jeu).
 */
export const CONFIG = {
  sauvegarde: { cle: 'ia-factory:partie', version: 1, intervalle: 5 },

  temps: {
    // Une heure du jeu dure tant de secondes : une journée fait 8 minutes.
    secondesParHeure: 20,
    // Le jeu commence en fin d'après-midi.
    heureDepart: 17.2,
    pasMax: 0.25,
    // Temps réel maximal pris en compte d'un coup : pas de gains page fermée.
    rattrapageMax: 0.5,
  },

  depart: { argent: 900 },

  /*
   * Pièces détachées. L'ordre des modèles est celui des niveaux ; il ne change jamais, les sauvegardes s'en servent :
   * une nouveauté s'ajoute toujours à la fin. Les cartes graphiques se comparent par leur puissance (tf), pas par leur rang.
   * bonus : multiplie la puissance des cartes graphiques de la machine.
   * froid : chaleur évacuée, en watts. watts : consommation (ou capacité pour une alimentation et une tour).
   */
  pieces: {
    boitier: {
      nom: 'Boîtier',
      modeles: [
        { nom: 'Boîtier S', prix: 69, gpu: 1, froid: 60 },
        { nom: 'Boîtier M', prix: 129, gpu: 1, froid: 130 },
        { nom: 'Boîtier L', prix: 219, gpu: 2, froid: 220 },
        { nom: 'Boîtier XL', prix: 349, gpu: 2, froid: 320 },
      ],
    },
    carteMere: {
      nom: 'Carte mère',
      modeles: [
        { nom: 'Carte mère B6', prix: 119, bonus: 1, watts: 20 },
        { nom: 'Carte mère Z9', prix: 329, bonus: 1.1, watts: 30 },
        { nom: 'Carte mère X1', prix: 549, bonus: 1.2, watts: 35 },
      ],
    },
    processeur: {
      nom: 'Processeur',
      modeles: [
        { nom: 'Processeur C3', prix: 119, bonus: 1, watts: 45 },
        { nom: 'Processeur C5', prix: 209, bonus: 1.12, watts: 65 },
        { nom: 'Processeur C7', prix: 379, bonus: 1.25, watts: 105 },
        { nom: 'Processeur C9', prix: 599, bonus: 1.4, watts: 160 },
        { nom: 'Processeur C12', prix: 1190, bonus: 1.55, watts: 230 },
      ],
    },
    ventirad: {
      nom: 'Refroidisseur CPU',
      modeles: [
        { nom: 'Air 120', prix: 35, froid: 120 },
        { nom: 'Air Duo', prix: 89, froid: 260 },
        { nom: 'Eau 360', prix: 169, froid: 520 },
        { nom: 'Eau 420', prix: 279, froid: 760 },
      ],
    },
    memoire: {
      nom: 'Mémoire',
      modeles: [
        { nom: '16 Go', prix: 59, bonus: 1, watts: 5 },
        { nom: '32 Go', prix: 109, bonus: 1.06, watts: 8 },
        { nom: '64 Go', prix: 219, bonus: 1.12, watts: 10 },
        { nom: '128 Go', prix: 449, bonus: 1.2, watts: 15 },
        { nom: '256 Go', prix: 899, bonus: 1.3, watts: 22 },
      ],
    },
    // gamme : le rayon où on la trouve (voir GAMMES dans textes.js). pro : seulement sur une palette de data center.
    // Chaque carte est la meilleure à son prix et à sa consommation : un test le vérifie.
    // À partir de la N400, un euro achète à peu près autant de puissance dans toutes : les plus grosses rapportent par la place qu'elles gagnent,
    // et c'est ce qui donne envie d'acheter le lieu suivant. Trop avantageuses, elles rendraient tous les hangars inutiles.
    // avant : leur prix quand elles sont sorties, le 26 décembre 2026. Celles qu'un joueur a payées ce prix-là se revendent d'après lui (voir etat.anciennes).
    carteGraphique: {
      nom: 'Carte graphique',
      modeles: [
        { nom: 'GX 50', prix: 299, tf: 10, watts: 115, gamme: 'debuter', texte: 'La première de beaucoup de belles histoires.' },
        { nom: 'GX 60', prix: 449, tf: 15, watts: 160, gamme: 'debuter', texte: 'Un cran au-dessus, sans se ruiner.' },
        { nom: 'GX 70', prix: 679, tf: 23, watts: 220, gamme: 'jeu', texte: 'La bonne élève. Elle fait tout bien.' },
        { nom: 'GX 80', prix: 1199, tf: 36, watts: 320, gamme: 'jeu', texte: 'Trois ventilateurs, et du caractère.' },
        { nom: 'GX 90', prix: 2399, tf: 60, watts: 450, gamme: 'jeu', texte: 'Blanche, énorme, et fière de ses couleurs.' },
        { nom: 'N100', prix: 9900, tf: 140, watts: 400, pro: true, gamme: 'pro', texte: 'Dorée et sérieuse. Elle ne joue pas, elle travaille.' },
        { nom: 'N200', prix: 27900, tf: 320, watts: 700, pro: true, gamme: 'pro', texte: 'Noire et or. Elle vouvoie les autres cartes.' },
        { nom: 'N300', prix: 44900, tf: 500, watts: 1000, pro: true, gamme: 'pro', texte: 'Blanche, verte, et jamais en vacances.' },
        { nom: 'GX 40', prix: 179, tf: 6, watts: 75, gamme: 'debuter', texte: 'Petite consommation, petit prix, grand cœur.' },
        { nom: 'GX 70 Ti', prix: 899, tf: 29, watts: 285, gamme: 'jeu', texte: 'Une GX 70 qui a pris des vitamines.' },
        { nom: 'GX 80 Ti', prix: 1799, tf: 47, watts: 380, gamme: 'jeu', texte: 'Bordée de cuivre, et ça se voit.' },
        { nom: 'GX 95', prix: 3990, tf: 88, watts: 575, gamme: 'jeu', texte: 'Prévois une bonne alim. Vraiment.' },
        { nom: 'N50', prix: 5900, tf: 80, watts: 300, pro: true, gamme: 'pro', texte: 'Le premier pas vers le data center.' },
        { nom: 'N400', prix: 84900, tf: 900, watts: 1500, pro: true, gamme: 'pro', texte: 'Deux tuyaux, de l’eau partout, et un gros appétit.' },
        { nom: 'Mini 10', prix: 49, tf: 1.8, watts: 20, gamme: 'debuter', texte: 'Elle tient dans une poche. Il faut bien commencer.' },
        { nom: 'Rétro 95', prix: 79, tf: 2.8, watts: 55, gamme: 'debuter', texte: 'Trouvée dans un grenier. Le bouton turbo marche encore.' },
        { nom: 'Silence 20', prix: 139, tf: 4, watts: 30, gamme: 'debuter', texte: 'Pas de ventilateur, pas un bruit. Chut.' },
        { nom: 'Plume 35', prix: 199, tf: 5.8, watts: 45, gamme: 'debuter', texte: 'Fine comme un carnet, sobre comme un chameau.' },
        { nom: 'Pop 45', prix: 239, tf: 8, watts: 90, gamme: 'debuter', texte: 'Deux ventilateurs, trois couleurs, zéro ennui.' },
        { nom: 'Domino 55', prix: 369, tf: 12.5, watts: 135, gamme: 'debuter', texte: 'Un double cinq. C’est toujours à elle de jouer.' },
        { nom: 'Givre 70', prix: 789, tf: 25, watts: 175, gamme: 'jeu', texte: 'Des glaçons partout, et une facture toute légère.' },
        { nom: 'Bolide 75', prix: 999, tf: 33, watts: 390, gamme: 'jeu', texte: 'Elle roule vite et boit beaucoup. Une vraie sportive.' },
        { nom: 'Onyx 75', prix: 1090, tf: 32, watts: 250, gamme: 'jeu', texte: 'Toute noire, pas une lumière. Personne ne l’a vue entrer.' },
        { nom: 'Cuivre 80', prix: 1390, tf: 39, watts: 275, gamme: 'jeu', texte: 'Rien à cacher : tout son cuivre est dehors.' },
        { nom: 'Bulle 85', prix: 1590, tf: 43, watts: 345, gamme: 'jeu', texte: 'Transparente. On voit tout ce qu’elle pense.' },
        { nom: 'Ciné 85', prix: 1990, tf: 51, watts: 400, gamme: 'jeu', texte: 'Son écran montre tes gains en direct. Pop-corn non fourni.' },
        { nom: 'Requin 90', prix: 2190, tf: 57, watts: 480, gamme: 'jeu', texte: 'Elle a des dents, et elle croque des calculs.' },
        { nom: 'Tornade 95', prix: 3490, tf: 82, watts: 640, gamme: 'jeu', texte: 'Quatre ventilateurs. Tiens bien tes feuilles.' },
        { nom: 'Samouraï 100', prix: 4990, tf: 102, watts: 610, gamme: 'jeu', texte: 'Une armure, un sabre, et beaucoup d’honneur.' },
        { nom: 'Néon 100', prix: 6490, tf: 120, watts: 650, gamme: 'jeu', texte: 'On la voit depuis l’espace. La facture aussi.' },
        { nom: 'Lingot 110', prix: 14900, tf: 180, watts: 620, gamme: 'jeu', texte: 'En or massif. Ne la laisse pas près de la fenêtre.' },
        { nom: 'Lagon 80', prix: 1690, tf: 44, watts: 285, gamme: 'eau', texte: 'Une pompe, deux tuyaux, et la mer pour décor.' },
        { nom: 'Lagon 90', prix: 2690, tf: 63, watts: 350, gamme: 'eau', texte: 'L’eau passe sous tes yeux. Toujours fraîche.' },
        { nom: 'Corail 95', prix: 3190, tf: 75, watts: 440, gamme: 'eau', texte: 'Du verre, du rose et de la porcelaine. Doucement, avec le carton.' },
        { nom: 'Bocal 95', prix: 4490, tf: 92, watts: 470, gamme: 'eau', texte: 'Trois poissons surveillent la température.' },
        { nom: 'Abysse 110', prix: 7990, tf: 130, watts: 510, gamme: 'eau', texte: 'Étanche jusqu’à 11 000 mètres. On ne sait jamais.' },
        { nom: 'N150', prix: 17900, tf: 215, watts: 480, pro: true, gamme: 'pro', texte: 'Deux ailes d’aluminium. Elle ne vole pas, elle souffle.' },
        { nom: 'Bain 350', prix: 64900, tf: 700, watts: 820, pro: true, gamme: 'pro', texte: 'Plongée dans son bain, elle bulle toute la journée.' },
        { nom: 'N500', prix: 165000, avant: 149000, tf: 1900, watts: 1750, pro: true, gamme: 'pro', texte: 'La plus grosse puce du monde, et elle le sait.' },
        { nom: 'Pile 600', prix: 300000, avant: 249000, tf: 3600, watts: 1450, pro: true, gamme: 'pro', texte: 'Sept étages de puces. Ascenseur non compris.' },
        { nom: 'Galette 800', prix: 640000, avant: 449000, tf: 7800, watts: 1700, pro: true, gamme: 'pro', texte: 'Cinq galettes de silicium. Elles ne se mangent pas.' },
        { nom: 'Photon 900', prix: 1300000, avant: 790000, tf: 15500, watts: 520, pro: true, gamme: 'pro', texte: 'Elle calcule avec de la lumière, et n’en consomme presque pas.' },
        { nom: 'N1000', prix: 2600000, avant: 1400000, tf: 33000, watts: 1650, pro: true, gamme: 'pro', texte: 'Un bloc noir. Personne n’ose lui demander l’heure.' },
        { nom: 'Bonsaï', prix: 5000000, avant: 2400000, tf: 62000, watts: 240, pro: true, gamme: 'folle', texte: 'Un arbre qui calcule. Un verre d’eau par semaine.' },
        { nom: 'Quantum', prix: 9800000, avant: 4200000, tf: 130000, watts: 1250, pro: true, gamme: 'folle', texte: 'Elle a raison et tort en même temps, mais très vite.' },
        { nom: 'Cristal', prix: 20000000, avant: 7500000, tf: 270000, watts: 690, pro: true, gamme: 'folle', texte: 'Il flotte, il brille, et il chauffe à peine.' },
        { nom: 'Plasma', prix: 40000000, avant: 12900000, tf: 570000, watts: 1750, pro: true, gamme: 'folle', texte: '150 millions de degrés. Les chats adorent.' },
        { nom: 'Antimatière', prix: 74000000, avant: 21000000, tf: 1050000, watts: 880, pro: true, gamme: 'folle', texte: 'Ne la touche pas. Ne la fais pas tomber. Ne tousse pas.' },
        { nom: 'Étoile', prix: 135000000, avant: 33000000, tf: 1950000, watts: 90, pro: true, gamme: 'folle', texte: 'Un petit soleil qui se nourrit tout seul.' },
        { nom: 'Trou noir', prix: 240000000, avant: 49000000, tf: 3600000, watts: 1700, pro: true, gamme: 'folle', texte: 'Il avale tout : la lumière, les calculs et ton argent.' },
      ],
    },
    alimentation: {
      nom: 'Alimentation',
      modeles: [
        { nom: 'Alim 500 W', prix: 59, watts: 500 },
        { nom: 'Alim 750 W', prix: 109, watts: 750 },
        { nom: 'Alim 1200 W', prix: 229, watts: 1200 },
        { nom: 'Alim 1600 W', prix: 399, watts: 1600 },
      ],
    },
    ventilateurs: {
      nom: 'Ventilateurs',
      modeles: [
        { nom: 'Trio 120', prix: 29, froid: 150 },
        { nom: 'Trio RGB', prix: 69, froid: 280 },
        { nom: 'Trio Pro', prix: 119, froid: 500 },
        { nom: 'Trio Max', prix: 189, froid: 720 },
      ],
    },
    /* Centre de données : une tour reçoit quatre palettes, une palette reçoit des cartes graphiques. */
    tour: {
      nom: 'Tour',
      modeles: [
        { nom: 'Tour 10 kW', prix: 2900, watts: 10000 },
        { nom: 'Tour 20 kW', prix: 7900, watts: 20000 },
        { nom: 'Tour 40 kW', prix: 19900, watts: 40000 },
        { nom: 'Tour 60 kW', prix: 39900, watts: 60000 },
      ],
    },
    palette: {
      nom: 'Palette',
      modeles: [
        { nom: 'Palette 4 GPU', prix: 2490, gpu: 4, bonus: 1, watts: 300 },
        { nom: 'Palette 6 GPU', prix: 5990, gpu: 6, bonus: 1.15, watts: 500 },
        { nom: 'Palette 8 GPU', prix: 14900, gpu: 8, bonus: 1.3, watts: 800 },
        { nom: 'Palette 8 GPU Eau', prix: 32900, gpu: 8, bonus: 1.5, watts: 900 },
      ],
    },
  },

  palettesParTour: 4,

  // Ordre de montage conseillé d'un PC.
  montage: ['boitier', 'carteMere', 'processeur', 'ventirad', 'memoire', 'carteGraphique', 'alimentation', 'ventilateurs'],

  /* Packs : niveaux de chaque pièce. */
  packs: [
    {
      id: 'debutant', nom: 'Mon premier PC', texte: 'Tout ce qu’il faut pour lancer ton IA.',
      pieces: { boitier: 0, carteMere: 0, processeur: 0, ventirad: 0, memoire: 0, carteGraphique: 0, alimentation: 0, ventilateurs: 0 },
    },
    {
      id: 'gaming', nom: 'PC gaming', texte: 'Plus costaud, parfait en deuxième PC.',
      pieces: { boitier: 0, carteMere: 0, processeur: 1, ventirad: 0, memoire: 1, carteGraphique: 1, alimentation: 0, ventilateurs: 0 },
    },
    {
      id: 'extreme', nom: 'PC gaming extrême', texte: 'RGB partout, donc plus rapide.',
      pieces: { boitier: 1, carteMere: 0, processeur: 2, ventirad: 1, memoire: 2, carteGraphique: 2, alimentation: 1, ventilateurs: 1 },
    },
    {
      id: 'monstre', nom: 'PC monstre', texte: 'Il chauffe l’appartement tout seul.',
      pieces: { boitier: 2, carteMere: 1, processeur: 3, ventirad: 2, memoire: 3, carteGraphique: 4, alimentation: 2, ventilateurs: 2 },
    },
    {
      id: 'aquarium', nom: 'PC aquarium', texte: 'Trois poissons, de l’eau partout, et il calcule.',
      pieces: { boitier: 2, carteMere: 1, processeur: 3, ventirad: 2, memoire: 3, carteGraphique: 34, alimentation: 2, ventilateurs: 2 },
    },
    {
      id: 'legende', nom: 'PC légende', texte: 'Une GX 95, et tout ce qui va avec.',
      pieces: { boitier: 3, carteMere: 2, processeur: 4, ventirad: 3, memoire: 4, carteGraphique: 11, alimentation: 3, ventilateurs: 3 },
    },
    {
      id: 'or', nom: 'PC en or', texte: 'Pour ceux qui ont déjà tout.',
      pieces: { boitier: 3, carteMere: 2, processeur: 4, ventirad: 3, memoire: 4, carteGraphique: 30, alimentation: 3, ventilateurs: 3 },
    },
  ],
  // Supplément pour recevoir le PC déjà monté.
  montageInclus: 0.2,

  /* Tours complètes pour les hangars : quatre palettes remplies de la même carte. */
  packsTour: [
    { id: 'gx', nom: 'Tour GX 80', texte: '16 cartes de joueur. Parfait pour démarrer un hangar.', tour: 0, palette: 0, carte: 3 },
    { id: 'n50', nom: 'Tour N50', texte: '16 cartes de data center, au meilleur prix.', tour: 0, palette: 0, carte: 12 },
    { id: 'n100', nom: 'Tour N100', texte: '16 cartes de data center.', tour: 0, palette: 0, carte: 5 },
    { id: 'n200', nom: 'Tour N200', texte: '24 cartes sur des palettes de 6.', tour: 1, palette: 1, carte: 6 },
    { id: 'n300', nom: 'Tour N300', texte: '32 cartes à refroidissement liquide.', tour: 2, palette: 2, carte: 7 },
    { id: 'n400', nom: 'Tour N400', texte: '32 cartes, de l’eau partout, 60 kW.', tour: 3, palette: 3, carte: 13 },
    { id: 'galette', nom: 'Tour Galette', texte: '160 galettes de silicium qui tournent en silence.', tour: 3, palette: 3, carte: 40 },
    { id: 'n1000', nom: 'Tour N1000', texte: '32 blocs noirs bien rangés. Impressionnant, la nuit.', tour: 3, palette: 3, carte: 42 },
    { id: 'quantum', nom: 'Tour Quantum', texte: '32 chandeliers d’or, presque au zéro absolu.', tour: 3, palette: 3, carte: 44 },
    { id: 'plasma', nom: 'Tour Plasma', texte: 'Une centrale dans une armoire. Ne l’ouvre pas en marche.', tour: 3, palette: 3, carte: 46 },
    { id: 'trouNoir', nom: 'Tour Trou noir', texte: '32 trous noirs. Il n’y a rien après.', tour: 3, palette: 3, carte: 49 },
  ],
  // Supplément pour qu'un technicien installe, branche et allume la tour.
  installation: 0.15,
  // Quantités proposées pour les cartes et les palettes.
  quantites: [1, 4, 8, 16],
  // Reprise d'une pièce au bac de recyclage.
  reprise: 0.5,
  // La boutique de la rue : la pièce arrive tout de suite en main. Une occasion par jour du jeu, et une meilleure reprise qu'au bac.
  // La reprise reste sous le prix de l'occasion : acheter pour revendre ne rapporte jamais rien.
  // cartes : celles du mur, deux étagères de sept. Toutes les autres se commandent sur le laptop.
  boutique: { remise: 0.3, reprise: 0.65, cartes: [14, 15, 18, 0, 19, 20, 24, 25, 26, 11, 34, 28, 35, 30] },

  /*
   * Le livreur vient en fourgon et monte jusqu'à la porte. delai : secondes entre la commande et le coup de sonnette.
   * ajout : tant qu'il reste plus que cela, il prend aussi la commande suivante. patience : s'il est bloqué en bas,
   * on l'attend au plus ces secondes-là.
   */
  livraison: { delai: 25, ajout: 13, patience: 25 },

  /*
   * Déco de l'appartement. pose : 'mur', 'sol', ou 'objet' (petit, se pose aussi sur les meubles).
   * taille : largeur, hauteur, profondeur en mètres. rond : inutile de le tourner. plat : on marche dessus.
   * lumiere : s'éteint et se rallume. plateau : [largeur, profondeur, hauteur] où poser de petits objets.
   * perchoirs : [x, y, z, cap, envie] où un chat aime s'installer, dans le repère de l'objet.
   */
  deco: {
    eclair: { nom: 'Néon éclair', prix: 79, pose: 'mur', taille: [0.4, 0.64, 0.05], lumiere: true, texte: 'Un éclair jaune qui illumine le mur.' },
    neonIA: { nom: 'Néon IA', prix: 99, pose: 'mur', taille: [0.6, 0.44, 0.05], lumiere: true, texte: 'Une puce rose et bleue, juste au-dessus des PC.' },
    manette: { nom: 'Néon manette', prix: 119, pose: 'mur', taille: [0.66, 0.44, 0.05], lumiere: true, texte: 'Pour que personne n’ait de doute.' },
    affFusee: { nom: 'Affiche Fusée', prix: 24, pose: 'mur', taille: [0.54, 0.74, 0.03], texte: 'Direction la lune.' },
    affVille: { nom: 'Affiche Nuit', prix: 24, pose: 'mur', taille: [0.54, 0.74, 0.03], texte: 'La ville quand tout le monde dort.' },
    affPlan: { nom: 'Affiche Vue éclatée', prix: 29, pose: 'mur', taille: [0.74, 0.54, 0.03], texte: 'Une carte graphique, pièce par pièce.' },
    horloge: { nom: 'Horloge', prix: 35, pose: 'mur', taille: [0.36, 0.36, 0.05], rond: true, texte: 'Elle donne la vraie heure du jeu.' },
    barre: { nom: 'Barre LED', prix: 49, pose: 'mur', taille: [0.07, 1.1, 0.05], lumiere: true, texte: 'Les couleurs défilent doucement.' },
    etagere: { nom: 'Étagère murale', prix: 39, pose: 'mur', taille: [0.9, 0.2, 0.24], plateau: [0.84, 0.18, 0.2], texte: 'Pour exposer tes petits objets.' },
    cible: { nom: 'Fléchettes', prix: 45, pose: 'mur', taille: [0.48, 0.48, 0.07], rond: true, texte: 'Dans le mille, presque.' },
    ecran: { nom: 'Écran de contrôle', prix: 349, pose: 'mur', taille: [1.0, 0.58, 0.06], lumiere: true, texte: 'Les gains de ton IA, en direct.' },
    panier: { nom: 'Panier de basket', prix: 35, pose: 'mur', taille: [0.5, 0.52, 0.36], texte: 'Taille chambre.' },
    fauteuil: { nom: 'Fauteuil gaming', prix: 249, pose: 'sol', taille: [0.7, 1.3, 0.7], perchoirs: [[0, 0.515, 0.02]], texte: 'Rouge, donc plus rapide.' },
    monstera: { nom: 'Grande plante', prix: 45, pose: 'sol', taille: [0.62, 1.2, 0.62], rond: true, texte: 'Une monstera, facile à vivre.' },
    tapis: { nom: 'Tapis rond', prix: 69, pose: 'sol', taille: [1.6, 0.014, 1.6], rond: true, plat: true, perchoirs: [[0.2, 0.014, 0.1, 0.8, 0.9]], texte: 'Un mètre soixante de douceur.' },
    pouf: { nom: 'Pouf', prix: 59, pose: 'sol', taille: [0.74, 0.44, 0.74], rond: true, perchoirs: [[0, 0.41, 0]], texte: 'On s’y enfonce, on n’en sort plus.' },
    lampadaire: { nom: 'Lampadaire', prix: 89, pose: 'sol', taille: [0.5, 1.62, 0.5], rond: true, lumiere: true, texte: 'Trois pieds en bois, lumière douce.' },
    arcade: { nom: 'Borne d’arcade', prix: 1290, pose: 'sol', taille: [0.68, 1.74, 0.8], lumiere: true, texte: 'Une vraie, avec son jeu qui tourne.' },
    enceinte: { nom: 'Enceinte', prix: 179, pose: 'sol', taille: [0.3, 1.02, 0.34], texte: 'Les voisins l’adorent.' },
    aquarium: { nom: 'Aquarium', prix: 349, pose: 'sol', taille: [0.92, 1.26, 0.44], lumiere: true, texte: 'Cinq poissons, déjà nourris.' },
    table: { nom: 'Table basse', prix: 89, pose: 'sol', taille: [0.95, 0.38, 0.52], plateau: [0.88, 0.46, 0.38], perchoirs: [[0.1, 0.38, 0, 1.57, 0.7]], texte: 'Pieds en épingle, plateau en chêne.' },
    guitare: { nom: 'Guitare électrique', prix: 289, pose: 'sol', taille: [0.42, 1.08, 0.36], texte: 'Sur son pied, prête pour le solo.' },
    // Seulement à Noël : offert une fois par an, et en vente le temps des fêtes.
    sapin: { nom: 'Sapin de Noël', prix: 39, pose: 'sol', taille: [0.86, 1.32, 0.86], rond: true, lumiere: true, saison: 'noel', texte: 'Il clignote et ne perd pas ses aiguilles.' },
    cactus: { nom: 'Cactus', prix: 12, pose: 'objet', taille: [0.12, 0.21, 0.12], rond: true, texte: 'Un arrosage par mois.' },
    lave: { nom: 'Lampe à lave', prix: 39, pose: 'objet', taille: [0.13, 0.4, 0.13], rond: true, lumiere: true, texte: 'On peut la regarder des heures.' },
    robot: { nom: 'Robot', prix: 29, pose: 'objet', taille: [0.17, 0.26, 0.12], texte: 'Il surveille tes PC la nuit.' },
    canard: { nom: 'Canard', prix: 6, pose: 'objet', taille: [0.1, 0.1, 0.12], couine: true, texte: 'Explique-lui ton bug, il écoute.' },
    fusee: { nom: 'Fusée', prix: 35, pose: 'objet', taille: [0.16, 0.34, 0.16], rond: true, texte: 'Prête au décollage.' },
    lune: { nom: 'Lampe Lune', prix: 45, pose: 'objet', taille: [0.2, 0.24, 0.2], rond: true, lumiere: true, texte: 'La pleine lune, tous les soirs.' },
    // etal : ça ne se vend que là, au marché de la place, et on repart avec.
    tulipes: { nom: 'Bouquet de tulipes', court: 'Tulipes', prix: 14, pose: 'objet', taille: [0.34, 0.41, 0.34], rond: true, etal: 'fleuriste' },
    tournesols: { nom: 'Bouquet de tournesols', court: 'Tournesols', prix: 18, pose: 'objet', taille: [0.32, 0.45, 0.32], rond: true, etal: 'fleuriste' },
    roses: { nom: 'Bouquet de roses', court: 'Roses', prix: 24, pose: 'objet', taille: [0.28, 0.41, 0.28], rond: true, etal: 'fleuriste' },
    lavande: { nom: 'Pot de lavande', court: 'Lavande', prix: 9, pose: 'objet', taille: [0.24, 0.39, 0.24], rond: true, etal: 'fleuriste' },
    // Au refuge, avec les chats
    panierChat: { nom: 'Panier douillet', prix: 35, pose: 'sol', taille: [0.54, 0.15, 0.54], rond: true, etal: 'refuge', perchoirs: [[0, 0.056, 0, 0, 2.4]], texte: 'Rond, moelleux, déjà adopté.' },
    arbreChat: { nom: 'Arbre à chat', prix: 149, pose: 'sol', taille: [0.58, 1.38, 0.58], etal: 'refuge', perchoirs: [[-0.1, 1.335, -0.08, 0, 2.6], [0.13, 0.828, 0.02, 0, 1.2]], texte: 'Une niche, deux étages et un pompon.' },
    gamelle: { nom: 'Gamelles', prix: 19, pose: 'sol', taille: [0.44, 0.05, 0.24], etal: 'refuge', repasChat: true, texte: 'Croquettes d’un côté, eau fraîche de l’autre.' },
  },

  /* Le brocanteur de la place : trois décos par jour du jeu, une pour le mur, une pour le sol, une petite. Une seule de chaque. */
  brocante: { remise: 0.3 },

  /*
   * À manger. gain : ce que l'IA gagne en plus pendant « duree » secondes. mou : ça ne croque pas.
   */
  repas: {
    baguette: { nom: 'Baguette', article: 'une baguette', prix: 1.2, gain: 0.03, duree: 180 },
    croissant: { nom: 'Croissant', article: 'un croissant', prix: 1.3, gain: 0.05, duree: 120 },
    painChocolat: { nom: 'Pain au chocolat', article: 'un pain au chocolat', prix: 1.5, gain: 0.05, duree: 150 },
    macaron: { nom: 'Macaron', article: 'un macaron', prix: 1.9, gain: 0.08, duree: 60, mou: true },
    campagne: { nom: 'Pain de campagne', article: 'un pain de campagne', prix: 3.8, gain: 0.05, duree: 300 },
    cookie: { nom: 'Cookie', article: 'un cookie', prix: 2.4, gain: 0.06, duree: 150 },
    eclair: { nom: 'Éclair au chocolat', article: 'un éclair', prix: 3.2, gain: 0.1, duree: 180, mou: true },
    tartelette: { nom: 'Tartelette fraises', article: 'une tartelette', prix: 4.6, gain: 0.12, duree: 240, mou: true },
    // Au marché de la place. etal : chez qui.
    pomme: { nom: 'Pomme', article: 'une pomme', prix: 0.8, gain: 0.03, duree: 120, etal: 'primeur' },
    banane: { nom: 'Banane', article: 'une banane', prix: 0.9, gain: 0.04, duree: 120, mou: true, etal: 'primeur' },
    fraises: { nom: 'Barquette de fraises', article: 'une barquette de fraises', prix: 3.9, gain: 0.11, duree: 180, mou: true, etal: 'primeur' },
    crepeSucre: { nom: 'Crêpe au sucre', article: 'une crêpe au sucre', prix: 2.5, gain: 0.07, duree: 150, mou: true, etal: 'crepier' },
    crepeChocolat: { nom: 'Crêpe au chocolat', article: 'une crêpe au chocolat', prix: 3.5, gain: 0.11, duree: 180, mou: true, etal: 'crepier' },
    crepeFraises: { nom: 'Crêpe aux fraises', article: 'une crêpe aux fraises', prix: 4.9, gain: 0.13, duree: 240, mou: true, etal: 'crepier' },
  },

  // Même en mangeant toute la vitrine, l'effet ne dure pas plus de tant de secondes.
  regalMax: 900,

  /* Boissons du frigo : on marche tant de fois plus vite, pendant tant de secondes. */
  boissons: {
    elan: 1.3,
    duree: 60,
    liste: { cola: 'un cola', limonade: 'une limonade', the: 'un thé glacé', eau: 'une bouteille d’eau', jus: 'un jus de pomme', energie: 'une boisson énergisante' },
  },

  /* Allongé sur le lit, le temps passe tant de fois plus vite : gains, contrats, livraisons, tout suit. */
  lit: { vitesse: 2 },

  /*
   * Les chats du refuge. Un câlin fait tourner l'IA un peu mieux pendant « duree » secondes ; en refaire un remet le compteur au départ.
   * gouts : ce que chacun aime plus (au-dessus de 1) ou moins que les autres.
   */
  chats: {
    max: 2,
    prix: 90,
    calin: { gain: 0.05, duree: 120 },
    liste: {
      caramel: { nom: 'Caramel', robe: 'roux', gouts: { gourmand: 1.8, sieste: 1.2 }, texte: 'Roux et gourmand. Il entend un frigo s’ouvrir à travers deux murs.' },
      pixel: { nom: 'Pixel', robe: 'gris', gouts: { curieux: 2.4 }, texte: 'Une tigrée curieuse. Elle inspecte chaque carton avant toi.' },
      reglisse: { nom: 'Réglisse', robe: 'noir', gouts: { folie: 2.6, sieste: 0.8 }, texte: 'Très calme le jour. Très en forme vers trois heures du matin.' },
      biscotte: { nom: 'Biscotte', robe: 'calico', gouts: { calin: 1.8 }, texte: 'Trois couleurs et un moteur : elle ronronne avant même qu’on la touche.' },
      cleo: { nom: 'Cléo', robe: 'siamois', gouts: { bavard: 1.8, calin: 1.2 }, texte: 'Une bavarde. Elle a un avis sur chacun de tes contrats.' },
      nuage: { nom: 'Nuage', robe: 'chartreux', gouts: { sieste: 1.9, folie: 0.4 }, texte: 'Un gros coussin gris. Ton PC le plus chaud est déjà à lui.' },
    },
  },

  // Plus de machine et plus d'argent pour en finir une : au bout de quelques secondes, un virement permet de repartir.
  secours: { delai: 20, arrondi: 50 },

  chaleur: {
    // Température = base + pente × chaleur produite / chaleur évacuée. Au-delà du seuil, la machine ralentit.
    base: 32,
    pente: 52,
    seuil: 84,
    ralentiMin: 0.4,
  },

  /*
   * L'IA gagne taux × (puissance en TF) ^ exposant, multiplié par sa version.
   * L'exposant sous 1 garde du rythme : doubler la puissance augmente les gains de 59 %.
   */
  ia: {
    taux: 0.7,
    exposant: 0.67,
    versions: [
      { nom: 'v1', bonus: 1, prix: 0, travail: 0 },
      { nom: 'v2', bonus: 1.25, prix: 300, travail: 900 },
      { nom: 'v3', bonus: 1.5, prix: 2500, travail: 12000 },
      { nom: 'v4', bonus: 1.8, prix: 20000, travail: 90000 },
      { nom: 'v5', bonus: 2.1, prix: 110000, travail: 700000 },
      { nom: 'v6', bonus: 2.5, prix: 500000, travail: 5000000 },
      { nom: 'v7', bonus: 3, prix: 2500000, travail: 30000000 },
      { nom: 'v8', bonus: 3.6, prix: 9000000, travail: 100000000 },
      { nom: 'v9', bonus: 4.2, prix: 30e6, travail: 400e6 },
      { nom: 'v10', bonus: 4.9, prix: 110e6, travail: 1.1e9 },
      { nom: 'v11', bonus: 5.7, prix: 320e6, travail: 2.2e9 },
    ],
  },

  /*
   * Le cerveau de l'IA : six branches où ranger ses neurones. Un neurone par version entraînée (deux à partir de la v5), d'autres avec les défis.
   * effets : ce que vaut chaque niveau, en tout. cout : neurones pour y passer.
   */
  cerveau: {
    versions: [0, 1, 1, 1, 2, 2, 2, 3],
    cout: [1, 1, 2, 2, 3],
    branches: {
      flair: { effets: [0.05, 0.1, 0.16, 0.23, 0.32] },
      bagou: { effets: [0.1, 0.2, 0.32, 0.46, 0.65] },
      jus: { effets: [0.1, 0.2, 0.32, 0.46, 0.65] },
      carnet: { effets: [1, 2, 3, 4, 6] },
      fidelite: { effets: [0.03, 0.05, 0.08, 0.11, 0.15] },
      entrain: { effets: [0.08, 0.16, 0.25, 0.36, 0.5] },
    },
  },

  /* Défis : ce qu'il faut atteindre, la récompense en euros, et en neurones. Ce qu'on mesure est dans logique/defis.js. */
  defis: {
    demarrage: [1, 100, 0], quatuor: [4, 1500, 1], hangar: [1, 4000, 1], dixTours: [10, 60000, 1], foret: [40, 2000000, 2],
    cent: [100, 400, 0], mille: [1000, 8000, 1], dixMille: [10000, 150000, 1], centMille: [100000, 2000000, 2], million: [1000000, 30000000, 2],
    mainsNoires: [60, 2500, 0],
    tirelire: [10000, 500, 0], coffre: [1000000, 30000, 1], empire: [100000000, 2000000, 1], planete: [10000000000, 200000000, 2],
    contrat: [1, 100, 0], commercial: [10, 2000, 0], requin: [50, 50000, 1], legendeMails: [250, 1000000, 1],
    associe: [1, 5000, 0], maitre: [1, 50000, 1],
    collegue: [1, 500, 0], equipe: [5, 10000, 1], entretien: [3, 200000, 1],
    kick: [1, 100, 0], kicks: [50, 5000, 0], claque: [1, 100, 0], claques: [50, 5000, 1], jongleur: [3, 3000, 1],
    ronron: [10, 800, 0], moustaches: [2, 500, 0], gourmand: [8, 1500, 1], soif: [10, 300, 0], sieste: [180, 1000, 0],
    deco: [10, 2500, 0], musee: [25, 10000, 1], pigeons: [30, 600, 0], marcheur: [5000, 2000, 0], ressort: [200, 500, 0], hibou: [1, 300, 0],
    pluie: [250, 5000, 0], parachute: [3, 5000, 1],
    decollage: [100, 1500, 0], longCourrier: [10000, 40000, 1], casse: [10, 5000, 1],
    etoile: [1, 0, 2], constellation: [3, 0, 3],
    bagarre: [1, 500, 0], champion: [15, 20000, 1],
  },

  /*
   * La bagarre avec les passants. souffle : combien de fois un bagarreur tombe avant de s'avouer vaincu ; joueur : combien de claques avant que
   * ce soit nous. bagarreurs, peureux : part de ceux qui rendent les coups, et de ceux qui s'enfuient. secondes, min : ce que donne un vaincu,
   * en secondes de gains. voiture : combien de coups avant qu'elle saute. coups : ceux qu'on apprend au dojo.
   */
  bagarre: {
    souffle: 3, joueur: 3, bagarreurs: 0.5, peureux: 0.25, secondes: 20, min: 60, voiture: 3,
    coups: { moufle: { prix: 4000 }, ressort: { prix: 15000 }, boum: { prix: 40000 }, toupie: { prix: 90000 }, acier: { prix: 150000 } },
  },

  /*
   * Les étoiles : revendre toute l'entreprise et repartir de l'appartement. La première demande d'avoir gagné « seuil » euros,
   * chaque suivante « pas » fois plus. gains : tous les gains multipliés par tant, une valeur par étoile. pactole : l'argent pour repartir.
   */
  etoiles: {
    seuil: 20000000, pas: 3,
    // La règle des toutes premières parties à étoiles : la vie en cours garde le seuil qu'on lui avait annoncé.
    avant: { seuil: 2000000, pas: 4 },
    gains: [1.5, 2.2, 3, 4, 5.5, 7.5, 10, 14, 19, 26],
    pactole: [5000, 20000, 60000, 150000, 400000, 1000000, 2500000, 6000000, 15000000, 40000000],
  },

  /*
   * Ce qui arrive tout seul, de temps en temps. Secondes avant le premier, puis entre deux. secondes de gains : ce que ça rapporte.
   * buzz : l'IA gagne tant de fois plus. pluie : des billets tombent dans la rue. largage : une caisse descend en parachute.
   * mieux : la carte qu'on y trouve vaut au moins tant de fois la meilleure du joueur.
   */
  evenements: {
    premier: 150, delaiMin: 170, delaiMax: 300,
    buzz: { duree: 45, gain: 2 },
    pluie: { duree: 50, billets: 130, gains: 200, min: 1300 },
    largage: { duree: 100, descente: 9, gains: 120, min: 700, carte: 0.25, neurone: 0.15, mieux: 1.3 },
  },

  /*
   * Contrats : courts, et toujours en proportion de ce que l'IA gagne au moment où on lit l'annonce.
   * Une heure du jeu dure vingt secondes (voir temps.secondesParHeure).
   */
  contrats: {
    // Nouveau mail toutes les tant de secondes, tant de propositions au plus.
    premier: 6,
    delaiMin: 14,
    delaiMax: 30,
    offresMax: 5,
    validiteHeures: 9,
    parts: [10, 15, 15, 20, 25, 30, 40],
    heures: [1, 1, 2, 2, 3],
    // Un contrat paie tant de fois ce que l'IA gagnerait avec la même puissance.
    margeMin: 4,
    margeMax: 7,
    // Au tout début, quand l'IA gagne trois fois rien : tant d'euros par heure de contrat, au moins.
    paieMin: 80,
    partMax: 80,
  },

  /*
   * Investisseurs. L'entreprise vaut tant de minutes de ses meilleurs gains. Chacun achète « part » % de ce que gagne
   * l'IA (pas les contrats), et paie « multiple » fois la valeur. seuil : gains par seconde à partir desquels il écoute.
   * objectif atteint à temps : il rend la moitié de sa part. Racheter coûte toujours plus cher que ce qu'on a pu toucher.
   */
  investisseurs: {
    minutes: 25,
    // Ce que change la confiance gagnée pendant l'entretien, de 0 à 3 bonnes réponses.
    confiance: [0.7, 0.8, 0.95, 1.1],
    negociation: 1.2,
    rachat: 1.5,
    // Après un refus, il reçoit à nouveau au bout de tant de secondes.
    attente: 120,
    liste: {
      claire: { nom: 'Claire Vasseur', role: 'Horizon Capital', part: 10, multiple: 1, seuil: 4, objectif: { fois: 2, minutes: 10 } },
      idriss: { nom: 'Idriss Benali', role: 'investit dans la tech', part: 15, multiple: 1.15, seuil: 60, objectif: { fois: 3, minutes: 15 } },
      viktor: { nom: 'Viktor Lenoir', role: 'Lenoir et Fils', part: 24, multiple: 1.3, seuil: 600, objectif: { fois: 4, minutes: 25 } },
    },
  },

  /*
   * Les robots : on les achète une fois, ils travaillent pour toujours. noms : dans l'ordre d'achat, et il n'y en a pas d'autres.
   * maintenance : ce qu'un lieu entretenu par son robot ajoute aux gains de l'IA. Un seul robot par lieu.
   */
  robots: {
    prix: 2000,
    // À partir de cette somme, la consigne en propose un, une fois.
    conseil: 2600,
    noms: { boulon: 'Boulon', rivet: 'Rivet', ressort: 'Ressort', piston: 'Piston', bidule: 'Bidule' },
    maintenance: 0.015,
    // Largeur, hauteur et profondeur de sa caisse.
    caisse: [0.62, 0.86, 0.5],
    // Mètres par seconde, les bras vides puis chargés. Le joueur, lui, marche à 3,5.
    marche: 3.1,
    charge: 2.7,
    // Secondes avant de toucher à ce que quelqu'un d'autre vient de poser, puis à une machine que le joueur est en train de monter.
    respect: 4,
    politesse: 8,
    // Il manque du courant ou une pièce : on ne le redit pas avant tant de secondes.
    rappel: 400,
    // Absence entre deux lieux, au moins et au plus.
    voyage: [6, 10],
    // Ils se placent près de la porte quand le livreur arrive dans moins de tant de secondes.
    guet: 8,
    // Rôle « Agrandir » : la part de l'argent que le joueur peut leur demander de garder de côté.
    garder: [0, 0.25, 0.5],
    // Une carte graphique n'en remplace une autre que si elle est au moins tant de fois plus puissante.
    mieux: 1.5,
    // À prix presque égal, une machine de plus passe avant une machine améliorée : ils la comptent tant de fois moins cher.
    // La toute première d'un lieu, encore bien moins cher : un lieu neuf doit tourner vite.
    envie: 1.35,
    neuf: 3,
    // Gestes, en secondes : ce qu'ils durent, et le moment où la chose se fait vraiment.
    gestes: {
      colis: [0.4, 0.2], piece: [0.3, 0.15], poser: [0.35, 0.18], ouvrir: [0.8, 0.45], monter: [0.4, 0.2], tour: [0.8, 0.3], lot: [0.9, 0.2],
      cable: [0.3, 0.15], brancher: [0.45, 0.22], cables: [0.8, 0.4], allumer: [0.4, 0.2], contrat: [1, 0.7], commander: [1.4, 1], voyager: [0.3, 0.2],
    },
    // La ronde de maintenance : ces gestes à la suite devant chaque machine allumée, en secondes.
    ronde: { verifier: 1.6, visser: 2.6, depoussierer: 2.4, valider: 0.9 },
  },

  /*
   * Les pouvoirs des bocaux Flottin. Une seule réserve d'énergie pour tous, qui remonte toute seule : ce qu'elle regagne par seconde,
   * et le calme qu'il lui faut avant. essai : secondes offertes avant d'acheter. conseil : à partir de cette somme, la consigne parle de la boutique, une fois.
   * prix : pour l'avoir, puis pour les niveaux 2 et 3. cout : énergie d'un lancer, ou par seconde s'il dure tant qu'on veut (continu).
   * repos : secondes avant de le relancer. Une liste de trois donne une valeur par niveau. L'ordre est celui des touches 1 à 7 : on ajoute à la fin.
   */
  pouvoirs: {
    energie: { max: 100, regagne: 13, calme: 0.7 },
    essai: 20,
    conseil: 3600,
    liste: {
      zap: { nom: 'Gros zap', prix: [3000, 25000, 180000], cout: [26, 22, 18], repos: 0.45, charge: [1.5, 1.2, 0.9], souffle: [3.4, 4.8, 6.6], texte: 'Une pelote de foudre. Garde appuyé, elle grossit. Lâche, et une voiture change de métier.' },
      plume: { nom: 'Poids plume', prix: [12000, 80000, 500000], cout: [4.2, 2.8, 1.7], continu: true, repos: 0.3, vitesse: [9, 12, 15], texte: 'Tu décolles et tu vas où tu regardes. Les toits sont à toi.' },
      cafe: { nom: 'Triple café', prix: [30000, 150000, 800000], cout: [45, 40, 34], repos: 1, duree: [6, 8, 11], elan: [2.6, 3, 3.5], ralenti: [0.42, 0.32, 0.22], texte: 'Tu cours si vite que la rue a l’air de dormir.' },
      clin: { nom: 'Clin d’œil', prix: [90000, 350000, 1500000], cout: [20, 15, 10], repos: 0.3, portee: [16, 26, 40], texte: 'Tu clignes des yeux, et tu es déjà là-bas.' },
      bulle: { nom: 'Grosse bulle', prix: [250000, 800000, 2500000], cout: [40, 34, 28], repos: 0.8, duree: [9, 13, 18], rayon: [2.1, 2.3, 2.6], texte: 'Du savon très solide : les voitures glissent par-dessus, et toi tu rebondis.' },
      peche: { nom: 'Pêche au gros', prix: [700000, 2000000, 5000000], cout: [28, 23, 18], repos: 0.6, portee: [18, 26, 38], force: [15, 19, 24], texte: 'Une ligne de lumière. Tu ferres une voiture, un robot ou un colis, et tu relances.' },
      zero: { nom: 'Zéro kilo', prix: [2000000, 4500000, 9000000], cout: [60, 52, 44], repos: 1.5, duree: [6, 8, 11], rayon: [11, 15, 20], texte: 'Autour de toi, plus rien ne pèse. Même les robots.' },
    },
  },

  /*
   * Lieux, du moins cher au plus cher : emplacements de machines à débloquer et niveaux électriques.
   * court : pour les listes serrées. le, au : dans une phrase. texte : sur la page « Lieux ».
   */
  lieux: {
    appart: {
      nom: 'Appartement', court: 'Appart', le: 'l’appartement', au: 'à l’appartement',
      texte: 'Quatre PC sur l’établi, et ton lit à deux mètres.',
      prix: 0,
      machine: 'pc',
      emplacements: [0, 250, 900, 2500],
      electricite: [
        { watts: 1200, prix: 0 },
        { watts: 3000, prix: 450 },
        { watts: 6000, prix: 2200 },
      ],
    },
    petitHangar: {
      nom: 'Petit hangar', court: 'Petit', le: 'le petit hangar', au: 'au petit hangar',
      texte: 'La porte d’à côté. Tes premières tours.',
      prix: 12000,
      machine: 'tour',
      emplacements: [0, 2500, 5000, 9000, 15000, 22000],
      electricite: [
        { watts: 10000, prix: 0 },
        { watts: 30000, prix: 12000 },
        { watts: 80000, prix: 45000 },
      ],
    },
    moyenHangar: {
      nom: 'Moyen hangar', court: 'Moyen', le: 'le moyen hangar', au: 'au moyen hangar',
      texte: 'De l’autre côté de la rue, deux fois plus grand.',
      prix: 180000,
      machine: 'tour',
      emplacements: [0, 20000, 30000, 45000, 60000, 80000, 100000, 125000, 150000, 180000, 210000, 250000],
      electricite: [
        { watts: 60000, prix: 0 },
        { watts: 180000, prix: 90000 },
        { watts: 400000, prix: 350000 },
      ],
    },
    grandHangar: {
      nom: 'Data center', court: 'Data center', le: 'le data center', au: 'au data center',
      texte: 'Faux plancher, néons et climatisation.',
      prix: 2000000,
      machine: 'tour',
      emplacements: [0, 150000, 200000, 250000, 300000, 350000, 400000, 450000, 500000, 550000, 600000, 700000,
        800000, 900000, 1000000, 1100000, 1200000, 1300000, 1400000, 1500000],
      electricite: [
        { watts: 200000, prix: 0 },
        { watts: 500000, prix: 700000 },
        { watts: 1200000, prix: 2500000 },
      ],
    },
    /* Au port */
    remise: {
      nom: 'Vieille remise', court: 'Remise', le: 'la vieille remise', au: 'à la vieille remise',
      texte: 'Brique et verrières. On y réparait les filets.',
      prix: 5e6, machine: 'tour', emplacements: rampe(8, 150e3, 600e3),
      electricite: courant([150e3, 0], [480e3, 1.5e6], [960e3, 4e6]),
    },
    chambreFroide: {
      nom: 'Chambre froide', court: 'Chambre froide', le: 'la chambre froide', au: 'à la chambre froide',
      texte: 'Moins vingt degrés l’an dernier. Tes cartes vont adorer.',
      prix: 10e6, machine: 'tour', emplacements: rampe(12, 250e3, 900e3),
      electricite: courant([250e3, 0], [720e3, 2.5e6], [1.44e6, 7e6]),
    },
    tonneau: {
      nom: 'Tonneau', court: 'Tonneau', le: 'le tonneau', au: 'au tonneau',
      texte: 'Un demi-tonneau de tôle. Ça résonne.',
      prix: 18e6, machine: 'tour', emplacements: rampe(14, 400e3, 1.4e6),
      electricite: courant([300e3, 0], [900e3, 4e6], [1.7e6, 11e6]),
    },
    bateaux: {
      nom: 'Hangar à bateaux', court: 'Bateaux', le: 'le hangar à bateaux', au: 'au hangar à bateaux',
      texte: 'Un voilier en chantier, et toute la place à côté.',
      prix: 34e6, machine: 'tour', emplacements: rampe(16, 600e3, 2.2e6),
      electricite: courant([400e3, 0], [1.1e6, 7e6], [2e6, 18e6]),
    },
    conteneurs: {
      nom: 'Halle aux conteneurs', court: 'Conteneurs', le: 'la halle aux conteneurs', au: 'à la halle aux conteneurs',
      texte: 'Des murs en conteneurs, une toile pour toit.',
      prix: 62e6, machine: 'tour', emplacements: rampe(20, 900e3, 3.2e6),
      electricite: courant([500e3, 0], [1.5e6, 11e6], [2.6e6, 30e6]),
    },
    verriere: {
      nom: 'Cube de verre', court: 'Cube', le: 'le cube de verre', au: 'au cube de verre',
      texte: 'Tes tours en vitrine. Tout le port en profite.',
      prix: 110e6, machine: 'tour', emplacements: rampe(24, 1.4e6, 5e6),
      electricite: courant([700e3, 0], [1.8e6, 18e6], [3.2e6, 48e6]),
    },
    silo: {
      nom: 'Grand silo', court: 'Silo', le: 'le grand silo', au: 'au grand silo',
      texte: 'Tout le blé de la région est passé par là.',
      prix: 180e6, machine: 'tour', emplacements: rampe(30, 2.2e6, 8e6),
      electricite: courant([900e3, 0], [2.4e6, 30e6], [4.2e6, 80e6]),
    },
    terminal: {
      nom: 'Terminal', court: 'Terminal', le: 'le terminal', au: 'au terminal',
      texte: 'Quarante tours sous un pont roulant.',
      prix: 240e6, machine: 'tour', emplacements: rampe(40, 3.5e6, 13e6),
      electricite: courant([1.2e6, 0], [3.2e6, 50e6], [6e6, 140e6]),
    },
    /* Ailleurs */
    baseLunaire: {
      nom: 'Base lunaire', court: 'Lune', le: 'la base lunaire', au: 'à la base lunaire',
      texte: 'Soixante tours sous un dôme, et des sauts de trois mètres.',
      prix: 20e9, machine: 'tour', emplacements: rampe(60, 80e6, 260e6),
      electricite: courant([700e3, 0], [1.8e6, 1.5e9], [3.6e6, 4e9]),
    },
  },
};
