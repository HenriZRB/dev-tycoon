/** Tout ce qui se dit autour des pouvoirs. Personne n'est blessé : tout le monde a un avis. */

/** Le geste de chacun, à la place de la consigne tant qu'on ne s'en est pas servi. Une seule ligne sur un petit téléphone. */
export const GESTES = {
  zap: 'Garde « Pouvoir » appuyé, puis lâche',
  plume: 'Touche « Pouvoir », puis avance',
  cafe: 'Touche « Pouvoir », et cours',
  clin: 'Garde « Pouvoir » appuyé, puis lâche',
  bulle: 'Touche « Pouvoir », va voir les voitures',
  peche: 'Garde « Pouvoir » appuyé pour attraper',
  zero: 'Touche « Pouvoir » près des voitures',
};

/** Le conducteur, sous son parachute puis une fois posé. */
export const AU_PARACHUTE = {
  ciel: ['Ma voiture !', 'Je venais de la laver !', 'Hé ! Il restait douze mensualités !', 'Oh, la belle vue. Oh, ma voiture !', 'Le siège à ressort, je l’avais pris en option !'],
  sol: ['Et mon contrôle technique ? Il était bon !', 'Bon. À pied, alors.', 'Tu as cinq minutes pour un constat ?', 'Mon café était dedans.', 'Je vais prendre le métro. Il est solide, lui.', 'Mon garagiste ne va jamais me croire.'],
};

/** Les passants, selon qu'ils applaudissent ou qu'ils râlent. */
export const DEVANT_LE_SPECTACLE = {
  applaudir: ['Bravo ! Une autre, une autre !', 'C’est mieux que la télé !', 'La même, mais en rouge !', 'Dix sur dix pour l’atterrissage.', 'Tu fais les anniversaires ?'],
  raler: ['Il y en a qui essaient de se promener !', 'Et qui va balayer, hein ?', 'De mon temps, on jouait aux billes.', 'Je vais écrire à la mairie.', 'Mon brushing !'],
};

/** Les mêmes, quand on décolle devant eux. */
export const AU_DECOLLAGE = {
  applaudir: ['Ça vole ! Quelqu’un filme ?', 'Fais coucou à ma grand-mère, elle est au cinquième !', 'Tu m’emmènes ?', 'Et sans ticket !'],
  raler: ['Et mon chapeau, alors ?', 'De mon temps, on prenait l’escalier.', 'Couvre-toi, il fait froid là-haut !', 'Interdit de doubler les pigeons !'],
};

/** Les mêmes, quand on surgit devant eux d'un clin d'œil. */
export const APRES_UN_CLIN = {
  applaudir: ['Refais-le, je clignais !', 'Tu étais où, là ? Et là ?', 'Pratique, pour les anniversaires.', 'Sans fil, en plus !'],
  raler: ['On prévient avant d’apparaître !', 'Hé ! J’ai failli lâcher mon pain.', 'Il y a un trottoir, pour arriver.', 'Mon cœur n’a plus vingt ans !'],
};

/** Quand plus rien ne pèse : le conducteur qui décolle, les robots, et ceux qui regardent. */
export const EN_L_AIR = {
  conducteur: ['Euh… c’est compris dans l’assurance ?', 'Mon garagiste appelle ça comment, déjà ?', 'Je vois ma maison d’ici !', 'Je crois que j’ai raté ma sortie.'],
  robots: ['Je flotte ?!', 'Erreur : sol introuvable', 'Wouuuh', 'Je nage. Je crois.'],
  applaudir: ['Et ça tient tout seul !', 'Mon chapeau ! Oh, qu’il est bien là-haut.', 'C’est plus calme, comme circulation.'],
  raler: ['Qui va redescendre tout ça ?', 'Rendez-moi mon ticket de bus !', 'Je préférais avec les pieds par terre.'],
};

/** Au bout de la ligne. */
export const PRIS_A_LA_LIGNE = {
  robots: ['Je ne suis pas un poisson !', 'Erreur : hameçon détecté', 'Reposez-moi !', 'Ça chatouille l’antenne'],
};

/** Le livreur tient à son chargement. */
export const FOURGON_SOLIDE = ['Pas mes colis !', 'Suspensions renforcées. Raté !', 'C’est du fragile, là-dedans !'];

/** Monsieur Flottin, derrière son comptoir. achat : quand on emporte un premier bocal ; mieux : le même, plus fort ; retour : après un essai. */
export const FLOTTIN = {
  bonjour: 'Bonjour ! Oui, je flotte. J’ai renversé un bocal en 1987.',
  achat: {
    zap: 'Dévisse-le loin des voitures. Ou tout près, je ne juge pas.',
    plume: 'Pense à redescendre pour manger. Moi, j’oublie toujours.',
    cafe: 'Un seul bocal par jour ! Mon dernier client court encore.',
    clin: 'Ne cligne pas pendant qu’on te parle, c’est vexant.',
    bulle: 'Ça ne pique pas les yeux. Je crois.',
    peche: 'Les petites voitures, tu les remets à l’eau.',
    zero: 'Ah, celui-là. C’est lui que j’ai renversé.',
  },
  mieux: ['Je l’ai laissé mûrir exprès pour toi.', 'Même bocal, bouchon plus serré.', 'Méfie-toi, celui-là a pris du caractère.'],
  retour: ['Alors ? Ça décoiffe, hein ?', 'Tu as encore tous tes doigts ? Parfait.', 'On t’entendait d’ici !', 'Je te l’emballe ?'],
};
