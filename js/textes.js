/** Textes du jeu, tout en français. */

export const MATERIEL = {
  ram: {
    nom: 'Mémoire vive',
    niveaux: ['Barrette de récup’', 'Barrette neuve', 'Kit de 16 Go', 'Kit de 32 Go', 'Kit de 64 Go'],
    achat: (n) => `${n} Go de RAM installés. Le PC respire.`,
  },
  cpu: {
    nom: 'Processeur',
    niveaux: ['Patate 100', 'Patate Pro 200', 'Volcan 400', 'Réacteur 800'],
    achat: (n) => `${n} installé. Il chauffe déjà la pièce.`,
  },
  chaise: {
    nom: 'Chaise',
    niveaux: ['Tabouret de cuisine', 'Chaise d’occasion', 'Siège ergonomique', 'Fauteuil gamer', 'Fauteuil de PDG', 'Trône du code'],
    achat: (n) => `${n} : ton dos te remercie.`,
  },
  ecran: {
    nom: 'Deuxième écran',
    niveaux: ['Un seul écran', 'Écran vertical'],
    achat: () => 'Deuxième écran branché. Tu ne reviendras jamais en arrière.',
  },
  codeur: {
    nom: 'Codeur IA',
    niveaux: ['Personne', 'Stagiaire virtuel', 'Robot junior', 'Robot confirmé', 'Robot senior', 'Architecte cosmique'],
    achat: (n) => `${n} embauché. Il code, tu regardes.`,
  },
  cafe: {
    nom: 'Café serré',
    achat: () => 'Café avalé. Tes doigts vont plus vite que toi.',
  },
};

export const PROJETS = {
  bot: {
    fichier: 'bot_discord.py',
    langage: 'Python',
    publication: 'Ton bot dit bonjour à tout le monde. Même la nuit.',
  },
};
