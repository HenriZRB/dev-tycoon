import { Box3, Vector3 } from '../lib/three.js';
import { support } from './machines3d.js';
import { modele } from './objets.js';

/**
 * Où se trouve chaque pièce d'un PC monté, pour la désigner du doigt.
 * Repère du PC : x vers la droite, y vers le haut, z vers la vitre.
 */

const reserve = new Map();

/** Boîtes d'une pièce, autour de son point de montage. */
function boites(type, niveau) {
  const cle = `${type}/${niveau}`;
  if (!reserve.has(cle)) {
    const tout = new Box3().setFromObject(modele(type, niveau, true));
    let liste = [tout];
    if (type === 'ventirad' && tout.max.x - tout.min.x > 0.25) {
      // Refroidissement liquide : le radiateur en haut et la pompe sur le processeur, sans l'air qui les sépare.
      const { min, max } = tout;
      liste = [
        new Box3(new Vector3(min.x, max.y - 0.056, max.z - 0.12), max),
        new Box3(new Vector3(-0.037, -0.037, 0), new Vector3(0.037, 0.037, 0.034)),
      ];
    }
    reserve.set(cle, liste);
  }
  return reserve.get(cle);
}

/** De quel côté du PC on écrit le nom, et à quel endroit de la pièce le trait arrive (0 à 1 dans sa boîte). */
const NOMS = {
  ventirad: { gauche: true, haut: true, x: 0.32, y: 0.62 },
  processeur: { gauche: true, haut: true, x: 0.5, y: 0.5 },
  carteMere: { gauche: true, haut: false, x: 0.12, y: 0.2 },
  alimentation: { gauche: true, haut: false, x: 0.4, y: 0.5 },
  memoire: { gauche: false, haut: true, x: 0.5, y: 0.84 },
  carteGraphique: { gauche: false, haut: false, x: 0.86, y: 0.5 },
  ventilateurs: { gauche: false, haut: true, x: 0.5, y: 0.2 },
  boitier: { gauche: false, haut: true, x: 0.9, y: 0.6 },
};

/** Une pièce à sa place : ses boîtes, et le point que vise son trait. */
export function zone(type, niveau, place = 0) {
  const s = support(type, place);
  const liste = boites(type, niveau).map((b) => b.clone().translate(new Vector3(s.x, s.y, s.z)));
  const [{ min, max }] = liste;
  const nom = NOMS[type];
  return { type, niveau, place, boites: liste, nom, ancre: new Vector3(min.x + (max.x - min.x) * nom.x, min.y + (max.y - min.y) * nom.y, max.z) };
}

/** Toutes les pièces montées. Le boîtier vient en dernier : il est derrière tout le reste. */
export const zonesPC = (m) => [
  ...Object.entries(m.pieces).filter(([type, niveau]) => type !== 'boitier' && niveau !== null).map(([type, niveau]) => zone(type, niveau)),
  ...m.gpu.map((niveau, place) => zone('carteGraphique', niveau, place)),
  zone('boitier', m.pieces.boitier),
];

/** Distance à laquelle un rayon entre dans une boîte, ou Infinity. */
function entree({ min, max }, o, d, marge) {
  let t0 = 0;
  let t1 = Infinity;
  for (const axe of ['x', 'y', 'z']) {
    const a = (min[axe] - marge - o[axe]) / d[axe];
    const b = (max[axe] + marge - o[axe]) / d[axe];
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1 ? t0 : Infinity;
}

/** Première pièce sur le trajet d'un rayon, donné dans le repère du PC. marge : largeur du doigt. */
export function viserPiece(zones, origine, direction, marge) {
  let meilleure = null;
  let note = Infinity;
  for (const z of zones) {
    const fond = z.type === 'boitier' || z.type === 'carteMere';
    for (const b of z.boites) {
      const t = entree(b, origine, direction, fond ? 0 : marge) + (z.type === 'boitier' ? 9 : 0);
      if (t >= note) continue;
      note = t;
      meilleure = z;
    }
  }
  return meilleure;
}
