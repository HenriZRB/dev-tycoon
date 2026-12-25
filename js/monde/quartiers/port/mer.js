import {
  BufferGeometry, CircleGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, ShaderMaterial,
} from '../../../lib/three.js';
import { AMBIANCE } from '../../matieres.js';
import { hasard } from '../../ville/batiments.js';

/** La mer et les goélands du port. Tout le mouvement se calcule dans la carte graphique. */

/** ciel : ses couleurs et la place du soleil (voir ciel.js). bords : [z du quai, x du quai], pour l'écume. */
export function creerMer(ciel, y, bords) {
  const { uZenith, uHorizon, uDirect, uSoleil, uLune, tNuages } = ciel;
  const m = new ShaderMaterial({
    uniforms: { uTemps: AMBIANCE.uTemps, uNuit: AMBIANCE.uNuit, uZenith, uHorizon, uDirect, uSoleil, uLune, tNuages, uBords: { value: bords } },
    vertexShader: /* glsl */`
      varying vec3 vMonde;
      void main() {
        vec4 p = modelMatrix * vec4( position, 1.0 );
        vMonde = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTemps; uniform float uNuit; uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uDirect; uniform vec3 uSoleil; uniform vec3 uLune;
      uniform sampler2D tNuages; uniform vec2 uBords;
      varying vec3 vMonde;
      float houle( vec2 p ) {
        return texture2D( tNuages, p * 0.034 + vec2( uTemps * 0.0042, uTemps * 0.0016 ) ).r * 0.62
             + texture2D( tNuages, p * 0.11 - vec2( uTemps * 0.0061, uTemps * 0.0083 ) ).g * 0.28;
      }
      void main() {
        vec3 versOeil = cameraPosition - vMonde;
        float loin = length( versOeil );
        vec3 v = versOeil / loin;
        vec2 p = vMonde.xz;
        float e = 0.22 + loin * 0.012;
        float h = houle( p );
        float raide = 1.25 / ( 1.0 + loin * 0.018 );
        vec2 pente = vec2( houle( p + vec2( e, 0.0 ) ) - h, houle( p + vec2( 0.0, e ) ) - h ) / e * raide;
        vec2 rides = vec2( sin( p.x * 5.1 + p.y * 2.3 + uTemps * 2.1 ), cos( p.y * 5.7 - p.x * 1.7 + uTemps * 1.8 ) ) * 0.028 / ( 1.0 + loin * 0.12 );
        vec3 n = normalize( vec3( -pente.x - rides.x, 1.0, -pente.y - rides.y ) );
        float rasant = pow( 1.0 - max( dot( n, v ), 0.0 ), 5.0 );
        vec3 r = reflect( -v, n );
        r.y = abs( r.y );
        vec3 ciel = mix( uHorizon, uZenith, pow( smoothstep( 0.0, 0.75, r.y ), 0.62 ) );
        float jour = 1.0 - uNuit;
        float clair = dot( uHorizon, vec3( 0.33 ) );
        vec3 fond = mix( vec3( 0.012, 0.05, 0.066 ), vec3( 0.022, 0.125, 0.145 ), smoothstep( 0.3, 0.7, h ) ) * ( 0.25 + 1.25 * clair );
        vec3 c = mix( fond, ciel, 0.03 + 0.94 * rasant );
        float s = max( dot( r, uSoleil ), 0.0 );
        c += uDirect * jour * ( pow( s, 420.0 ) * 9.0 + pow( s, 40.0 ) * 0.16 );
        c += vec3( 0.7, 0.8, 1.0 ) * uNuit * pow( max( dot( r, uLune ), 0.0 ), 260.0 ) * 1.6;
        // L'écume contre le quai, et la nuit les lampes du port sur l'eau
        float bord = length( max( vec2( p.x - uBords.y, p.y - uBords.x ), 0.0 ) );
        float mousse = smoothstep( 1.1, 0.0, bord + sin( p.x * 1.3 + p.y * 1.1 + uTemps * 0.9 ) * 0.28 - h * 0.7 ) * smoothstep( 0.42, 0.6, texture2D( tNuages, p * 0.19 + uTemps * 0.004 ).g );
        c = mix( c, vec3( 0.86, 0.92, 0.93 ) * ( 0.12 + 0.88 * clair ), mousse * 0.6 );
        c += vec3( 1.0, 0.68, 0.34 ) * uNuit * exp( -bord * 0.075 ) * ( 0.035 + 0.5 * smoothstep( 0.5, 0.72, h ) * raide );
        c = mix( c, uHorizon, smoothstep( 70.0, 400.0, loin ) );
        gl_FragColor = vec4( c, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mer = new Mesh(new CircleGeometry(415, 48).rotateX(-Math.PI / 2), m);
  mer.position.y = y;
  mer.frustumCulled = false;
  mer.renderOrder = 5;
  return mer;
}

/** Un goéland : le corps, la queue, et deux ailes en deux parties. aAile : à quelle distance du corps, de -1 à 1. */
function oiseau() {
  const [positions, ailes, tons, indices] = [[], [], [], []];
  const face = (points, ton) => {
    const d = positions.length / 3;
    for (const [x, y, z, a = 0] of points) {
      positions.push(x, y, z);
      ailes.push(a);
      tons.push(ton);
    }
    for (let i = 1; i < points.length - 1; i += 1) indices.push(d, d + i, d + i + 1);
  };
  // Corps : un fuseau à quatre pans
  const [bec, dos, ventre, queue] = [[0, 0.02, 0.34], [0, 0.085, 0.02], [0, -0.075, 0.03], [0, 0.02, -0.3]];
  for (const s of [-1, 1]) {
    const flanc = [s * 0.085, 0, 0.03];
    face([bec, dos, flanc], 1);
    face([bec, ventre, flanc], 0.92);
    face([queue, dos, flanc], 0.98);
    face([queue, ventre, flanc], 0.9);
    // Aile : bras puis main, le bout noir
    face([[s * 0.05, 0.03, 0.14, 0], [s * 0.36, 0.03, 0.17, s * 0.5], [s * 0.36, 0.03, -0.03, s * 0.5], [s * 0.05, 0.03, -0.08, 0]], 0.72);
    face([[s * 0.36, 0.03, 0.17, s * 0.5], [s * 0.62, 0.03, 0.06, s * 0.88], [s * 0.6, 0.03, -0.05, s * 0.86], [s * 0.36, 0.03, -0.03, s * 0.5]], 0.68);
    face([[s * 0.62, 0.03, 0.06, s * 0.88], [s * 0.74, 0.03, -0.07, s], [s * 0.6, 0.03, -0.05, s * 0.86]], 0.08);
  }
  face([[-0.05, 0.02, -0.26], [0.05, 0.02, -0.26], [0.075, 0.02, -0.4], [-0.075, 0.02, -0.4]], 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('aAile', new Float32BufferAttribute(ailes, 1));
  g.setAttribute('aTon', new Float32BufferAttribute(tons, 1));
  g.setIndex(indices);
  return g;
}

/** Une bande de goélands qui planent en rond. centres : [x, y, z, rayon] de chaque ronde. */
export function creerGoelands(ciel, centres, nombre = 9) {
  const r = hasard(63);
  const g = oiseau();
  const ronde = new Float32Array(nombre * 4);
  const vol = new Float32Array(nombre * 3);
  for (let i = 0; i < nombre; i += 1) {
    const [x, y, z, rayon] = centres[i % centres.length];
    ronde.set([x + (r() - 0.5) * 8, y + (r() - 0.5) * 6, z + (r() - 0.5) * 8, rayon * (0.7 + r() * 0.6)], i * 4);
    // Départ, vitesse et sens, façon de battre des ailes
    vol.set([r() * 6.28, (0.22 + r() * 0.14) * (r() < 0.5 ? -1 : 1), r() * 6.28], i * 3);
  }
  g.setAttribute('aRonde', new InstancedBufferAttribute(ronde, 4));
  g.setAttribute('aVol', new InstancedBufferAttribute(vol, 3));
  const m = new ShaderMaterial({
    uniforms: { uTemps: AMBIANCE.uTemps, uHorizon: ciel.uHorizon },
    side: 2,
    vertexShader: /* glsl */`
      attribute float aAile; attribute float aTon; attribute vec4 aRonde; attribute vec3 aVol;
      uniform float uTemps; varying float vTon; varying float vLoin;
      void main() {
        float a = aVol.x + uTemps * aVol.y;
        float sens = sign( aVol.y );
        // Il plane, puis bat des ailes quelques secondes
        float bat = smoothstep( 0.25, 0.65, sin( uTemps * 0.42 + aVol.z ) );
        float aile = 0.16 + sin( uTemps * 9.5 + aVol.z ) * 0.52 * bat;
        vec3 p = position * 1.35;
        float loin = abs( aAile );
        p.y += loin * loin * aile * 0.62 + loin * 0.06;
        p.x *= 1.0 - 0.1 * abs( aile );
        // Incliné dans le virage
        float roulis = -sens * 0.42;
        p.xy = mat2( cos( roulis ), sin( roulis ), -sin( roulis ), cos( roulis ) ) * p.xy;
        float cap = a + ( sens > 0.0 ? 3.14159 : 0.0 );
        vec2 avant = vec2( -sin( a ), cos( a ) ) * sens;
        vec2 droite = vec2( avant.y, -avant.x );
        vec3 monde = vec3( aRonde.x + cos( a ) * aRonde.w, aRonde.y + sin( uTemps * 0.31 + aVol.z ) * 1.6, aRonde.z + sin( a ) * aRonde.w );
        monde.xz += droite * p.x + avant * p.z;
        monde.y += p.y;
        vTon = aTon * ( 0.86 + 0.14 * clamp( p.y * 6.0 + 0.5, 0.0, 1.0 ) );
        vec4 q = viewMatrix * vec4( monde, 1.0 );
        vLoin = -q.z;
        gl_Position = projectionMatrix * q;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uHorizon; varying float vTon; varying float vLoin;
      void main() {
        vec3 c = vec3( vTon ) * ( 0.1 + 0.95 * dot( uHorizon, vec3( 0.34 ) ) );
        gl_FragColor = vec4( mix( c, uHorizon, smoothstep( 60.0, 260.0, vLoin ) ), 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const bande = new InstancedMesh(g, m, nombre);
  const un = new Matrix4();
  for (let i = 0; i < nombre; i += 1) bande.setMatrixAt(i, un);
  bande.frustumCulled = false;
  return bande;
}
