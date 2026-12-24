import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, PlaneGeometry, Shape, TorusGeometry, Vector2 } from '../../lib/three.js';
import { surface } from '../surfaces.js';
import { vitreInterieure } from './batiments.js';
import { VIADUC, VOIES } from './carte.js';
import { ruban } from './formes.js';
import { imprimesPlace } from './imprimes-place.js';
import { appareiller, Arc, assise, bandeau, Briquetage, bruit, elaguer, lierre, nuance, pierre, rectangle, SANS_OMBRE, sansOmbres } from './maconnerie.js';
import { construireAbords, PORTAIL } from './viaduc-abords.js';

/**
 * Le viaduc du métro, au bout est de la rue : piles et arches de pierre, écoinçons de briques, garde-corps en fonte.
 * Repère du mur : x vers le sud (la droite, vu de la rue), y vers le haut, z vers la rue. Sa façade est en z = 0.
 */

const { arche: DEMI, clef: CLEF, y: TABLIER } = VIADUC;
const EPAIS = VIADUC.x1 - VIADUC.x0;
/** Hauteur où commencent toutes les arches, bas de la corniche, et distance d'une pile à l'autre. */
const NAISSANCE = 2.9;
const CORNICHE = 6.55;
const PAS = 17 / 3;
/** Taille des triangles : assez pour les dégradés de lumière sur la pierre. */
const MAILLE = 1.8;
/** Fond des petites arches. */
const NICHE = -0.55;

const PIERRE = '#f3e6cd';
const FONTE = '#2c423d';
const fin = { solide: false };
/** Ce qui est bâti en pierre : claire, et sans ombre propre. */
const taillee = (n, force = 1.42) => ({ teinte: nuance(PIERRE, n), force, silhouette: SANS_OMBRE });

const GRANDE = new Arc({ y: NAISSANCE, a: DEMI, b: CLEF - NAISSANCE });
/** Petites arches d'un côté, de la rue vers les immeubles : le passage pour piétons, puis les autres. */
const PETITES = [new Arc({ x: 7.3, y: NAISSANCE, a: 1.05 }), ...Array.from({ length: 8 }, (_, i) => new Arc({ x: 9 + PAS * (i + 0.5), y: NAISSANCE, a: 2.15 }))];
/** Piles : milieu, largeur, et largeur du pilastre qui monte jusqu'au garde-corps. */
const PILES = [GRANDE, ...PETITES].map((arc, i, toutes) => {
  const de = arc.x + arc.a;
  const a = toutes[i + 1] ? toutes[i + 1].x - toutes[i + 1].a : PORTAIL;
  return { x: (de + a) / 2, de, a, pilastre: i ? 0.56 : 0.92 };
});
/** Là où le joueur s'approche, on détaille ; plus loin, on simplifie. */
const pres = (x) => x > -21.5 && x < 27.5;

/** Coulures sous la corniche, humidité au pied, briques plus ou moins cuites. */
function patine(x, y) {
  const coulure = bruit(x * 1.9) ** 2;
  const haut = Math.exp((y - CORNICHE) / 0.8);
  const bas = Math.exp(-y / 0.7);
  const tache = bruit(x * 0.55 + 13) * bruit(y * 0.8 + x * 0.23 + 5);
  const k = 1.06 - haut * (0.1 + 0.3 * coulure) - 0.3 * bas - 0.24 * tache;
  const mousse = 0.5 * bas * bruit(x * 0.9 + 3) + 0.34 * haut * coulure;
  return [k * (1 - 0.3 * mousse), k * (1 - 0.08 * mousse), k * (1 - 0.32 * mousse)];
}

/** Assises de pierre d'une pile, du sol à la naissance des arches. Vue de face et sur ses deux flancs. */
function pile(c, { x, de, a }, graine, detail) {
  const l = a - de;
  const bloc = (cx, y, large, h, avance, n, b = 0.016, faces = {}) => c.forme('beton', assise(large, h, avance - NICHE + 0.1, b, faces), cx, y + h / 2, (avance + NICHE - 0.1) / 2, taillee(n));
  const dessous = { dessous: true };
  if (!detail) {
    bloc(x, 0, l, NAISSANCE - 0.24, 0.12, graine);
    bloc(x, NAISSANCE - 0.24, l + 0.16, 0.24, 0.2, graine + 1, 0.016, dessous);
    return;
  }
  bloc(x, 0, l + 0.14, 0.5, 0.2, graine, 0.04, { dessus: true });
  const h = (NAISSANCE - 0.74) / 5;
  for (let i = 0; i < 5; i += 1) {
    const y = 0.5 + i * h;
    // Les grosses piles alternent une et deux pierres.
    if (l > 1.45 && i % 2) for (const s of [-1, 1]) bloc(x + (s * l) / 4, y, l / 2, h, 0.12, graine + i * 3 + s);
    else bloc(x, y, l, h, 0.12, graine + i * 3);
  }
  bloc(x, NAISSANCE - 0.24, l + 0.18, 0.1, 0.18, graine + 20, 0.03, dessous);
  bloc(x, NAISSANCE - 0.14, l + 0.26, 0.14, 0.24, graine + 21, 0.02, dessous);
}

/** Pilastre en harpe : pierres larges et étroites, prises dans la brique. */
function pilastre(c, { x, pilastre: l }, graine, detail) {
  const n = detail ? 8 : 1;
  const h = (CORNICHE - NAISSANCE) / n;
  for (let i = 0; i < n; i += 1) {
    const demi = l / 2 + (detail && i % 2 ? 0.11 : 0);
    c.forme('beton', pierre(rectangle(x - demi, NAISSANCE + i * h, x + demi, NAISSANCE + (i + 1) * h), 0, detail && i % 2 ? 0.1 : 0.13, 0.014, detail ? null : [1, 3]), 0, 0, 0, taillee(graine + i));
  }
}

/** Dé de pierre du garde-corps, avec sa tablette. */
function de(c, { x, pilastre: l }, graine, detail) {
  const bloc = (y, large, h, p, faces) => c.forme('beton', assise(large, h, p, 0.02, faces), x, y + h / 2, 0.19, taillee(graine));
  bloc(TABLIER + 0.02, l + 0.02, 0.92, 0.36);
  if (!detail) return;
  bloc(TABLIER + 0.02, l + 0.12, 0.16, 0.44);
  bloc(TABLIER + 0.94, l + 0.16, 0.12, 0.5, { dessous: true });
}

/** Corniche moulurée et socle du garde-corps, une dalle après l'autre. */
const PROFIL = [[-0.1, TABLIER + 0.06], [0.31, TABLIER + 0.06], [0.35, 7.42], [0.35, 7.21], [0.43, 7.17], [0.43, 7.08], [0.4, 6.99], [0.32, 6.95], [0.03, 6.93], [0.03, 6.74], [0.1, 6.71], [0.1, CORNICHE], [0, CORNICHE]];
const PROFIL_SIMPLE = [[-0.1, TABLIER + 0.06], [0.33, TABLIER + 0.06], [0.33, 7.21], [0.42, 7.17], [0.42, 6.98], [0.1, 6.9], [0.1, CORNICHE], [0, CORNICHE]];
const MODILLON = elaguer(new BoxGeometry(0.17, 0.2, 0.25), (x, y, z) => y < 0.5 && z > -0.5);
function corniche(c) {
  const n = Math.round(PORTAIL / (PAS / 4));
  const l = PORTAIL / n;
  for (let i = -n, pas = 1; i < n; i += pas) {
    const detail = pres((i + 0.5) * l);
    pas = 1;
    while (!detail && pas < 4 && i + pas < n && !pres((i + pas + 0.5) * l)) pas += 1;
    c.forme('beton', ruban([[i * l + 0.004, 0], [(i + pas) * l - 0.004, 0]], detail ? PROFIL : PROFIL_SIMPLE), 0, 0, 0, taillee(900 + i, 1.36));
    if (detail) for (let k = 0; k < 3; k += 1) c.forme('beton', MODILLON, (i + (k + 0.5) / 3) * l, 6.83, 0.15, taillee(940 + i));
  }
}

/** Briques de la façade, d'une arche à l'autre. */
function facade(c) {
  const briques = new Briquetage('#f2cfb6', patine);
  briques.surArche(GRANDE, CORNICHE, { n: 26, e: 0.2, rangs: 2 });
  for (const s of [-1, 1]) {
    for (const arc of PETITES) briques.surArche(new Arc({ ...arc, x: arc.x * s }), CORNICHE, { n: pres(arc.x * s) ? 12 : 8 });
    for (const { de: d, a } of PILES) {
      const [g, dr] = [(d + 0.12) * s, (a - 0.12) * s].sort((p, q) => p - q);
      briques.bande(g, NAISSANCE, dr, NAISSANCE, CORNICHE);
    }
  }
  // Un seul volume fait l'ombre de tout le viaduc : le mur plein, percé de la grande arche.
  const contour = new Shape([[-PORTAIL, 0], [-DEMI, 0], ...GRANDE.trace(18).reverse(), [DEMI, 0], [PORTAIL, 0], [PORTAIL, TABLIER], [-PORTAIL, TABLIER]].map((p) => new Vector2(...p)));
  const plein = new ExtrudeGeometry(contour, { depth: EPAIS, bevelEnabled: false }).translate(0, 0, -EPAIS);
  c.forme('briques', briques.geometrie(), 0, 0, 0, { couleurs: true, uvMonde: false, silhouette: plein });
}

/** Sous la grande arche : voûte de briques entre deux anneaux de pierre, murs en pierre, lanternes. */
function voute(c) {
  const [avant, arriere] = [-0.55, -EPAIS + 0.5];
  const anneau = (de, a) => ({ n: 27, court: 0.6, long: 0.6, clef: 0.9, fond: de, face: a, teinte: PIERRE, force: 1.42 });
  appareiller(c, GRANDE, { ...anneau(avant, 0.07), long: 0.78, graine: 300 });
  const joints = GRANDE.joints(27, 1.4);
  const lisse = (rang0, rang1, z0, z1, e, matiere, o) => {
    const [t0, t1] = [joints[rang0], joints[rang1]];
    const g = surface((u, v, s) => {
      const [x, y] = GRANDE.point(t0 + (t1 - t0) * u, e);
      return s.set(x, y, z0 + (z1 - z0) * v);
    }, rang1 - rang0, Math.max(1, Math.round(Math.abs(z1 - z0) / 1.2)), { ferme: false });
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i) * (z1 - z0), uv.getX(i) * 12.3);
    c.forme(matiere, g, 0, 0, 0, { uvMonde: false, silhouette: SANS_OMBRE, ...o });
  };
  lisse(0, 27, avant, arriere, 0.035, 'briques', { teinte: '#d9b7a0' });
  lisse(0, 27, arriere, -EPAIS, 0, 'beton', { teinte: PIERRE, force: 1.3 });
  // Les murs continuent les piles, derrière leur première pierre.
  const long = EPAIS + NICHE - 0.1;
  const [h, l] = [(NAISSANCE - 0.74) / 5, long / 4];
  for (const s of [-1, 1]) {
    c.dansRepere({ x: s * (DEMI + 0.1), z: long / 2 - EPAIS, ry: (-s * Math.PI) / 2 }, () => {
      const bloc = (x, y, large, haut, saillie, n) => c.forme('beton', pierre(rectangle(x - large / 2, y, x + large / 2, y + haut), -0.05, saillie, 0.016, [0, 2]), 0, 0, 0, taillee(n, 1.3));
      bloc(0, 0, long, 0.5, 0.17, 700);
      for (let i = 0; i < 5; i += 1) for (let k = i % 2 ? 0 : 0.5; k <= 4; k += 1) {
        const [x0, x1] = [Math.max(0, k - 0.5), Math.min(4, k + 0.5)];
        if (x1 > x0) bloc((x0 + x1 - 4) * (l / 2), 0.5 + i * h, (x1 - x0) * l, h, 0.1, 710 + i * 7 + k * 3);
      }
      bloc(0, NAISSANCE - 0.24, long, 0.24, 0.17, 760);
      // Derrière le joint avec la pile, pour qu'on ne voie pas au travers
      for (const x of [-long / 2, long / 2]) c.boite('beton', x, 0, 0.02, 0.3, NAISSANCE, 0.06, { ...taillee(761, 1.1), ...fin });
      // Lanternes : la nuit, le passage reste éclairé.
      for (const x of [-1.5, 1.5]) {
        c.boite('metalSombre', x, 3.42, 0.17, 0.09, 0.12, 0.34, { teinte: FONTE, ...fin });
        c.boite('enseigne', x, 3.14, 0.27, 0.15, 0.26, 0.15, { teinte: '#ffe2b0', force: 0.7, ...fin });
        c.boite('metalSombre', x, 3.4, 0.27, 0.21, 0.04, 0.21, { teinte: FONTE, ...fin });
        c.boite('metalSombre', x, 3.1, 0.27, 0.18, 0.04, 0.18, { teinte: FONTE, ...fin });
      }
    });
  }
}

/** Garde-corps en fonte entre deux dés, posé sur la corniche. */
function gardeCorps(c, x0, x1) {
  const l = x1 - x0;
  const g = new PlaneGeometry(l, 0.86);
  const { uv } = g.attributes;
  const motifs = Math.max(1, Math.round(l / 1.26));
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * motifs);
  c.forme('ferronnerie', g, (x0 + x1) / 2, TABLIER + 0.49, 0.19, { uvMonde: false, teinte: FONTE, force: 1.5 });
  c.boite('metalSombre', (x0 + x1) / 2, TABLIER + 0.9, 0.19, l, 0.07, 0.1, { teinte: FONTE, ...fin });
}

/** Ce qui dépasse du tablier : bordure de ballast, rails de la voie la plus proche, et l'autre garde-corps. */
function voie(c) {
  c.dans('viaduc', 12);
  c.boite('mat', 0, TABLIER, -EPAIS / 2, PORTAIL * 2, 0.16, EPAIS - 0.3, { teinte: '#6a6157', ...fin });
  for (const z of [-0.9, -2.3]) c.boite('metalSombre', 0, TABLIER + 0.16, z, PORTAIL * 2, 0.16, 0.07, { teinte: '#8a7a6c', ...fin });
  c.boite('peint', 0, TABLIER + 0.16, -0.34, PORTAIL * 2, 0.22, 0.12, { teinte: '#6f5f49', ...fin });
  c.boite('beton', 0, TABLIER - 0.4, -EPAIS - 0.1, PORTAIL * 2, 0.5, 0.4, taillee(970, 1.3));
  const g = new PlaneGeometry(PORTAIL * 2, 0.86);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * 88);
  c.forme('ferronnerie', g, 0, TABLIER + 0.49, -EPAIS - 0.1, { uvMonde: false, teinte: FONTE, force: 1.5 });
  c.boite('metalSombre', 0, TABLIER + 0.9, -EPAIS - 0.1, PORTAIL * 2, 0.07, 0.1, { teinte: FONTE, ...fin });
  c.dans('viaduc', MAILLE);
}

/** Une lanterne sur chaque dé qui encadre la grande arche. */
function lanterne(c, x) {
  const noir = { teinte: FONTE, ...fin };
  const y = TABLIER + 1.08;
  c.tour('metalSombre', x, y, 0.19, [[0.16, 0], [0.16, 0.05], [0.07, 0.1], [0.045, 0.2], [0.045, 0.62], [0.09, 0.66], [0.09, 0.7]], { teinte: FONTE, segments: 12 });
  c.boite('metalSombre', x, y + 0.7, 0.19, 0.34, 0.04, 0.34, noir);
  c.boite('enseigne', x, y + 0.74, 0.19, 0.26, 0.4, 0.26, { teinte: '#ffe2b0', force: 0.45, ...fin });
  for (const a of [-1, 1]) for (const b of [-1, 1]) c.boite('metalSombre', x + a * 0.145, y + 0.74, 0.19 + b * 0.145, 0.03, 0.4, 0.03, noir);
  c.forme('metalSombre', new CylinderGeometry(0.05, 0.27, 0.2, 4, 1), x, y + 1.24, 0.19, { ry: Math.PI / 4, teinte: FONTE });
  c.sphere('metalSombre', x, y + 1.38, 0.19, 0.05, { teinte: FONTE, segments: 8 });
}

/* Ce qui ferme les petites arches */

/** Fond de briques d'une arche. */
function briques(c, { x, a }, z = NICHE, teinte = '#d9b39b') {
  const mur = new Briquetage(teinte, patine);
  const [de, l] = [x - a - 0.12, (a * 2 + 0.24) / 3];
  for (let i = 0; i < 3; i += 1) mur.bande(de + i * l, 0, de + (i + 1) * l, 0, NAISSANCE + a + 0.1, z, 4);
  c.forme('briques', mur.geometrie(), 0, 0, 0, { couleurs: true, uvMonde: false, silhouette: SANS_OMBRE });
}

/** Imposte vitrée d'une arche, avec ses rayons. */
function imposte(c, { x, a }, teinte, lueur, piece) {
  const z = NICHE + 0.05;
  c.forme('interieurs', vitreInterieure(a * 2 + 0.1, a + 0.1, (piece % 4) * 256 + 4, Math.floor(piece / 4) * 256 + 60, 248, 124), x, NAISSANCE + a / 2, z, { uvMonde: false, teinte: lueur });
  c.boite('peint', x, NAISSANCE - 0.1, z + 0.05, a * 2 + 0.1, 0.18, 0.16, { teinte, ...fin });
  for (const t of [0.52, 1.05, 1.57, 2.09, 2.62]) c.boite('peint', x + Math.cos(t) * a * 0.62, NAISSANCE + Math.sin(t) * a * 0.62 - 0.025, z + 0.04, a * 0.8, 0.05, 0.05, { teinte, rz: t, ...fin });
  c.forme('peint', new TorusGeometry(a * 0.24, 0.035, 5, 10, Math.PI), x, NAISSANCE + 0.02, z + 0.05, { teinte });
}

/** Grandes portes de garage en bois, à deux battants. */
function garage(c, arc, { teinte, ferrures = '#23272a', enseigne = null, graine = 1 }) {
  const { x, a } = arc;
  const z = NICHE + 0.02;
  const haut = NAISSANCE - 0.12;
  imposte(c, arc, teinte, graine % 2 ? '#ffca80' : '#05060a', graine);
  c.boite('mat', x, 0, z - 0.06, a * 2 + 0.1, NAISSANCE, 0.03, { teinte: '#1b1d1c', ...fin });
  for (const s of [-1, 1]) {
    const n = 9;
    const l = (a - 0.03) / n;
    for (let i = 0; i < n; i += 1) c.boite('bois', x + s * (0.03 + (i + 0.5) * l), 0.04, z, l - 0.012, haut - 0.05, 0.05 + 0.006 * (i % 2), { teinte: nuance(teinte, graine * 40 + i + s * 20, 0.07), ...fin });
    const cx = x + (s * a) / 2;
    for (const y of [0.22, 1.36, haut - 0.36]) c.boite('bois', cx, y, z + 0.05, a - 0.16, 0.17, 0.045, { teinte: nuance(teinte, graine + y, 0.05), ...fin });
    const [h, large] = [0.97, a - 0.3];
    for (const y of [0.39, 1.53]) c.boite('bois', cx, y + h / 2 - 0.09, z + 0.045, Math.hypot(large, h) - 0.12, 0.14, 0.04, { teinte: nuance(teinte, graine + y + 7, 0.05), rz: s * Math.atan2(h, large), ...fin });
    for (const y of [0.27, 1.41, haut - 0.31]) c.boite('metalSombre', x + s * (a - 0.36), y, z + 0.08, 0.66, 0.06, 0.016, { teinte: ferrures, ...fin });
    c.boite('metalSombre', x + s * 0.1, 1.12, z + 0.075, 0.035, 0.3, 0.05, { teinte: ferrures, ...fin });
  }
  if (enseigne) enseigner(c, enseigne, x);
}

/** Enseigne peinte au-dessus d'une porte, tenue par deux pattes. */
function enseigner(c, cle, x) {
  const g = imprimesPlace().plan(cle, { h: 0.44 });
  const { width } = g.parameters;
  c.boite('peint', x, NAISSANCE + 0.2, -0.16, width + 0.12, 0.54, 0.05, { teinte: '#1f3230', ...fin });
  c.forme('imprimePlace', g, x, NAISSANCE + 0.47, -0.13, { uvMonde: false });
}

/** Rideau de fer baissé, avec son coffre. */
function rideau(c, arc, { teinte, enseigne }) {
  const { x, a } = arc;
  const n = 26;
  const h = (NAISSANCE - 0.1) / n;
  for (let i = 0; i < n; i += 1) c.boite('peint', x, i * h + 0.012, NICHE + 0.04, a * 2 + 0.1, h - 0.024, 0.06, { teinte: nuance(teinte, i, 0.03), ...fin });
  c.boite('mat', x, 0, NICHE, a * 2 + 0.1, NAISSANCE, 0.03, { teinte: '#2b3032', ...fin });
  c.boite('metalSombre', x, 0, NICHE + 0.09, a * 2, 0.1, 0.05, { teinte: '#3a4145', ...fin });
  imposte(c, arc, '#2b3a3d', '#05060a', 6);
  enseigner(c, enseigne, x);
}

/** Passage pour piétons : fermé par une grille, une porte de service au fond de la niche. */
function passage(c, arc, sens) {
  const { x, a } = arc;
  const fond = -1.7;
  briques(c, arc, fond, '#a98672');
  for (const s of [-1, 1]) c.boite('briques', x + s * (a + 0.05), 0, (NICHE + fond) / 2, 0.1, NAISSANCE + 0.2, NICHE - fond, { teinte: '#a98672', ...fin });
  c.boite('peint', x - sens * 0.1, 0, fond + 0.03, 1.12, 2.2, 0.08, { teinte: '#38534c', ...fin });
  c.boite('peint', x - sens * 0.1, 0.02, fond + 0.07, 0.96, 2.08, 0.05, { teinte: '#466a61', ...fin });
  c.boite('metalSombre', x - sens * 0.1 + 0.36, 1.0, fond + 0.11, 0.04, 0.16, 0.05, { teinte: '#1f2427', ...fin });
  c.boite('enseigne', x, 3.2, fond + 0.06, 0.34, 0.1, 0.08, { teinte: '#ffe2b0', ...fin });
  // La grille
  const z = -0.3;
  const noir = { teinte: FONTE, ...fin };
  for (const y of [0.08, 1.15, NAISSANCE - 0.14]) c.boite('metalSombre', x, y, z, a * 2, 0.06, 0.05, noir);
  const n = 12;
  for (let i = 0; i <= n; i += 1) {
    const px = x - a + 0.03 + (i * (a * 2 - 0.06)) / n;
    // Les barres des bords s'arrêtent sous l'imposte.
    const h = i % n ? NAISSANCE + Math.sqrt(a * a - (px - x) ** 2) - 0.03 : NAISSANCE - 0.26;
    c.boite('metalSombre', px, 0.08, z, 0.028, h - 0.08, 0.028, noir);
  }
  for (const y of [0.62, 2.0]) c.forme('metalSombre', new TorusGeometry(0.2, 0.018, 4, 14), x, y, z, noir);
  c.boite('metalSombre', x + 0.05, 1.12, z + 0.04, 0.16, 0.22, 0.06, { teinte: '#1f2427', ...fin });
}

function fermetures(c) {
  const [passageSud, ...sud] = PETITES;
  passage(c, passageSud, 1);
  garage(c, sud[0], { teinte: '#5f8f78', enseigne: 'GARAGE DU VIADUC', graine: 1 });
  rideau(c, sud[1], { teinte: '#a9b0b0', enseigne: 'CYCLES BASTIEN' });
  garage(c, sud[2], { teinte: '#7f98ac', graine: 4 });
  sud.slice(3).forEach((arc) => briques(c, arc));
  const [passageNord, ...nord] = PETITES.map((arc) => new Arc({ ...arc, x: -arc.x }));
  passage(c, passageNord, -1);
  nord.forEach((arc) => briques(c, arc));
  // Au poste électrique, une porte de service et sa grille d'aération
  const { x } = nord[0];
  c.boite('metalSombre', x, 0, NICHE + 0.05, 1.5, 2.3, 0.08, { teinte: '#7d8a86', ...fin });
  for (let i = 0; i < 9; i += 1) c.boite('metalSombre', x, 1.2 + i * 0.09, NICHE + 0.1, 1.1, 0.05, 0.03, { teinte: '#5d6a66', ...fin });
}

/** Entrée de la grande arche : panneaux, et la barre qui annonce la hauteur. */
function entree(c) {
  const e = imprimesPlace();
  const disque = (cle, x, y, z, r) => {
    c.forme('imprimePlace', e.disque(cle, r), x, y, z, { uvMonde: false });
    c.cylindre('metalSombre', x, y, z - 0.02, r + 0.004, 0.03, { teinte: '#8b9298', rx: Math.PI / 2, segments: 28, ...fin });
  };
  for (const s of [-1, 1]) {
    c.cylindre('metalSombre', s * 5, 0, 0.9, 0.03, 2.72, { teinte: '#8b9298', segments: 10 });
    disque('interdit-pietons', s * 5, 2.36, 0.95, 0.34);
  }
  const y = 4.74;
  const n = 9;
  for (let i = 0; i < n; i += 1) c.cylindre('peint', -3.3 + ((i + 0.5) * 6.6) / n, y - 3.3 / n, -0.24, 0.07, 6.6 / n, { teinte: i % 2 ? '#f4f1ea' : '#cf3b2e', rz: Math.PI / 2, segments: 12, ...fin });
  for (const s of [-1, 1]) c.cylindre('metalSombre', s * 2.5, y, -0.24, 0.014, 0.85, { teinte: '#3a4145', segments: 6, ...fin });
  disque('hauteur', VOIES.est, y + 0.42, -0.2, 0.33);
  c.boite('metalSombre', VOIES.est, y, -0.24, 0.05, 0.3, 0.04, { teinte: '#3a4145', ...fin });
  // Le millésime sur la clef, et le nom de la rue de chaque côté
  c.forme('imprimePlace', e.plan('1904', { h: 0.2 }), 0, CLEF + 0.42, 0.172, { uvMonde: false });
  for (const s of [-1, 1]) {
    c.boite('peint', s * 7.3, 5.42, 0.03, 1.44, 0.5, 0.05, { teinte: '#1c5b3f', ...fin });
    c.forme('imprimePlace', e.plan('rue-du-viaduc', { h: 0.44 }), s * 7.3, 5.67, 0.06, { uvMonde: false });
  }
}

/** Le joueur ne sort pas du quartier par là : murs pleins, et une limite à l'entrée de l'arche. */
function volumes(c) {
  for (const s of [-1, 1]) {
    for (const { de: d, a } of PILES) c.mur((s * (d + a)) / 2, 0, -EPAIS / 2 + 0.09, a - d, 9, EPAIS + 0.18);
    c.mur((s * (DEMI + PORTAIL)) / 2, 0, (-EPAIS + NICHE) / 2 + 0.05, PORTAIL - DEMI, 9, EPAIS + NICHE + 0.1);
    // La grille du passage est à fleur de mur.
    c.mur(s * PETITES[0].x, 0, -0.6, 2.2, 9, 0.7);
  }
  c.collisions.push({ x0: VIADUC.x0 - 0.35, x1: VIADUC.x1, y0: -0.4, y1: 9, z0: -DEMI, z1: DEMI, dit: 'Le tunnel est réservé aux voitures.' });
}

export function construireViaduc(c) {
  c.dans('viaduc', MAILLE);
  c.dansRepere({ x: VIADUC.x0, ry: -Math.PI / 2 }, () => {
    facade(c);
    voute(c);
    corniche(c);
    for (const s of [-1, 1]) {
      for (const [i, arc] of PETITES.entries()) {
        const detail = pres(arc.x * s);
        const n = i ? 13 : 9;
        const cote = new Arc({ ...arc, x: arc.x * s });
        if (detail) appareiller(c, cote, { n, court: 0.4, long: 0.56, clef: 0.66, fond: i ? NICHE - 0.05 : -1.75, face: 0.06, teinte: PIERRE, graine: 400 + i * 20 + s, force: 1.42 });
        else c.forme('beton', bandeau(cote, 0.45, NICHE - 0.05, 0.06), 0, 0, 0, taillee(400 + i * 20 + s));
      }
      PILES.forEach((p, i) => {
        const q = { ...p, x: p.x * s, de: s > 0 ? p.de : -p.a, a: s > 0 ? p.a : -p.de };
        const detail = pres(q.x);
        const graine = 100 * (i + 1) + (s > 0 ? 50 : 0);
        pile(c, q, graine, detail);
        pilastre(c, q, graine + 30, detail);
        de(c, q, graine + 40, detail);
        const suivante = PILES[i + 1];
        const [x0, x1] = [p.x + p.pilastre / 2, suivante ? suivante.x - suivante.pilastre / 2 : PORTAIL];
        if (x1 - x0 > 0.3) gardeCorps(c, ...[x0 * s, x1 * s].sort((u, v) => u - v));
      });
    }
    gardeCorps(c, -PILES[0].x + PILES[0].pilastre / 2, PILES[0].x - PILES[0].pilastre / 2);
    for (const s of [-1, 1]) lanterne(c, s * PILES[0].x);
    voie(c);
    sansOmbres(c, () => fermetures(c));
    entree(c);
    lierre(c, PILES[3].x, 5.6, 31, 1.1);
    lierre(c, -PILES[1].x - 0.3, 4.9, 77, 1.2);
    volumes(c);
  });
  construireAbords(c);
}
