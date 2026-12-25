import { Color, DoubleSide, NearestFilter, OrthographicCamera, Scene, ShaderMaterial, WebGLRenderTarget } from '../../lib/three.js';

/**
 * Le relief vu d'en haut : pour chaque point du sol, la hauteur de ce qui le couvre. Une photo du décor prise à la verticale,
 * une fois par quartier. La pluie et la neige s'en servent pour s'arrêter aux toits, aux arbres et aux auvents.
 */

const [LARGE, HAUT] = [512, 256];
/** Hauteurs de 0 à 40 m, rangées dans un octet : seize centimètres près suffisent. */
export const PLAFOND = 40;

const matiere = () => new ShaderMaterial({
  vertexShader: `varying float vH; void main() { vec4 p = modelMatrix * vec4( position, 1.0 ); vH = p.y; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `varying float vH; void main() { gl_FragColor = vec4( clamp( vH / ${PLAFOND.toFixed(1)}, 0.0, 1.0 ), 0.0, 0.0, 1.0 ); }`,
  side: DoubleSide,
});

export class Toits {
  constructor(rendu) {
    this.rendu = rendu;
    this.cible = new WebGLRenderTarget(LARGE, HAUT, { minFilter: NearestFilter, magFilter: NearestFilter });
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
    this.scene = new Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.scene.overrideMaterial = matiere();
    /** Coin nord-ouest, puis un mètre en part d'image : de quoi lire la photo depuis un point du monde. */
    this.carte = { x: 0, z: 0, l: 1, p: 1 };
  }

  /** objets : ce qui couvre le sol, même s'il est caché en ce moment. cadre : [x0, x1, z0, z1], en mètres. */
  relever(objets, [x0, x1, z0, z1]) {
    const { camera, rendu, scene } = this;
    Object.assign(camera, { left: x0, right: x1, top: -z0, bottom: -z1 });
    camera.position.set(0, 90, 0);
    camera.rotation.set(-Math.PI / 2, 0, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    // Les objets restent à leur place dans la vraie scène : celle-ci ne fait que les regarder.
    scene.children = objets;
    const caches = objets.filter((o) => !o.visible);
    for (const o of caches) o.visible = true;
    const avant = rendu.getRenderTarget();
    const [fond, opaque] = [rendu.getClearColor(new Color()), rendu.getClearAlpha()];
    const ombres = rendu.shadowMap.needsUpdate;
    rendu.shadowMap.needsUpdate = false;
    rendu.setRenderTarget(this.cible);
    rendu.setClearColor(0x000000, 1);
    rendu.clear();
    rendu.render(scene, camera);
    rendu.setRenderTarget(avant);
    rendu.setClearColor(fond, opaque);
    rendu.shadowMap.needsUpdate = ombres;
    scene.children = [];
    for (const o of caches) o.visible = false;
    this.carte = { x: x0, z: z0, l: 1 / (x1 - x0), p: 1 / (z1 - z0) };
  }
}
