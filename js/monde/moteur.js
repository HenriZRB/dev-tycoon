import { ACESFilmicToneMapping, MathUtils, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, WebGLRenderer, WebGLRenderTarget } from '../lib/three.js';

/** Rendu, caméra et qualité automatique. */
export class Moteur {
  constructor(canvas) {
    this.rendu = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.rendu.outputColorSpace = SRGBColorSpace;
    this.rendu.toneMapping = ACESFilmicToneMapping;
    this.rendu.toneMappingExposure = 1.2;
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = PCFShadowMap;
    this.rendu.shadowMap.autoUpdate = false;
    this.rendu.autoClear = false;
    this.rendu.info.autoReset = false;

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(72, 1, 0.05, 420);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.pmrem = new PMREMGenerator(this.rendu);

    // Les ombres se dessinent dans une passe à part, avec les silhouettes simplifiées (calque 2).
    // Cette caméra regarde dans le vide : seule la carte d'ombre est calculée.
    this.cameraOmbre = new PerspectiveCamera(1, 1, 0.01, 0.02);
    this.cameraOmbre.position.set(0, -900, 0);
    this.cameraOmbre.layers.enable(2);
    this.cameraOmbre.updateMatrixWorld();
    this.cibleOmbre = new WebGLRenderTarget(1, 1, { depthBuffer: false });

    // De la plus belle à la plus rapide.
    this.paliers = [
      { densite: 2, ombre: 2048, cadence: 2 },
      { densite: 1.6, ombre: 2048, cadence: 3 },
      { densite: 1.25, ombre: 1024, cadence: 4 },
      { densite: 1, ombre: 1024, cadence: 6 },
    ];
    this.palier = 0;
    this.mesure = { temps: 0, images: 0, lentes: 0, rapides: 0 };
    // Images par seconde que l'appareil peut afficher au mieux, mesurée quand rien n'est dessiné.
    this.cadence = null;
    this.repos = [];
    this.numero = 0;
    /** Taille de l'image en pixels de page, partagée avec l'affichage. */
    this.taille = { l: 0, h: 0, densite: 0 };
    // Safari annonce parfois une rotation avant d'avoir la nouvelle taille : on suit la toile elle-même.
    this.canvas = canvas;
    addEventListener('resize', () => this.tailler());
    new ResizeObserver(() => this.tailler()).observe(canvas);
    this.tailler();
    // Un téléphone peut reprendre la carte graphique au jeu, par exemple après un long moment en arrière-plan.
    this.perdu = false;
    canvas.addEventListener('webglcontextlost', () => {
      this.perdu = true;
      this.surPerte?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.perdu = false;
      this.surRetour?.();
    });
  }

  tailler() {
    const { taille } = this;
    const l = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    const densite = Math.min(devicePixelRatio || 1, this.paliers[this.palier].densite);
    if (l === taille.l && h === taille.h && densite === taille.densite) return;
    Object.assign(taille, { l, h, densite });
    this.rendu.setPixelRatio(densite);
    this.rendu.setSize(l, h, false);
    const aspect = l / h;
    this.camera.aspect = aspect;
    // En portrait on élargit le champ vertical, pour ne pas jouer dans un couloir.
    this.champ = aspect >= 1 ? 68 : Math.min(92, 68 + (1 - aspect) * 46);
    this.camera.fov = this.champ;
    this.camera.updateProjectionMatrix();
  }

  /**
   * Une image sans rien dessiner. L'intervalle donne la cadence naturelle de l'appareil :
   * un téléphone en économie d'énergie reste à 30, et il est inutile d'abîmer l'image pour ça.
   */
  reposer(dt) {
    this.mesure.temps = 0;
    this.mesure.images = 0;
    this.repos.push(dt);
    if (this.repos.length < 16) return;
    const milieu = this.repos.slice(4).sort((a, b) => a - b)[6];
    this.repos.length = 0;
    this.cadence = MathUtils.clamp(1 / Math.max(milieu, 0.001), 24, 60);
  }

  /** Baisse la qualité si l'appareil peine, la remonte s'il est à l'aise. */
  surveiller(dt) {
    const m = this.mesure;
    const cadence = this.cadence ?? 60;
    m.temps += dt;
    m.images += 1;
    if (m.temps < 2) return;
    const ips = m.images / m.temps;
    m.temps = 0;
    m.images = 0;
    this.ips = ips;
    m.lentes = ips < cadence * 0.7 ? m.lentes + 1 : 0;
    m.rapides = ips > cadence * 0.95 ? m.rapides + 1 : 0;
    if (m.lentes >= 2 && this.palier < this.paliers.length - 1) this.#changer(this.palier + 1);
    else if (m.rapides >= 12 && this.palier > 0 && !this.dejaBaisse?.has(this.palier - 1)) this.#changer(this.palier - 1);
  }

  #changer(palier) {
    if (palier > this.palier) (this.dejaBaisse ??= new Set()).add(this.palier);
    this.palier = palier;
    this.mesure.lentes = 0;
    this.mesure.rapides = 0;
    this.tailler();
  }

  /** Refait la carte d'ombre du soleil. */
  ombrer() {
    const { rendu } = this;
    rendu.shadowMap.needsUpdate = true;
    rendu.setRenderTarget(this.cibleOmbre);
    rendu.render(this.scene, this.cameraOmbre);
    rendu.setRenderTarget(null);
  }

  dessiner() {
    if (this.perdu) return;
    const { rendu, scene, camera } = this;
    this.numero += 1;
    rendu.info.reset();
    if (this.numero % this.paliers[this.palier].cadence === 0) this.ombrer();
    rendu.clear();
    camera.layers.set(0);
    rendu.render(scene, camera);
    // L'objet tenu en main passe par-dessus, sans jamais entrer dans les murs.
    if (this.mainVisible) {
      rendu.clearDepth();
      camera.layers.set(1);
      rendu.render(scene, camera);
      camera.layers.set(0);
    }
  }
}
