import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from '../../../lib/three.js';
import { atelier, finir } from '../../objets.js';
import { Arrivages } from '../arrivages.js';
import { CARGO, PORTIQUES, QUAI } from '../plan.js';
import { Chariot, JOSIANE } from './chariot.js';
import { creerGoelands, creerMer } from './mer.js';
import { POUTRE } from './navires.js';
import { PHARE } from './quai.js';

/** Ce qui bouge au port : la mer, les goélands, le chariot du portique, le phare, et Josiane. */

const lisse = (t) => t * t * (3 - 2 * t);
const auHasard = (liste) => liste[Math.floor(Math.random() * liste.length)];

/** Le chariot du portique, sa cabine, et le conteneur qui pend dessous. */
function pont() {
  const [haut, bas] = [atelier(), atelier()];
  const o = (teinte) => ({ teinte, solide: false });
  haut.boite('peint', 0, 0.1, 0, 4.6, 0.7, 3.4, o('#e8e6df'));
  haut.boite('peint', 1.5, -2.1, 1.2, 1.7, 2.2, 1.9, o('#d8562f'));
  haut.boite('mat', 1.5, -1.6, 2.17, 1.5, 1.2, 0.04, o('#16202a'));
  bas.boite('peint', 0, 0, 0, 5.9, 0.36, 2.2, o('#e9b52c'));
  for (const s of [-1, 1]) for (const k of [-1, 1]) bas.boite('peint', s * 2.9, -0.2, k * 1.1, 0.2, 0.3, 0.2, o('#e9b52c'));
  bas.boite('bardage', 0, -2.8, 0, 5.94, 2.5, 2.34, o('#2f6d8f'));
  for (const s of [-1, 1]) for (const k of [-1, 1]) bas.boite('peint', s * 2.95, -2.82, k * 1.14, 0.16, 2.6, 0.16, o('#28597a'));
  const cables = atelier();
  for (const s of [-1, 1]) for (const k of [-1, 1]) cables.boite('mat', s * 1.7, -1, k * 0.8, 0.05, 1, 0.05, o('#2a2e33'));
  const g = new Group();
  const [charge, fils] = [finir(bas), finir(cables)];
  g.add(finir(haut), charge, fils);
  g.traverse((x) => { x.castShadow = x.isMesh === true; });
  return { g, charge, fils };
}

/** Le faisceau du phare : deux pinceaux de lumière opposés. */
function faisceau() {
  const [positions, couleurs, indices] = [[], [], []];
  for (const s of [-1, 1]) for (const [a, b] of [[1, 0], [0, 1]]) {
    const d = positions.length / 3;
    positions.push(0, 0, s * 1.2, a * 7, b * 4.5, s * 95, -a * 7, -b * 4.5, s * 95);
    couleurs.push(0.62, 0.55, 0.4, 0, 0, 0, 0, 0, 0);
    indices.push(d, d + 1, d + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: 2, fog: false }));
}

export class ViePort {
  constructor({ groupe, partie, gens, collisions, ciel, surParole }) {
    const u = ciel.uniformes;
    this.mer = creerMer(u, QUAI.eau, [QUAI.z1, QUAI.x1]);
    this.goelands = creerGoelands(u, [[CARGO.x - 14, 23, CARGO.z + 6, 15], [QUAI.x1 + 6, 17, 34, 19], [372, 27, 20, 17]]);
    this.pont = pont();
    this.pont.g.position.set(PORTIQUES[0], POUTRE.y + 0.4, 30);
    this.phare = faisceau();
    this.phare.position.set(PHARE.x, 18.3, PHARE.z);
    this.dehors = [this.mer, this.goelands, this.pont.g, this.phare];
    groupe.add(...this.dehors);
    this.chariot = new Chariot({ parent: groupe, gens, collisions });
    this.arrivages = new Arrivages({ partie, quartier: 'port', porteur: this.chariot, surArrivee: () => { if (this.pres) surParole(this.chariot.josiane, auHasard(JOSIANE), 3); } });
    this.temps = 0;
    this.prochainCri = 4;
    this.bip = 0;
  }

  avancer(dt, { joueur, camera, dehors, sons, nuit }) {
    this.temps += dt;
    this.sons = sons;
    this.arrivages.avancer(dt, joueur);
    const { x, z } = joueur.position;
    const { groupe, recul } = this.chariot;
    this.pres = groupe.visible && Math.hypot(groupe.position.x - x, groupe.position.z - z) < 11;
    if (this.pres && recul && (this.bip -= dt) <= 0) {
      this.bip = 0.72;
      sons.jouer('recul', 0.5);
    }
    for (const o of this.dehors) o.visible = dehors;
    // Le bruit des vagues et les goélands, plus forts au bord de l'eau
    const bord = Math.max(0, Math.min(QUAI.z1 - z, QUAI.x1 - x));
    sons.mer(dehors ? 0.25 + 0.75 / (1 + (bord / 12) ** 2) : 0.08);
    this.prochainCri -= dt;
    if (this.prochainCri <= 0) {
      this.prochainCri = 5 + Math.random() * 11;
      if (dehors && nuit < 0.5) sons.jouer('goeland', 0.35 + Math.random() * 0.4);
    }
    if (!dehors) return;
    this.mer.position.x = camera.position.x;
    this.mer.position.z = camera.position.z;
    this.phare.visible = nuit > 0.02;
    this.phare.material.opacity = nuit;
    this.phare.rotation.y = this.temps * 0.55;
    this.#lever();
  }

  /** Le portique travaille sans se presser : il prend un conteneur au-dessus du bateau et l'amène au-dessus du quai. */
  #lever() {
    const t = (this.temps % 46) / 46;
    const va = t < 0.5 ? lisse(Math.min(1, t / 0.36)) : 1 - lisse(Math.min(1, (t - 0.5) / 0.36));
    const descend = Math.max(0, Math.sin(Math.max(0, Math.min(1, ((t % 0.5) - 0.36) / 0.14)) * Math.PI));
    const { g, charge, fils } = this.pont;
    g.position.z = 21 + va * 17;
    const long = 5.4 + descend * (va > 0.5 ? 2.4 : 5.2);
    charge.position.set(Math.sin(this.temps * 1.1) * 0.06, -long, Math.sin(this.temps * 0.9) * 0.1);
    fils.scale.y = long;
  }

  /** On s'en va : la livraison en cours finira sans nous. */
  quitter() {
    this.sons?.mer(0);
    this.arrivages.course = null;
    this.chariot.partir();
  }
}

