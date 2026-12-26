import { BufferAttribute, Color, Euler, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, mergeGeometries, MeshStandardMaterial, Quaternion, Vector3 } from '../../lib/three.js';
import { boule, membre, surface } from '../surfaces.js';
import { PLACE } from './carte.js';

/**
 * Les pigeons de la place : ils marchent, picorent, et s'envolent tous ensemble quand on approche trop vite.
 * Avec du pain en main et un peu de calme, ils viennent d'eux-mêmes.
 */

const NOMBRE = 15;
const BANDE = 5;
const PEUR = 2.7;
const APPRIVOISE = 0.75;
const PORTEE = 55;

/** Une partie de l'oiseau : 0 le corps, 1 la tête, 2 et 3 les ailes. « ouverte » : la même aile déployée. */
function morceau(g, partie, teinte, ouverte = null) {
  const n = g.attributes.position.count;
  const c = new Color(teinte);
  const couleurs = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) couleurs.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new BufferAttribute(couleurs, 3));
  g.setAttribute('aPartie', new BufferAttribute(new Float32Array(n).fill(partie), 1));
  g.setAttribute('aOuverte', new BufferAttribute((ouverte ?? g).attributes.position.array.slice(), 3));
  return g;
}

/** Aile de côté s : pliée contre le corps, ou ouverte à plat. */
function aile(s, ouverte) {
  return surface((u, v, q) => {
    const bord = Math.sin(Math.PI * Math.min(1, v * 0.62 + 0.38));
    const corde = 0.105 * bord ** 0.55;
    const e = (u - 0.5) * 2;
    if (ouverte) return q.set(s * (0.035 + v * 0.27), 0.165 + Math.sin(v * 2.4) * 0.012, 0.045 - v * v * 0.09 + e * corde * 0.62 - 0.02);
    return q.set(s * (0.047 + 0.012 * Math.cos(e * 1.4) - v * 0.018), 0.155 + e * 0.038 * bord - v * 0.012, 0.06 - v * 0.2);
  }, 4, 6, { ferme: false, envers: s > 0 });
}

function oiseau() {
  const morceaux = [
    morceau(surface((u, v, q) => {
      const a = u * Math.PI * 2;
      const r = Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.03)) ** 0.62;
      const z = -0.125 + v * 0.23;
      return q.set(Math.sin(a) * 0.052 * r, 0.128 + (v - 0.4) * 0.06 + Math.cos(a) * 0.056 * r, z);
    }, 12, 9), 0, '#8b95a3'),
    // Queue
    morceau(surface((u, v, q) => q.set((u - 0.5) * (0.045 + v * 0.045), 0.118 - v * 0.02 + 0.006 * Math.cos((u - 0.5) * 3), -0.105 - v * 0.105), 4, 2, { ferme: false }), 0, '#5b636f'),
    morceau(surface((u, v, q) => q.set((u - 0.5) * (0.045 + v * 0.045), 0.112 - v * 0.02, -0.105 - v * 0.105), 4, 2, { ferme: false, envers: true }), 0, '#4a515b'),
    // Cou aux reflets verts et violets, tête, bec, yeux
    morceau(membre([0, 0.15, 0.07], [0, 0.2, 0.098], [0.036, 0.024], { cotes: 10, rangs: 2 }), 1, '#4f7a6a'),
    morceau(membre([0, 0.142, 0.075], [0, 0.166, 0.094], [0.036, 0.031], { cotes: 10, rangs: 1 }), 1, '#6f5a86'),
    morceau(boule(0, 0.217, 0.105, 0.0235, 0.024, 0.028, { cotes: 10, rangs: 7 }), 1, '#6d7683'),
    morceau(membre([0, 0.213, 0.128], [0, 0.206, 0.152], [0.0065, 0.0025], { cotes: 6, rangs: 1 }), 1, '#4a4744'),
    morceau(boule(0, 0.219, 0.131, 0.0065, 0.0045, 0.006, { cotes: 6, rangs: 4 }), 1, '#eceae4'),
  ];
  for (const s of [-1, 1]) {
    morceaux.push(morceau(boule(s * 0.0205, 0.2215, 0.112, 0.004, 0.0052, 0.0052, { cotes: 6, rangs: 4 }), 1, '#e07b2a'));
    morceaux.push(morceau(membre([s * 0.02, 0.09, 0.0], [s * 0.022, 0.012, 0.012], [0.006, 0.0042], { cotes: 5, rangs: 1 }), 0, '#c2554a'));
    for (const d of [-0.4, 0.4]) morceaux.push(morceau(membre([s * 0.022, 0.005, 0.006], [s * 0.022 + Math.sin(d) * 0.026, 0.004, 0.006 + Math.cos(d) * 0.03], [0.0036, 0.0022], { cotes: 4, rangs: 1 }), 0, '#c2554a'));
    morceaux.push(morceau(aile(s, false), s > 0 ? 3 : 2, '#a3abb7', aile(s, true)));
    // Deux barres sombres sur l'aile
    for (const [v0, v1] of [[0.55, 0.62], [0.72, 0.8]]) {
      const barre = (ouverte) => surface((u, v, q) => {
        const k = v0 + (v1 - v0) * v;
        const bord = Math.sin(Math.PI * Math.min(1, k * 0.62 + 0.38));
        const e = (u - 0.5) * 2 * 0.9;
        if (ouverte) return q.set(s * (0.035 + k * 0.27), 0.1675 + Math.sin(k * 2.4) * 0.012, 0.045 - k * k * 0.09 + e * 0.105 * bord ** 0.55 * 0.62 - 0.02);
        return q.set(s * (0.0488 + 0.012 * Math.cos(e * 1.4) - k * 0.018), 0.155 + e * 0.038 * bord - k * 0.012, 0.06 - k * 0.2);
      }, 4, 1, { ferme: false, envers: s > 0 });
      morceaux.push(morceau(barre(false), s > 0 ? 3 : 2, '#3b414a', barre(true)));
    }
  }
  return mergeGeometries(morceaux);
}

const DECLARER = /* glsl */`
attribute float aPartie; attribute vec3 aOuverte; attribute vec4 aEtat;`;
/** aEtat : ailes ouvertes de 0 à 1, angle du battement, tête baissée de 0 à 1, tête en avant. */
const BOUGER = /* glsl */`
if ( aPartie > 1.5 ) {
  float cote = aPartie > 2.5 ? 1.0 : -1.0;
  transformed = mix( transformed, aOuverte, aEtat.x );
  float a = aEtat.y * aEtat.x * smoothstep( 0.02, 0.3, abs( transformed.x ) + 0.06 );
  vec2 p = vec2( abs( transformed.x ) - 0.035, transformed.y - 0.165 );
  transformed.xy = vec2( cote * ( 0.035 + p.x * cos( a ) - p.y * sin( a ) ), 0.165 + p.x * sin( a ) + p.y * cos( a ) );
} else if ( aPartie > 0.5 ) {
  float a = aEtat.z * 1.75;
  vec2 p = transformed.yz - vec2( 0.148, 0.074 );
  transformed.yz = vec2( 0.148, 0.074 ) + vec2( p.x * cos( a ) - p.y * sin( a ), p.x * sin( a ) + p.y * cos( a ) );
  transformed.z += aEtat.w * 0.02 * ( 1.0 - aEtat.z );
}`;

/** Où une bande se pose. libre : hauteur du sol, et de quoi marcher ou non. */
const ESCALES = [
  { x: PLACE.x - 3.4, z: 1.4, y: 0, large: 1.1 },
  { x: PLACE.x + 3.1, z: -1.7, y: 0, large: 1.1 },
  { x: PLACE.x + 0.6, z: 3.5, y: 0, large: 1.0 },
  { x: -53.6, z: -9.6, y: 0, large: 1.7 },
  { x: -82.4, z: 6.4, y: 0, large: 1.3 },
  { x: -66.5, z: -16.2, y: 0, large: 1.5 },
  { x: -66, z: 16.4, y: 0, large: 1.5 },
  // La corniche de la mairie et la margelle de la fontaine : ils y restent posés.
  { x: -84.35, z: 0, y: 9.72, large: 4.5, ligne: true },
];

const [m, q, e, p, un] = [new Matrix4(), new Quaternion(), new Euler(), new Vector3(), new Vector3(1, 1, 1)];
const ROBES = ['#ffffff', '#e6e9ee', '#cfd4dc', '#f6efe6', '#b7bcc6', '#d9c9b8'];
const versCap = (o, cap, pas) => o.cap + (MathUtils.euclideanModulo(cap - o.cap + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, pas);

export class Pigeons {
  /** surEnvol(point, nombre) : une bande décolle. */
  constructor(scene, collisions, { surEnvol } = {}) {
    Object.assign(this, { collisions, surEnvol });
    const matiere = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
    matiere.onBeforeCompile = (programme) => {
      programme.vertexShader = programme.vertexShader.replace('#include <common>', `#include <common>${DECLARER}`).replace('#include <begin_vertex>', `#include <begin_vertex>${BOUGER}`);
    };
    const g = oiseau();
    this.etats = new InstancedBufferAttribute(new Float32Array(NOMBRE * 4), 4);
    g.setAttribute('aEtat', this.etats);
    this.maillage = new InstancedMesh(g, matiere, NOMBRE);
    this.maillage.frustumCulled = false;
    this.maillage.receiveShadow = true;
    scene.add(this.maillage);
    this.bandes = Array.from({ length: NOMBRE / BANDE }, (_, i) => ({ escale: ESCALES[[0, 3, 5][i]], repos: 0 }));
    this.liste = Array.from({ length: NOMBRE }, (_, i) => {
      const o = { bande: this.bandes[Math.floor(i / BANDE)], x: 0, y: 0, z: 0, cap: i * 1.9, vol: null, etat: 'marche', reste: 0, cible: null, tete: 0, avance: 0, aile: 0, battement: 0, pas: i, graine: (i * 0.618) % 1 };
      const place = this.#poste(o);
      Object.assign(o, place);
      this.maillage.setColorAt(i, new Color(ROBES[i % ROBES.length]));
      return o;
    });
  }

  /** Un point libre autour de l'escale de sa bande. */
  #poste({ bande: { escale } }) {
    for (let i = 0; i < 12; i += 1) {
      const [a, r] = [Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * escale.large];
      const [x, z] = escale.ligne ? [escale.x, escale.z + (Math.random() * 2 - 1) * escale.large] : [escale.x + Math.cos(a) * r, escale.z + Math.sin(a) * r];
      if (escale.ligne || !this.#heurte(x, z)) return { x, y: escale.y, z };
    }
    return { x: escale.x, y: escale.y, z: escale.z };
  }

  #heurte(x, z) {
    for (const b of this.collisions.autour(x - 0.12, x + 0.12, z - 0.12, z + 0.12)) if (b.x1 > x - 0.12 && b.x0 < x + 0.12 && b.z1 > z - 0.12 && b.z0 < z + 0.12 && b.y1 > 0.06 && b.y0 < 0.3) return true;
    return false;
  }

  /** Toute la bande part vers une autre escale, loin de ce qui l'a dérangée. */
  #envoler(bande, danger) {
    const prises = this.bandes.map((b) => b.escale);
    const choix = ESCALES.filter((s) => !prises.includes(s) && Math.hypot(s.x - danger.x, s.z - danger.z) > 9);
    bande.escale = choix[Math.floor(Math.random() * choix.length)] ?? bande.escale;
    bande.repos = 2;
    let i = 0;
    for (const o of this.liste) {
      if (o.bande !== bande || o.vol) continue;
      const vers = this.#poste(o);
      const long = Math.hypot(vers.x - o.x, vers.z - o.z);
      o.vol = { de: { x: o.x, y: o.y, z: o.z }, vers, t: -i * 0.07 - Math.random() * 0.12, duree: 0.8 + long / 7.5, haut: 1.6 + long * 0.16 + Math.random() * 1.4 };
      i += 1;
    }
    if (i) this.surEnvol?.(danger, i);
  }

  #voler(o, dt) {
    const v = o.vol;
    v.t += dt / v.duree;
    if (v.t < 0) return;
    if (v.t >= 1) {
      Object.assign(o, v.vers, { vol: null, etat: 'picore', reste: 0.6 + Math.random() * 1.5 });
      return;
    }
    const k = v.t;
    const doux = k * k * (3 - 2 * k);
    const [px, pz] = [o.x, o.z];
    o.x = MathUtils.lerp(v.de.x, v.vers.x, doux);
    o.z = MathUtils.lerp(v.de.z, v.vers.z, doux);
    o.y = MathUtils.lerp(v.de.y, v.vers.y, doux) + Math.sin(Math.PI * k ** 0.8) * v.haut;
    if (Math.hypot(o.x - px, o.z - pz) > 1e-4) o.cap = versCap(o, Math.atan2(o.x - px, o.z - pz), dt * 9);
    o.battement += dt * (k < 0.7 ? 46 : 60);
  }

  #marcher(o, dt, calme, joueur) {
    o.reste -= dt;
    if (o.reste <= 0) {
      const pic = Math.random() < (o.bande.escale.ligne ? 0.15 : 0.55);
      o.etat = pic ? 'picore' : o.bande.escale.ligne ? 'attend' : 'marche';
      o.reste = pic ? 0.8 + Math.random() * 1.6 : 1 + Math.random() * 2.6;
      if (calme) {
        // Du pain : on s'approche, en rond autour de celui qui le tient.
        const a = o.graine * 7 + o.pas * 0.3;
        o.cible = { x: joueur.x + Math.cos(a) * (0.95 + o.graine * 0.7), z: joueur.z + Math.sin(a) * (0.95 + o.graine * 0.7) };
      } else if (o.etat === 'marche') o.cible = this.#poste(o);
    }
    if (o.etat !== 'marche' || !o.cible) return;
    const [dx, dz] = [o.cible.x - o.x, o.cible.z - o.z];
    const d = Math.hypot(dx, dz);
    if (d < 0.08) {
      o.reste = 0;
      return;
    }
    o.cap = versCap(o, Math.atan2(dx, dz), dt * 7);
    const allure = calme ? 0.62 : 0.34;
    const [x, z] = [o.x + Math.sin(o.cap) * allure * dt, o.z + Math.cos(o.cap) * allure * dt];
    if (this.#heurte(x, z)) {
      o.reste = 0;
      return;
    }
    Object.assign(o, { x, z });
    o.pas += allure * dt * 15;
  }

  /** Un grand bruit, là : les bandes du coin décollent. */
  effrayer(point, rayon = 26) {
    for (const bande of this.bandes) if (Math.hypot(bande.escale.x - point.x, bande.escale.z - point.z) < rayon && this.maillage.visible) this.#envoler(bande, point);
  }

  /** pain : le joueur tient de quoi manger. */
  avancer(dt, joueur, visible, pain) {
    const { position, vitesse } = joueur;
    const loin = Math.hypot(position.x - PLACE.x, position.z - PLACE.z);
    this.maillage.visible = visible && loin < PORTEE;
    if (!this.maillage.visible) return;
    const allure = Math.hypot(vitesse.x, vitesse.z);
    const calme = pain && allure < 1.2;
    for (const b of this.bandes) b.repos = Math.max(0, b.repos - dt);
    for (const [i, o] of this.liste.entries()) {
      if (o.vol) this.#voler(o, dt);
      else {
        const d = Math.hypot(position.x - o.x, position.z - o.z);
        const attire = calme && d < 9 && o.y < 1;
        if (o.y < 1 && position.y < 2 && o.bande.repos <= 0 && d < (attire ? APPRIVOISE : PEUR * (0.55 + 0.45 * Math.min(1, allure / 3)))) this.#envoler(o.bande, position);
        else this.#marcher(o, dt, attire, position);
      }
      const vole = o.vol && o.vol.t > 0 ? 1 : 0;
      o.aile += (vole - o.aile) * Math.min(1, dt * 14);
      o.tete += ((o.etat === 'picore' && !vole ? 0.5 + 0.5 * Math.sin(o.reste * 13) : 0) - o.tete) * Math.min(1, dt * 16);
      const penche = o.vol && o.vol.t > 0 ? -0.55 * (1 - Math.min(1, o.vol.t * 1.6)) + 0.4 * Math.max(0, o.vol.t - 0.8) * -5 : o.tete * 0.32;
      this.maillage.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(penche, o.cap, 0, 'YXZ')), un));
      this.etats.array.set([o.aile, Math.sin(o.battement) * 0.95 + 0.15, o.tete, Math.sin(o.pas)], i * 4);
    }
    this.maillage.instanceMatrix.needsUpdate = true;
    this.etats.needsUpdate = true;
  }
}
