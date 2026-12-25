import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from '../../../lib/three.js';

/** Le ciel sans air : noir, plein d'étoiles, la Voie lactée en travers et un soleil blanc. */

export function creerCielNoir({ soleil, nuages }) {
  const m = new ShaderMaterial({
    uniforms: { uSoleil: { value: new Vector3().copy(soleil).normalize() }, tBruit: nuages },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 );
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSoleil; uniform sampler2D tBruit; varying vec3 vDir;
      float hasard( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
      /* Un bruit sans couture : trois projections mélangées. */
      vec3 grain( vec3 p, float k ) {
        vec3 w = pow( abs( p ), vec3( 4.0 ) );
        w /= w.x + w.y + w.z;
        return texture2D( tBruit, p.yz * k ).rgb * w.x + texture2D( tBruit, p.zx * k + 0.37 ).rgb * w.y + texture2D( tBruit, p.xy * k + 0.71 ).rgb * w.z;
      }
      vec3 etoiles( vec3 d, float n, float rares ) {
        vec3 p = d * n;
        vec3 g = floor( p );
        float e = hasard( g );
        float r = hasard( g + 7.3 );
        vec3 teinte = mix( vec3( 0.62, 0.76, 1.0 ), vec3( 1.0, 0.84, 0.66 ), r );
        return teinte * step( rares, e ) * smoothstep( 0.46, 0.06, length( fract( p ) - 0.5 ) ) * ( 0.25 + 1.5 * r * r );
      }
      void main() {
        vec3 d = normalize( vDir );
        // La Voie lactée : une bande de poussière claire, trouée de sombre
        float bande = exp( -pow( dot( d, normalize( vec3( 0.42, 0.72, -0.55 ) ) ) * 3.6, 2.0 ) );
        float poudre = grain( d, 0.42 ).r * 0.6 + grain( d, 1.3 ).g * 0.4;
        vec3 c = mix( vec3( 0.04, 0.06, 0.12 ), vec3( 0.16, 0.12, 0.13 ), poudre ) * bande * smoothstep( 0.42, 0.7, poudre ) * 0.34;
        c += etoiles( d, 170.0, 0.9966 ) + etoiles( d.zxy, 95.0, 0.9984 ) * 1.4 + etoiles( d.yzx, 260.0, 0.997 - bande * 0.012 ) * ( 0.25 + 0.5 * bande );
        float s = max( dot( d, uSoleil ), 0.0 );
        c += vec3( 1.0, 0.97, 0.92 ) * ( smoothstep( 0.9994, 0.99965, s ) * 22.0 + pow( s, 1400.0 ) * 1.5 + pow( s, 90.0 ) * 0.025 );
        gl_FragColor = vec4( c, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: BackSide, depthWrite: false, fog: false,
  });
  const dome = new Mesh(new SphereGeometry(1, 24, 16), m);
  dome.frustumCulled = false;
  dome.renderOrder = 10;
  return dome;
}
