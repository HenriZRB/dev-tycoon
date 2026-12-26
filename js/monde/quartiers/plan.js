import { hangar, ilot, rangee } from '../hangar.js';

/**
 * Plan des quartiers lointains, en mètres. Même repère que le centre-ville : x vers l'est, z vers le sud.
 * Le port est à 400 m à l'est, face à la mer, au sud.
 */

const D = Math.PI / 2;

/** Le quai : son bord au sud (z1) et à l'est (x1), le mur du fond (z0), le portail d'entrée (x0). eau : sa hauteur. */
export const QUAI = { x0: 338, x1: 460, z0: -68, z1: 30, eau: -1.7 };
/** Les rails des portiques à conteneurs, et où se tient chaque portique. */
export const RAILS = [14.5, 26.5];
export const PORTIQUES = [391.9, 422];
/** Le cargo amarré : milieu, longueur, largeur, hauteur du pont. L'avant regarde l'est. */
export const CARGO = { x: 409, z: 37.4, long: 74, large: 12, pont: 3.6 };

const port = (o) => hangar({ quartier: 'port', vers: 1, ...o });

/** Dans l'ordre des prix. Remise, chambre froide, tonneau et cube de verre bordent l'allée du fond ; les quatre autres, le quai. */
export const HANGARS_PORT = {
  remise: port({
    x0: 346, x1: 359, z0: -56, z1: -40, h: 4.4, porte: { l: 3.6, h: 3.2 }, facade: { l: 3.9, h: 0.72, y: 3.98, rideau: '#2f5a4c' },
    places: [...rangee(-5.6, 4.6, 4, 1, 2.2), ...rangee(5.6, 4.6, 4, -1, 2.2)],
    borne: [-1.1, 14.3], tableau: [1.1, 15.72], bac: [2.7, 15.2], livraison: [3.2, 2.1],
    meubles: [[-4.6, 15.1, 2.3, 0.9], [4.9, 15.25, 1.8, 0.6], [-5.1, 2.0, 1.6, 1.3]],
    pauses: [[-3.0, 13.4, 0], [3.4, 13.4, 0], [-5.5, 13.1, D], [5.5, 13.1, -D], [-3.2, 2.9, D]],
  }),
  chambreFroide: port({
    x0: 365, x1: 380, z0: -58, z1: -40, h: 5, porte: { l: 4.2, h: 3.4 }, facade: { l: 4.6, h: 0.85, y: 4.3, rideau: '#dfe6ea' },
    places: [...rangee(-6.55, 5, 4, 1, 2.1), ...rangee(6.55, 5, 4, -1, 2.1), ...ilot(0, 7, 2, 2.1)],
    borne: [-1.4, 15.9], tableau: [1.1, 17.7], bac: [2.9, 17.2], livraison: [3.4, 2.2],
    meubles: [[-5.2, 16.9, 3.0, 1.1], [5.6, 16.9, 2.4, 1.1], [-6.0, 2.3, 1.4, 2.0]],
    pauses: [[-3.4, 13.6, D], [3.4, 13.6, -D], [-6.4, 14.4, D], [6.4, 14.4, -D], [-3.6, 3.4, D]],
  }),
  tonneau: port({
    x0: 386, x1: 403, z0: -62, z1: -40, h: 6.4, porte: { l: 4.6, h: 3.7 }, facade: { l: 5.0, h: 0.9, y: 4.72, rideau: '#33424c' },
    places: [...rangee(-5.9, 4.6, 7, 1, 2.1), ...rangee(5.9, 4.6, 7, -1, 2.1)],
    borne: [-1.3, 20.0], tableau: [1.2, 21.72], bac: [2.9, 21.2], livraison: [3.6, 2.2],
    meubles: [[-4.6, 20.9, 2.6, 1.0], [5.3, 21.1, 1.8, 0.7], [-7.6, 11, 1.7, 21], [7.6, 11, 1.7, 21]],
    pauses: [[-3.2, 18.9, 0], [3.4, 18.9, 0], [-5.6, 18.8, D], [5.6, 18.8, -D], [-4.4, 2.9, D]],
  }),
  bateaux: port({
    x0: 369, x1: 388, z0: -17, z1: 8, h: 6, porte: { l: 5.4, h: 4.4 }, facade: { l: 5.8, h: 0.95, y: 5.32, rideau: '#c9b48f' },
    places: [...rangee(8.55, 4.8, 8, -1, 2), ...rangee(1.75, 4.8, 8, 1, 2)],
    borne: [3.6, 22.4], tableau: [5.4, 24.72], bac: [7.0, 24.2], livraison: [4.3, 2.0],
    meubles: [[-4.6, 12.6, 4.6, 14.4], [-8.6, 7, 0.9, 5], [-7.2, 24.1, 3.6, 1.0], [-0.4, 24.1, 2.6, 0.9]],
    pauses: [[-0.7, 6.4, -D], [-0.7, 10.4, -D], [-0.7, 14.4, -D], [-0.7, 18.4, -D], [2.2, 23, 0]],
  }),
  conteneurs: port({
    x0: 341, x1: 365, z0: -18, z1: 8, h: 7.8, porte: { l: 5, h: 4 }, facade: { l: 5.6, h: 1, y: 5.1, rideau: '#2b2f34' },
    places: [...rangee(-8.75, 5.2, 6, 1, 2.1), ...rangee(8.75, 5.2, 6, -1, 2.1), ...ilot(0, 7.6, 4, 2.1)],
    borne: [-1.5, 23.2], tableau: [1.3, 25.66], bac: [3.1, 25.1], livraison: [4.2, 2.2],
    meubles: [[-10.75, 13, 2.5, 26], [10.75, 13, 2.5, 26], [-6.4, 24.9, 3.6, 1.3], [6.9, 24.8, 3, 1.2]],
    pauses: [[-4.4, 6.4, D], [4.4, 6.4, -D], [-4.4, 11, D], [4.4, 11, -D], [-4.4, 18, D]],
  }),
  verriere: port({
    x0: 410, x1: 433, z0: -63, z1: -40, h: 7.4, porte: { l: 5, h: 4 }, facade: { l: 5.4, h: 0.95, y: 4.95, rideau: '#23282d' },
    baies: [[-11.3, 11.3, 0.4, 7, -0.6, 0.5], [-11.7, -11.2, 0.4, 7, 0, 22], [11.2, 11.7, 0.4, 7, 0, 22]],
    places: [...ilot(-4.9, 5.2, 6), ...ilot(4.9, 5.2, 6)],
    borne: [-1.5, 20.6], tableau: [1.3, 22.7], bac: [3.1, 22.2], livraison: [3.6, 2.3],
    meubles: [[-8.4, 20.6, 4.2, 1.5], [8.2, 21.9, 3.4, 1.0], [-10.3, 8, 1.2, 9], [10.3, 8, 1.2, 9], [-2.9, 17.4, 0.5, 0.5], [2.9, 17.4, 0.5, 0.5]],
    pauses: [[-8.2, 6.5, -D], [8.2, 6.5, D], [-8.2, 11.5, -D], [8.2, 11.5, D], [0.2, 16.4, 0]],
  }),
  silo: port({
    x0: 393, x1: 418, z0: -20, z1: 8, h: 9, porte: { l: 5.4, h: 4.2 }, facade: { l: 6, h: 1.05, y: 5.3, rideau: '#8c8f8f' },
    places: [...rangee(-11.5, 5, 8, 1, 2.1), ...rangee(11.5, 5, 8, -1, 2.1), ...ilot(0, 7, 7, 2.1)],
    borne: [-2.0, 25.2], tableau: [1.6, 27.7], bac: [3.4, 27.2], livraison: [4.4, 2.3],
    meubles: [...[7.4, 14.4, 21.4].flatMap((v) => [[-5.6, v, 1, 1], [5.6, v, 1, 1]]), [-8.6, 26.8, 4.6, 1.3], [8.6, 26.8, 3.6, 1.3]],
    pauses: [[-3.4, 9.4, D], [3.4, 9.4, -D], [-3.4, 16.4, D], [3.4, 16.4, -D], [-8.4, 23.6, D]],
  }),
  terminal: port({
    x0: 424, x1: 453, z0: -24, z1: 8, h: 9.4, porte: { l: 6.4, h: 4.6 }, facade: { l: 8, h: 1.2, y: 6, rideau: '#1f2327' },
    baies: [[-14.2, 14.2, 6.6, 8.6, -0.6, 0.5]],
    places: [...rangee(-13.35, 5.5, 8, 1, 2.1), ...rangee(13.35, 5.5, 8, -1, 2.1), ...ilot(-5, 7, 6, 2.1), ...ilot(5, 7, 6, 2.1)],
    borne: [-2.2, 28.4], tableau: [1.8, 31.7], bac: [3.8, 31.2], livraison: [5.2, 2.6],
    meubles: [[-9, 29.4, 6, 3], [9.4, 29.6, 5.6, 2.6]],
    pauses: [[-9.2, 8, D], [9.2, 8, -D], [-9.2, 13, D], [9.2, 13, -D], [0.2, 22, 0]],
  }),
};

/** Les lieux extraordinaires : chacun seul dans son quartier, sans rue ni façade. On y arrive par son sas, et l'on ne sort pas. */
export const HANGARS_AILLEURS = {
  baseLunaire: hangar({
    quartier: 'lune', vers: 1, x0: -418, x1: -382, z0: -421, z1: -383, h: 11, porte: { l: 4.6, h: 3.8 },
    // Tout est en verre : d'où qu'on regarde, on voit dehors.
    baies: [[-18, 18, 0, 11, 0, 38]], sortie: { v: 4.3, texte: 'Rentrer sur Terre' }, arrivee: [0, 6.6],
    places: [...ilot(-8.4, 9.2, 11, 2), ...ilot(8.4, 9.2, 11, 2), ...ilot(0, 14.2, 8, 2)],
    borne: [-3.6, 7.2], tableau: [-5.6, 6.7], bac: [-4.7, 7.4], livraison: [2.4, 8.4],
    meubles: [[-2.6, 2.2, 0.7, 4.8], [2.6, 2.2, 0.7, 4.8], [5.2, 4.1, 2.7, 1], [-5.6, 5.6, 0.7, 1.4], [0, 32.4, 4.6, 4.6], [-4.4, 32.8, 2.4, 0.5], [4.4, 32.8, 2.4, 0.5], [-7.6, 32.2, 0.9, 0.9], [-14.2, 12.6, 1.8, 1.8], [14.2, 12.6, 1.8, 1.8]],
    pauses: [[-4.2, 12, D], [4.2, 12, -D], [-4.2, 20, D], [4.2, 20, -D], [3.2, 30.6, Math.PI]],
  }),
};

/** Où l'on se pose en venant voir le port : sur le quai, les portiques devant soi. */
export const QUARTIERS_LOINTAINS = {
  port: { nom: 'Port', route: 'En route pour le port…', cadre: [300, 560, -150, 200], ciel: [336, 470, -66, 52], arrivee: { x: 344.5, y: 0, z: 18.5, cap: D - 0.12, tangage: 0.03 } },
  // pesanteur : celle de la Terre vaut 1.
  lune: { nom: 'Lune', route: 'Décollage pour la Lune…', cadre: [-620, -240, -620, -260], ciel: [-417, -383, -420, -384], plafond: 7, pesanteur: 0.3 },
};
