import { toile, rect } from './pixels.js';

const COULEURS = ['#dfe6ff', '#dfe6ff', '#8fb4ff', '#ff5a66', '#ff9aa2', '#6c76a0'];

/** Faux code miniature des écrans de la chambre : chaque mot fait quelques pixels de long. */
export class MiniCode {
  constructor(largeur, hauteur, { fond = '#0b1020', alea = Math.random } = {}) {
    this.ctx = toile(largeur, hauteur);
    this.l = largeur;
    this.h = hauteur;
    this.fond = fond;
    this.alea = alea;
    this.max = Math.floor((hauteur - 2) / 3);
    this.lignes = [{ x: 2, mots: [] }];
    this.modifie = true;
  }

  ecrire(mots = 1) {
    for (let i = 0; i < mots; i += 1) {
      let ligne = this.lignes[this.lignes.length - 1];
      const longueur = 2 + Math.floor(this.alea() * 7);
      if (ligne.x + longueur > this.l - 3 || (ligne.mots.length > 0 && this.alea() > 0.82)) {
        const retrait = Math.floor(this.alea() * 4) * 3;
        ligne = { x: 2 + retrait, mots: [] };
        this.lignes.push(ligne);
        if (this.lignes.length > this.max) this.lignes.shift();
      }
      const couleur = COULEURS[Math.floor(this.alea() * COULEURS.length)];
      ligne.mots.push({ x: ligne.x, l: longueur, couleur });
      ligne.x += longueur + 1;
    }
    this.modifie = true;
  }

  dessiner(curseur) {
    const { ctx } = this;
    rect(ctx, this.fond, 0, 0, this.l, this.h);
    this.lignes.forEach((ligne, i) => {
      for (const mot of ligne.mots) rect(ctx, mot.couleur, mot.x, 2 + i * 3, mot.l, 1);
    });
    if (curseur) {
      const derniere = this.lignes[this.lignes.length - 1];
      rect(ctx, '#ff2e3e', Math.min(derniere.x, this.l - 3), 1 + (this.lignes.length - 1) * 3, 2, 2);
    }
    this.modifie = false;
  }
}
