/** Bureau du laptop : ce que partagent sa page et son écran dans la pièce. */

export const APPLIS = [['navigateur', 'Navigateur'], ['mail', 'Mail'], ['ia', 'Mon IA'], ['robots', 'Robots'], ['lieux', 'Déménager']];

/** Le fond d'écran suit l'heure du jeu : [à partir de, nom]. */
const FONDS = [[20.5, 'nuit'], [17.5, 'soir'], [9.5, 'jour'], [5.5, 'matin'], [0, 'nuit']];

export const fondDe = (heure) => FONDS.find(([de]) => ((heure % 24) + 24) % 24 >= de)[1];
export const adresseFond = (nom) => `assets/bureau-${nom}.webp`;
export const adresseIcone = (id) => `assets/vignettes/appli-${id}.webp`;

const images = new Map();

/** Image prête à dessiner, ou null le temps qu'elle arrive. « surArrivee » prévient alors. */
export function imageDe(adresse, surArrivee = () => {}) {
  if (!images.has(adresse)) {
    images.set(adresse, null);
    const image = new Image();
    image.src = adresse;
    image.decode().then(() => {
      images.set(adresse, image);
      surArrivee();
    }, () => images.delete(adresse));
  }
  return images.get(adresse);
}
