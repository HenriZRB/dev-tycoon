import { Color, MeshStandardMaterial, Vector4 } from '../../lib/three.js';
import { ECRAN, OS } from './corps.js';

/** La matière des robots : une seule pour la tôle, le laiton, la gomme et l'écran, où un petit programme allume les yeux. */

/** Une couleur par robot. */
export const PEINTURES = { boulon: '#e0a526', rivet: '#2f7f86', ressort: '#d4593a', piston: '#6d8f4e', bidule: '#7a5a96' };
/** Ce que l'écran peut montrer. */
export const MINES = { neutre: 0, content: 1, concentre: 2, sonne: 3, tourne: 4, fache: 5, surpris: 6, dort: 7, eteint: 8, coeur: 9, scan: 10, valide: 11 };

const SOMMETS = /* glsl */`
attribute vec3 aOs; attribute vec3 aTeinte; attribute vec4 aMatiere;
uniform vec4 uOs[ ${OS.length * 3} ];
varying vec3 vTeinte; varying vec4 vMatiere; varying vec2 vEcran;
mat4 osDe( float n ) {
  int k = int( n + 0.5 ) * 3;
  return transpose( mat4( uOs[ k ], uOs[ k + 1 ], uOs[ k + 2 ], vec4( 0.0, 0.0, 0.0, 1.0 ) ) );
}`;

const FRAGMENTS = /* glsl */`
varying vec3 vTeinte; varying vec4 vMatiere; varying vec2 vEcran;
uniform vec3 uPeinture; uniform vec3 uLueur; uniform vec4 uMine; uniform vec2 uVie;
float boite( vec2 p, vec2 b, float r ) { vec2 q = abs( p ) - b + r; return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r; }
float trait( vec2 p, vec2 a, vec2 b, float e ) { vec2 u = p - a; vec2 v = b - a; return length( u - v * clamp( dot( u, v ) / dot( v, v ), 0.0, 1.0 ) ) - e; }
/** Un œil, dans son repère : cote -1 ou 1. Négatif : allumé. */
float oeil( vec2 p, float cote, float mine, float ouvert ) {
  if ( mine < 0.5 ) return boite( p, vec2( 0.13, max( 0.035, 0.26 * ouvert ) ), 0.06 );
  if ( mine < 1.5 ) return max( abs( length( p + vec2( 0.0, 0.14 ) ) - 0.2 ) - 0.055, -p.y - 0.12 );
  if ( mine < 2.5 ) return max( boite( p, vec2( 0.14, 0.2 ), 0.05 ), p.y - 0.06 + 0.35 * p.x * cote );
  if ( mine < 3.5 ) return min( trait( p, vec2( -0.15, -0.17 ), vec2( 0.15, 0.17 ), 0.045 ), trait( p, vec2( -0.15, 0.17 ), vec2( 0.15, -0.17 ), 0.045 ) );
  if ( mine < 4.5 ) { float r = length( p ); float a = atan( p.y, p.x * cote ) / 6.2832 + uVie.x * 1.4; return max( abs( fract( r / 0.115 - a ) - 0.5 ) * 0.115 - 0.03, r - 0.25 ); }
  if ( mine < 5.5 ) return max( boite( p, vec2( 0.14, 0.2 ), 0.05 ), p.y - 0.05 - 0.55 * p.x * cote );
  if ( mine < 6.5 ) return abs( length( p ) - 0.17 ) - 0.05;
  if ( mine < 7.5 ) return boite( p + vec2( 0.0, 0.05 ), vec2( 0.15, 0.03 ), 0.03 );
  if ( mine < 8.5 ) return 1.0;
  vec2 q = vec2( abs( p.x ), p.y + 0.12 ); return max( length( q - vec2( 0.075, 0.2 ) ) - 0.11, -1.0 ) < 0.0 || ( q.x + q.y < 0.29 && q.y > 0.0 && q.y < 0.26 && q.x < 0.18 ) && q.y - q.x > -0.02 ? -0.1 : 1.0;
}
/** Le visage : deux yeux et parfois une bouche. */
float visage( vec2 p ) {
  float mine = uMine.x;
  // Un grand trait de coche, ou une barre qui monte et descend
  if ( mine > 10.5 ) return min( trait( p, vec2( -0.34, 0.0 ), vec2( -0.09, -0.26 ), 0.06 ), trait( p, vec2( -0.09, -0.26 ), vec2( 0.4, 0.3 ), 0.06 ) );
  if ( mine > 9.5 ) return boite( p - vec2( 0.0, 0.34 * sin( uVie.x * 4.2 ) ), vec2( 0.62, 0.045 ), 0.03 );
  vec2 q = p - uMine.zw * vec2( 0.16, 0.12 );
  float d = oeil( vec2( abs( q.x ) - 0.4, q.y - 0.08 ) * vec2( sign( q.x ), 1.0 ), sign( q.x ), mine, uMine.y );
  vec2 b = q + vec2( 0.0, 0.38 );
  if ( mine > 0.5 && mine < 1.5 ) d = min( d, max( abs( length( b - vec2( 0.0, 0.1 ) ) - 0.16 ) - 0.028, b.y - 0.04 ) );
  if ( mine > 5.5 && mine < 6.5 ) d = min( d, abs( length( b * vec2( 1.0, 1.2 ) ) - 0.06 ) - 0.025 );
  if ( mine > 2.5 && mine < 4.5 ) d = min( d, abs( b.y - 0.045 * sin( b.x * 26.0 ) ) < 0.026 && abs( b.x ) < 0.2 ? -0.1 : 1.0 );
  if ( mine > 4.5 && mine < 5.5 ) d = min( d, max( abs( length( b + vec2( 0.0, 0.14 ) ) - 0.16 ) - 0.026, -b.y - 0.03 ) );
  // Il parle : une petite onde à la place de la bouche.
  if ( uVie.y > 0.0 ) d = min( d, abs( b.y ) < 0.02 + 0.09 * uVie.y * abs( sin( floor( b.x * 18.0 ) * 2.3 + uVie.x * 22.0 ) ) && abs( b.x ) < 0.22 ? -0.1 : 1.0 );
  return d;
}`;

const COULEUR = /* glsl */`
float ecran = step( 1.5, vMatiere.w );
diffuseColor.rgb = mix( vTeinte, uPeinture, vMatiere.z );
float allume = 0.0;
if ( ecran > 0.5 ) {
  // Une grille de petites diodes : chacune prend la valeur du dessin en son centre.
  vec2 p = vEcran * vec2( ${(ECRAN.l / ECRAN.h).toFixed(4)}, 1.0 );
  const float N = 11.0;
  vec2 c = ( floor( p * N ) + 0.5 ) / N;
  float net = 1.0 - smoothstep( 0.35, 1.2, length( fwidth( p ) ) * N );
  float point = mix( 0.62, smoothstep( 0.5, 0.36, length( ( p - c ) * N ) ), net );
  allume = ( visage( c / 1.62 ) < 0.0 ? 1.0 : 0.0 ) * point;
  // Un léger balayage, et les diodes éteintes qu'on devine de près
  diffuseColor.rgb = vec3( 0.006, 0.007, 0.009 ) + vec3( 0.012 ) * point * net;
}`;

const vec = (n) => ({ value: new Color(n) });

/** os : trois Vector4 par os. mine : [visage, ouverture des yeux, regard x, regard y]. vie : [temps, il parle]. */
export function matiereRobot(peinture) {
  const m = new MeshStandardMaterial({ roughness: 1, metalness: 1 });
  const u = {
    uOs: { value: Array.from({ length: OS.length * 3 }, (_, i) => new Vector4(+(i % 3 === 0), +(i % 3 === 1), +(i % 3 === 2), 0)) },
    uPeinture: vec(peinture), uLueur: vec('#ffd9a0'), uMine: { value: new Vector4(0, 1, 0, 0) }, uVie: { value: new Vector4() },
  };
  u.uVie.value.set(0, 0, 0, 0);
  m.userData.robot = u;
  m.onBeforeCompile = (programme) => {
    Object.assign(programme.uniforms, u);
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', `#include <common>${SOMMETS}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        mat4 sesOs = osDe( aOs.x ) * ( 1.0 - aOs.z ) + osDe( aOs.y ) * aOs.z;
        vTeinte = aTeinte; vMatiere = aMatiere; vEcran = vec2( position.x / ${ECRAN.l.toFixed(4)}, ( position.y - ${ECRAN.y.toFixed(4)} ) / ${ECRAN.h.toFixed(4)} );
        objectNormal = normalize( mat3( sesOs ) * objectNormal );`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = ( sesOs * vec4( position, 1.0 ) ).xyz;');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', `#include <common>${FRAGMENTS.replace('uniform vec2 uVie;', 'uniform vec4 uVie;')}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${COULEUR}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMatiere.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMatiere.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uLueur * allume * 2.6;
        if ( ecran < 0.5 && vMatiere.w > 0.5 ) totalEmissiveRadiance += vTeinte * uVie.z;`);
  };
  return m;
}
