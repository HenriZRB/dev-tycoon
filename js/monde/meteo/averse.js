import { DoubleSide, InstancedBufferAttribute, InstancedMesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4 } from '../../lib/three.js';
import { PLAFOND } from './toits.js';

/**
 * Ce qui tombe : des gouttes ou des flocons, dans une boîte qui suit le joueur. Tout se calcule sur la carte graphique, en un seul dessin.
 * Un flocon qui sort d'un côté rentre de l'autre, et rien ne tombe sous un toit (voir toits.js).
 */

const SOMMETS = /* glsl */`
attribute vec3 aDepart; attribute vec3 aHasard;
uniform vec3 uOeil; uniform vec3 uBoite; uniform float uT; uniform float uVitesse; uniform vec2 uVent; uniform float uBalance;
uniform vec2 uTaille; uniform float uPart; uniform float uNeigeux; uniform sampler2D tToits; uniform vec4 uCarte;
varying vec2 vCoin; varying float vForce;
void main() {
  float vite = uVitesse * ( 0.72 + 0.56 * aHasard.x );
  vec3 p = aDepart * uBoite;
  p.y -= uT * vite;
  p.xz += uVent * uT * ( 0.6 + 0.8 * aHasard.y );
  p.x += sin( uT * ( 0.5 + aHasard.y ) + aHasard.z * 40.0 ) * uBalance;
  p.z += cos( uT * ( 0.4 + aHasard.x ) + aHasard.y * 40.0 ) * uBalance;
  vec3 coin = uOeil - uBoite * vec3( 0.5, 0.42, 0.5 );
  p = coin + mod( p - coin, uBoite );
  vec2 q = ( p.xz - uCarte.xy ) * uCarte.zw;
  float toit = texture2D( tToits, vec2( q.x, 1.0 - q.y ) ).r * ${PLAFOND.toFixed(1)};
  float vu = step( toit - 0.1, p.y ) * step( aHasard.z, uPart );
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  float loin = length( mv.xyz );
  // Ni collé à l'œil, ni coupé net au bord de la boîte
  vForce = vu * smoothstep( 0.45, 1.3, loin ) * ( 1.0 - smoothstep( uBoite.x * 0.34, uBoite.x * 0.5, loin ) );
  vCoin = position.xy * 2.0;
  vec2 t = uTaille * ( 0.6 + 0.8 * aHasard.y ) * vu;
  if ( uNeigeux > 0.5 ) mv.xy += position.xy * t;
  else {
    vec3 chute = normalize( ( viewMatrix * vec4( uVent.x, -vite, uVent.y, 0.0 ) ).xyz );
    vec3 travers = normalize( cross( chute, mv.xyz ) );
    // De loin, une goutte ne devient jamais plus fine qu'un fil visible.
    mv.xyz += travers * position.x * t.x * ( 1.0 + loin * 0.16 ) + chute * position.y * t.y;
  }
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENTS = /* glsl */`
uniform vec3 uTeinte; uniform float uOpacite; uniform float uNeigeux;
varying vec2 vCoin; varying float vForce;
void main() {
  float bord = uNeigeux > 0.5 ? 1.0 - smoothstep( 0.35, 1.0, length( vCoin ) ) : ( 1.0 - vCoin.x * vCoin.x ) * ( 1.0 - vCoin.y * vCoin.y );
  float a = bord * vForce * uOpacite;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( uTeinte, a );
}`;

const [NOMBRE, BOITE] = [2000, new Vector3(22, 10, 22)];

export class Averse {
  constructor(scene, toits) {
    const g = new PlaneGeometry(1, 1);
    const tirer = () => new InstancedBufferAttribute(Float32Array.from({ length: NOMBRE * 3 }, Math.random), 3);
    g.setAttribute('aDepart', tirer());
    g.setAttribute('aHasard', tirer());
    this.toits = toits;
    this.uniformes = {
      uOeil: { value: new Vector3() }, uBoite: { value: BOITE }, uT: { value: 0 }, uVitesse: { value: 1 }, uVent: { value: new Vector2() }, uBalance: { value: 0 },
      uTaille: { value: new Vector2() }, uPart: { value: 0 }, uNeigeux: { value: 0 }, tToits: { value: toits.cible.texture }, uCarte: { value: new Vector4() },
      uTeinte: { value: new Vector3(1, 1, 1) }, uOpacite: { value: 1 },
    };
    const matiere = new ShaderMaterial({ uniforms: this.uniformes, vertexShader: SOMMETS, fragmentShader: FRAGMENTS, transparent: true, depthWrite: false, side: DoubleSide });
    this.vue = new InstancedMesh(g, matiere, NOMBRE);
    this.vue.frustumCulled = false;
    this.vue.renderOrder = 8;
    this.vue.visible = false;
    scene.add(this.vue);
  }

  /** neige : vrai pour des flocons. force : 0 à 1. clarte : lumière du jour, 0 à 1. */
  avancer(dt, oeil, { neige, force, clarte }) {
    const u = this.uniformes;
    this.vue.visible = force > 0.01;
    if (!this.vue.visible) return;
    u.uT.value += dt;
    u.uOeil.value.copy(oeil);
    u.uNeigeux.value = neige ? 1 : 0;
    u.uPart.value = force * (neige ? 1 : 0.8);
    u.uVitesse.value = neige ? 0.95 : 10.5;
    u.uVent.value.set(...(neige ? [0.32, 0.1] : [0.9, 0.35]));
    u.uBalance.value = neige ? 0.34 : 0;
    u.uTaille.value.set(...(neige ? [0.075, 0.075] : [0.011, 0.62]));
    u.uOpacite.value = neige ? 0.95 : 0.5;
    const [r, v, b] = neige ? [0.96, 0.98, 1] : [0.8, 0.87, 0.95];
    const jour = (neige ? 0.8 : 0.55) + (neige ? 0.2 : 0.45) * clarte;
    u.uTeinte.value.set(r * jour, v * jour, b * Math.min(1, jour + 0.05));
    const { x, z, l, p } = this.toits.carte;
    u.uCarte.value.set(x, z, l, p);
  }
}
