import { HANGARS, RUE } from '../plan.js';
import { arc } from './formes.js';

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

const surPlace = (rayon, a) => arc(PLACE.x, PLACE.z, rayon, a, a, 1)[0];
/** Toutes les traversées, d'un bord de la chaussée à l'autre : celles de la rue, puis les quatre qui mènent au jardin. */
export const TRAVERSEES = [
  ...PASSAGES.map(({ x, l }) => ({ de: [x, -RUE.chaussee], a: [x, RUE.chaussee], l })),
  ...[45, 135, 225, 315].map((a) => ({ de: surPlace(PLACE.jardin, a), a: surPlace(PLACE.anneau, a), l: 2.5 })),
];

/** Tout ce qui est éclairé la nuit par un lampadaire : [x, z] du halo au sol. */
export const LAMPES = {
  nord: [-40, -28.4, -13.9, 7.3, 22.6, 37],
  sud: [-33, -19, -5.5, 11.4, 27.6, 41.6],
};
/** Lampadaires de la place, au bord du trottoir. */
export const LAMPES_PLACE = [62, 118, 152, 208, 242, 298].map((a) => surPlace(14.3, a));
export const LAMPADAIRES = [...LAMPES.nord.map((x) => [x, -3.4]), ...LAMPES.sud.map((x) => [x, 3.4]), ...LAMPES_PLACE];

/** Voitures garées : modèle, couleur, place, et cap de l'avant (0 vers le sud). y : hauteur du sol, si ce n'est pas la chaussée. */
const E = Math.PI / 2;
export const GAREES = [
  { modele: 'puce', teinte: '#e8c25a', x: -33.2, z: 2.92, cap: E, plaque: 1 },
  { modele: 'berline', teinte: '#28425f', x: -27.6, z: 2.86, cap: E, plaque: 2 },
  { modele: 'citadine', teinte: '#b23a2c', x: -16.9, z: 2.9, cap: E, plaque: 3 },
  { modele: 'suv', teinte: '#5f7f6b', x: -11.2, z: 2.86, cap: E, plaque: 4 },
  { modele: 'citadine', teinte: '#d8d9d6', x: -0.7, z: 2.9, cap: E, plaque: 5 },
  { modele: 'suv', teinte: '#c9cdd0', x: 31.6, y: -0.01, z: 11, cap: Math.PI, plaque: 0 },
  { modele: 'fourgon', teinte: '#f1efe9', x: 34.4, y: -0.01, z: 11.2, cap: 0, plaque: 1 },
  { modele: 'fourgon', teinte: '#f1efe9', x: 39.9, y: -0.01, z: 11.2, cap: Math.PI, plaque: 4 },
];

/** Relève une ligne brisée tous les « pas » mètres. */
function relever(points, pas) {
  const suivi = [points[0]];
  let reste = pas;
  for (let i = 1; i < points.length; i += 1) {
    let a = points[i - 1];
    const b = points[i];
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

/** Courbe douce qui passe par des points [x, z], relevée tous les « pas » mètres. ferme : elle revient à son départ. */
export function tracer(points, pas = 0.25, ferme = false) {
  const brut = [];
  const n = points.length;
  const point = (i) => points[ferme ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  // Catmull-Rom centripète : pas de boucle ni de bosse entre deux points inégalement espacés.
  const d = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const troncons = ferme ? n : n - 1;
  for (let i = 0; i < troncons; i += 1) {
    const [p0, p1, p2, p3] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
    const [d1, d2, d3] = [d(p0, p1), d(p1, p2), d(p2, p3)];
    const m = [0, 1].map((k) => {
      const m1 = d2 * ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2) + (p2[k] - p1[k]) / d2);
      const m2 = d2 * ((p2[k] - p1[k]) / d2 - (p3[k] - p1[k]) / (d2 + d3) + (p3[k] - p2[k]) / d3);
      return [ferme || i ? m1 : p2[k] - p1[k], ferme || i < n - 2 ? m2 : p2[k] - p1[k]];
    });
    const parts = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / (ferme ? 0.2 : 0.1)));
    for (let j = i ? 1 : 0; j <= parts; j += 1) {
      const t = j / parts;
      const [t2, t3] = [t * t, t * t * t];
      brut.push([0, 1].map((k) => (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m[k][0] + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * m[k][1]));
    }
  }
  return relever(brut, pas);
}

/** Écart entre deux points du trajet des voitures. */
export const PAS_TRAJET = 0.25;

/**
 * Trajet des voitures, un point tous les 25 cm : elles sortent du viaduc, descendent la rue vers la place,
 * en font le tour, puis repartent. Rien que des droites et des arcs. Les deux bouts sont cachés derrière le viaduc.
 */
export function trajetVoitures() {
  const { est, ouest } = VOIES;
  const fond = VIADUC.x1 + 7;
  const rayon = (PLACE.jardin + PLACE.anneau) / 2;
  /** Virage à droite entre une voie et le rond-point. cote : -1 au nord, 1 au sud. angle : là où il touche le rond-point. */
  const raccord = (voie, r, cote) => {
    const cz = voie + cote * r;
    const cx = PLACE.x + Math.sqrt((rayon + r) ** 2 - cz * cz);
    return { cx, cz, r, angle: (Math.atan2(Math.abs(cz), cx - PLACE.x) * 180) / Math.PI };
  };
  const [entree, sortie] = [raccord(ouest, 7.5, -1), raccord(est, 10, 1)];
  return relever([
    [fond, -28],
    ...arc(fond - 9, ouest - 9, 9, 0, -90, 45),
    ...arc(entree.cx, entree.cz, entree.r, 270, 180 + entree.angle, 30),
    ...arc(PLACE.x, PLACE.z, rayon, entree.angle, 360 - sortie.angle, 150),
    ...arc(sortie.cx, sortie.cz, sortie.r, 180 - sortie.angle, 90, 30),
    ...arc(fond - 9, est + 9, 9, 90, 0, 45),
    [fond, 28],
  ], PAS_TRAJET);
}

/**
 * Promenades des passants : le milieu du trottoir qu'ils suivent, en boucle et dans les deux sens.
 * Il reste partout un bon mètre libre de chaque côté. nombre : combien de passants, le jour.
 */
export function boucles() {
  const [ouest, milieu, est] = PASSAGES.map((p) => p.x);
  const t = 5.5;
  /** Du trottoir de z = de à celui d'en face. vers : de quel côté l'on arrive et l'on repart, -1 à l'ouest. */
  const traverser = (x, de, vers) => [[x + vers * 1.7, de * t], [x + vers * 0.5, de * 5.15], [x, de * 4.3], [x, 0], [x, -de * 4.3], [x + vers * 0.5, -de * 5.15], [x + vers * 1.7, -de * t]];
  const tour = (rayon, de, a) => arc(PLACE.x, PLACE.z, rayon, de, a, 24);
  return [
    // Du passage du milieu à la place, et le tour du rond-point
    { nombre: 4, points: [[-8, -t], [-26, -t], [-44, -t], [-48, -5.8], ...tour(16.2, 28, 332), [-48, 5.8], [-44, t], [-26, t], [-8, t], ...traverser(milieu, 1, -1)] },
    // De ce passage à celui de l'est
    { nombre: 3, points: [[18, t], [30, t], ...traverser(est, 1, -1), [30, -t], [18, -t], ...traverser(milieu, -1, 1)] },
    // De celui de l'ouest à celui du milieu
    { nombre: 4, points: [[-34, t], [-20, t], [-6, t], ...traverser(milieu, 1, -1), [-6, -t], [-20, -t], [-34, -t], ...traverser(ouest, -1, 1)] },
    // La place, le long des vitrines, et devant les deux étals du coin nord-ouest
    { nombre: 4, points: [[-46.4, -7.4], [-46.4, -14.4], [-49.6, -17.1], [-64, -17.1], [-71.6, -16.9], [-74.4, -14.2], [-76.8, -12.4], [-78.9, -10.8], [-79.8, -8.6], [-81, -6], [-82.1, -3], [-82.1, 0], [-81.9, 14], [-78.6, 17.1], [-64, 17.1], [-50.4, 17.1], [-47, 14.2], [-46.6, 7.4], [ouest, 4.3], [ouest, 0], [ouest, -4.3]] },
  ];
}

/** Là où le joueur ne peut pas aller : derrière le viaduc. */
export const horsLimite = (x) => x > VIADUC.x0 - 0.5;

export const BOUT_EST = HANGARS.grandHangar.x1 + 6.4;
