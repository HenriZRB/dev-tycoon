import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3,
} from '../../lib/three.js';
import { AMBIANCE } from '../matieres.js';

/**
 * Ce que laissent les pouvoirs derrière eux : une étoile qui claque, un anneau au sol, de grosses bouffées rondes, des confettis de tôle, une trace.
 * Peu de choses à la fois, chacune avec une forme nette. Tout est fabriqué au chargement, en nombre fixe : rien ne se crée en pleine partie.
 */

/** Les trois couleurs de la foudre, et l'ombre qui les fait ressortir en plein jour. */
export const ZAP = { citron: '#eef94a', creme: '#fffbe0', corail: '#ff7352', petrole: '#0f3a42' };

/** Formes posées à plat, dessinées par la carte graphique : elles restent nettes de tout près. */
export const PLATS = { anneau: 0, trace: 1, pas: 2, viseur: 3, halo: 4 };
const [NB_PLATS, NB_ETOILES, NB_BOUFFEES, NB_CONFETTIS] = [28, 4, 60, 90];

const [m, q, p, e] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()];
const [tour, angles, couleur] = [new Quaternion(), new Euler(), new Color()];
const { random } = Math;
const lisse = (t) => t * t * (3 - 2 * t);
const borner = (t) => Math.min(1, Math.max(0, t));

/** L'étoile de bande dessinée : trois couches de pointes, la plus claire devant. */
function etoile() {
  const [positions, couleurs, indices] = [[], [], []];
  const N = 13;
  const long = [1, 0.7, 0.92, 0.62, 0.98, 0.76, 0.88, 0.6, 1, 0.7, 0.94, 0.66, 0.84];
  [[ZAP.corail, 1, 0], [ZAP.citron, 0.76, 0.02], [ZAP.creme, 0.48, 0.04]].forEach(([teinte, k, z]) => {
    const base = positions.length / 3;
    couleur.set(teinte);
    positions.push(0, 0, z);
    for (let i = 0; i < N * 2; i += 1) {
      const a = (i / (N * 2)) * Math.PI * 2;
      const r = k * (i % 2 ? 0.44 : long[i / 2]);
      positions.push(Math.sin(a) * r, Math.cos(a) * r, z);
      indices.push(base, base + 1 + ((i + 1) % (N * 2)), base + 1 + i);
    }
    for (let i = 0; i <= N * 2; i += 1) couleurs.push(couleur.r, couleur.g, couleur.b);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  return g;
}

/** aPlat : quelle forme, son opacité, son âge de 0 à 1, une graine. */
function matierePlats() {
  const matiere = new MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  matiere.userData.sansOmbre = true;
  matiere.onBeforeCompile = (programme) => {
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aPlat; varying vec4 vPlat; varying vec2 vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlat = aPlat; vPlace = uv * 2.0 - 1.0;');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
varying vec4 vPlat; varying vec2 vPlace;
float bande( float r, float a, float b ) { float d = fwidth( r ) + 0.002; return smoothstep( a - d, a + d, r ) * ( 1.0 - smoothstep( b - d, b + d, r ) ); }
float semelle( vec2 v ) { float l = 0.115 + 0.03 * smoothstep( -0.1, 0.35, v.y ) - 0.022 * smoothstep( 0.02, -0.2, v.y ); vec2 t = vec2( v.x / l, ( abs( v.y ) - 0.24 ) / 0.15 ); float d = t.y > 0.0 ? length( t ) : abs( t.x ); return 1.0 - smoothstep( 0.9, 1.05, d ); }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
float r = length( vPlace ); float a = atan( vPlace.y, vPlace.x ); float forme;
if ( vPlat.x < 0.5 ) {
  // L'anneau s'affine en grandissant ; un second, plus pâle, le suit.
  float e = mix( 0.11, 0.012, sqrt( vPlat.z ) );
  forme = bande( r, 0.97 - e, 0.97 ) + 0.45 * bande( r, 0.8 - e, 0.8 - e * 0.55 );
} else if ( vPlat.x < 1.5 ) {
  float bord = 0.62 + 0.1 * sin( a * 5.0 + vPlat.w ) + 0.12 * sin( a * 11.0 + vPlat.w * 3.1 ) + 0.07 * sin( a * 23.0 + vPlat.w * 1.7 );
  forme = ( 1.0 - smoothstep( bord * 0.35, bord, r ) ) * ( 0.8 + 0.2 * sin( a * 31.0 + r * 9.0 ) );
} else if ( vPlat.x < 2.5 ) {
  forme = max( max( semelle( vPlace - vec2( -0.21, -0.02 ) ), semelle( vPlace - vec2( 0.21, 0.08 ) ) ), bande( r, 0.93, 0.97 ) * step( 0.28, fract( a * 1.9099 ) ) );
} else if ( vPlat.x < 3.5 ) forme = bande( r, 0.93, 0.985 ) * step( 0.42, fract( a * 0.6366 + 0.21 ) );
else forme = pow( max( 0.0, 1.0 - r ), 1.6 );
diffuseColor.a *= forme * vPlat.y;
if ( diffuseColor.a < 0.004 ) discard;`);
  };
  return matiere;
}

/** Une bouffée : bosselée, en trois tons francs comme un dessin. aChaud : de 1 (elle sort du feu) à 0 (de la fumée), puis une graine. */
const BOSSE = /* glsl */`float bosse( vec3 v ) { return 0.5 + 0.5 * sin( v.x * 2.9 + sin( v.y * 3.3 ) ) * sin( v.y * 3.7 + 1.0 ) * sin( v.z * 3.1 + 2.0 ); }`;
function matiereBouffee() {
  const matiere = new MeshBasicMaterial();
  matiere.onBeforeCompile = (programme) => {
    programme.uniforms.uNuit = AMBIANCE.uNuit;
    programme.vertexShader = programme.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 aChaud; varying float vChaud; varying vec3 vRond;\n${BOSSE}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= 0.9 + 0.2 * bosse( position + aChaud.y );\nvChaud = aChaud.x; vRond = position;');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNuit; varying float vChaud; varying vec3 vRond;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
float vHaut = dot( normalize( vRond ), vec3( 0.36, 0.82, 0.44 ) ) * 0.5 + 0.5;
float ton = 0.5 * smoothstep( 0.34, 0.4, vHaut ) + 0.5 * smoothstep( 0.63, 0.7, vHaut );
vec3 froid = diffuseColor.rgb * mix( vec3( 0.36, 0.35, 0.45 ), vec3( 1.0 ), ton ) * mix( 1.0, 0.24, uNuit );
vec3 feu = mix( vec3( 1.0, 0.22, 0.1 ), vec3( 1.2, 0.95, 0.2 ), ton );
diffuseColor.rgb = mix( froid, mix( feu, vec3( 1.2, 1.15, 0.85 ), smoothstep( 0.7, 1.0, vChaud ) * ton ), smoothstep( 0.02, 0.3, vChaud ) );`);
  };
  return matiere;
}

/** Une petite tôle pliée. */
function tole() {
  const g = new PlaneGeometry(1, 0.7, 2, 1);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i += 1) position.setZ(i, Math.abs(position.getX(i)) * 0.55);
  g.computeVertexNormals();
  return g;
}

export class Effets {
  /** sol(x, z, depuis) : hauteur du sol sous ce point. */
  constructor(scene, sol) {
    this.sol = sol;
    this.matierePlats = matierePlats();
    this.plats = this.#lot(scene, new PlaneGeometry(1, 1), this.matierePlats, NB_PLATS, { aPlat: 4 }, 4);
    this.etoiles = this.#lot(scene, etoile(), new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, side: DoubleSide }), NB_ETOILES, {}, 6);
    this.bouffees = this.#lot(scene, new IcosahedronGeometry(1, 5), matiereBouffee(), NB_BOUFFEES, { aChaud: 2 });
    this.confettis = this.#lot(scene, tole(), new MeshStandardMaterial({ side: DoubleSide, roughness: 0.38, metalness: 0.35 }), NB_CONFETTIS);
    this.lots = [this.plats, this.etoiles, this.bouffees, this.confettis];
  }

  #lot(scene, geometrie, matiere, places, attributs = {}, ordre = 0) {
    const maille = new InstancedMesh(geometrie, matiere, places);
    maille.instanceMatrix.setUsage(DynamicDrawUsage);
    maille.setColorAt(0, couleur.set('#ffffff'));
    maille.instanceColor.setUsage(DynamicDrawUsage);
    for (const [nom, taille] of Object.entries(attributs)) geometrie.setAttribute(nom, new InstancedBufferAttribute(new Float32Array(places * taille), taille).setUsage(DynamicDrawUsage));
    Object.assign(maille, { frustumCulled: false, visible: false, count: 0, renderOrder: ordre });
    scene.add(maille);
    const liste = Array.from({ length: places }, () => ({
      vie: 0, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, de: 0, a: 0, l: 1, h: 1, angle: 0, vrille: 0, forme: 0, force: 1, bas: 0, graine: 0, pose: false, tient: null, r: 1, g: 1, b: 1, rx: 0, ry: 0, wx: 0, wy: 0,
    }));
    return { maille, geometrie, liste, suivant: 0, actifs: 0 };
  }

  /** La prochaine place d'un lot : la plus ancienne laisse la sienne. */
  #prendre(lot, point, vie, teinte) {
    const o = lot.liste[lot.suivant];
    lot.suivant = (lot.suivant + 1) % lot.liste.length;
    couleur.set(teinte);
    return Object.assign(o, { vie, t: 0, x: point.x, y: point.y, z: point.z, vx: 0, vy: 0, vz: 0, angle: 0, vrille: 0, force: 1, pose: false, tient: null, r: couleur.r, g: couleur.g, b: couleur.b, graine: random() * 6.28 });
  }

  /** Une étoile face à nous, qui claque et disparaît. Elle se met un peu devant : la fumée ne la cache pas. */
  etoile(point, taille, duree = 0.2) {
    Object.assign(this.#prendre(this.etoiles, point, duree, '#ffffff'), { a: taille, angle: random() * 6.28, vrille: (random() - 0.5) * 3 });
  }

  /** Une forme à plat au sol (voir PLATS), qui passe de « de » à « a » mètres de rayon. */
  plat(forme, point, de, a, duree, { teinte = '#ffffff', force = 1, angle = 0 } = {}) {
    const bas = this.sol(point.x, point.z, point.y + 0.6) ?? point.y;
    return Object.assign(this.#prendre(this.plats, point, duree, teinte), { y: bas + 0.02, forme: PLATS[forme], de, a, force, angle });
  }

  /** Un repère au sol qui reste tant qu'on le tient : on déplace l'objet rendu, puis lacher(). */
  tenir(forme, teinte = '#ffffff') {
    const o = Object.assign(this.#prendre(this.plats, p.set(0, -50, 0), 1e9, teinte), { forme: PLATS[forme], de: 0.5, a: 0.5, force: 0, tient: true });
    return o;
  }

  lacher(o) {
    if (o?.tient) Object.assign(o, { vie: 0, tient: null });
  }

  /** Une bouffée ronde. chaud : elle sort du feu. */
  bouffee(point, { taille = 0.5, vie = 1.1, vx = 0, vy = 0.6, vz = 0, chaud = 0, teinte = '#ece7dd' } = {}) {
    Object.assign(this.#prendre(this.bouffees, point, vie * (0.8 + random() * 0.4), teinte), { a: taille, vx, vy, vz, force: chaud, l: 0.85 + random() * 0.3, h: 0.8 + random() * 0.25 });
  }

  /** Un nuage de bouffées, serrées puis poussées vers dehors. */
  fumee(point, nombre, rayon, { chaud = 1, monte = 1.6, vie = 1.0, teintes = ['#fff3de', '#e9dccb', '#cdc2ba'] } = {}) {
    for (let i = 0; i < nombre; i += 1) {
      const [a, r] = [(i / nombre) * Math.PI * 2 + random(), 0.35 + random() * 0.65];
      p.set(point.x + Math.sin(a) * r * rayon * 0.35, point.y + (random() - 0.3) * rayon * 0.35, point.z + Math.cos(a) * r * rayon * 0.35);
      const v = rayon * (1.5 + random() * 1.1);
      // Les plus grosses restent au pied, les petites montent.
      const gros = i % 3 === 0;
      this.bouffee(p, { taille: rayon * (gros ? 0.16 + random() * 0.06 : 0.07 + random() * 0.07), vie: vie * (gros ? 1 : 0.75), vx: Math.sin(a) * v, vy: monte * (gros ? 0.3 : 0.8 + random() * 1.4), vz: Math.cos(a) * v, chaud: chaud * (0.7 + random() * 0.3), teinte: teintes[i % teintes.length] });
    }
  }

  /** De la poussière soulevée tout autour des pieds. */
  poussiere(point, nombre = 6, force = 1) {
    for (let i = 0; i < nombre; i += 1) {
      const a = (i / nombre) * Math.PI * 2 + random() * 0.6;
      p.set(point.x + Math.sin(a) * 0.3, point.y + 0.08, point.z + Math.cos(a) * 0.3);
      this.bouffee(p, { taille: 0.13 * force * (0.7 + random() * 0.6), vie: 0.5, vx: Math.sin(a) * 2.1 * force, vy: 0.35, vz: Math.cos(a) * 2.1 * force, teinte: '#dcd6ca' });
    }
  }

  /** Des confettis de tôle, de la couleur de la voiture. */
  tolerie(point, nombre, teinte, force = 1) {
    for (let i = 0; i < nombre; i += 1) {
      const [a, r] = [random() * Math.PI * 2, 1.5 + random() * 4.5];
      const o = this.#prendre(this.confettis, point, 2.6 + random() * 2.2, i % 3 === 0 ? '#c9ced2' : i % 7 === 1 ? ZAP.citron : teinte);
      Object.assign(o, { x: point.x + (random() - 0.5) * 1.6, y: point.y + (random() - 0.5) * 0.9, z: point.z + (random() - 0.5) * 1.6, vx: Math.sin(a) * r * force, vy: (1.5 + random() * 5) * force, vz: Math.cos(a) * r * force, l: 0.07 + random() * 0.13, h: 0.07 + random() * 0.1 });
      Object.assign(o, { rx: random() * 6, ry: random() * 6, wx: (random() - 0.5) * 22, wy: (random() - 0.5) * 22, bas: (this.sol(o.x + o.vx * 0.5, o.z + o.vz * 0.5, point.y + 0.5) ?? -0.12) + 0.012 });
    }
  }

  /** L'explosion : l'étoile, l'anneau, la fumée, les confettis et la trace. rayon : en mètres. */
  explosion(point, rayon, { bouffees = 18, trace = true } = {}) {
    this.etoile(p.copy(point).setY(point.y + rayon * 0.25), rayon * 0.95, 0.26);
    this.plat('halo', point, rayon * 1.2, rayon * 2.2, 0.35, { teinte: ZAP.citron, force: 0.55 });
    this.plat('anneau', point, rayon * 0.4, rayon * 2.5, 0.55, { teinte: ZAP.creme });
    this.fumee(point, bouffees, rayon);
    if (trace) this.plat('trace', point, rayon * 0.62, rayon * 0.78, 16, { teinte: '#17191c', force: 0.62, angle: random() * 6 });
  }

  /** camera : pour tourner les étoiles vers nous. */
  avancer(dt, camera) {
    this.#plats(dt);
    this.#etoiles(dt, camera);
    this.#bouffees(dt);
    this.#confettis(dt);
  }

  /** Range les vivants au début du lot. ecrire(o, i, k) pose le i-ème ; k va de 0 à 1 pendant sa vie. */
  #ecrire(lot, dt, ecrire) {
    const { maille, liste } = lot;
    if (!lot.actifs && !liste.some((o) => o.vie > 0)) return;
    let n = 0;
    for (const o of liste) {
      if (o.vie <= 0) continue;
      o.t += dt;
      if (o.t >= o.vie) {
        o.vie = 0;
        continue;
      }
      ecrire(o, n, o.t / o.vie);
      maille.setMatrixAt(n, m);
      maille.setColorAt(n, couleur.setRGB(o.r, o.g, o.b));
      n += 1;
    }
    lot.actifs = n;
    maille.count = n;
    maille.visible = n > 0;
    maille.instanceMatrix.needsUpdate = true;
    maille.instanceColor.needsUpdate = true;
    for (const nom of ['aPlat', 'aChaud']) if (lot.geometrie.attributes[nom]) lot.geometrie.attributes[nom].needsUpdate = true;
  }

  #plats(dt) {
    const { array } = this.plats.geometrie.attributes.aPlat;
    this.#ecrire(this.plats, dt, (o, i, k) => {
      // Une trace apparaît d'un coup et s'efface sur la fin ; un anneau file et pâlit.
      const reste = o.forme === PLATS.trace;
      const r = o.tient ? o.a : o.de + (o.a - o.de) * (1 - (1 - k) ** 3);
      const force = o.tient ? o.force : o.force * (reste ? 1 - lisse(borner((k - 0.55) / 0.45)) : 1 - k * k);
      m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(angles.set(-Math.PI / 2, 0, o.angle)), e.set(r * 2, r * 2, 1));
      array.set([o.forme, force, k, o.graine], i * 4);
    });
  }

  #etoiles(dt, camera) {
    this.#ecrire(this.etoiles, dt, (o, i, k) => {
      const r = o.a * (k < 0.3 ? 0.35 + 0.75 * (k / 0.3) ** 0.6 : 1.1 - 0.95 * ((k - 0.3) / 0.7) ** 2.2);
      q.copy(camera.quaternion).multiply(tour.setFromAxisAngle(e.set(0, 0, 1), o.angle + o.vrille * o.t));
      e.copy(camera.position).sub(p.set(o.x, o.y, o.z));
      const loin = e.length();
      const part = Math.min(0.5, (o.a * 0.75) / Math.max(0.1, loin));
      p.addScaledVector(e, part);
      // Tout près de nous, elle ne prend jamais plus que la hauteur de l'image.
      m.compose(p, q, e.setScalar(Math.max(0.001, Math.min(r, loin * (1 - part) * 0.68))));
    });
  }

  #bouffees(dt) {
    const { array } = this.bouffees.geometrie.attributes.aChaud;
    const frein = Math.exp(-dt * 3.4);
    this.#ecrire(this.bouffees, dt, (o, i, k) => {
      o.vx *= frein;
      o.vz *= frein;
      o.vy += (0.5 - o.vy) * (1 - frein);
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.z += o.vz * dt;
      // Elle gonfle d'un coup, puis se ratatine sans devenir transparente.
      const r = o.a * (0.35 + 0.95 * (1 - Math.exp(-k * 9))) * (1 - lisse(borner((k - 0.42) / 0.58)));
      m.compose(p.set(o.x, o.y, o.z), q.identity(), e.set(r * o.l, r * o.h, r));
      array[i * 2] = o.force * Math.max(0, 1 - k * 2.9);
      array[i * 2 + 1] = o.graine;
    });
  }

  #confettis(dt) {
    this.#ecrire(this.confettis, dt, (o, i, k) => {
      if (!o.pose) {
        const air = Math.exp(-dt * 1.7);
        o.vx *= air;
        o.vz *= air;
        o.vy = Math.max(-3.4, o.vy - 11 * dt);
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        o.rx += o.wx * dt;
        o.ry += o.wy * dt;
        if (o.y < o.bas) Object.assign(o, { y: o.bas, pose: true, rx: -Math.PI / 2 });
      }
      const fin = 1 - lisse(borner((k - 0.82) / 0.18));
      m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(angles.set(o.rx, o.pose ? 0 : o.ry, o.pose ? o.ry : 0)), e.set(o.l * fin, o.h * fin, o.l * fin));
    });
  }
}
