import { BufferAttribute, Color } from '../lib/three.js';
import { CUITES } from './constructeur.js';
import { AMBIANCE } from './matieres.js';

/**
 * Lumière douce calculée d'avance (voir outils/lumiere) : pour chaque sommet du décor,
 * ce qu'il reçoit du ciel et ce qu'il reçoit des lampes, rebonds compris.
 * En jeu, on ne fait que doser les deux selon l'heure.
 */

export const GROUPES = { centre: 0, cour: 0, ouest: 0, est: 0, place: 0, viaduc: 0, marche: 0, primeur: 0, fleuriste: 0, crepier: 0, brocante: 0, appart: 1, petitHangar: 2, moyenHangar: 3, grandHangar: 4, boulangerie: 5, flottin: 5, horizon: 6, composants: 7 };

/** Dosage par groupe : ciel, lampes, et niveau de référence pour les reflets. */
const DOSAGES = [
  { ciel: 1.1, lampes: 5 },
  { ciel: 22, lampes: 19 },
  { ciel: 2.6, lampes: 20 },
  { ciel: 2.5, lampes: 6 },
  { ciel: 2, lampes: 1.3 },
  { ciel: 4.5, lampes: 9 },
  { ciel: 4.5, lampes: 9 },
  { ciel: 4.5, lampes: 9 },
];

const SOMMETS = /* glsl */`
attribute vec4 aCiel; attribute vec4 aLampes; varying vec3 vCiel; varying vec3 vLampes; varying vec3 vMonde; uniform float uPlancher;`;
const FRAGMENTS = /* glsl */`
varying vec3 vCiel; varying vec3 vLampes; varying vec3 vMonde;
uniform vec3 uCielCuit; uniform vec3 uLampesCuites; uniform float uNiveau;
uniform float uDehors; uniform float uMouille; uniform float uNeige;
float hasardMeteo( vec2 p ) { p = fract( p * vec2( 0.12334, 0.45621 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float grainMeteo( vec2 p ) {
  vec2 i = floor( p ); vec2 f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hasardMeteo( i ), hasardMeteo( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hasardMeteo( i + vec2( 0.0, 1.0 ) ), hasardMeteo( i + vec2( 1.0 ) ), f.x ), f.y );
}`;

/**
 * Le temps qu'il fait sur le décor : ce qui voit le ciel et regarde vers le haut se mouille ou blanchit. La lumière cuite sait déjà
 * ce qui est à l'abri. Sur la chaussée, les roues repoussent la neige.
 */
const METEO = /* glsl */`#include <normal_fragment_maps>
if ( uDehors * ( uMouille + uNeige ) > 0.004 ) {
  float haut = inverseTransformDirection( normal, viewMatrix ).y;
  float ouvert = smoothstep( 0.07, 0.17, dot( vCiel, vec3( 0.3333 ) ) );
  float grain = grainMeteo( vMonde.xz * 1.3 ) * 0.62 + grainMeteo( vMonde.xz * 6.1 + 3.7 ) * 0.38;
  if ( uMouille > 0.004 ) {
    float eau = uMouille * ouvert * smoothstep( 0.35, 0.8, haut );
    float flaque = eau * smoothstep( 0.5, 0.62, grainMeteo( vMonde.xz * 0.6 + 9.0 ) * 0.72 + grain * 0.28 - ( 1.0 - uMouille ) * 0.4 );
    diffuseColor.rgb *= 1.0 - 0.45 * eau;
    roughnessFactor = mix( roughnessFactor, mix( 0.36, 0.04, flaque ), eau );
    normal = normalize( mix( normal, nonPerturbedNormal, flaque ) );
  }
  if ( uNeige > 0.004 ) {
    // Elle comble les creux : le relief fin de la matière compte peu.
    float pose = inverseTransformDirection( normalize( mix( nonPerturbedNormal, normal, 0.25 ) ), viewMatrix ).y;
    float route = 1.0 - smoothstep( -0.08, -0.03, vMonde.y );
    float traces = route * ( smoothstep( 0.42, 0.2, abs( abs( vMonde.z - 0.31 ) - 0.72 ) ) + smoothstep( 0.42, 0.2, abs( abs( vMonde.z + 2.56 ) - 0.72 ) ) );
    float neige = smoothstep( 0.0, 0.3, uNeige * 1.35 - ( 1.0 - pose * ouvert ) * 1.45 - ( 1.0 - grain ) * 0.5 - route * 0.34 - traces * 0.8 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.83, 0.9 ) * ( 0.94 + 0.06 * grain ), neige );
    roughnessFactor = mix( roughnessFactor, 0.78, neige );
    metalnessFactor = mix( metalnessFactor, 0.0, neige );
    normal = normalize( mix( normal, nonPerturbedNormal, neige * 0.8 ) );
  }
}`;

function injecter(programme) {
  Object.assign(programme.uniforms, { uMouille: AMBIANCE.uMouille, uNeige: AMBIANCE.uNeige }, this.userData.cuisson);
  programme.vertexShader = programme.vertexShader
    .replace('#include <common>', `#include <common>${SOMMETS}`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCiel = aCiel.rgb * aCiel.rgb + uPlancher;\nvLampes = aLampes.rgb * aLampes.rgb;\nvMonde = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
  programme.fragmentShader = programme.fragmentShader
    .replace('#include <common>', `#include <common>${FRAGMENTS}`)
    .replace('#include <normal_fragment_maps>', METEO)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      vec3 lumiereCuite = vCiel * uCielCuit + vLampes * uLampesCuites;
      irradiance = lumiereCuite * PI;
      radiance *= clamp( dot( lumiereCuite, vec3( 0.333 ) ) / uNiveau, 0.12, 1.25 );`);
}

/** Donne à ces maillages la version de leur matière qui reçoit une lumière calculée. reglages : { uDehors, uCielCuit, uLampesCuites, uNiveau, uPlancher }. */
export function brancher(maillages, reglages, copies = new Map()) {
  for (const m of maillages) {
    if (!m.geometry.attributes.aCiel) continue;
    if (!copies.has(m.material)) {
      const copie = m.material.clone();
      copie.envMapIntensity = m.material.envMapIntensity;
      copie.userData = { cuisson: reglages };
      copie.onBeforeCompile = injecter;
      copies.set(m.material, copie);
    }
    m.material = copies.get(m.material);
  }
}

async function lireCompresse(url) {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`Lumière absente (${reponse.status})`);
  // Certains serveurs décompressent eux-mêmes : on regarde les deux premiers octets.
  const octets = new Uint8Array(await reponse.arrayBuffer());
  if (octets[0] !== 0x1f || octets[1] !== 0x8b) return octets.buffer;
  return new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Remet les différences bout à bout, puis les plans en couleurs. */
function deplier(donnees, n, plans) {
  const sortie = new Uint8Array(n * 4);
  const lire = (k) => {
    const p = donnees.subarray(k * n, (k + 1) * n);
    const v = new Uint8Array(n);
    let a = 0;
    for (let i = 0; i < n; i += 1) {
      a = (a + p[i]) & 255;
      v[i] = a;
    }
    return v;
  };
  const vert = lire(0);
  const rouge = plans === 3 ? lire(1) : null;
  const bleu = plans === 3 ? lire(2) : null;
  for (let i = 0; i < n; i += 1) {
    sortie[i * 4] = rouge ? (vert[i] + rouge[i]) & 255 : vert[i];
    sortie[i * 4 + 1] = vert[i];
    sortie[i * 4 + 2] = bleu ? (vert[i] + bleu[i]) & 255 : vert[i];
  }
  return sortie;
}

export class Lumiere {
  constructor() {
    this.active = false;
    this.groupes = DOSAGES.map((_, i) => ({ uDehors: { value: i ? 0 : 1 }, uCielCuit: { value: new Color(1, 1, 1) }, uLampesCuites: { value: new Color(1, 1, 1) }, uNiveau: { value: 0.3 }, uPlancher: { value: 0 } }));
    // Dehors, les ruelles ne sont jamais tout à fait noires.
    this.groupes[0].uPlancher.value = 0.055;
    this.infos = null;
    this.dosages = DOSAGES;
  }

  async charger(url = 'assets/lumiere.bin.gz') {
    const tampon = await lireCompresse(url);
    const taille = new DataView(tampon).getUint32(0, true);
    this.infos = JSON.parse(new TextDecoder().decode(new Uint8Array(tampon, 4, taille)));
    this.lots = new Map();
    let debut = 4 + taille;
    for (const { nom, n, gris } of this.infos.lots) {
      const plans = gris ? 1 : 3;
      this.lots.set(nom, {
        n,
        ciel: deplier(new Uint8Array(tampon, debut, n * plans), n, plans),
        lampes: deplier(new Uint8Array(tampon, debut + n * plans, n * 3), n, 3),
      });
      debut += n * (plans + 3);
    }
    return this;
  }

  /** Branche la lumière sur les maillages du décor. Un lot qui ne correspond pas garde l'éclairage simple. */
  appliquer(zones) {
    const copies = new Map();
    let poses = 0;
    for (const [zone, maillages] of Object.entries(zones)) {
      const groupe = GROUPES[zone];
      if (groupe === undefined) continue;
      if (!copies.has(groupe)) copies.set(groupe, new Map());
      for (const m of maillages) {
        const lot = this.lots.get(m.name);
        if (!lot || !CUITES.has(m.name.split('/')[1])) continue;
        if (lot.n !== m.geometry.attributes.position.count) {
          console.warn(`Lumière à recalculer : ${m.name}`);
          continue;
        }
        m.geometry.setAttribute('aCiel', new BufferAttribute(lot.ciel, 4, true));
        m.geometry.setAttribute('aLampes', new BufferAttribute(lot.lampes, 4, true));
        brancher([m], this.groupes[groupe], copies.get(groupe));
        poses += 1;
      }
    }
    this.active = poses > 0;
    this.lots = null;
    return poses;
  }

  /**
   * ciel : couleur du ciel. nuit : 0 à 1. lampe : 0 à 1, pour les coupures de courant.
   * interieur : 0 dehors, 1 dedans. Vue d'une pièce, la rue paraît plus claire en plein jour.
   */
  regler(ciel, nuit, lampe = 1, interieur = 0) {
    if (!this.infos) return;
    const max = this.infos.cielMax;
    this.dosages.forEach((d, i) => {
      const g = this.groupes[i];
      if (!this.infos.groupes[i]) return;
      const { lampes, cielMoyen, lampesMoyen } = this.infos.groupes[i];
      const contraste = i === 0 ? 1 + 1.7 * interieur * (1 - nuit) : 1;
      g.uCielCuit.value.copy(ciel).multiplyScalar(d.ciel * max * contraste);
      const force = i === 0 ? nuit : i === 1 ? lampe * (0.45 + 0.55 * nuit) : 0.55 + 0.45 * nuit;
      g.uLampesCuites.value.setScalar(d.lampes * lampes * force);
      g.uNiveau.value = Math.max(0.02, (cielMoyen * d.ciel * contraste * (ciel.r + ciel.g + ciel.b)) / 3 + lampesMoyen * d.lampes * force);
    });
  }
}
