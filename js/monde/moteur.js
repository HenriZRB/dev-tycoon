import { AgXToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, WebGLRenderer } from '../lib/three.js';

/** Rendu, caméra et qualité automatique. */
export class Moteur {
  constructor(canvas) {
    this.rendu = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.rendu.outputColorSpace = SRGBColorSpace;
    this.rendu.toneMapping = AgXToneMapping;
    this.rendu.toneMappingExposure = 1.35;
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

    // De la plus belle à la plus rapide.
    this.paliers = [
      { densite: 2, ombre: 2048, cadence: 2 },
      { densite: 1.6, ombre: 2048, cadence: 3 },
      { densite: 1.25, ombre: 1024, cadence: 4 },
      { densite: 1, ombre: 1024, cadence: 6 },
    ];
    this.palier = 0;
    this.mesure = { temps: 0, images: 0, lentes: 0, rapides: 0 };
    this.numero = 0;
    addEventListener('resize', () => this.tailler());
    this.tailler();
  }

  tailler() {
    const l = innerWidth;
    const h = innerHeight;
    this.rendu.setPixelRatio(Math.min(devicePixelRatio || 1, this.paliers[this.palier].densite));
    this.rendu.setSize(l, h, false);
    const aspect = l / h;
    this.camera.aspect = aspect;
    // En portrait on élargit le champ vertical, pour ne pas jouer dans un couloir.
    this.champ = aspect >= 1 ? 68 : Math.min(92, 68 + (1 - aspect) * 46);
    this.camera.fov = this.champ;
    this.camera.updateProjectionMatrix();
  }

  /** Baisse la qualité si l'appareil peine, la remonte s'il est à l'aise. */
  surveiller(dt) {
    const m = this.mesure;
    m.temps += dt;
    m.images += 1;
    if (m.temps < 2) return;
    const ips = m.images / m.temps;
    m.temps = 0;
    m.images = 0;
    this.ips = ips;
    m.lentes = ips < 42 ? m.lentes + 1 : 0;
    m.rapides = ips > 57 ? m.rapides + 1 : 0;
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

  dessiner() {
    const { rendu, scene, camera } = this;
    this.numero += 1;
    if (this.numero % this.paliers[this.palier].cadence === 0) rendu.shadowMap.needsUpdate = true;
    rendu.info.reset();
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
