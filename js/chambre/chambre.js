import { creerScene } from './scene.js';
import { LARGEUR, HAUTEUR, ZONE_UTILE } from './plan.js';

/** Attend la fin du chargement de Phaser, ou échoue si le CDN est injoignable. */
function attendrePhaser() {
  if (globalThis.Phaser) return Promise.resolve(globalThis.Phaser);
  return new Promise((resolve, reject) => {
    const script = document.getElementById('script-phaser');
    if (!script) {
      reject(new Error('Phaser introuvable'));
      return;
    }
    script.addEventListener('load', () => resolve(globalThis.Phaser), { once: true });
    script.addEventListener('error', () => reject(new Error('Phaser injoignable')), { once: true });
  });
}

/**
 * Calcule le cadrage. Un pixel du décor occupe toujours un nombre entier de pixels physiques :
 * c'est ce qui garde le pixel art net sur tous les écrans.
 */
export function calculerCadre(largeur, hauteur, libre, densite) {
  const ideal = Math.min(libre.l / ZONE_UTILE.l, libre.h / ZONE_UTILE.h);
  const minimum = Math.max(largeur / LARGEUR, hauteur / HAUTEUR);
  const pixels = Math.max(1, Math.ceil(minimum * densite - 0.001), Math.floor(ideal * densite + 0.001));
  const zoom = pixels / densite;
  const l = Math.min(LARGEUR, Math.ceil(largeur / zoom));
  const h = Math.min(HAUTEUR, Math.ceil(hauteur / zoom));
  const borner = (v, max) => Math.max(0, Math.min(max, Math.round(v)));
  return {
    zoom,
    l,
    h,
    x: borner(ZONE_UTILE.x + ZONE_UTILE.l / 2 - (libre.x + libre.l / 2) / zoom, LARGEUR - l),
    y: borner(ZONE_UTILE.y + ZONE_UTILE.h / 2 - (libre.y + libre.h / 2) / zoom, HAUTEUR - h),
  };
}

/**
 * Monte la chambre dans « conteneur ». « zoneLibre » renvoie le rectangle que les panneaux
 * laissent visible, en pixels CSS. Renvoie null si Phaser ne peut pas être chargé.
 */
export async function monterChambre(conteneur, zoneLibre) {
  let Phaser;
  try {
    Phaser = await attendrePhaser();
  } catch {
    return null;
  }

  const mesurer = () => calculerCadre(
    conteneur.clientWidth || 1, conteneur.clientHeight || 1, zoneLibre(), globalThis.devicePixelRatio || 1);
  let cadre = mesurer();

  const scene = await new Promise((resolve) => {
    const jeu = new Phaser.Game({
      type: Phaser.AUTO,
      parent: conteneur,
      pixelArt: true,
      backgroundColor: '#07070b',
      banner: false,
      // Le son passe par Howler et les clics par le DOM.
      audio: { noAudio: true },
      input: false,
      fps: { limit: 30 },
      scale: { mode: Phaser.Scale.NONE, width: cadre.l, height: cadre.h, zoom: cadre.zoom },
      callbacks: { preBoot: (g) => g.registry.set('surPret', resolve) },
      scene: [creerScene(Phaser)],
    });
    jeu.canvas?.setAttribute('aria-hidden', 'true');
  });

  const recadrer = (immediat = true) => {
    const nouveau = mesurer();
    const memeTaille = nouveau.l === cadre.l && nouveau.h === cadre.h && nouveau.zoom === cadre.zoom;
    if (!memeTaille) {
      scene.scale.resize(nouveau.l, nouveau.h);
      scene.scale.setZoom(nouveau.zoom);
    }
    cadre = nouveau;
    scene.cadrer(nouveau.x, nouveau.y, immediat || !memeTaille);
  };
  recadrer(true);

  return { scene, recadrer };
}
