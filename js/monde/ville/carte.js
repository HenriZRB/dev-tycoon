import { HANGARS, RUE } from '../plan.js';

/**
 * Carte du quartier : la place au bout de la rue, le viaduc du métro à l'autre bout, et par où passe le monde.
 * Même repère que plan.js : x vers l'est, z vers le sud.
 */

/** La place, un carré fermé par des immeubles. jardin et anneau : rayons du rond-point. */
export const PLACE = { x: -66, z: 0, x0: -85, x1: RUE.x0, z0: -19, z1: 19, jardin: 8.2, anneau: 13.4 };

/**
 * La fontaine, au milieu du jardin. bassin et vasques : rayon et hauteur de l'eau, creux au centre.
 * bec : d'où sortent les filets. chute : rayon où ils tombent. jet : hauteur du sommet.
 */
export const FONTAINE = {
  bassin: { r: 2.13, y: 0.45, creux: 0.42 },
  vasques: [{ r: 1.17, y: 1.485, creux: 0.1 }, { r: 0.63, y: 2.175, creux: 0.05 }],
  bec: { x: 1.3, y: 1.47 }, chute: 1.72, jet: 2.42,
};

/** Le viaduc traverse le bout de la rue. y : dessus du tablier. */
export const VIADUC = { x0: 47.6, x1: 53.4, x: 50.5, y: 7.4, arche: 4.75, clef: 5.9, long: 70 };

/** Milieu de chaque voie, et ligne qui les sépare. On roule à droite. */
export const VOIES = { est: 0.31, ouest: -2.56, axe: -1.12 };

/** Passages piétons de la rue, par leur milieu. */
export const PASSAGES = [-45.4, 8.4, 39.4].map((x) => ({ x, l: 2.6 }));

/** Tout ce qui est éclairé la nuit par un lampadaire : [x, z] du halo au sol. */
export const LAMPES = {
  nord: [-40, -28.4, -13.9, 7.3, 22.6, 37],
  sud: [-33, -19, -5.5, 11.4, 27.6, 41.6],
};
const autour = (rayon, angles) => angles.map((a) => [PLACE.x + Math.cos((a * Math.PI) / 180) * rayon, PLACE.z - Math.sin((a * Math.PI) / 180) * rayon]);
/** Lampadaires de la place : au bord du trottoir, et dans le jardin. */
export const LAMPES_PLACE = autour(14.3, [62, 118, 152, 208, 242, 298]);
export const LAMPADAIRES = [...LAMPES.nord.map((x) => [x, -3.4]), ...LAMPES.sud.map((x) => [x, 3.4]), ...LAMPES_PLACE];

/** Voitures garées : modèle, couleur, place, et cap de l'avant (0 vers le sud). */
const E = Math.PI / 2;
export const GAREES = [
  { modele: 'puce', teinte: '#e8c25a', x: -33.2, z: 2.92, cap: E, plaque: 1 },
  { modele: 'berline', teinte: '#28425f', x: -27.6, z: 2.86, cap: E, plaque: 2 },
  { modele: 'citadine', teinte: '#b23a2c', x: -16.9, z: 2.9, cap: E, plaque: 3 },
  { modele: 'suv', teinte: '#5f7f6b', x: -11.2, z: 2.86, cap: E, plaque: 4 },
  { modele: 'citadine', teinte: '#d8d9d6', x: -0.7, z: 2.9, cap: E, plaque: 5 },
  { modele: 'suv', teinte: '#c9cdd0', x: 31.6, z: 11, cap: Math.PI, plaque: 0 },
  { modele: 'fourgon', teinte: '#f1efe9', x: 34.4, z: 11.2, cap: 0, plaque: 1 },
  { modele: 'fourgon', teinte: '#f1efe9', x: 39.9, z: 11.2, cap: Math.PI, plaque: 4 },
];

/** Courbe douce qui passe par des points [x, z], relevée tous les « pas » mètres. */
export function tracer(points, pas = 0.25) {
  const brut = [];
  const n = points.length;
  for (let i = 0; i < n - 1; i += 1) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n - 1, i + 2)]];
    // Catmull-Rom centripète : pas de boucle ni de bosse entre deux points inégalement espacés.
    const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    const [d1, d2, d3] = [d(p0, p1), d(p1, p2), d(p2, p3)];
    const m = [0, 1].map((k) => {
      const m1 = d2 * ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2) + (p2[k] - p1[k]) / d2);
      const m2 = d2 * ((p2[k] - p1[k]) / d2 - (p3[k] - p1[k]) / (d2 + d3) + (p3[k] - p2[k]) / d3);
      return [i ? m1 : p2[k] - p1[k], i < n - 2 ? m2 : p2[k] - p1[k]];
    });
    const parts = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.1));
    for (let j = i ? 1 : 0; j <= parts; j += 1) {
      const t = j / parts;
      const [t2, t3] = [t * t, t * t * t];
      brut.push([0, 1].map((k) => (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m[k][0] + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * m[k][1]));
    }
  }
  const suivi = [brut[0]];
  let reste = pas;
  for (let i = 1; i < brut.length; i += 1) {
    let [a, b] = [brut[i - 1], brut[i]];
    let long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (long >= reste) {
      const t = reste / long;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      suivi.push(a);
      long -= reste;
      reste = pas;
    }
    reste -= long;
  }
  return suivi;
}

const arc = (rayon, de, a, n) => Array.from({ length: n + 1 }, (_, i) => {
  const t = ((de + ((a - de) * i) / n) * Math.PI) / 180;
  return [PLACE.x + Math.cos(t) * rayon, PLACE.z - Math.sin(t) * rayon];
});

/**
 * Trajet des voitures, un point tous les 25 cm : elles sortent du viaduc, descendent la rue vers la place,
 * en font le tour, puis repartent. Les deux bouts sont cachés derrière le viaduc.
 */
export function trajetVoitures() {
  const { est, ouest } = VOIES;
  const fond = VIADUC.x1 + 7;
  return tracer([
    [fond, -28], [fond, -16], [fond - 0.2, -11], [fond - 1.5, -7], [fond - 4.6, -3.7], [VIADUC.x1 - 1.8, ouest - 0.12], [VIADUC.x0 - 4, ouest],
    [30, ouest], [0, ouest], [-30, ouest], [-47.5, ouest], [-51.4, ouest - 0.35], [-54.3, ouest - 1.7],
    ...arc(10.8, 40, 320, 22),
    [-54.7, est + 3.2], [-51.9, est + 1.0], [-47.6, est + 0.04],
    [-30, est], [0, est], [30, est], [VIADUC.x0 - 3, est], [VIADUC.x1 - 1.2, est + 0.12], [fond - 4, 1.7], [fond - 1.2, 5], [fond - 0.1, 9.4], [fond, 15], [fond, 28],
  ]);
}

/** Milieu des trottoirs que suivent les passants. Chaque boucle se parcourt dans les deux sens. */
export function boucles() {
  const [ouest, milieu, est] = PASSAGES.map((p) => p.x);
  const t = 5.5;
  const traverse = (x, de) => [[x, de * 4.6], [x, 0], [x, -de * 4.6]];
  return [
    // Du premier passage piéton à la place, et le tour de la place
    [[milieu - 1.4, -t], [-20, -t], [-46, -t], [-50.4, -6.2], ...arc(15.1, 30, 330, 20), [-50.4, 6.2], [-46, t], [-20, t], [milieu - 1.4, t], ...traverse(milieu, 1)],
    // De ce passage à celui de l'est
    [[milieu + 1.6, t], [24, t], [est - 1.4, t], ...traverse(est, 1), [est - 1.4, -t], [24, -t], [milieu + 1.6, -t], ...traverse(milieu, -1)],
    // Du passage de l'ouest à celui du milieu
    [[ouest + 1.4, t], [-20, t], [milieu - 1.4, t], ...traverse(milieu, 1), [milieu - 1.4, -t], [-20, -t], [ouest + 1.4, -t], ...traverse(ouest, -1)],
  ];
}

/** Là où le joueur ne peut pas aller : derrière le viaduc. */
export const horsLimite = (x) => x > VIADUC.x0 - 0.5;

export const BOUT_EST = HANGARS.grandHangar.x1 + 6.4;
