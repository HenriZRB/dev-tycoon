import { Box3, Frustum, Matrix4, Vector3 } from '../lib/three.js';
import { APPART, HANGARS, PORTE } from './plan.js';

/**
 * Depuis un lieu fermé, on ne voit dehors que par ses ouvertures (et l'inverse).
 * Ce qui ne peut pas se voir n'est pas dessiné : c'est ce qui garde le jeu fluide sur téléphone.
 */

const boite = (x0, y0, z0, x1, y1, z1) => new Box3(new Vector3(Math.min(x0, x1), y0, Math.min(z0, z1)), new Vector3(Math.max(x0, x1), y1, Math.max(z0, z1)));

const FENETRE = boite(-2.6, APPART.y + 0.7, -7.3, 1.9, APPART.y + 2.4, -6.95);
const ENTREE = boite(PORTE.x - 0.05, APPART.y, PORTE.de, PORTE.x + 0.25, APPART.y + PORTE.haut, PORTE.a);

/** Ouvertures de chaque hangar : le portail, et les baies vitrées de la façade du moyen. */
const OUVERTURES = Object.fromEntries(Object.entries(HANGARS).map(([id, h]) => {
  const zi = h.zf - h.vers * 0.5;
  const zo = h.zf + h.vers * 0.6;
  const liste = [boite(h.cx - h.porte.l / 2 - 0.5, 0, zi, h.cx + h.porte.l / 2 + 0.5, h.porte.h + 0.2, zo)];
  if (h.style === 'pro') liste.push(boite(h.x0, 3.1, zi, h.x1, 4.2, zo));
  return [id, liste];
}));

export class Visibilite {
  constructor(zones, decorAppart) {
    this.zones = zones;
    this.decorAppart = decorAppart;
    this.champ = new Frustum();
    this.matrice = new Matrix4();
    this.etat = new Map();
  }

  #montrer(nom, oui) {
    if (this.etat.get(nom) === oui) return;
    this.etat.set(nom, oui);
    for (const m of this.zones[nom] ?? []) m.visible = oui;
  }

  /** ici : 'appart', 'rue' ou un hangar. porteOuverte : celle de l'appartement. */
  avancer(camera, ici, porteOuverte) {
    this.champ.setFromProjectionMatrix(this.matrice.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const voit = (b) => this.champ.intersectsBox(b);
    let dehors = true;
    let appart = ici === 'appart';
    if (ici === 'appart') {
      dehors = voit(FENETRE) || (porteOuverte && voit(ENTREE));
    } else if (ici === 'rue') {
      const { x, z } = camera.position;
      appart = (Math.hypot(x, z + 7) < 30 && voit(FENETRE)) || (Math.hypot(x - PORTE.x, z - PORTE.de) < 9 && porteOuverte && voit(ENTREE));
    } else {
      dehors = OUVERTURES[ici].some(voit);
    }
    for (const nom of ['centre', 'ouest', 'est']) this.#montrer(nom, dehors);
    // La cour, derrière l'immeuble, se voit du palier, de la rue juste devant et du hangar d'en face.
    const { x } = camera.position;
    this.#montrer('cour', dehors && (ici === 'rue' ? x > -8 && x < 26 : ici === 'moyenHangar' || (ici === 'appart' && porteOuverte && voit(ENTREE))));
    this.#montrer('appart', appart);
    this.decorAppart.visible = appart;
    this.dehors = dehors;
  }

  /** L'intérieur d'un hangar se voit-il d'ici ? */
  hangar(id, ici, distance) {
    if (id === ici) return true;
    return this.dehors && distance < 52 && OUVERTURES[id].some((b) => this.champ.intersectsBox(b));
  }
}
