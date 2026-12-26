import {
  BackSide, Color, DirectionalLight, Fog, HemisphereLight, MathUtils, Mesh, RepeatWrapping, ShaderMaterial, SphereGeometry, TextureLoader, Vector3,
} from '../lib/three.js';
import { AMBIANCE } from './matieres.js';

/** Ciel, soleil, lune et brouillard selon l'heure du jeu. */

const ETAPES = [
  // heure, zénith, horizon, lumière directe, force, ambiance ciel, ambiance sol, force ambiance
  [0, '#060a1a', '#141c38', '#9db4ff', 0.35, '#2a3a70', '#1a1622', 0.55],
  [4.8, '#0a1128', '#1f2a4e', '#9db4ff', 0.3, '#30427c', '#1c1826', 0.55],
  [6.4, '#33508f', '#f2a27a', '#ffb27d', 1.3, '#8b9ed2', '#6d5a55', 0.85],
  [8, '#3f78c6', '#cfe0ee', '#ffe3bd', 3.0, '#a9c8ee', '#8a7f74', 1.15],
  [12.5, '#3a7bd0', '#bfd9ee', '#fff3e0', 3.6, '#b4d2f2', '#948b80', 1.3],
  [16.5, '#3f74bd', '#d6dbe0', '#ffe2b4', 3.3, '#a9c3e6', '#93826f', 1.15],
  [18.4, '#3d5a9a', '#ffb475', '#ffac63', 2.9, '#97a3cc', '#8a6a55', 0.95],
  [19.6, '#28386f', '#f07f55', '#ff7f45', 1.5, '#7077ab', '#5c4350', 0.75],
  [20.8, '#121a40', '#5b3f6e', '#8c9ae0', 0.25, '#3d4a86', '#2a2032', 0.6],
  [22, '#080d22', '#1a2244', '#9db4ff', 0.35, '#2c3c74', '#1c1726', 0.55],
  [24, '#060a1a', '#141c38', '#9db4ff', 0.35, '#2a3a70', '#1a1622', 0.55],
].map(([h, zenith, horizon, direct, force, haut, bas, ambiance]) => ({
  h, force, ambiance, zenith: new Color(zenith), horizon: new Color(horizon), direct: new Color(direct), haut: new Color(haut), bas: new Color(bas),
}));

const LEVER = 6;
const COUCHER = 20;
/** Où la brume commence, et où l'on ne voit plus rien. */
const BRUME = [40, 260];
/** Les mêmes, sous la pluie ou la neige. */
const VOILE = [12, 135];

const SOMMETS = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 );
  gl_Position = p.xyww;
}`;

const FRAGMENTS = /* glsl */`
uniform vec3 uSoleil; uniform vec3 uLune; uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uDirect;
uniform float uNuit; uniform float uTemps; uniform float uOrage; uniform sampler2D tNuages;
varying vec3 vDir;
float hasard( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
void main() {
  vec3 d = normalize( vDir );
  float h = max( d.y, 0.0 );
  vec3 c = mix( uHorizon, uZenith, pow( smoothstep( 0.0, 0.75, h ), 0.62 ) );
  c = mix( c, uHorizon * 0.55, smoothstep( 0.0, -0.25, d.y ) );
  float s = max( dot( d, uSoleil ), 0.0 );
  float jour = 1.0 - uNuit;
  c += uDirect * jour * ( pow( s, 6.0 ) * 0.16 + pow( s, 60.0 ) * 0.35 );
  // Nuages étirés vers l'horizon
  if ( d.y > 0.01 ) {
    vec2 p = d.xz / ( d.y + 0.12 );
    float n = texture2D( tNuages, p * 0.045 + vec2( uTemps * 0.0006, 0.0 ) ).r * 0.62
            + texture2D( tNuages, p * 0.13 + vec2( uTemps * 0.0011, 0.2 ) ).g * 0.38;
    float couvert = smoothstep( 0.52 - uOrage * 0.4, 0.74 - uOrage * 0.24, n ) * smoothstep( 0.01, 0.16 - uOrage * 0.1, d.y );
    vec3 eclaire = mix( uHorizon, vec3( 1.0 ), 0.45 ) * ( 0.85 + 0.6 * pow( s, 4.0 ) ) ;
    vec3 nuage = mix( eclaire + uDirect * pow( s, 12.0 ) * 0.4, uZenith * 1.6 + vec3( 0.02 ), uNuit );
    nuage = mix( nuage, uHorizon * ( 0.3 + 1.1 * n ), uOrage );
    c = mix( c, nuage, couvert * mix( mix( 0.85, 0.55, uNuit ), 1.0, uOrage ) );
  }
  c += uDirect * smoothstep( 0.99955, 0.9998, s ) * 6.0 * jour;
  // Lune et étoiles
  float l = max( dot( d, uLune ), 0.0 );
  c += vec3( 0.85, 0.9, 1.0 ) * ( smoothstep( 0.9993, 0.9996, l ) * 1.6 + pow( l, 300.0 ) * 0.25 ) * uNuit;
  vec3 grille = floor( d * 190.0 );
  float e = hasard( grille );
  vec3 centre = fract( d * 190.0 ) - 0.5;
  c += vec3( 0.8, 0.88, 1.0 ) * step( 0.9972, e ) * smoothstep( 0.42, 0.05, length( centre ) ) * uNuit * smoothstep( 0.02, 0.3, d.y ) * ( 0.5 + e * 0.5 );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Ciel {
  constructor(scene) {
    this.scene = scene;
    this.uniformes = {
      uSoleil: { value: new Vector3() },
      uLune: { value: new Vector3(-0.35, 0.62, 0.7).normalize() },
      uZenith: { value: new Color() },
      uHorizon: { value: new Color() },
      uDirect: { value: new Color() },
      uNuit: AMBIANCE.uNuit,
      uTemps: AMBIANCE.uTemps,
      uOrage: { value: 0 },
      tNuages: { value: null },
    };
    const nuages = new TextureLoader().load('assets/textures/nuages.webp');
    nuages.wrapS = RepeatWrapping;
    nuages.wrapT = RepeatWrapping;
    this.uniformes.tNuages.value = nuages;
    this.dome = new Mesh(
      new SphereGeometry(1, 32, 20),
      new ShaderMaterial({ uniforms: this.uniformes, vertexShader: SOMMETS, fragmentShader: FRAGMENTS, side: BackSide, depthWrite: false, fog: false }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 10;
    scene.add(this.dome);

    this.soleil = new DirectionalLight(0xffffff, 3);
    this.soleil.castShadow = true;
    this.soleil.shadow.mapSize.set(2048, 2048);
    this.soleil.shadow.bias = -0.0004;
    this.soleil.shadow.normalBias = 0.025;
    this.soleil.shadow.radius = 2.4;
    scene.add(this.soleil, this.soleil.target);

    this.ambiant = new HemisphereLight(0xffffff, 0x444444, 1);
    scene.add(this.ambiant);
    scene.fog = new Fog(0xffffff, ...BRUME);

    this.direction = new Vector3();
    // Couleur moyenne du ciel, pour la lumière cuite
    this.radiance = new Color();
    this.etat = { zenith: new Color(), horizon: new Color(), direct: new Color(), haut: new Color(), bas: new Color(), force: 1, ambiance: 1 };
    this.porteeOmbre = 0;
    /** Le temps qu'il fait (voir meteo/meteo.js), de 0 à 1 : ciel bouché, ce qui tombe devant les yeux, et un éclair. */
    this.temps = { couvert: 0, voile: 0, eclair: 0 };
    this.gris = new Color();
  }

  /**
   * heure : 0 à 24. interieur : 0 dehors, 1 dans une pièce fermée.
   * climat : le temps qu'il fait dans un lieu à part, ou null. Il remplace ce qu'il cite : zenith, horizon, direct, haut, bas (couleurs),
   * force, ambiance, nuit, soleil (sa direction), orage (0 à 1), brume [près, loin], dome (faux : il apporte son propre ciel).
   */
  regler(heure, position, interieur = 0, climat = null) {
    const h = ((heure % 24) + 24) % 24;
    let i = 1;
    while (ETAPES[i].h < h) i += 1;
    const a = ETAPES[i - 1];
    const b = ETAPES[i];
    const t = MathUtils.smoothstep(h, a.h, b.h);
    const { etat } = this;
    for (const nom of ['zenith', 'horizon', 'direct', 'haut', 'bas']) etat[nom].lerpColors(a[nom], b[nom], t);
    etat.force = MathUtils.lerp(a.force, b.force, t);
    etat.ambiance = MathUtils.lerp(a.ambiance, b.ambiance, t);
    const { couvert, voile } = climat ? { couvert: 0, voile: 0 } : this.temps;
    if (couvert) this.#couvrir(couvert, climat ? 0 : this.temps.eclair);
    if (climat) for (const nom of Object.keys(etat)) if (climat[nom] !== undefined) {
      if (etat[nom].isColor) etat[nom].copy(climat[nom]);
      else etat[nom] = climat[nom];
    }

    const { uSoleil, uLune, uZenith, uHorizon, uDirect, uNuit } = this.uniformes;
    const angle = ((h - LEVER) / (COUCHER - LEVER)) * Math.PI;
    uSoleil.value.set(Math.cos(angle), Math.sin(angle) * 0.86, 0.52).normalize();
    uNuit.value = MathUtils.clamp(Math.max(MathUtils.smoothstep(h, 19.2, 20.6), 1 - MathUtils.smoothstep(h, 5.2, 6.6)), 0, 1);
    if (climat?.soleil) uSoleil.value.copy(climat.soleil);
    if (climat?.nuit !== undefined) uNuit.value = climat.nuit;
    this.uniformes.uOrage.value = climat?.orage ?? couvert * 0.85;
    this.dome.visible = climat?.dome !== false;
    [this.scene.fog.near, this.scene.fog.far] = climat?.brume ?? BRUME.map((d, i) => MathUtils.lerp(d, VOILE[i], voile));
    uZenith.value.copy(etat.zenith);
    uHorizon.value.copy(etat.horizon);
    uDirect.value.copy(etat.direct);

    // La lune prend le relais quand le soleil passe sous l'horizon.
    const estNuit = !climat?.soleil && (h > 20.3 || h < 5.7);
    this.direction.copy(estNuit ? uLune.value : uSoleil.value);
    if (!estNuit) this.direction.y = Math.max(this.direction.y, 0.09);
    this.direction.normalize();
    this.soleil.color.copy(etat.direct);
    this.soleil.intensity = etat.force;

    this.ambiant.color.copy(etat.haut);
    this.ambiant.groundColor.copy(etat.bas);
    // À l'intérieur, les objets sont éclairés par la photo des reflets.
    this.ambiant.intensity = etat.ambiance * MathUtils.lerp(1.2, 0.12, interieur);
    this.radiance.copy(etat.haut).lerp(etat.horizon, 0.3).multiplyScalar(etat.ambiance * 0.85);
    this.radiance.r += etat.direct.r * etat.force * 0.05;
    this.radiance.g += etat.direct.g * etat.force * 0.05;
    this.radiance.b += etat.direct.b * etat.force * 0.05;

    this.scene.fog.color.copy(etat.horizon).lerp(etat.zenith, 0.25);
    this.#ombre(position, interieur);
  }

  /** Un ciel bouché : tout tire vers le gris, le soleil ne perce plus, et la lumière vient de partout. Un éclair blanchit tout un instant. */
  #couvrir(k, eclair) {
    const { etat, gris } = this;
    const clair = etat.horizon.r * 0.3 + etat.horizon.g * 0.55 + etat.horizon.b * 0.15 + eclair * 0.9;
    gris.setRGB(clair * 0.8, clair * 0.84, clair * 0.9);
    etat.horizon.lerp(gris, 0.86 * k);
    etat.zenith.lerp(gris.multiplyScalar(0.74), 0.86 * k);
    etat.haut.lerp(gris, 0.5 * k);
    etat.direct.lerp(gris, 0.6 * k);
    etat.force *= 1 - 0.82 * k;
    etat.ambiance *= 1 + 0.25 * k + 2.4 * eclair;
  }

  /** La carte d'ombre suit le joueur, calée sur ses propres pixels pour ne pas scintiller. */
  #ombre(position, interieur) {
    // Vu d'en haut, le sol éclairé est bien plus large.
    const portee = interieur > 0.5 ? 11 : 34 + 6 * Math.round(Math.max(0, position.y - 5) / 4);
    const camera = this.soleil.shadow.camera;
    if (portee !== this.porteeOmbre) {
      this.porteeOmbre = portee;
      camera.left = -portee;
      camera.right = portee;
      camera.top = portee;
      camera.bottom = -portee;
      camera.near = 1;
      camera.far = 130 + portee;
      camera.updateProjectionMatrix();
    }
    const pas = (portee * 2) / this.soleil.shadow.mapSize.x;
    const droite = new Vector3(0, 1, 0).cross(this.direction).normalize();
    const haut = new Vector3().crossVectors(this.direction, droite);
    const u = Math.round(position.dot(droite) / pas) * pas;
    const v = Math.round(position.dot(haut) / pas) * pas;
    const w = position.dot(this.direction);
    const cible = this.soleil.target.position;
    cible.set(0, 0, 0).addScaledVector(droite, u).addScaledVector(haut, v).addScaledVector(this.direction, w);
    this.soleil.position.copy(cible).addScaledVector(this.direction, 70);
    this.soleil.target.updateMatrixWorld();
  }
}
