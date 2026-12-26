import { BackSide, Color, FrontSide, MeshStandardMaterial } from '../../lib/three.js';
import { AMBIANCE } from '../matieres.js';

/** Vue de l'intérieur : un arc de lumière en haut à gauche, un petit rond à côté, un arc plus pâle en bas à droite. C'est là qu'on lit « bulle ». */
const REFLETS = /* glsl */`
        vec2 vers = -normalize( vViewPosition ).xy;
        float loin = length( vers );
        float tour = atan( vers.y, vers.x );
        float arc = smoothstep( 0.034, 0.012, abs( loin - 0.55 ) ) * smoothstep( 0.42, 0.3, abs( tour - 2.42 ) );
        float rond = smoothstep( 0.035, 0.02, length( vers - vec2( -0.17, 0.53 ) ) );
        float bas = smoothstep( 0.02, 0.006, abs( loin - 0.58 ) ) * smoothstep( 0.5, 0.36, abs( tour + 0.75 ) );
        float reflet = max( max( arc, rond ), 0.55 * bas );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0 ), reflet );`;

/**
 * Le savon des bulles : on voit au travers, les couleurs glissent dessus et le bord brille.
 * Sert aux petites bulles du bocal et à la grosse, autour du joueur. force : combien elle se voit.
 * dedans : vue de l'intérieur, claire devant soi et colorée sur les bords de l'image.
 */
export function matiereSavon(force = 1, dedans = false) {
  const m = new MeshStandardMaterial({ color: new Color('#ffffff'), roughness: 0.03, metalness: 0, transparent: true, depthWrite: false, side: dedans ? BackSide : FrontSide });
  m.userData.savon = { uForce: { value: force } };
  m.onBeforeCompile = (programme) => {
    Object.assign(programme.uniforms, { uTemps: AMBIANCE.uTemps, uForce: m.userData.savon.uForce });
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSavon;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSavon = normalize( position );');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSavon; uniform float uTemps; uniform float uForce;')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        float bord = ${dedans ? 'smoothstep( 0.97, 0.62, normalize( vViewPosition ).z )' : '1.0 - abs( dot( normal, normalize( vViewPosition ) ) )'};
        float film = vSavon.y * 1.7 + 0.35 * sin( vSavon.x * 4.0 + uTemps * 0.9 ) + 0.3 * sin( vSavon.z * 5.0 - uTemps * 0.7 + vSavon.y * 3.0 ) + bord * 1.3;
        vec3 irise = 0.5 + 0.5 * cos( 6.2832 * ( vec3( 0.0, 0.34, 0.62 ) + film * 0.62 ) );
        diffuseColor.rgb = mix( vec3( 1.0 ), irise, 0.65 );
        ${dedans ? REFLETS : ''}
        diffuseColor.a = uForce * ${dedans ? 'min( 1.0, 0.03 + 0.5 * bord * bord * ( 0.6 + 0.4 * sin( film * 5.0 ) ) + 0.8 * reflet )' : '( 0.035 + 0.16 * bord + 0.62 * pow( bord, 4.0 ) )'};`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.55;');
  };
  // Les deux versions ne partagent pas le même programme.
  m.customProgramCacheKey = () => (dedans ? 'savon-dedans' : 'savon');
  return m;
}
