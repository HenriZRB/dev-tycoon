import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, NormalBlending, Points, PointsMaterial } from '../lib/three.js';

/** Trois réserves de particules : étincelles lumineuses, bouts de carton et miettes. */
const MAX = 160;

function reserve(scene, taille, melange) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(MAX * 3).fill(-999), 3).setUsage(DynamicDrawUsage));
  g.setAttribute('color', new BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage));
  const m = new PointsMaterial({ size: taille, vertexColors: true, transparent: true, depthWrite: false, blending: melange, sizeAttenuation: true });
  const points = new Points(g, m);
  points.frustumCulled = false;
  scene.add(points);
  return { g, vies: [], suivant: 0 };
}

export class Particules {
  constructor(scene) {
    this.lumiere = reserve(scene, 0.018, AdditiveBlending);
    this.carton = reserve(scene, 0.035, NormalBlending);
    this.miette = reserve(scene, 0.0032, NormalBlending);
  }

  #emettre(r, point, { vitesse, monte, vie, couleurs, chute }) {
    const i = r.suivant;
    r.suivant = (i + 1) % MAX;
    const a = Math.random() * Math.PI * 2;
    const v = vitesse * (0.4 + Math.random() * 0.8);
    r.vies[i] = {
      x: point.x, y: point.y, z: point.z, vx: Math.cos(a) * v, vy: monte * (0.4 + Math.random()), vz: Math.sin(a) * v,
      t: 0, vie: vie * (0.6 + Math.random() * 0.6), chute, couleur: new Color(couleurs[Math.floor(Math.random() * couleurs.length)]),
    };
  }

  etincelles(point, nombre = 14) {
    for (let i = 0; i < nombre; i += 1) this.#emettre(this.lumiere, point, { vitesse: 0.7, monte: 0.9, vie: 0.5, couleurs: ['#ffffff', '#f4f7ff', '#e6ecf5'], chute: 2.6 });
  }

  cartons(point) {
    for (let i = 0; i < 26; i += 1) this.#emettre(this.carton, point, { vitesse: 1.3, monte: 1.7, vie: 0.8, couleurs: ['#c99a66', '#dfb483', '#a87a4c'], chute: 6 });
  }

  miettes(point) {
    for (let i = 0; i < 16; i += 1) this.#emettre(this.miette, point, { vitesse: 0.16, monte: 0.12, vie: 0.6, couleurs: ['#e9c07a', '#c98a45', '#f7e3b8'], chute: 3 });
  }

  /** Un peu de poussière qui retombe doucement. */
  poussiere(point) {
    for (let i = 0; i < 5; i += 1) this.#emettre(this.miette, point, { vitesse: 0.22, monte: 0.2, vie: 1.1, couleurs: ['#d9d3c6', '#bdb6a8', '#efeadd'], chute: 0.5 });
  }

  avancer(dt) {
    for (const r of [this.lumiere, this.carton, this.miette]) {
      const p = r.g.attributes.position;
      const c = r.g.attributes.color;
      let bouge = false;
      r.vies.forEach((v, i) => {
        if (!v) return;
        bouge = true;
        v.t += dt;
        if (v.t >= v.vie) {
          r.vies[i] = null;
          p.setXYZ(i, 0, -999, 0);
          return;
        }
        v.vy -= v.chute * dt;
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        v.z += v.vz * dt;
        const f = 1 - v.t / v.vie;
        p.setXYZ(i, v.x, v.y, v.z);
        c.setXYZ(i, v.couleur.r * f, v.couleur.g * f, v.couleur.b * f);
      });
      if (bouge) {
        p.needsUpdate = true;
        c.needsUpdate = true;
      }
    }
  }
}
