import { Box3, Frustum, Matrix4, Vector3 } from '../lib/three.js';
import { APPART, COMMERCES, HANGARS, PORTE, RUE } from './plan.js';
import { VIADUC } from './ville/carte.js';
import { ETALS } from './ville/marche/plan.js';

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

/** Devantures des commerces : on voit dedans depuis la rue, et la rue de dedans. */
const DEVANTURES = Object.entries(COMMERCES).map(([id, k]) => [id, k, boite(k.large[0], 0, k.facade - 0.3, k.large[1], k.h, k.facade + 0.3)]);
/** Le viaduc, la rue derrière lui et les immeubles qu'il traverse. */
const BOUT_DE_RUE = boite(VIADUC.x0 - 2, 0, -VIADUC.long, VIADUC.x1 + 27, 24, VIADUC.long);
/** De plus loin, les vitrines ne montrent plus rien ; les petites choses qu'on y vend, encore avant. */
const PORTEE_VITRINE = 42;
const PORTEE_DETAILS = 21;

/** Étals du marché. « fond » : leur coin le mieux placé pour être vu de la rue, par son débouché sur la place. */
const ETALAGES = Object.entries(ETALS).map(([id, { x, z, boite: b }]) => ({ id, x, z, volume: boite(b.x0, 0, b.z0, b.x1, 3.1, b.z1), fond: { x: b.x0, z: z > 0 ? b.z0 : b.z1 } }));
const DEBOUCHE = 7.6;
const parLaRue = (x, z, fond) => x < RUE.x0 || Math.abs(z + ((fond.z - z) * (x - RUE.x0)) / (x - fond.x)) < DEBOUCHE;

export class Visibilite {
  constructor(zones, decorAppart) {
    this.zones = zones;
    this.decorAppart = decorAppart;
    this.champ = new Frustum();
    this.matrice = new Matrix4();
    this.etat = new Map();
    this.details = Object.fromEntries(DEVANTURES.map(([id]) => [id, (zones[id] ?? []).filter((m) => m.name.endsWith('/gourmand'))]));
  }

  #montrer(nom, oui) {
    if (this.etat.get(nom) === oui) return;
    this.etat.set(nom, oui);
    for (const m of this.zones[nom] ?? []) m.visible = oui;
  }

  /** Ce commerce est-il visible en ce moment ? */
  montre(id) {
    return this.etat.get(id) === true;
  }

  /** ici : 'appart', 'rue', un commerce ou un hangar. porteOuverte : celle de l'appartement. */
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
    } else if (COMMERCES[ici]) {
      dehors = voit(DEVANTURES.find(([id]) => id === ici)[2]);
      appart = dehors && voit(FENETRE);
    } else {
      dehors = OUVERTURES[ici].some(voit);
    }
    for (const nom of ['centre', 'ouest', 'est', 'place']) this.#montrer(nom, dehors);
    this.#montrer('viaduc', dehors && voit(BOUT_DE_RUE));
    // La cour, derrière l'immeuble, se voit du palier, de la rue juste devant et du hangar d'en face.
    const { x } = camera.position;
    this.#montrer('cour', dehors && (ici === 'rue' ? x > -8 && x < 26 : ici === 'moyenHangar' || (ici === 'appart' && porteOuverte && voit(ENTREE))));
    for (const [id, k, vitres] of DEVANTURES) {
      const { x: px, z: pz } = camera.position;
      const devant = (pz - k.facade) * k.vers > -0.3;
      const distance = Math.hypot(px - Math.max(k.large[0], Math.min(k.large[1], px)), pz - k.facade);
      const vu = id === ici || (dehors && devant && distance < PORTEE_VITRINE && voit(vitres));
      this.#montrer(id, vu);
      for (const m of this.details[id]) m.visible = vu && (id === ici || distance < PORTEE_DETAILS);
    }
    this.#etaler(camera.position, dehors, voit);
    this.#montrer('appart', appart);
    this.decorAppart.visible = appart;
    this.dehors = dehors;
  }

  /** Le marché : les étals dès qu'on en voit un, la marchandise de chacun seulement de près. */
  #etaler({ x, z }, dehors, voit) {
    let vu = false;
    for (const e of ETALAGES) {
      const visible = dehors && voit(e.volume) && parLaRue(x, z, e.fond);
      vu ||= visible;
      this.#montrer(e.id, visible && Math.hypot(x - e.x, z - e.z) < PORTEE_DETAILS);
    }
    this.#montrer('marche', vu);
  }

  /** L'intérieur d'un hangar se voit-il d'ici ? */
  hangar(id, ici, distance) {
    if (id === ici) return true;
    return this.dehors && distance < 52 && OUVERTURES[id].some((b) => this.champ.intersectsBox(b));
  }
}
