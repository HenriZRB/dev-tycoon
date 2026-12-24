import { CubeCamera, HalfFloatType, WebGLCubeRenderTarget } from '../lib/three.js';

/**
 * Reflets et lumière ambiante des objets : une photo à 360° du lieu, refaite quand
 * la lumière a changé. Une face par image, pour que l'effort ne se voie pas.
 */
export class Reflets {
  /** ecart : heures du jeu entre deux photos. surPhoto : à qui donner la photo, au lieu d'en faire celle de toute la scène. */
  constructor(moteur, scene, { ecart = 1.2, surPhoto = null } = {}) {
    Object.assign(this, { moteur, scene, ecart, surPhoto });
    this.cible = new WebGLCubeRenderTarget(128, { type: HalfFloatType });
    this.photographe = new CubeCamera(0.1, 220, this.cible);
    scene.add(this.photographe);
    this.face = -1;
    this.heure = -10;
    this.lieu = null;
    this.photo = null;
  }

  /** « point » : d'où prendre la photo. « cacher » : objets à retirer pendant la prise. */
  avancer({ heure, lieu, point, cacher = [], force = false }) {
    const { photographe, moteur, scene, cible } = this;
    const { rendu } = moteur;
    if (this.face < 0) {
      if (!force && Math.abs(heure - this.heure) < this.ecart && lieu === this.lieu) return;
      this.heure = heure;
      this.lieu = lieu;
      photographe.position.copy(point);
      if (photographe.coordinateSystem !== rendu.coordinateSystem) {
        photographe.coordinateSystem = rendu.coordinateSystem;
        photographe.updateCoordinateSystem();
      }
      photographe.updateMatrixWorld(true);
      this.face = 0;
    }
    do {
      const ancien = scene.environment;
      const visibles = cacher.map((o) => o.visible);
      cacher.forEach((o) => { o.visible = false; });
      scene.environment = null;
      rendu.setRenderTarget(cible, this.face);
      rendu.clear();
      rendu.render(scene, photographe.children[this.face]);
      rendu.setRenderTarget(null);
      scene.environment = ancien;
      cacher.forEach((o, i) => { o.visible = visibles[i]; });
      this.face += 1;
      if (this.face === 6) {
        this.face = -1;
        const nouvelle = moteur.pmrem.fromCubemap(cible.texture);
        if (this.surPhoto) this.surPhoto(nouvelle.texture);
        else scene.environment = nouvelle.texture;
        this.photo?.dispose();
        this.photo = nouvelle;
      }
    } while (force && this.face >= 0);
  }
}
