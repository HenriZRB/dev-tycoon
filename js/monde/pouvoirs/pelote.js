import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh,
  Matrix4, mergeGeometries, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, TorusGeometry, Vector3,
} from '../../lib/three.js';
import { AMBIANCE } from '../matieres.js';
import { ZAP } from './effets.js';

/** La pelote de foudre : du fil électrique enroulé en boule autour d'un cœur sombre, et le fil qui la suit quand elle file. */

const couleur = new Color();
const [m, q, oeil, p, e] = [new Matrix4(), new Quaternion(), new Quaternion(), new Vector3(), new Vector3()];
const angles = new Euler();

/** Toujours la même suite de nombres, de 0 à 1. */
const hasard = (graine) => () => {
  graine = (graine * 16807) % 2147483647;
  return graine / 2147483647;
};

const peindre = (g, teinte) => {
  couleur.set(teinte);
  g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [couleur.r, couleur.g, couleur.b][i % 3]), 3));
  return g;
};

function boule() {
  const r = hasard(41);
  const morceaux = [];
  for (let i = 0; i < 17; i += 1) {
    const g = new TorusGeometry(0.985 - 0.075 * r(), 0.085 + 0.025 * r(), 5, 26);
    g.applyQuaternion(q.setFromEuler(angles.set(r() * 6.3, r() * 6.3, r() * 6.3)));
    // Le courant court le long de chaque tour, jamais tous en même temps.
    const phase = r();
    g.setAttribute('aPouls', new BufferAttribute(Float32Array.from({ length: g.attributes.position.count }, (_, k) => g.attributes.uv.getX(k) + phase), 1));
    morceaux.push(peindre(g, i % 4 === 1 ? ZAP.creme : i % 5 === 2 ? '#c9e34a' : ZAP.citron));
  }
  const coeur = new IcosahedronGeometry(0.86, 2);
  coeur.setIndex(Array.from({ length: coeur.attributes.position.count }, (_, i) => i));
  coeur.setAttribute('aPouls', new BufferAttribute(new Float32Array(coeur.attributes.position.count).fill(-9), 1));
  return mergeGeometries([...morceaux, peindre(coeur, ZAP.petrole)]);
}

/** Un petit éclair : une ligne brisée, vue de partout. Il part de l'origine vers +y. */
function eclair() {
  const r = hasard(7);
  const points = Array.from({ length: 7 }, (_, i) => [(r() - 0.5) * 0.34 * Math.sin((i / 6) * Math.PI), i / 6, (r() - 0.5) * 0.34 * Math.sin((i / 6) * Math.PI)]);
  const [positions, indices] = [[], []];
  for (const [ux, uz] of [[1, 0], [0, 1]]) points.forEach(([x, y, z], i) => {
    const l = 0.055 * (1 - y * 0.85);
    const base = positions.length / 3;
    positions.push(x - ux * l, y, z - uz * l, x + ux * l, y, z + uz * l);
    if (i) indices.push(base - 2, base - 1, base, base, base - 1, base + 1);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  return g;
}

function lueur() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const x = c.getContext('2d');
  const d = x.createRadialGradient(32, 32, 6, 32, 32, 32);
  d.addColorStop(0, 'rgba(238, 249, 74, 0.75)');
  d.addColorStop(0.45, 'rgba(238, 249, 74, 0.2)');
  d.addColorStop(1, 'rgba(238, 249, 74, 0)');
  x.fillStyle = d;
  x.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

let commun = null;
function preparer() {
  if (commun) return commun;
  const matiere = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  matiere.onBeforeCompile = (programme) => {
    programme.uniforms.uTemps = AMBIANCE.uTemps;
    programme.vertexShader = programme.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPouls; varying float vPouls;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPouls = aPouls;');
    programme.fragmentShader = programme.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTemps; varying float vPouls;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif ( vPouls > -1.0 ) { float onde = fract( vPouls - uTemps * 1.7 ); diffuseColor.rgb = mix( diffuseColor.rgb * 0.82, vec3( 1.0 ), smoothstep( 0.72, 0.97, onde ) ); }');
  };
  commun = {
    boule: boule(), matiere, eclair: eclair(), arc: new MeshBasicMaterial({ color: ZAP.creme, toneMapped: false, fog: false, side: DoubleSide }),
    plan: new PlaneGeometry(1, 1), lueur: new MeshBasicMaterial({ map: lueur(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, fog: false }),
  };
  return commun;
}

const ARCS = 7;

export class Pelote {
  /** parent : la scène, ou la main du joueur. calque : 1 pour ce que la main tient. */
  constructor(parent, calque = 0) {
    const c = preparer();
    this.groupe = new Group();
    this.boule = new Mesh(c.boule, c.matiere);
    this.lueur = new Mesh(c.plan, c.lueur);
    this.lueur.scale.setScalar(4.6);
    this.arcs = new InstancedMesh(c.eclair, c.arc, ARCS);
    this.arcs.instanceMatrix.setUsage(DynamicDrawUsage);
    this.arcs.frustumCulled = false;
    this.groupe.add(this.lueur, this.boule, this.arcs);
    this.groupe.traverse((o) => o.layers.set(calque));
    this.groupe.visible = false;
    parent.add(this.groupe);
    this.temps = 0;
    this.tic = 0;
  }

  get visible() {
    return this.groupe.visible;
  }

  set visible(oui) {
    this.groupe.visible = oui;
  }

  /** rayon : en mètres. vif : de 0 à 1, combien elle crépite. tourne : tours de pelote par seconde. */
  avancer(dt, camera, { rayon, vif = 0.5, tourne = 0.4 }) {
    this.temps += dt;
    this.groupe.scale.setScalar(rayon);
    this.boule.rotation.x += dt * tourne * 6.3;
    this.boule.rotation.y += dt * tourne * 2.9;
    // La lueur regarde toujours l'œil, quel que soit le parent.
    this.groupe.getWorldQuaternion(q).invert();
    this.lueur.quaternion.copy(q).multiply(camera.getWorldQuaternion(oeil));
    this.tic -= dt;
    if (this.tic > 0) return;
    this.tic = 0.045;
    // Les éclairs sautent d'une place à l'autre, sans jamais glisser.
    for (let i = 0; i < ARCS; i += 1) {
      const long = Math.random() < vif ? 0.35 + Math.random() * 0.75 * vif : 0;
      p.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      this.arcs.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(e.set(0, 1, 0), p), e.set(0.7, long, 0.7)));
    }
    this.arcs.instanceMatrix.needsUpdate = true;
  }
}

/** Un fil de lumière entre deux points : un ruban toujours tourné vers nous. Sert à la pelote et à la pêche. */
export class Fil {
  constructor(scene, { points = 26, teinte = ZAP.creme } = {}) {
    this.n = points;
    const g = new BufferGeometry();
    this.positions = new BufferAttribute(new Float32Array(points * 6), 3).setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.positions);
    g.setIndex(Array.from({ length: points - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat());
    this.maille = new Mesh(g, new MeshBasicMaterial({ color: teinte, toneMapped: false, fog: false, side: DoubleSide }));
    Object.assign(this.maille, { frustumCulled: false, visible: false });
    scene.add(this.maille);
    this.suite = Array.from({ length: points }, () => new Vector3());
  }

  get visible() {
    return this.maille.visible;
  }

  set visible(oui) {
    this.maille.visible = oui;
  }

  /** lire(t, sortie) : point du fil, t de 0 à 1. large : en mètres, jamais plus fin qu'un trait à l'écran. */
  tracer(lire, camera, large = 0.02) {
    const { suite, n, positions: { array } } = this;
    for (let i = 0; i < n; i += 1) lire(i / (n - 1), suite[i]);
    for (let i = 0; i < n; i += 1) {
      e.copy(suite[Math.min(n - 1, i + 1)]).sub(suite[Math.max(0, i - 1)]);
      p.copy(suite[i]).sub(camera.position);
      const l = Math.max(large, p.length() * 0.0016) / 2;
      e.cross(p).normalize().multiplyScalar(l);
      array.set([suite[i].x - e.x, suite[i].y - e.y, suite[i].z - e.z, suite[i].x + e.x, suite[i].y + e.y, suite[i].z + e.z], i * 6);
    }
    this.positions.needsUpdate = true;
    this.visible = true;
  }
}
