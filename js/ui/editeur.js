import { $, texte, surTape, creer } from './dom.js';
import { entier } from './format.js';
import { projetCourant } from '../logique/economie.js';
import { lignesDe } from '../faux-code.js';
import { PROJETS } from '../textes.js';

const HAUTEUR_LIGNE = 20;
/** Rythme maximal d'affichage quand le codeur IA s'emballe, en secondes. */
const PAUSE = 0.07;

/**
 * Éditeur : le faux code défile au rythme exact des lignes produites.
 * La ligne en cours se tape caractère par caractère.
 */
export function creerEditeur(partie, { taper }) {
  const zone = $('editeur-code');
  const fichier = $('editeur-fichier');
  const langage = $('editeur-langage');
  surTape(zone, taper);

  let rangees = [];
  let affiche = -1;
  let dernier = '';
  let attente = 0;

  const cible = () => {
    const projet = projetCourant(partie.etat);
    return projet ? { id: projet.id, lignes: partie.etat.lignesProjet } : { id: 'bot', lignes: 0 };
  };

  function preparerRangees() {
    const voulu = Math.max(3, Math.floor(zone.clientHeight / HAUTEUR_LIGNE));
    if (voulu === rangees.length) return;
    rangees = Array.from({ length: voulu }, () => {
      const numero = creer('span', { classe: 'numero' });
      const code = creer('span', { classe: 'code' });
      return { element: creer('div', { classe: 'ligne' }, numero, code), numero, code };
    });
    zone.replaceChildren(...rangees.map((r) => r.element));
    dernier = '';
  }

  function ecrireLigne(rangee, index, source, caracteres, curseur) {
    texte(rangee.numero, index === null ? '' : entier(index + 1));
    rangee.code.replaceChildren();
    if (index === null) return;
    let reste = caracteres;
    for (const [style, contenu] of source[index % source.length].morceaux) {
      if (reste <= 0) break;
      const visible = contenu.slice(0, reste);
      reste -= visible.length;
      rangee.code.append(style ? creer('span', { classe: `c-${style}`, texte: visible }) : visible);
    }
    if (curseur) rangee.code.append(creer('i', { classe: 'curseur' }));
  }

  return {
    rendre(dt) {
      preparerRangees();
      const { id, lignes } = cible();
      const ecart = lignes - affiche;
      if (affiche < 0 || ecart < 0 || ecart > rangees.length) affiche = lignes;
      else affiche += ecart * Math.min(1, dt * 16);
      if (lignes - affiche < 0.01) affiche = lignes;

      attente -= dt;
      const signature = `${id}:${affiche.toFixed(2)}`;
      if (signature === dernier || attente > 0) return;
      dernier = signature;
      attente = PAUSE;

      const infos = PROJETS[id] ?? PROJETS.bot;
      texte(fichier, infos.fichier);
      texte(langage, infos.langage);
      const source = lignesDe(id);
      const enCours = Math.floor(affiche + 1e-6);
      const debut = Math.max(0, enCours - rangees.length + 1);
      rangees.forEach((rangee, i) => {
        const index = debut + i;
        if (index > enCours) {
          ecrireLigne(rangee, null);
        } else {
          const { longueur } = source[index % source.length];
          const enTape = index === enCours;
          ecrireLigne(rangee, index, source, enTape ? Math.floor((affiche - enCours) * longueur) : longueur, enTape);
        }
      });
    },
  };
}
