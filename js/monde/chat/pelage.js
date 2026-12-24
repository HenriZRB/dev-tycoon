import { Color, MeshStandardMaterial, Vector2, Vector4 } from '../../lib/three.js';
import { OS, REGARD } from './corps.js';

/**
 * Le pelage : plusieurs couches du même corps, un peu plus gonflées à chaque fois, où l'on ne garde que des brins.
 * Une « robe » donne les couleurs et le motif.
 */

/** motif : 0 uni, 1 tigré, 2 trois couleurs, 3 pointes foncées. blanc : part des zones blanches (museau, plastron, chaussettes). */
export const ROBES = {
  roux: { fond: '#d98544', sombre: '#a4501d', clair: '#f3e6d2', pointe: '#c96f30', oeil: '#c98f2a', motif: 1, blanc: 1 },
  gris: { fond: '#8f8a80', sombre: '#38352f', clair: '#d9d2c4', pointe: '#7b756a', oeil: '#a9b04a', motif: 1, blanc: 0.25 },
  noir: { fond: '#26242a', sombre: '#17161a', clair: '#3a3638', pointe: '#1d1b1f', oeil: '#d3b13a', motif: 0, blanc: 0 },
  calico: { fond: '#efe7da', sombre: '#2c2826', clair: '#f6f0e6', pointe: '#efe7da', oeil: '#8fae5a', motif: 2, blanc: 1, second: '#d37c38' },
  siamois: { fond: '#e6d6bd', sombre: '#c5ad8b', clair: '#efe5d3', pointe: '#4a3527', oeil: '#5fa5d6', motif: 3, blanc: 0 },
  chartreux: { fond: '#7c8390', sombre: '#666d7a', clair: '#8d94a1', pointe: '#6d7481', oeil: '#d08c26', motif: 0, blanc: 0 },
};

const SOMMETS = /* glsl */`
attribute vec3 aOs; attribute vec2 aPoil; attribute vec3 aPeigne; attribute vec4 aZones; attribute vec3 aFixe;
uniform vec4 uOs[ ${OS.length * 3} ]; uniform float uCouches; uniform float uGonfle; uniform vec2 uMain;
varying vec3 vRepos; varying vec4 vZones; varying vec3 vFixe; varying vec3 vPoil;
mat4 osDe( float n ) {
  int k = int( n + 0.5 ) * 3;
  return transpose( mat4( uOs[ k ], uOs[ k + 1 ], uOs[ k + 2 ], vec4( 0.0, 0.0, 0.0, 1.0 ) ) );
}`;

const FRAGMENTS = /* glsl */`
varying vec3 vRepos; varying vec4 vZones; varying vec3 vFixe; varying vec3 vPoil;
uniform vec3 uFond; uniform vec3 uSombre; uniform vec3 uClair; uniform vec3 uPointe; uniform vec3 uSecond; uniform vec3 uOeil; uniform vec2 uMotif; uniform vec2 uRegard; uniform float uPupille;
float hasard( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float bruit( vec3 p ) {
  vec3 i = floor( p ); vec3 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hasard( i ), hasard( i + vec3( 1, 0, 0 ) ), f.x ), mix( hasard( i + vec3( 0, 1, 0 ) ), hasard( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( hasard( i + vec3( 0, 0, 1 ) ), hasard( i + vec3( 1, 0, 1 ) ), f.x ), mix( hasard( i + vec3( 0, 1, 1 ) ), hasard( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
/** Un brin par case : son centre est au hasard, il s'affine vers le haut. */
float brin( vec3 p, float couche ) {
  vec3 i = floor( p ); vec3 f = fract( p ) - 0.5;
  float h = hasard( i + 7.0 );
  vec3 c = ( vec3( hasard( i ), hasard( i + 19.0 ), h ) - 0.5 ) * 0.5;
  float haut = 0.45 + 0.55 * hasard( i + 41.0 );
  return ( 1.0 - couche / haut ) - length( f - c ) * 1.25;
}`;

const COULEUR = /* glsl */`
float lustre = vPoil.y; float eclatOeil = 0.0;
if ( vZones.w > 0.5 ) {
  diffuseColor.rgb = vFixe;
  if ( lustre > 0.45 && lustre < 0.55 ) {
    // L'iris : clair près de la pupille, un cerne foncé au bord, de fines fibres. La pupille s'ouvre dans le noir.
    float cote = sign( vRepos.x );
    vec2 d = ( vec2( vRepos.x - cote * ${(REGARD.x + 0.0018).toFixed(4)}, vRepos.y - ${REGARD.y.toFixed(4)} ) - uRegard * ${(REGARD.r * 0.34).toFixed(5)} ) / ${(REGARD.r * 0.86).toFixed(5)};
    float r = length( d );
    float fibres = 0.86 + 0.28 * bruit( vec3( atan( d.y, d.x ) * 8.0, r * 2.0, 1.0 ) );
    vec3 iris = mix( mix( uOeil * 1.55 + 0.03, uOeil, smoothstep( 0.25, 0.8, r ) ), uOeil * 0.1, smoothstep( 0.86, 1.02, r ) ) * fibres;
    float pupille = length( d / vec2( mix( 0.16, 0.66, uPupille ), mix( 0.74, 0.72, uPupille ) ) );
    diffuseColor.rgb = mix( vec3( 0.004 ), iris, smoothstep( 0.94, 1.06, pupille ) );
    vec2 e = d - vec2( 0.3, 0.36 );
    eclatOeil = smoothstep( 0.2, 0.13, length( e ) ) + 0.35 * smoothstep( 0.12, 0.06, length( d + vec2( 0.32, 0.4 ) ) );
  }
} else {
  float couche = vPoil.z;
  // De loin, des meches ; de près, des brins.
  float pas = length( fwidth( vRepos ) );
  float f = pas > 0.0011 ? 330.0 : 620.0;
  if ( couche > 0.0 ) {
    float b = brin( vRepos * f, couche );
    if ( b < 0.0 ) discard;
  }
  float grain = bruit( vRepos * 260.0 );
  float dos = 1.0 - vZones.x;
  vec3 poil = uFond;
  if ( uMotif.x > 0.5 && uMotif.x < 1.5 ) {
    float onde = vZones.z + ( bruit( vRepos * 34.0 ) - 0.5 ) * 0.55;
    float raie = smoothstep( 0.08, 0.6, sin( onde * 6.2832 ) ) * ( 0.55 + 0.45 * bruit( vRepos * 60.0 + 9.0 ) );
    float echine = smoothstep( 0.014, 0.006, abs( vRepos.x ) ) * step( vRepos.z, 0.16 ) * smoothstep( 0.2, 0.23, vRepos.y );
    poil = mix( uFond, uSombre, max( raie, echine * 0.85 ) * 0.82 );
  } else if ( uMotif.x > 1.5 && uMotif.x < 2.5 ) {
    float a = bruit( vRepos * 15.0 + 3.7 ) + 0.25 * bruit( vRepos * 47.0 );
    float n = bruit( vRepos * 13.0 + 21.3 ) + 0.25 * bruit( vRepos * 51.0 );
    float haut = smoothstep( 0.13, 0.2, vRepos.y );
    poil = mix( poil, uSecond, smoothstep( 0.66, 0.7, a * haut + 0.02 ) );
    poil = mix( poil, uSombre, smoothstep( 0.72, 0.76, n * haut ) );
  } else if ( uMotif.x > 2.5 ) {
    poil = mix( uFond, uSombre, smoothstep( 0.2, 0.26, vRepos.y ) * 0.6 );
  }
  poil = mix( poil, uPointe, vZones.y * ( uMotif.x > 2.5 ? 0.95 : 0.25 ) );
  poil = mix( poil, uClair, clamp( vZones.x, 0.0, 1.0 ) * max( uMotif.y, 0.35 ) );
  // Dedans de l'oreille : peau rose.
  float rose = clamp( -vZones.x, 0.0, 1.0 );
  poil = mix( poil, mix( vec3( 0.72, 0.42, 0.38 ), uPointe, uMotif.x > 2.5 ? 0.6 : 0.12 ), rose );
  // Le fond du pelage est dans l'ombre, les pointes prennent la lumière.
  poil *= ( 0.8 + 0.4 * grain ) * mix( mix( 0.5, 1.0, rose ), 1.12, couche );
  diffuseColor.rgb = poil;
}`;

const vec = (n) => ({ value: new Color(n) });

/** Matière d'un chat. os : tableau de Vector4, trois par os. */
export function matierePelage(robe) {
  const m = new MeshStandardMaterial({ roughness: 0.9 });
  const u = {
    uOs: { value: Array.from({ length: OS.length * 3 }, (_, i) => new Vector4(+(i % 3 === 0), +(i % 3 === 1), +(i % 3 === 2), 0)) },
    uCouches: { value: 12 },
    uGonfle: { value: 1 },
    uMain: { value: new Vector2(0, 0) },
    uFond: vec('#fff'), uSombre: vec('#fff'), uClair: vec('#fff'), uPointe: vec('#fff'), uSecond: vec('#fff'), uOeil: vec('#fff'),
    uMotif: { value: new Vector2() }, uRegard: { value: new Vector2() }, uPupille: { value: 0.6 },
  };
  m.userData.pelage = u;
  m.onBeforeCompile = (programme) => {
    Object.assign(programme.uniforms, u);
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', `#include <common>${SOMMETS}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat4 sesOs = osDe( aOs.x ) * ( 1.0 - aOs.z ) + osDe( aOs.y ) * aOs.z;
        // De la pointe vers la peau : ce qui est caché derrière une mèche ne se calcule pas.
        float couche = 1.0 - float( gl_InstanceID ) / max( 1.0, uCouches - 1.0 );
        vRepos = position; vZones = aZones; vFixe = aFixe; vPoil = vec3( aPoil, couche );
        vec3 meche = normalize( objectNormal + normalize( aPeigne ) * ( 0.25 + 0.95 * couche ) );
        // Sous la main, les poils du dos se couchent.
        float sousMain = uMain.y * exp( - pow( ( position.z - uMain.x ) / 0.045, 2.0 ) ) * smoothstep( -0.1, 0.55, normal.y ) * step( 0.17, position.y );
        vec3 pose = position + meche * aPoil.x * uGonfle * couche * ( 1.0 - 0.72 * sousMain );
        objectNormal = normalize( mat3( sesOs ) * objectNormal );`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = ( sesOs * vec4( pose, 1.0 ) ).xyz;')
      // Les yeux, le nez et les moustaches n'ont pas de poils : une seule couche.
      .replace('#include <project_vertex>', '#include <project_vertex>\nif ( aZones.w > 0.5 && gl_InstanceID > 0 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENTS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${COULEUR}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif ( vZones.w > 0.5 ) roughnessFactor = mix( 0.7, 0.06, smoothstep( 0.0, 0.5, vPoil.y ) );')
      // Un poil éclairé par derrière s'illumine sur le contour.
      .replace('#include <opaque_fragment>', `if ( vZones.w < 0.5 ) { float bord = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 3.0 ); outgoingLight *= 1.0 + bord * 0.7 * vPoil.z; }
        outgoingLight = mix( outgoingLight, vec3( 1.0 ), clamp( eclatOeil, 0.0, 1.0 ) * 0.9 );
        #include <opaque_fragment>`);
  };
  habiller(m, robe);
  return m;
}

export function habiller(matiere, robe) {
  const r = ROBES[robe] ?? ROBES.roux;
  const u = matiere.userData.pelage;
  for (const [cle, couleur] of [['uFond', r.fond], ['uSombre', r.sombre], ['uClair', r.clair], ['uPointe', r.pointe], ['uSecond', r.second ?? r.sombre], ['uOeil', r.oeil]]) u[cle].value.set(couleur);
  u.uMotif.value.set(r.motif, r.blanc);
}
