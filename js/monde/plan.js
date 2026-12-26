/**
 * Plan du monde, en mètres. x va vers l'est, z vers le sud (la rue), y vers le haut.
 * La rue est l'axe z = 0. L'appartement est au premier étage, côté nord. Les hangars commencent juste à côté, à l'est.
 */

import { CONFIG } from '../config.js';
import { hangar, TOUR } from './hangar.js';
import { HANGARS_AILLEURS, HANGARS_PORT, QUARTIERS_LOINTAINS } from './quartiers/plan.js';

export { TOUR };

export const APPART = { x0: -3.4, x1: 3.4, z0: -13.4, z1: -7.2, y: 3.2, h: 2.75 };

/** Porte d'entrée, sur le mur est. */
export const PORTE = { x: 3.4, de: -12.95, a: -12.02, haut: 2.08 };

/** Palier extérieur et escalier vers la rue. */
export const PALIER = { x0: 3.55, x1: 6.1, z0: -13.4, z1: -11.6 };
export const ESCALIER = { x0: 4.75, x1: 6.1, haut: -11.6, bas: -7.1, marches: 16 };

export const DEPART = { x: 1.9, y: 3.2, z: -10.9, cap: -0.62, tangage: -0.06 };

/** Établi de l'appartement : quatre emplacements de PC, face au sud. */
export const ETABLI = { x0: -0.72, x1: 2.72, z: -13.0, y: 4.0, profondeur: 0.78 };

export const RUE = { x0: -47, x1: 46, chaussee: 4, trottoir: 7 };

/** Frigo, contre le mur nord, à gauche de l'établi. */
export const FRIGO = { x: -1.26, l: 0.62, h: 1.75 };

/** Lit : son centre, où se trouvent les yeux quand on est allongé, et où l'on se relève. */
export const LIT = {
  x: -2.78, z: -9.35,
  tete: { x: -2.74, y: 3.98, z: -8.66, cap: Math.PI - 0.4, tangage: -0.2 },
  lever: { x: -1.86, y: 3.2, z: -9.1, cap: Math.PI - 0.75, tangage: -0.08 },
};

/*
 * Où décorer l'appartement. Les hauteurs partent du sol de l'appartement.
 */

const slot = (x) => [x - 0.3, x + 0.3];
const POUTRES = [-2.3, 0, 2.3].map((x) => [x - 0.09, x + 0.09, 2.56, 2.75]);

/**
 * Murs. axe : l'axe qui traverse le mur. pos : sa position. cap : vers où regarde un objet accroché.
 * de, a : étendue le long du mur. pris : [de, a, bas, haut], ce qui l'occupe déjà.
 */
export const MURS = {
  nord: {
    axe: 'z', pos: APPART.z0, cap: 0, de: APPART.x0, a: APPART.x1,
    pris: [[-3.4, -1.6, 0, 2.14], [-1.6, -0.94, 0, 1.78], [-0.96, -0.47, 1.42, 1.95], [-0.74, 2.74, 0, 0.93], ...[-0.28, 0.57, 1.42, 2.27].map((x) => [...slot(x), 0.8, 1.4]), [-0.74, 2.74, 1.95, 2.36], ...POUTRES],
  },
  sud: {
    axe: 'z', pos: APPART.z1, cap: Math.PI, de: APPART.x0, a: APPART.x1,
    pris: [[-3.05, 2.36, 0, 2.6], [-3.4, -2.7, 0, 1.65], [2.86, 3.34, 0, 1.74], ...POUTRES],
  },
  ouest: {
    axe: 'x', pos: APPART.x0, cap: Math.PI / 2, de: APPART.z0, a: APPART.z1,
    pris: [[-13.4, -12.72, 0, 2.14], [-11.7, -11.0, 1.12, 2.07], [-11.02, -10.6, 1.27, 1.84], [-10.92, -10.42, 0, 0.82], [-10.42, -8.22, 0, 0.64], [-8.38, -8.2, 0, 0.86], [-9.94, -8.32, 1.31, 2.2], [-8.12, -7.2, 0, 1.7]],
  },
  est: {
    axe: 'x', pos: APPART.x1, cap: -Math.PI / 2, de: APPART.z0, a: APPART.z1,
    pris: [[-13.08, -11.9, 0, 2.22], [-11.62, -11.08, 1.18, 2.75], [-10.92, -10.38, 0, 0.68], [-10.0, -8.1, 0, 0.88], [-7.94, -7.2, 0, 1.74]],
  },
};

/** Meubles où poser de petits objets. x, z : centre. l, p : largeur et profondeur. pris : [x0, x1, z0, z1] dans le monde. */
export const PLANS = [
  { x: -0.35, z: -7.66, l: 1.7, p: 0.72, y: 0.775, pris: [[-0.58, -0.12, -7.92, -7.52], [-0.02, 0.38, -7.68, -7.38], [-0.93, -0.81, -7.84, -7.72], [-1.25, -0.84, -7.68, -7.25]] },
  { x: 1.0, z: -13.0, l: 3.4, p: 0.76, y: 0.8, pris: [-0.28, 0.57, 1.42, 2.27].map((x) => [...slot(x), -13.4, -12.74]) },
  { x: -2.51, z: -13.09, l: 1.74, p: 0.6, y: 0.9, pris: [[-3.24, -2.66, -13.4, -12.84], [-2.3, -1.7, -13.4, -12.82]] },
  { x: FRIGO.x, z: -13.12, l: 0.58, p: 0.48, y: FRIGO.h, pris: [] },
  { x: -0.35, z: -7.245, l: 4.2, p: 0.15, y: 0.722, pris: [[-1.24, 0.54, -7.4, -7.1]] },
  { x: 2.82, z: -9.05, l: 0.56, p: 1.34, y: 0.525, pris: [[2.98, 3.3, -9.76, -9.32], [2.98, 3.3, -8.78, -8.34]] },
];

/** Le tapis du salon. Ce qu'on pose à plat dessus, ou un chat qui le traverse, monte de cette épaisseur. */
export const TAPIS = { x0: -1.1, x1: 1.4, z0: -11.125, z1: -9.375, h: 0.0186 };
export const relief = (x, z, rayon = 0) => (x > TAPIS.x0 - rayon && x < TAPIS.x1 + rayon && z > TAPIS.z0 - rayon && z < TAPIS.z1 + rayon ? TAPIS.h : 0);

/** Au sol, on garde le passage de la porte d'entrée. */
export const PASSAGE = [2.4, 3.4, -13.0, -11.95];

/** Ce qu'un robot contourne dans l'appartement : [x0, x1, z0, z1]. Tapis et paillasson ne gênent personne. */
export const MEUBLES = [
  [-3.4, -1.62, -13.4, -12.77], [FRIGO.x - 0.31, FRIGO.x + 0.31, -13.4, -12.72], [ETABLI.x0, ETABLI.x1, -13.4, -12.61], // cuisine, frigo, établi
  [-3.4, -2.22, -10.39, -8.27], [-3.38, -2.95, -10.87, -10.47], [-3.36, -2.76, -7.92, -7.2], // lit, table de nuit, plante
  [-1.21, 0.51, -8.03, -7.2], [-1.21, -0.73, -8.92, -8.44], [0.66, 1.74, -7.42, -7.2], // bureau, chaise, radiateur
  [2.5, 3.4, -9.97, -8.13], [2.97, 3.23, -7.85, -7.59], [2.76, 3.24, -10.91, -10.39], // canapé, lampadaire, bac de recyclage
];
/** Où les robots attendent dans l'appartement, sans gêner : [x, z, cap]. */
export const PAUSES = [[-2.9, -11.65, Math.PI / 2], [2.25, -7.75, Math.PI], [-2.0, -7.7, Math.PI], [-2.9, -12.35, Math.PI / 2], [1.85, -8.75, -Math.PI / 2]];

const D = Math.PI / 2;

/** Tous les lieux à tours, dans l'ordre des prix (voir CONFIG.lieux). */
export const HANGARS = {
  petitHangar: hangar({
    x0: 7, x1: 19.4, z0: -20.4, z1: -7.6, vers: 1, h: 4.6, style: 'brut', porte: { l: 4.4, h: 3.5 }, facade: { l: 4.6, h: 0.95, y: 4.42, rideau: '#c4553a' },
    places: [[-5.35, 4.4, D], [-5.35, 6.9, D], [-5.35, 9.4, D], [5.35, 4.4, -D], [5.35, 6.9, -D], [5.35, 9.4, -D]],
    borne: [-1.1, 11.6], tableau: [1.0, 12.5], bac: [2.6, 12.1], livraison: [2.9, 1.9],
    meubles: [[-4.4, 12.1, 2.1, 0.8], [4.7, 12.2, 2.1, 0.7], [-4.95, 2.2, 1.7, 2.6]],
    pauses: [[-5.2, 5.65, D], [5.2, 5.65, -D], [-5.2, 8.15, D], [5.2, 8.15, -D], [-2.75, 11.9, 0]],
  }),
  moyenHangar: hangar({
    x0: 9.8, x1: 28.8, z0: 7.6, z1: 23.6, vers: -1, h: 5.4, style: 'pro', porte: { l: 5, h: 4 }, facade: { l: 5.4, h: 0.95, y: 4.76, rideau: '#dfe3e5' },
    places: [
      [-8.6, 4.6, D], [-8.6, 7.2, D], [-8.6, 9.8, D], [-8.6, 12.4, D], [8.6, 4.6, -D], [8.6, 7.2, -D], [8.6, 9.8, -D], [8.6, 12.4, -D],
      [-0.45, 7.2, -D], [-0.45, 9.8, -D], [0.45, 7.2, D], [0.45, 9.8, D],
    ],
    borne: [-1.4, 14.7], tableau: [1.2, 15.7], bac: [3.0, 15.3], livraison: [4.6, 2.1],
    meubles: [[-4.7, 14.95, 3.3, 0.9], [6.6, 15.4, 2.6, 0.7], [-6.2, 1.33, 2.7, 1.0]],
    pauses: [[-8.5, 5.9, D], [8.5, 5.9, -D], [-8.5, 8.5, D], [8.5, 8.5, -D], [-8.5, 11.1, D]],
  }),
  grandHangar: hangar({
    x0: 20, x1: 40, z0: -30.6, z1: -7.6, vers: 1, h: 5.6, style: 'data', porte: { l: 5, h: 4 }, facade: { l: 6.2, h: 1.1, y: 5.05, rideau: '#4d5863' },
    places: [
      ...[5.4, 8.2, 11, 13.8, 16.6].map((v) => [-9.1, v, D]),
      ...[5.4, 8.2, 11, 13.8, 16.6].map((v) => [9.1, v, -D]),
      ...[7.2, 10, 12.8, 15.6, 18.4].map((v) => [-0.45, v, -D]),
      ...[7.2, 10, 12.8, 15.6, 18.4].map((v) => [0.45, v, D]),
    ],
    borne: [-3.4, 21.4], tableau: [3.2, 22.7], bac: [5.2, 22.3], livraison: [5.2, 2.2],
    meubles: [[-7.45, 22.25, 3.3, 1.0], [7.8, 22.25, 3.2, 1.0]],
    pauses: [[-9, 6.8, D], [9, 6.8, -D], [-9, 9.6, D], [9, 9.6, -D], [-9, 12.4, D]],
  }),
  ...HANGARS_PORT,
  ...HANGARS_AILLEURS,
};

/**
 * Les quartiers du monde, si loin les uns des autres qu'on n'en voit jamais qu'un. Seul celui où l'on est se dessine et se calcule.
 * cadre : [x0, x1, z0, z1]. route : ce qu'on lit pendant le premier voyage. arrivee : où l'on se pose en venant voir, sans lieu précis. pesanteur : si elle n'est pas de 1. ciel : jusqu'où l'on vole, rangé comme le cadre ; plafond : jusqu'à quelle hauteur, sous un dôme. Hors de tous les cadres, c'est le centre-ville.
 */
export const QUARTIERS = {
  centre: { nom: 'Centre-ville', ciel: [-94, 45.8, -37.5, 34] },
  ...QUARTIERS_LOINTAINS,
};
const LOIN = Object.entries(QUARTIERS).filter(([, q]) => q.cadre);
export const quartierDe = ({ x, z }) => LOIN.find(([, { cadre: [x0, x1, z0, z1] }]) => x > x0 && x < x1 && z > z0 && z < z1)?.[0] ?? 'centre';
export const quartierDuLieu = (id) => HANGARS[id]?.quartier ?? 'centre';

/** Présentoirs de la boutique de composants, regroupés par type de pièce, du moins cher au plus cher. */
function exposition() {
  const liste = [];
  const { pieces, packs } = CONFIG;
  const parPrix = (type) => [...pieces[type].modeles.keys()].sort((a, b) => pieces[type].modeles[a].prix - pieces[type].modeles[b].prix);
  /** Une rangée : premier objet, pas, dessus de l'étagère. cap : vers où regarde l'objet. h : hauteur du point à viser. */
  const rangee = (type, niveaux, [x, y, z], [dx, dz], cap, { h = 0.1, rayon = 0.24 } = {}) => niveaux.forEach((niveau, i) => liste.push({ piece: type, niveau, x: x + dx * i, y: y + h, z: z + dz * i, sol: y, cap, rayon }));
  const cartes = parPrix('carteGraphique').filter((n) => CONFIG.boutique.cartes.includes(n));
  // Mur du fond : on le regarde vers le sud, l'est à gauche.
  rangee('ventirad', parPrix('ventirad'), [-6.75, 1.62, 13.86], [-0.66, 0], Math.PI, { h: 0.14, rayon: 0.24 });
  rangee('carteMere', parPrix('carteMere'), [-6.95, 0.98, 13.88], [-0.86, 0], Math.PI, { h: 0.2 });
  rangee('carteGraphique', cartes.slice(0, 7), [-10.05, 1.62, 13.86], [-0.95, 0], Math.PI, { rayon: 0.28 });
  rangee('carteGraphique', cartes.slice(7), [-10.05, 0.98, 13.86], [-0.95, 0], Math.PI, { rayon: 0.28 });
  // Rayonnage de l'ouest
  rangee('boitier', parPrix('boitier'), [-16.46, 0.36, 12.75], [0, -1.28], D, { h: 0.24, rayon: 0.32 });
  rangee('alimentation', parPrix('alimentation'), [-16.46, 1.1, 12.75], [0, -1.28], D, { h: 0.06, rayon: 0.2 });
  rangee('ventilateurs', parPrix('ventilateurs'), [-16.46, 1.54, 12.75], [0, -1.28], D, { h: 0.1, rayon: 0.2 });
  // Vitrine du comptoir
  rangee('processeur', parPrix('processeur'), [-6.42, 0.95, 9.55], [0, 0.42], -D, { h: 0.03, rayon: 0.15 });
  rangee('memoire', parPrix('memoire'), [-6.1, 0.95, 9.55], [0, 0.42], -D, { h: 0.04, rayon: 0.13 });
  // Trois PC allumés sur la table
  ['extreme', 'monstre', 'legende'].forEach((id, i) => liste.push({ pack: packs.findIndex((p) => p.id === id), x: -11.72 - i * 1.3, y: 1.02, z: 10.75, sol: 0.78, cap: Math.PI, rayon: 0.3 }));
  liste.push({ occasion: true, x: -9.25, y: 1.14, z: 9.1, sol: 0.98, cap: Math.PI, rayon: 0.32 });
  return liste;
}

/** Chez Flottin, rien n'est droit. Ses planches du fond : de où à où sur x, hauteur au milieu, pente, et les pouvoirs posés dessus. */
const PLANCHES = [
  { de: -23.42, a: -21.36, y: 1.21, pente: 0.05, z: -13.32, p: 0.5, bocaux: ['zap', 'plume'] },
  { de: -21.24, a: -18.98, y: 1.17, pente: -0.045, z: -13.32, p: 0.5, bocaux: ['cafe', 'clin'] },
  { de: -23.05, a: -19.45, y: 0.44, pente: 0.03, z: -13.02, p: 0.54, bocaux: ['bulle', 'peche', 'zero'] },
];

/** Un gros bocal par pouvoir. sol : le dessus de sa planche. */
const bocaux = () => PLANCHES.flatMap(({ de, a, y, pente, z, bocaux: ici }) => ici.map((pouvoir, i) => {
  const x = de + ((a - de) * (i + 0.5)) / ici.length;
  const sol = y + (x - (de + a) / 2) * pente;
  return { pouvoir, x, y: sol + 0.28, z, sol, rayon: 0.32 };
}));

/**
 * Commerces où l'on entre, en repère du monde. facade : plan de la devanture. vers : +1 si elle regarde le sud, -1 le nord.
 * porte : milieu, largeur, hauteur, et côté des gonds sur x. produits : où se trouve ce qu'on peut prendre.
 * gens : à qui l'on peut parler, et où ils se tiennent.
 */
export const COMMERCES = {
  boulangerie: {
    nom: 'Boulangerie Martin', x0: 1.72, x1: 8.95, z0: 7.32, z1: 14.1, h: 3.02, facade: 7.05, vers: -1,
    // Largeur vitrée, fournil compris
    large: [-3.95, 8.95],
    teinte: '#24505a', cloche: true,
    porte: { x: 5.66, l: 1.02, h: 2.2, gond: -1 },
    accueil: { x: 5.8, z: 12.42, cap: Math.PI },
    produits: [
      { repas: 'croissant', x: 2.78, y: 1.02, z: 11.42 }, { repas: 'painChocolat', x: 3.7, y: 1.02, z: 11.42 }, { repas: 'cookie', x: 4.62, y: 1.02, z: 11.42 },
      { repas: 'eclair', x: 2.78, y: 0.68, z: 11.42 }, { repas: 'tartelette', x: 3.7, y: 0.68, z: 11.42 }, { repas: 'macaron', x: 4.62, y: 0.68, z: 11.42 },
      { repas: 'campagne', x: 7.35, y: 1.24, z: 11.42 }, { repas: 'baguette', x: 8.42, y: 0.86, z: 10.62 },
    ],
  },
  composants: {
    nom: 'composants.shop', x0: -16.72, x1: -4.88, z0: 7.32, z1: 14.1, h: 3.02, facade: 7.05, vers: -1,
    large: [-16.72, -4.88],
    teinte: '#17191c',
    porte: { x: -11.7, l: 1.06, h: 2.3, gond: -1 },
    // Le vendeur se déplace derrière son comptoir, le long de z.
    accueil: { x: -5.42, z: 11.0, cap: -D, de: 9.7, a: 12.1 },
    reprise: { x: -6.3, y: 1.1, z: 12.0 },
    produits: exposition(),
  },
  horizon: {
    nom: 'Horizon Capital', x0: -16.35, x1: -7.05, z0: -14.3, z1: -7.27, h: 3.02, facade: -7.0, vers: 1,
    large: [-16.35, -7.05],
    teinte: '#16191c',
    porte: { x: -11.7, l: 1.06, h: 2.3, gond: 1 },
    ecran: { x: -9.2, y: 1.82, z: -14.24, l: 2.56, h: 1.42 },
    produits: [],
    gens: {
      claire: { x: -13.7, y: 0.02, z: -12.72, cap: 0, attitude: 'table' },
      idriss: { x: -7.72, y: -0.03, z: -11.3, cap: -D, attitude: 'assis' },
      viktor: { x: -14.75, y: 0, z: -8.35, cap: 0.35, attitude: 'debout' },
    },
  },
  // Les pouvoirs en bocal. Le fond : un mur de planches de travers ; le comptoir, à droite en entrant.
  flottin: {
    nom: 'Bocaux Flottin', x0: -23.55, x1: -17.25, z0: -13.6, z1: -7.27, h: 3.02, facade: -7.0, vers: 1,
    large: [-23.55, -17.25],
    teinte: '#4a2b45', cloche: true,
    porte: { x: -22.5, l: 1.02, h: 2.2, gond: -1 },
    accueil: { x: -18.12, z: -10.9, cap: -D, de: -12.2, a: -9.5 },
    planches: PLANCHES,
    produits: bocaux(),
    // Taille des grands bocaux, contenu compris
    grand: 1.35,
    // Au bout de sa potence, d'où part la chaîne de l'enseigne
    enseigne: { x: -20.15, y: 3.12, z: -6.24 },
    // Où l'on essaie un pouvoir : sur le trottoir d'en face de la porte, les voitures devant soi
    essai: { x: -21.2, y: 0, z: -5.1, cap: 0.12, tangage: -0.1 },
  },
};

/** Dans quel commerce se trouve ce point ? null dehors. */
export function commerceDe({ x, y, z }) {
  if (y > 2) return null;
  for (const [id, k] of Object.entries(COMMERCES)) if (x > k.x0 && x < k.x1 && z > Math.min(k.z0, k.facade) && z < Math.max(k.z1, k.facade)) return id;
  return null;
}

/** Emplacements de machines de chaque lieu. cap : rotation autour de y, 0 = face au sud. */
export const EMPLACEMENTS = {
  appart: [-0.28, 0.57, 1.42, 2.27].map((x) => ({ x, y: ETABLI.y, z: -13.0, cap: 0 })),
  ...Object.fromEntries(Object.entries(HANGARS).map(([id, h]) => [id, h.places.map(([u, v, cap]) => h.point(u, v, 0, cap))])),
};

/** Dans un hangar, quatre piles tiennent dans le carré peint au sol. */
const PILES = [[-0.575, -0.5], [0.575, -0.5], [-0.575, 0.5], [0.575, 0.5]];

/** Où chaque lieu reçoit ses colis, et ses piles : [dx, dz] depuis ce point. */
export const LIVRAISONS = {
  appart: { x: 4.35, y: 3.2, z: -12.45, piles: [[0, 0], [0.72, 0.1], [0, -0.58], [0.72, -0.5]] },
  ...Object.fromEntries(Object.entries(HANGARS).map(([id, h]) => [id, { ...h.point(...h.livraison), piles: PILES.map(([u, v]) => [u * h.vers, -v * h.vers]) }])),
};

/** Objets fixes avec lesquels on interagit, par lieu. cap : 0 = face au sud. */
export const OBJETS = {
  appart: {
    ordi: { x: -0.35, y: 3.98, z: -7.72, cap: 0 },
    tableau: { x: 3.36, y: 4.75, z: -11.35, cap: -D },
    bac: { x: 3.0, y: 3.2, z: -10.65, cap: -D },
    cables: { x: -0.715, y: 4.88, z: -13.33, cap: 0 },
  },
  ...Object.fromEntries(Object.entries(HANGARS).map(([id, h]) => [id, {
    ordi: h.point(...h.borne, 0),
    tableau: h.point(...h.tableau, 1.55),
    bac: h.point(...h.bac, 0),
  }])),
};

/** Sans façade, le panneau « à vendre » est dedans, un peu devant celui qui arrive. */
export const VENTES = Object.fromEntries(Object.entries(HANGARS).filter(([, h]) => !h.facade).map(([id, h]) => [id, h.point(h.arrivee[0] - 1.9, h.arrivee[1] + 3.4, 0, 0.5)]));

/** Où l'on apparaît en arrivant dans chaque lieu : dos à l'entrée. */
export const ARRIVEES = {
  appart: DEPART,
  ...Object.fromEntries(Object.entries(HANGARS).map(([id, h]) => [id, { ...h.point(...(h.arrivee ?? [0, 2.6]), 0, Math.PI), tangage: -0.04 }])),
};

/** Où l'on se pose en venant voir ce quartier, même sans rien y posséder. */
export const arriveeDans = (quartier) => QUARTIERS[quartier].arrivee ?? ARRIVEES[Object.keys(HANGARS).find((id) => quartier !== 'centre' && HANGARS[id].quartier === quartier) ?? 'appart'];

/** Dans quel lieu se trouve ce point ? La rue compte pour l'appartement, le toit d'un hangar pour la rue. */
export function lieuDe({ x, y = 0, z }) {
  for (const [id, h] of Object.entries(HANGARS)) {
    if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1 && y < h.h - 0.2) return id;
  }
  return 'appart';
}

export const dansAppart = ({ x, y, z }) => x < PORTE.x + 0.05 && x > APPART.x0 && z > APPART.z0 && z < APPART.z1 && y > APPART.y - 0.5 && y < APPART.y + APPART.h;
