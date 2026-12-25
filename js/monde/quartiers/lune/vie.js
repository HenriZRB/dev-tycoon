import { InstancedMesh, Matrix4, Quaternion, Vector3 } from '../../../lib/three.js';
import { fusionner } from '../../fusion.js';
import { atelier, finir } from '../../objets.js';
import { HANGARS } from '../../plan.js';
import { Arrivages } from '../arrivages.js';
import { creerCielNoir } from '../espace/ciel-noir.js';
import { creerTerre } from '../espace/terre.js';
import { DOME, SAS } from './dome.js';
import { PHRASES, Rover } from './rover.js';

/** Ce qui bouge sur la Lune : la Terre dans le ciel, le rover, et les deux portes du sas. */

/** D'où vient le soleil : de la droite, bas sur l'horizon. */
export const SOLEIL = new Vector3(0.84, 0.36, 0.4).normalize();
/** Où est la Terre : au fond, au-dessus des montagnes. */
const TERRE = new Vector3(-0.09, 0.53, -0.84).normalize();
const LOIN = 360;
const tourne = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI);
const droit = new Quaternion();
const un = new Vector3(1, 1, 1);
const p = new Vector3();
const m = new Matrix4();
const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

/** Un battant de porte, le même des deux côtés. */
function battant() {
  const c = atelier();
  const o = (teinte) => ({ teinte, solide: false });
  const [l, h] = [SAS.l + 0.02, SAS.h];
  c.boite('peint', l / 2, 0, 0, l, h, 0.14, o('#eceeee'));
  c.boite('peint', l / 2, 1.35, 0, l - 0.5, 1.1, 0.17, o('#d3d7d9'));
  for (const s of [-1, 1]) {
    c.boite('mat', l / 2, 1.55, s * 0.088, l - 1.0, 0.7, 0.006, o('#141b24'));
    for (let i = 0; i < 6; i += 1) c.boite('mat', 0.2 + i * 0.4, 0.28, s * 0.073, 0.2, 0.26, 0.006, o(i % 2 ? '#23272c' : '#e8702c'));
  }
  c.boite('mat', 0.03, 0, 0, 0.06, h, 0.15, o('#23272c'));
  return fusionner(finir(c)).children;
}

export class VieLune {
  constructor({ groupe, partie, collisions, ciel, surParole }) {
    const { tNuages } = ciel.uniformes;
    const h = HANGARS.baseLunaire;
    this.centre = { x: h.cx, z: h.zf - DOME.v };
    Object.assign(this, { partie, surParole });
    this.dome = creerCielNoir({ soleil: SOLEIL, nuages: tNuages });
    const { groupe: terre, boule } = creerTerre({ soleil: SOLEIL, rayon: LOIN * 0.165, nuages: tNuages });
    Object.assign(this, { terre, boule });
    // L'Afrique et l'Europe face à nous, un peu penchées
    terre.rotation.set(0.35, 0, -0.32);
    this.rover = new Rover({ parent: groupe, collisions, centre: this.centre });
    this.arrivages = new Arrivages({ partie, quartier: 'lune', porteur: this.rover, surArrivee: () => { if (this.pres) surParole(this.rover.visage, auHasard(PHRASES), 3.6); } });
    this.portes = battant().map((o) => {
      const mesh = new InstancedMesh(o.geometry, o.material, 4);
      mesh.frustumCulled = false;
      return mesh;
    });
    /** Ouverture de chaque porte, celle du dehors puis celle du dedans. z : où elle est, depuis le milieu du dôme. */
    this.sas = [SAS.v0 + 0.1, SAS.v1 - 0.12].map((v) => ({ z: DOME.v - v, k: 0 }));
    groupe.add(this.dome, terre, ...this.portes);
    this.#battre();
    const { x, z } = this.centre;
    collisions.ajouter([{ x0: x - SAS.l - 0.2, x1: x + SAS.l + 0.2, y0: 0, y1: SAS.h, z0: z + this.sas[1].z - 0.12, z1: z + this.sas[1].z + 0.12, dit: 'Dehors, il n’y a pas d’air. Même pas un peu.' }]);
    this.bip = 0;
  }

  #battre() {
    this.sas.forEach(({ z, k }, i) => {
      const e = k * k * (3 - 2 * k) * (SAS.l - 0.12);
      for (const [j, s] of [1, -1].entries()) {
        m.compose(p.set(this.centre.x + s * e, 0, this.centre.z + z), s > 0 ? droit : tourne, un);
        for (const mesh of this.portes) mesh.setMatrixAt(i * 2 + j, m);
      }
    });
    for (const mesh of this.portes) mesh.instanceMatrix.needsUpdate = true;
  }

  avancer(dt, { joueur, camera, sons }) {
    this.arrivages.avancer(dt, joueur);
    this.rover.regarder(dt, joueur.position);
    this.pres = this.rover.distance(joueur.position.x - this.centre.x, joueur.position.z - this.centre.z) < 12;
    // Chaque porte s'ouvre devant le rover ; celle du dedans, aussi devant un robot.
    const { robots } = this.partie;
    let bouge = false;
    for (const [i, porte] of this.sas.entries()) {
      const robot = i === 1 && robots.liste.some((r) => {
        const v = robots.vie(r.id);
        return v.lieu === 'baseLunaire' && !v.absent && Math.hypot(v.x - this.centre.x, v.z - this.centre.z - porte.z) < 2.7;
      });
      const vise = robot || this.rover.distance(0, porte.z) < 4.2 ? 1 : 0;
      if (porte.k === vise) continue;
      if (porte.k === (vise ? 0 : 1) && i === 1) sons.jouer('porte', 0.4);
      porte.k = Math.min(1, Math.max(0, porte.k + Math.sign(vise - porte.k) * dt * 1.7));
      bouge = true;
    }
    if (bouge) this.#battre();
    this.dome.position.copy(camera.position);
    this.terre.position.copy(camera.position).addScaledVector(TERRE, LOIN);
    this.boule.rotation.y += dt * 0.012;
  }

  /** On s'en va : la livraison en cours finira sans nous. */
  quitter() {
    this.arrivages.course = null;
    this.rover.partir();
  }
}
