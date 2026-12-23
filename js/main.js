import { CONFIG } from './config.js';
import { Partie } from './logique/partie.js';
import { charger, enregistrer } from './sauvegarde.js';
import { creerInterface } from './ui/interface.js';
import { monterChambre } from './chambre/chambre.js';

const partie = new Partie({ etat: charger() ?? undefined });
const jeu = creerInterface(partie);
const sauver = () => enregistrer(partie.etat);

/* Boucle : la logique avance avec le temps réel, sans rattraper le temps passé page cachée. */

let dernier = performance.now();
function image(maintenant) {
  const dt = Math.min(Math.max(0, maintenant - dernier) / 1000, CONFIG.temps.rattrapageMax);
  dernier = maintenant;
  partie.avancer(dt);
  jeu.rendre(dt);
  requestAnimationFrame(image);
}
requestAnimationFrame(image);

/* Sauvegarde : régulière, après chaque étape importante et quand la page se cache. */

setInterval(sauver, CONFIG.sauvegarde.intervalle * 1000);
for (const signal of ['achat', 'publication', 'nouvelle-partie']) partie.sur(signal, sauver);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') sauver();
});
addEventListener('pagehide', sauver);

/* Chambre : elle arrive quand Phaser est chargé, le jeu est déjà jouable avant. */

const conteneur = document.getElementById('chambre');
monterChambre(conteneur, jeu.zoneLibre).then((chambre) => {
  if (chambre) jeu.brancherChambre(chambre);
  else conteneur.classList.add('indisponible');
});
