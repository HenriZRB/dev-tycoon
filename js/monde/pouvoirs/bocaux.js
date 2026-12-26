import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from '../../lib/three.js';
import { atelier, finir, libre } from '../pieces/atelier.js';
import { COMMERCES } from '../plan.js';
import { membre, surface } from '../surfaces.js';
import { DEMI, LAITON, TAU } from '../ville/commun.js';
import { Pelote } from './pelote.js';
import { matiereSavon } from './savon.js';

/** Ce qui bouge chez Flottin : un aperçu de chaque pouvoir dans son grand bocal, et l'enseigne qui tire sur sa chaîne. */

const { produits, grand: GRAND, enseigne: ENSEIGNE } = COMMERCES.flottin;
const [m, q, p, k] = [new Matrix4(), new Quaternion(), new Vector3(), new Vector3()];
const e = new Euler();
const CORAIL = '#e8604c';
const CREME = '#fbf3e2';

/** Une grande plume blanche, tige courbée, barbes un peu ébouriffées. */
function plume() {
  const [positions, couleurs, indices] = [[], [], []];
  // Plus claire que le blanc : la boutique est tamisée, et c'est elle qu'on doit voir.
  const [bas, haut, teinte] = [new Color('#9fc4e8').multiplyScalar(1.5), new Color('#ffffff').multiplyScalar(1.7), new Color()];
  const N = 22;
  for (const s of [-1, 1]) for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    // Là où les barbes se séparent, la plume s'ouvre en encoche.
    const encoche = i === (s > 0 ? 9 : 15) ? 0.62 : 1;
    const large = 0.036 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95) ** 0.7) * encoche;
    const [x, y, z] = [0.022 * t * t, 0.03 + t * 0.2, 0.05 * t * t];
    positions.push(x, y, z, x + s * large, y + 0.014 * encoche, z - 0.012);
    teinte.lerpColors(bas, haut, Math.min(1, t * 1.6 + 0.15));
    couleurs.push(teinte.r * 0.86, teinte.g * 0.9, teinte.b * 0.95, teinte.r, teinte.g, teinte.b);
    if (i) {
      const b = positions.length / 3 - 4;
      indices.push(...(s > 0 ? [b, b + 1, b + 2, b + 2, b + 1, b + 3] : [b, b + 2, b + 1, b + 2, b + 3, b + 1]));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const c = atelier();
  c.forme('feuille', g, 0, -0.13, 0, { couleurs: true, uvMonde: false });
  // La tige, claire et fine, suit la même courbe.
  for (let i = 0; i < 8; i += 1) {
    const point = (t) => [0.022 * t * t, -0.1 + t * 0.2, 0.05 * t * t + 0.0008];
    c.forme('peint', membre(i ? point(i / 8) : [0, -0.135, 0], point((i + 1) / 8), [0.0024 * (1 - i / 9), 0.0024 * (1 - (i + 1) / 9)], { cotes: 5, rangs: 1 }), 0, 0, 0, { teinte: '#ffe9c0' });
  }
  return finir(c);
}

/** Une petite tasse à rayure, qui en a trop bu. */
export function tasse() {
  const c = atelier();
  c.tour('peint', 0, 0, 0, [[0, 0], [0.03, 0], [0.045, 0.02], [0.05, 0.075], [0.046, 0.075], [0.041, 0.024], [0, 0.012]], { teinte: CREME, segments: 24 });
  c.tour('peint', 0, 0, 0, [[0.0487, 0.04], [0.0502, 0.056]], { teinte: CORAIL, segments: 24 });
  c.cylindre('laque', 0, 0.062, 0, 0.0455, 0.003, libre({ teinte: '#4a2a18', segments: 22 }));
  c.forme('peint', new TorusGeometry(0.02, 0.0055, 7, 16), 0.062, 0.042, 0, { teinte: CREME });
  return finir(c);
}

/** Une basket qui ne reste pas où on la pose. */
function basket() {
  const c = atelier();
  c.boite('peint', 0, 0, 0.004, 0.05, 0.017, 0.128, libre({ teinte: CREME, arrondi: 0.008 }));
  c.forme('laque', surface((u, v, s) => {
    const a = u * TAU;
    // Du bout du pied à la cheville : la coque monte et se referme autour de l'ouverture.
    const [l, h, z] = [0.022 * Math.sin(Math.PI * Math.min(1, 0.16 + v * 0.8)) ** 0.5, 0.016 + 0.05 * v ** 1.4, 0.06 - v * 0.108];
    return s.set(Math.cos(a) * l, 0.014 + Math.max(0, Math.sin(a)) * h, z + Math.sin(a) * 0.004);
  }, 18, 12), 0, 0, 0, { teinte: CORAIL });
  c.cylindre('tissu', 0, 0.05, -0.034, 0.019, 0.022, libre({ teinte: '#5a2f3a', haut: 0.021, segments: 16 }));
  for (let i = 0; i < 4; i += 1) c.boite('peint', 0, 0.03 + i * 0.0078, 0.03 - i * 0.015, 0.026, 0.004, 0.005, libre({ teinte: CREME, rx: 0.4 }));
  return finir(c);
}

function poisson() {
  const c = atelier();
  c.sphere('laque', 0, 0, 0, 0.03, { teinte: '#ff7f2e', force: 1.6, segments: 14, sx: 0.55, sy: 0.8 });
  c.forme('laque', new ConeGeometry(0.022, 0.036, 8, 1), 0, 0.002, -0.04, { rx: DEMI, sx: 0.28, teinte: '#ffb067', force: 1.6 });
  c.forme('laque', new ConeGeometry(0.012, 0.024, 6, 1), 0, 0.026, -0.006, { rx: -0.6, sx: 0.25, teinte: '#ffb067', force: 1.6 });
  for (const s of [-1, 1]) c.sphere('laque', s * 0.0125, 0.006, 0.016, 0.0045, { teinte: '#1d1720', segments: 8 });
  return finir(c);
}

export function flotteur() {
  const c = atelier();
  const g = new SphereGeometry(0.021, 16, 6, 0, TAU, 0, DEMI);
  c.forme('laque', g, 0, 0, 0, { teinte: '#d8372c' });
  c.forme('laque', g, 0, 0, 0, { rx: Math.PI, teinte: '#fffaf0' });
  c.cylindre('peint', 0, 0.014, 0, 0.0035, 0.045, libre({ teinte: '#fffaf0', segments: 7 }));
  c.sphere('laque', 0, 0.06, 0, 0.0065, { teinte: '#d8372c', segments: 8 });
  return finir(c);
}

/** Une canne en bambou et son moulinet. Elle part de l'origine vers l'avant, un peu à gauche. userData.pointe : d'où part la ligne. */
export function canne() {
  const c = atelier();
  const N = 7;
  const point = (t) => [-0.15 * t, 0.5 * t - 0.12 * t * t, -0.72 * t - 0.1 * t * t];
  for (let i = 0; i < N; i += 1) {
    const [a, b] = [0.0085 - i * 0.00095, 0.0085 - (i + 1) * 0.00095];
    c.forme('laque', membre(point(i / N), point((i + 1) / N), [a, b], { cotes: 7, rangs: 1 }), 0, 0, 0, { teinte: i % 2 ? '#dcb872' : '#c4924a' });
    if (i) c.sphere('laque', ...point(i / N), a * 1.35, { teinte: '#8a5a33', segments: 8 });
  }
  const poignee = point(-0.16);
  c.forme('tissu', membre(poignee, point(0.12), [0.0135, 0.012], { cotes: 9, rangs: 1 }), 0, 0, 0, { teinte: '#5a2f3a' });
  c.cylindre('metal', -0.034, 0.022, -0.075, 0.02, 0.024, libre({ teinte: LAITON, rz: DEMI, segments: 14 }));
  c.sphere('laque', -0.052, 0.05, -0.075, 0.006, { teinte: '#e8604c', segments: 8 });
  const g = finir(c);
  const pointe = new Group();
  pointe.position.set(...point(1));
  g.add(pointe);
  g.userData.pointe = pointe;
  return g;
}

/** Ce qui ne pèse plus rien : une clé, un écrou, une pièce. */
function clef() {
  const c = atelier();
  c.forme('metal', new TorusGeometry(0.017, 0.005, 7, 18), 0, 0.038, 0, { teinte: LAITON, force: 1.8 });
  c.boite('metal', 0, -0.045, 0, 0.008, 0.068, 0.006, libre({ teinte: LAITON, force: 1.8 }));
  for (const y of [-0.045, -0.028]) c.boite('metal', 0.01, y, 0, 0.014, 0.009, 0.005, libre({ teinte: LAITON, force: 1.8 }));
  return finir(c);
}
function ecrou() {
  const c = atelier();
  c.forme('metal', new CylinderGeometry(0.023, 0.023, 0.015, 6), 0, 0, 0, { teinte: '#c4c9ce', force: 1.8 });
  c.cylindre('mat', 0, -0.0085, 0, 0.0105, 0.017, libre({ teinte: '#2b2d31', segments: 12 }));
  return finir(c);
}
function piece() {
  const c = atelier();
  c.cylindre('metal', 0, -0.0025, 0, 0.02, 0.005, libre({ teinte: '#e0e2e4', force: 1.8, segments: 26 }));
  c.cylindre('metal', 0, -0.0032, 0, 0.014, 0.0064, libre({ teinte: LAITON, force: 1.8, segments: 22 }));
  return finir(c);
}

/** L'enseigne : un bocal plein de lumière, au bout d'une chaîne qui monte. */
function bocalEnvole() {
  const c = atelier();
  for (let i = 0; i < 6; i += 1) c.forme('metalSombre', new TorusGeometry(0.026, 0.0065, 5, 12), 0, 0.02 + i * 0.041, 0, { ry: i % 2 ? DEMI : 0, sy: 1.25, teinte: '#2a2228' });
  const y = 0.27;
  c.tour('verreBocal', 0, y, 0, [[0, 0], [0.14, 0], [0.17, 0.03], [0.17, 0.33], [0.135, 0.4], [0.13, 0.43]], { segments: 26, teinte: '#fff4e2' });
  c.tour('lumineux', 0, y + 0.02, 0, [[0, 0], [0.13, 0], [0.15, 0.03], [0.15, 0.24], [0.1, 0.25], [0, 0.25]], { segments: 22, teinte: '#ffb648', force: 1.25 });
  c.cylindre('metal', 0, y + 0.4, 0, 0.142, 0.04, libre({ teinte: '#c27b4e', segments: 24 }));
  c.cylindre('mat', 0, y + 0.42, 0, 0.115, 0.07, libre({ teinte: '#b98a5a', haut: 0.125, segments: 20 }));
  return finir(c);
}

const BULLES = 8;
/** Les endroits où la basket réapparaît : [x, y, z, cap, penche]. */
const CACHES = [[-0.05, 0.02, 0.03, 0.5, 0], [0.045, 0.19, -0.02, 2.4, 0.5], [0.05, 0.02, 0.02, -0.7, 0], [-0.04, 0.2, 0.02, 1.2, 3.1], [0, 0.11, 0.05, -1.6, 1.5]];

export class Bocaux {
  constructor(scene) {
    this.temps = 0;
    this.groupe = new Group();
    this.groupe.visible = false;
    scene.add(this.groupe);
    /** Un repère au fond du bocal de ce pouvoir, et ce qu'on y met. */
    const poser = (id, y, ...objets) => {
      const { x, z, sol } = produits.find((b) => b.pouvoir === id);
      const g = new Group();
      g.position.set(x, sol + 0.02 + y * GRAND, z);
      g.scale.setScalar(GRAND);
      for (const o of objets) g.add(o);
      this.groupe.add(g);
      return g;
    };
    this.pelote = new Pelote(poser('zap', 0.16));
    this.pelote.visible = true;
    this.plume = plume();
    poser('plume', 0.15, this.plume);
    this.tasse = tasse();
    poser('cafe', 0.03, this.tasse);
    this.basket = basket();
    poser('clin', 0, this.basket);
    this.bulles = new InstancedMesh(new SphereGeometry(1, 14, 10), matiereSavon(1.5), BULLES);
    this.bulles.instanceMatrix.setUsage(DynamicDrawUsage);
    this.bulles.frustumCulled = false;
    poser('bulle', 0, this.bulles);
    this.poisson = poisson();
    this.flotteur = flotteur();
    const eau = atelier();
    eau.tour('verreBocal', 0, 0, 0, [[0, 0.002], [0.13, 0.002], [0.146, 0.02], [0.149, 0.06], [0.149, 0.2], [0, 0.2]], { segments: 24, teinte: '#4fb9dc' });
    this.eau = finir(eau);
    // Un peu plus dense que le verre : on doit voir que c'est de l'eau.
    this.eau.traverse((o) => { if (o.isMesh) o.material = new MeshStandardMaterial({ color: '#3f9fc4', transparent: true, opacity: 0.42, roughness: 0.05, depthWrite: false }); });
    poser('peche', 0, this.eau, this.poisson, this.flotteur);
    this.legers = [clef(), ecrou(), piece()];
    poser('zero', 0.22, ...this.legers);
    this.enseigne = bocalEnvole();
    this.enseigne.position.set(ENSEIGNE.x, ENSEIGNE.y + 0.05, ENSEIGNE.z);
    scene.add(this.enseigne);
  }

  /** dedans : voit-on la boutique d'assez près pour ses bocaux ? dehors : voit-on la rue ? */
  avancer(dt, camera, { dedans, dehors }) {
    this.temps += dt;
    const t = this.temps;
    this.enseigne.visible = dehors;
    if (dehors) this.enseigne.rotation.set(0.1 + 0.07 * Math.sin(t * 0.9), 0.4 * Math.sin(t * 0.37), 0.09 * Math.sin(t * 1.17 + 1));
    this.groupe.visible = dedans;
    if (!dedans) return;
    this.pelote.avancer(dt, camera, { rayon: 0.09, vif: 0.55, tourne: 0.18 });
    this.plume.position.set(0.012 * Math.sin(t * 0.8), 0.03 * Math.sin(t * 1.1), 0);
    this.plume.rotation.set(0.25 * Math.sin(t * 0.7), 0.8 * Math.sin(t * 0.53), 0.3 * Math.sin(t * 1.1));
    this.#trembler(t);
    this.#sauter(t);
    this.#petiller(t);
    this.#nager(t);
    this.legers.forEach((o, i) => {
      o.position.set(0.05 * Math.sin(t * 0.31 + i * 2.1), 0.075 * Math.sin(t * 0.43 + i * 1.9), 0.045 * Math.cos(t * 0.37 + i * 2.4));
      o.rotation.set(t * (0.5 + i * 0.2), t * 0.4 + i, i);
    });
  }

  /** La tasse grelotte, et fait un bond quand elle n'y tient plus. */
  #trembler(t) {
    const bond = Math.max(0, Math.sin(((t % 2.6) / 0.38) * Math.PI)) * (t % 2.6 < 0.38 ? 1 : 0);
    this.tasse.position.set(0.0022 * Math.sin(t * 71), 0.05 * bond, 0.0022 * Math.sin(t * 57));
    this.tasse.rotation.set(0.05 * Math.sin(t * 63), 0.7 * Math.floor(t / 2.6) - 0.9 + 0.7 * Math.min(1, (t % 2.6) / 0.38), 0.05 * Math.sin(t * 49));
  }

  /** La basket : là, puis ailleurs. Elle se pince et s'ouvre comme un œil. */
  #sauter(t) {
    const rythme = t / 1.15;
    const [x, y, z, cap, penche] = CACHES[Math.floor(rythme) % CACHES.length];
    const f = (rythme % 1) * 1.15;
    const ouvre = Math.min(1, f / 0.09, (1.15 - f) / 0.07);
    this.basket.position.set(x, y + 0.035 * (1 - ouvre), z);
    this.basket.rotation.set(0, cap, penche);
    this.basket.scale.set(1.3 - 0.05 * ouvre, Math.max(0.02, 1.25 * ouvre), 1.3 - 0.05 * ouvre);
  }

  #petiller(t) {
    for (let i = 0; i < BULLES; i += 1) {
      const v = (t * (0.16 + (i % 3) * 0.05) + i * 0.37) % 1;
      const r = (0.016 + (i % 4) * 0.009) * Math.min(1, v * 6) * (v > 0.96 ? 1 + (v - 0.96) * 9 : 1);
      p.set(0.07 * Math.sin(i * 2.4 + t * 0.6), 0.02 + v * 0.27, 0.07 * Math.cos(i * 2.4 + t * 0.5));
      this.bulles.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(0, t + i, 0.3)), k.setScalar(v > 0.99 ? 0 : r)));
    }
    this.bulles.instanceMatrix.needsUpdate = true;
  }

  #nager(t) {
    const a = t * 0.9;
    this.poisson.position.set(Math.sin(a) * 0.085, 0.09 + 0.03 * Math.sin(t * 0.7), Math.cos(a) * 0.085);
    this.poisson.rotation.set(0, a + DEMI + 0.25 * Math.sin(t * 9), 0);
    this.flotteur.position.set(0.02 * Math.sin(t * 0.5), 0.2 + 0.006 * Math.sin(t * 2.3), 0.01);
    this.flotteur.rotation.set(0.16 * Math.sin(t * 1.7), 0, 0.2 * Math.sin(t * 1.3));
  }
}
