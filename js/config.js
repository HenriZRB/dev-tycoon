/**
 * Toutes les valeurs d'équilibrage du jeu sont ici, et nulle part ailleurs.
 * Unités : argent en euros, durées en secondes, mémoire en Go.
 */
export const CONFIG = {
  sauvegarde: {
    cle: 'dev-tycoon:partie',
    version: 1,
    intervalle: 5,
  },

  temps: {
    // Pas de calcul maximal de la logique.
    pasMax: 0.1,
    // Temps réel maximal pris en compte d'un coup : pas de gains hors ligne.
    rattrapageMax: 0.5,
  },

  depart: { argent: 0 },

  clic: { lignes: 1 },

  // Publiés une seule fois, dans cet ordre.
  projets: [
    { id: 'bot', nom: 'Bot Discord', lignes: 60, prime: 40, revenu: 1, ram: 1, cpu: 20, ramMin: 4 },
  ],

  boutique: {
    // Le premier palier est le matériel de départ.
    ram: [
      { go: 4, prix: 0 },
      { go: 8, prix: 400 },
      { go: 16, prix: 3000 },
      { go: 32, prix: 20000 },
      { go: 64, prix: 60000 },
    ],
    cpu: [
      { puissance: 100, prix: 0 },
      { puissance: 200, prix: 900 },
      { puissance: 400, prix: 12000 },
      { puissance: 800, prix: 50000 },
    ],
    // Chaque niveau ajoute « lignes » lignes par clic.
    chaise: { lignes: 1, prix: [30, 150, 800, 5000, 25000] },
    ecran: { prix: 500, multiplicateur: 1.5 },
    // Lignes par seconde au total pour chaque niveau.
    codeur: { lignes: [2, 6, 15, 35, 80], prix: [250, 1500, 8000, 30000, 80000] },
    cafe: {
      multiplicateur: 2,
      duree: 30,
      // Comptée à partir de l'achat.
      recharge: 120,
      // Prix = tant de secondes de revenu passif, avec un minimum.
      secondesDeRevenu: 20,
      prixMin: 15,
    },
  },
};
