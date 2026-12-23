import { $, surTape, cache, attribut } from './dom.js';
import { nombre, euros } from './format.js';
import { petiteIcone } from './icones.js';
import { annoncer, envoler, confirmer } from './messages.js';
import { creerBarre } from './barre.js';
import { creerPanneauProjet } from './projet.js';
import { creerEditeur } from './editeur.js';
import { creerBoutique, phraseAchat } from './boutique.js';
import { lignesAuto } from '../logique/economie.js';
import { PROJETS } from '../textes.js';

const PAYSAGE = '(min-width: 560px) and (min-aspect-ratio: 1/1)';
/** Écrans où le panneau du projet reste affiché en portrait. */
const AVEC_PROJET = new Set(['chambre', 'editeur']);

/** Assemble les écrans, relie les signaux de la partie à l'affichage et gère les onglets. */
export function creerInterface(partie) {
  let onglet = 'chambre';
  let chambre = null;
  const paysage = matchMedia(PAYSAGE);

  /* Coder */

  function taper(x, y) {
    const { lignes, raison } = partie.coder();
    if (lignes > 0) envoler(`+${nombre(lignes)}`, x, y);
    else if (raison === 'plein') envoler('Publie !', x, y, 'alerte');
  }
  surTape($('chambre'), taper);

  /* Onglets */

  const boutons = [...document.querySelectorAll('#onglets [data-onglet]')];
  for (const bouton of boutons) {
    bouton.prepend(petiteIcone(bouton.dataset.onglet));
    bouton.addEventListener('click', () => ouvrir(bouton.dataset.onglet));
  }
  $('onglets').addEventListener('keydown', (e) => {
    const sens = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!sens) return;
    e.preventDefault();
    const index = boutons.findIndex((b) => b.dataset.onglet === onglet);
    const suivant = boutons[(index + sens + boutons.length) % boutons.length];
    ouvrir(suivant.dataset.onglet);
    suivant.focus();
  });

  function ouvrir(nom) {
    onglet = nom;
    for (const bouton of boutons) {
      const actif = bouton.dataset.onglet === nom;
      attribut(bouton, 'aria-selected', String(actif));
      bouton.tabIndex = actif ? 0 : -1;
      cache($(`ecran-${bouton.dataset.onglet}`), !actif);
    }
    $('jeu').dataset.ecran = nom;
    cache($('projet'), !AVEC_PROJET.has(nom));
    modules.forEach((module) => module.rendre(0));
    chambre?.recadrer(false);
  }

  const modules = [
    creerBarre(partie),
    creerPanneauProjet(partie, { taper, ouvrir }),
    creerEditeur(partie, { taper }),
    creerBoutique(partie),
  ];

  /* Zone laissée libre pour la chambre */

  let memoire = null;
  function zoneLibre() {
    const r = $('libre').getBoundingClientRect();
    const mesure = { x: r.left, y: r.top, l: Math.max(80, r.width), h: Math.max(80, r.height) };
    const ecran = `${innerWidth}x${innerHeight}`;
    // En portrait, les autres écrans recouvrent la chambre : on garde son dernier cadrage.
    if (!paysage.matches && onglet !== 'chambre' && memoire?.ecran === ecran) return memoire.mesure;
    memoire = { ecran, mesure };
    return mesure;
  }

  /* Nouvelle partie */

  const nouvelle = $('bouton-nouvelle');
  nouvelle.append(petiteIcone('nouvelle'));
  nouvelle.addEventListener('click', async () => {
    const oui = await confirmer({
      titre: 'Nouvelle partie ?',
      message: 'Ton argent, tes applis et ton matériel repartent à zéro. Le tabouret t’attend.',
      oui: 'Tout effacer',
      non: 'Garder ma partie',
    });
    if (oui) partie.recommencer();
  });

  /* Signaux */

  partie.sur('publication', ({ projet }) => {
    annoncer(`${projet.nom} publié : +${euros(projet.prime)}. ${PROJETS[projet.id].publication}`, { duree: 4200 });
    const r = $('argent').getBoundingClientRect();
    envoler(`+${euros(projet.prime)}`, r.left + r.width / 2, r.bottom + 24, 'argent');
    chambre?.scene.feter();
  });
  partie.sur('achat', ({ article, niveau }) => {
    annoncer(phraseAchat(article, niveau));
    if (article === 'cafe') chambre?.scene.boire();
    else chambre?.scene.majMateriel(partie.etat.materiel);
  });
  partie.sur('clic', ({ lignes }) => {
    if (lignes > 0) chambre?.scene.frapper();
  });
  partie.sur('nouvelle-partie', () => {
    chambre?.scene.majMateriel(partie.etat.materiel, { anime: false });
    ouvrir('chambre');
    annoncer('Nouvelle partie. Bon courage.');
  });

  ouvrir('chambre');

  return {
    zoneLibre,
    brancherChambre(nouvelleChambre) {
      chambre = nouvelleChambre;
      chambre.scene.majMateriel(partie.etat.materiel, { anime: false });
      chambre.scene.reprendre(partie.etat.lignesProjet);
      const observateur = new ResizeObserver(() => chambre.recadrer(false));
      observateur.observe($('libre'));
      observateur.observe($('chambre'));
    },
    rendre(dt) {
      modules.forEach((module) => module.rendre(dt));
      chambre?.scene.majRegime({ cafe: partie.etat.cafe.effet > 0, auto: lignesAuto(partie.etat) });
    },
  };
}
