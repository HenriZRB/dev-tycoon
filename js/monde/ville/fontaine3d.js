import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, mergeGeometries, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, RingGeometry, ShaderMaterial, TubeGeometry, Vector3 } from '../../lib/three.js';
import { AMBIANCE } from '../matieres.js';
import { FONTAINE, PLACE } from './carte.js';
import { hasard } from './commun.js';

/** L'eau de la fontaine : trois plans d'eau qui rident, des filets qui tombent, un petit jet au sommet. */

const TAU = Math.PI * 2;

/** L'eau des bassins. Les rides partent des endroits où elle tombe. */
function matiereEau() {
  const m = new MeshStandardMaterial({ color: new Color('#4b8794'), roughness: 0.05, transparent: true, opacity: 0.86 });
  m.onBeforeCompile = (programme) => {
    Object.assign(programme.uniforms, { uTemps: AMBIANCE.uTemps, uNuit: AMBIANCE.uNuit });
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEau;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEau = position;');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTemps; uniform float uNuit; varying vec3 vEau;')
      // La nuit, les projecteurs du bassin éclairent l'eau, et les rides font danser la lumière.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float reflet = 0.5 + 0.5 * sin( vEau.x * 13.0 + uTemps * 1.9 + sin( vEau.z * 11.0 - uTemps * 1.3 ) * 1.6 );
        totalEmissiveRadiance += vec3( 0.16, 0.42, 0.44 ) * uNuit * ( 0.45 + 0.75 * reflet * reflet );`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        float loin = length( vEau.xz );
        vec2 dehors = vEau.xz / max( loin, 0.001 );
        float tour = atan( vEau.z, vEau.x ) * ${(8 / TAU).toFixed(5)};
        vec2 chute = vec2( cos( ( floor( tour + 0.5 ) ) / ${(8 / TAU).toFixed(5)} ), sin( floor( tour + 0.5 ) / ${(8 / TAU).toFixed(5)} ) ) * ${FONTAINE.chute.toFixed(2)};
        vec2 ecart = vEau.xz - chute;
        float d = length( ecart );
        vec2 pente = ( ecart / max( d, 0.02 ) ) * cos( d * 34.0 - uTemps * 11.0 ) * exp( -d * 3.2 ) * 0.5;
        pente += dehors * cos( loin * 21.0 - uTemps * 5.0 ) * 0.07;
        pente += vec2( cos( vEau.x * 9.0 + uTemps * 1.7 ), cos( vEau.z * 8.0 - uTemps * 1.4 ) ) * 0.05;
        normal = normalize( normal + ( viewMatrix * vec4( pente.x, 0.0, pente.y, 0.0 ) ).xyz );`);
  };
  return m;
}

/** L'eau qui tombe : des traînées claires qui descendent. uv.y va du haut vers le bas. */
function matiereChute() {
  const m = new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  m.onBeforeCompile = (programme) => {
    Object.assign(programme.uniforms, { uTemps: AMBIANCE.uTemps, uNuit: AMBIANCE.uNuit });
    programme.vertexShader = programme.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFil;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFil = uv;');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTemps; uniform float uNuit; varying vec2 vFil;
        float bruit( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float doux( vec2 p ) { vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( bruit( i ), bruit( i + vec2( 1.0, 0.0 ) ), f.x ), mix( bruit( i + vec2( 0.0, 1.0 ) ), bruit( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float vitesse = vFil.y * ( 3.0 + vFil.y * 3.0 ) - uTemps * 6.0;
        float fil = doux( vec2( vFil.x * 74.0, vitesse * 0.8 ) ) * 0.6 + doux( vec2( vFil.x * 190.0, vitesse * 1.6 ) ) * 0.4;
        diffuseColor = vec4( mix( vec3( 0.66, 0.8, 0.86 ), vec3( 0.95, 0.98, 1.0 ), fil ) * mix( 0.95, 0.24, uNuit ), smoothstep( 0.36, 0.86, fil ) * 0.62 );`);
  };
  return m;
}

/** Gouttelettes du jet et éclaboussures : tout le mouvement se calcule dans la carte graphique. */
function gouttes() {
  const n = 130;
  const depart = new Float32Array(n * 3);
  const elan = new Float32Array(n * 3);
  const phase = new Float32Array(n * 2);
  const r = hasard(97);
  for (let i = 0; i < n; i += 1) {
    const [a, k] = [r() * TAU, r()];
    if (i < 70) {
      // Le jet du sommet
      depart.set([0, FONTAINE.jet, 0], i * 3);
      elan.set([Math.cos(a) * (0.08 + k * 0.42), 2.3 + r() * 0.7, Math.sin(a) * (0.08 + k * 0.42)], i * 3);
      phase.set([r(), 0.62 + k * 0.1], i * 2);
    } else {
      // Là où les filets frappent le bassin
      const b = (Math.floor(k * 8) / 8) * TAU;
      depart.set([Math.cos(b) * FONTAINE.chute, FONTAINE.bassin.y, Math.sin(b) * FONTAINE.chute], i * 3);
      elan.set([Math.cos(a) * 0.5, 1 + r() * 0.7, Math.sin(a) * 0.5], i * 3);
      phase.set([r(), 0.32], i * 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(depart, 3));
  g.setAttribute('aElan', new BufferAttribute(elan, 3));
  g.setAttribute('aPhase', new BufferAttribute(phase, 2));
  const m = new ShaderMaterial({
    uniforms: { uTemps: AMBIANCE.uTemps, uNuit: AMBIANCE.uNuit },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec3 aElan; attribute vec2 aPhase; uniform float uTemps; varying float vVie;
      void main() {
        float t = fract( uTemps / aPhase.y + aPhase.x ) * aPhase.y;
        vVie = t / aPhase.y;
        vec4 p = modelViewMatrix * vec4( position + aElan * t + vec3( 0.0, -4.9 * t * t, 0.0 ), 1.0 );
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp( 34.0 / -p.z, 1.0, 9.0 );
      }`,
    fragmentShader: /* glsl */`
      uniform float uNuit; varying float vVie;
      void main() {
        float r = length( gl_PointCoord - 0.5 ) * 2.0;
        gl_FragColor = vec4( vec3( 0.86, 0.95, 1.0 ) * mix( 1.0, 0.3, uNuit ), smoothstep( 1.0, 0.35, r ) * 0.75 * ( 1.0 - vVie * vVie ) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const points = new Points(g, m);
  points.frustumCulled = false;
  return points;
}

export class Fontaine3D {
  constructor(scene) {
    this.groupe = new Group();
    this.groupe.position.set(PLACE.x, 0, PLACE.z);
    const eau = matiereEau();
    const { bassin, vasques, chute } = FONTAINE;
    for (const { r, y, creux = 0 } of [bassin, ...vasques]) {
      const plan = new Mesh(new RingGeometry(creux, r, 48, 3).rotateX(-Math.PI / 2), eau);
      plan.position.y = y;
      this.groupe.add(plan);
    }
    const tombe = matiereChute();
    // Un voile fin déborde de la petite vasque
    const [grande, petite] = vasques;
    this.groupe.add(new Mesh(new CylinderGeometry(petite.r + 0.09, petite.r + 0.16, petite.y - grande.y, 40, 4, true).translate(0, (petite.y + grande.y) / 2 + 0.015, 0), tombe));
    // Huit filets sortent des mascarons
    const { x: r0, y: y0 } = FONTAINE.bec;
    const arcs = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU;
      const points = Array.from({ length: 7 }, (__, k) => {
        const t = k / 6;
        const r = r0 + (chute - r0) * t;
        return new Vector3(Math.cos(a) * r, y0 + (bassin.y - y0) * t * t, Math.sin(a) * r);
      });
      const g = new TubeGeometry(new CatmullRomCurve3(points), 12, 0.019, 6);
      const { uv } = g.attributes;
      for (let k = 0; k < uv.count; k += 1) uv.setXY(k, uv.getY(k) * 0.12 + i * 0.13, uv.getX(k));
      return g;
    });
    this.groupe.add(new Mesh(mergeGeometries(arcs), tombe));
    this.groupe.add(gouttes());
    this.groupe.traverse((o) => {
      o.matrixAutoUpdate = false;
      o.updateMatrix();
    });
    scene.add(this.groupe);
  }

  /** Renvoie la distance à la fontaine, pour le bruit de l'eau. */
  avancer(camera, visible) {
    const d = Math.hypot(camera.position.x - PLACE.x, camera.position.z - PLACE.z);
    this.groupe.visible = visible && d < 60;
    return d;
  }
}
