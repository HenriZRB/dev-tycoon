import { CONFIG } from '../config.js';
import { $, creer, texte, classe, cache } from './dom.js';
import { grandeIcone } from './icones.js';
import { entier, euros, nombre, pluriel, typo } from './format.js';
import { niveauMax } from '../logique/etat.js';
import { prixSuivant, multiplicateurCode } from '../logique/economie.js';
import { MATERIEL } from '../textes.js';

const ARTICLES = ['ram', 'cpu', 'chaise', 'ecran', 'codeur', 'cafe'];

/** Ce que change le prochain niveau, en une phrase courte. */
function effet(etat, article) {
  const { ram, cpu, chaise, ecran, codeur, cafe } = CONFIG.boutique;
  const niveau = etat.materiel[article];
  const max = article !== 'cafe' && niveau >= niveauMax(article);
  switch (article) {
    case 'ram': return max ? `${ram[niveau].go} Go installés` : `De ${ram[niveau].go} à ${ram[niveau + 1].go} Go`;
    case 'cpu': return max
      ? `Puissance ${cpu[niveau].puissance}`
      : `De ${cpu[niveau].puissance} à ${cpu[niveau + 1].puissance}`;
    case 'chaise': {
      const total = niveau * chaise.lignes;
      return max ? `+${total} ${pluriel(total, 'ligne')} par clic` : `+${chaise.lignes} ligne par clic`;
    }
    case 'ecran': return `Tout ton code ×${nombre(ecran.multiplicateur)}`;
    case 'codeur': return max || niveau === 0
      ? `Écrit ${codeur.lignes[Math.max(0, niveau - 1)]} lignes/s`
      : `De ${codeur.lignes[niveau - 1]} à ${codeur.lignes[niveau]} lignes/s`;
    case 'cafe': return `Code ×${cafe.multiplicateur} pendant ${cafe.duree} s`;
    default: return '';
  }
}

export function creerBoutique(partie) {
  const liste = $('boutique');
  const cartes = new Map();

  for (const article of ARTICLES) {
    const nom = creer('h2', { texte: MATERIEL[article].nom });
    const niveau = creer('p', { classe: 'article-niveau' });
    const description = creer('p', { classe: 'article-effet' });
    const crans = creer('div', { classe: 'pastilles' });
    const total = article === 'cafe' ? 0 : niveauMax(article);
    for (let i = 0; i < total; i += 1) crans.append(creer('i'));
    const prix = creer('b');
    const detail = creer('small');
    const bouton = creer('button', { type: 'button', classe: 'touche', 'data-article': article }, prix, detail);
    bouton.addEventListener('click', () => partie.acheter(article));
    const carte = creer(
      'li', { classe: 'article', 'data-carte': article },
      grandeIcone(article),
      creer('div', { classe: 'article-texte' }, nom, niveau, description, crans),
      bouton,
    );
    liste.append(carte);
    cartes.set(article, { carte, niveau, description, crans, bouton, prix, detail });
  }

  return {
    rendre() {
      const { etat } = partie;
      for (const [article, vue] of cartes) {
        const cout = prixSuivant(etat, article);
        const niveau = etat.materiel[article] ?? 0;
        texte(vue.description, typo(effet(etat, article)));

        if (article === 'cafe') {
          const { effet: actif, recharge } = etat.cafe;
          const enPause = recharge > 0;
          texte(vue.niveau, actif > 0
            ? typo(`Encore ${Math.ceil(actif)} s de folie`)
            : typo(`Production actuelle ×${nombre(multiplicateurCode(etat))}`));
          texte(vue.prix, enPause ? typo(`${Math.ceil(recharge)} s`) : euros(cout));
          texte(vue.detail, enPause ? 'recharge' : '');
          vue.bouton.disabled = enPause || etat.argent < cout;
          classe(vue.bouton, 'touche-accent', !vue.bouton.disabled);
          classe(vue.carte, 'actif', actif > 0);
        } else {
          texte(vue.niveau, MATERIEL[article].niveaux[niveau]);
          [...vue.crans.children].forEach((cran, i) => classe(cran, 'plein', i < niveau));
          const max = cout === null;
          texte(vue.prix, max ? 'Au max' : euros(cout));
          texte(vue.detail, '');
          vue.bouton.disabled = max || etat.argent < cout;
          classe(vue.bouton, 'touche-accent', !vue.bouton.disabled);
          classe(vue.carte, 'au-max', max);
        }
        cache(vue.detail, vue.detail.textContent === '');
      }
    },
  };
}

/** Phrase affichée après un achat. */
export function phraseAchat(article, niveau) {
  const infos = MATERIEL[article];
  if (article === 'cafe') return infos.achat();
  if (article === 'ram') return infos.achat(entier(CONFIG.boutique.ram[niveau].go));
  return infos.achat(infos.niveaux[niveau]);
}
