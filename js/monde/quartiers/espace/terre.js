import { AdditiveBlending, BackSide, Group, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from '../../../lib/three.js';
import { AMBIANCE } from '../../matieres.js';
import { carteTerre } from './carte-terre.js';

/** La Terre vue de l'espace : continents, nuages, villes la nuit et le liseré bleu de l'air. Tout se calcule dans la carte graphique. */

const SOMMETS = /* glsl */`
varying vec3 vPoint; varying vec3 vNormale; varying vec3 vMonde;
void main() {
  vPoint = normalize( position );
  vNormale = normalize( mat3( modelMatrix ) * position );
  vec4 p = modelMatrix * vec4( position, 1.0 );
  vMonde = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

const TERRE = /* glsl */`
uniform sampler2D tCarte; uniform sampler2D tBruit; uniform vec3 uSoleil; uniform float uTemps;
varying vec3 vPoint; varying vec3 vNormale; varying vec3 vMonde;
/* Un bruit sans couture ni pôle : trois projections mélangées. */
vec3 grain( vec3 p, float k ) {
  vec3 w = pow( abs( normalize( p ) ), vec3( 4.0 ) );
  w /= w.x + w.y + w.z;
  return texture2D( tBruit, p.yz * k ).rgb * w.x + texture2D( tBruit, p.zx * k + 0.37 ).rgb * w.y + texture2D( tBruit, p.xy * k + 0.71 ).rgb * w.z;
}
void main() {
  vec3 p = normalize( vPoint );
  vec2 uv = vec2( atan( p.x, p.z ) / 6.2831853 + 0.5, asin( clamp( p.y, -1.0, 1.0 ) ) / 3.14159265 + 0.5 );
  vec3 carte = texture2D( tCarte, uv ).rgb;
  vec3 gros = grain( p, 0.55 );
  vec3 fin = grain( p, 2.1 );
  float n = gros.r * 0.55 + fin.g * 0.45;
  float terre = smoothstep( 0.47, 0.53, carte.r + ( n - 0.5 ) * 0.72 );
  float lat = abs( p.y );
  float sec = clamp( carte.g * 1.25 + ( fin.r - 0.5 ) * 0.5, 0.0, 1.0 );
  float froid = smoothstep( 0.76, 0.9, lat + ( gros.g - 0.5 ) * 0.35 );
  vec3 foret = mix( vec3( 0.035, 0.105, 0.03 ), vec3( 0.13, 0.19, 0.06 ), smoothstep( 0.35, 0.7, n ) );
  vec3 sol = mix( foret, mix( vec3( 0.46, 0.33, 0.18 ), vec3( 0.62, 0.48, 0.29 ), fin.b ), sec );
  sol = mix( sol, vec3( 0.2, 0.19, 0.14 ), froid * 0.7 );
  sol *= 0.72 + 0.62 * fin.r;
  float glace = smoothstep( 0.4, 0.62, carte.b + ( n - 0.5 ) * 0.5 );
  sol = mix( sol, vec3( 0.86, 0.91, 0.96 ), glace );
  float cote = smoothstep( 0.12, 0.5, carte.r + ( n - 0.5 ) * 0.5 );
  vec3 mer = mix( vec3( 0.006, 0.03, 0.09 ), vec3( 0.02, 0.15, 0.22 ), cote * cote );
  vec3 c = mix( mer, sol, terre );
  // Deux couches de nuages qui glissent l'une sur l'autre
  float a = uTemps * 0.0016;
  vec3 q = vec3( p.x * cos( a ) + p.z * sin( a ), p.y, p.z * cos( a ) - p.x * sin( a ) );
  float nuee = grain( q + vec3( 0.0, gros.r * 0.09, 0.0 ), 0.8 ).r * 0.6 + grain( q, 2.6 ).g * 0.4;
  float nuage = smoothstep( 0.53, 0.72, nuee + 0.05 * sin( p.y * 13.0 ) );
  c = mix( c, vec3( 0.95, 0.97, 1.0 ), nuage * 0.92 );
  vec3 N = normalize( vNormale );
  vec3 V = normalize( cameraPosition - vMonde );
  float s = dot( N, uSoleil );
  float jour = smoothstep( -0.09, 0.22, s );
  vec3 couchant = mix( vec3( 1.0, 0.5, 0.26 ), vec3( 1.0 ), smoothstep( 0.0, 0.32, s ) );
  vec3 image = c * couchant * ( 0.03 + 2.1 * max( s, 0.0 ) ) * jour;
  // Le soleil dans la mer, et la nuit les villes le long des côtes
  float eclat = pow( max( dot( reflect( -uSoleil, N ), V ), 0.0 ), 34.0 );
  image += vec3( 1.0, 0.86, 0.62 ) * eclat * ( 1.0 - terre ) * ( 1.0 - nuage ) * jour * 0.7;
  float ville = smoothstep( 0.6, 0.78, fin.b * 0.6 + grain( p, 7.0 ).r * 0.52 ) * terre * ( 1.0 - glace ) * ( 1.0 - sec * 0.8 );
  image += vec3( 1.0, 0.68, 0.32 ) * ville * ( 1.0 - jour ) * ( 1.0 - nuage * 0.8 ) * 0.9;
  float bord = pow( 1.0 - max( dot( N, V ), 0.0 ), 3.0 );
  image = mix( image, vec3( 0.22, 0.5, 1.0 ) * ( 0.05 + 1.25 * smoothstep( -0.25, 0.5, s ) ), bord * 0.72 );
  gl_FragColor = vec4( image, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const AIR = /* glsl */`
uniform vec3 uSoleil; varying vec3 vPoint; varying vec3 vNormale; varying vec3 vMonde;
void main() {
  vec3 N = normalize( vNormale );
  float rase = max( -dot( N, normalize( cameraPosition - vMonde ) ), 0.0 );
  float force = pow( smoothstep( 0.0, 0.34, rase ), 2.4 ) * smoothstep( -0.3, 0.35, dot( N, uSoleil ) );
  gl_FragColor = vec4( vec3( 0.2, 0.48, 1.0 ) * force * 1.15, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** soleil : d'où vient la lumière. rayon, en mètres. nuages : la texture de bruit du ciel (voir ciel.js). finesse : nombre de tranches. */
export function creerTerre({ soleil, rayon, nuages, finesse = 48 }) {
  const uniforms = { tCarte: { value: carteTerre() }, tBruit: nuages, uSoleil: { value: new Vector3().copy(soleil).normalize() }, uTemps: AMBIANCE.uTemps };
  const boule = new Mesh(new SphereGeometry(rayon, finesse, Math.round(finesse * 0.7)), new ShaderMaterial({ uniforms, vertexShader: SOMMETS, fragmentShader: TERRE, fog: false }));
  const air = new Mesh(new SphereGeometry(rayon * 1.035, finesse, Math.round(finesse * 0.7)), new ShaderMaterial({ uniforms, vertexShader: SOMMETS, fragmentShader: AIR, side: BackSide, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
  const groupe = new Group();
  groupe.add(air, boule);
  return { groupe, boule };
}
