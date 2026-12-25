import { Group } from '../../../lib/three.js';
import { atelier, finir } from '../atelier.js';
import { Carte } from './carte.js';
import { DEBUTER } from './debuter.js';
import { EAU } from './eau.js';
import { FOLLES } from './folles.js';
import { JEU } from './jeu.js';
import { LARGE, Module } from './module.js';
import { PRESTIGE } from './prestige.js';
import { PRO } from './pro.js';
import { VEDETTES } from './vedettes.js';

/** Toutes les cartes des fabricants, par leur nom de catalogue. Chaque fiche sait se modeler toute seule. */

/** Cartes de joueur : elles vont dans un PC comme sur une palette. */
export const FICHES = { ...DEBUTER, ...JEU, ...VEDETTES, ...PRESTIGE, ...EAU };
/** Modules de data center. */
export const MODULES = { ...PRO, ...FOLLES };

/** leger et exposee : voir carte.js. */
export function faconner(nom, leger = 0, exposee = false) {
  const k = new Carte(nom, FICHES[nom], leger, exposee);
  FICHES[nom].batir(k);
  return k.finir();
}

/** Un module debout, comme sur sa palette. options : voir module.js. */
export function dresser(nom, options) {
  const k = new Module(nom, MODULES[nom], options);
  MODULES[nom].batir(k);
  return k.finir();
}

/** Le même en main ou par terre : on le tient par son milieu, et il nous regarde comme le ferait une carte de joueur. */
export function empoigner(nom) {
  const module = dresser(nom, { nu: true });
  module.rotation.x = Math.PI / 2;
  module.position.z = -MODULES[nom].h / 2;
  const g = new Group();
  g.add(module);
  return g;
}

/** De loin : la silhouette et la lumière, en une centaine de triangles. */
export function deviner(nom) {
  const fiche = MODULES[nom];
  const c = atelier();
  c.grain('plastique', 0, 0.0125, 0, LARGE, 0.025, Math.min(fiche.p, 0.064), fiche.sombre);
  fiche.loin(c);
  return finir(c);
}
