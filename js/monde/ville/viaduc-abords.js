import { BoxGeometry } from '../../lib/three.js';
import { RUE } from '../plan.js';
import { arbre, corbeille, hasard, lampadaire, LUEURS, vitreInterieure, vitrine } from './batiments.js';
import { tracer, VIADUC } from './carte.js';
import { arc, dalle, ruban } from './formes.js';
import { appareiller, Arc, Briquetage, elaguer, SANS_OMBRE, sansOmbres } from './maconnerie.js';

/** Autour du viaduc : la rue qui tourne derrière lui, vue à travers l'arche, et les deux immeubles que traverse le métro. */

/** Façades où le viaduc entre dans les immeubles, au nord et au sud. */
export const PORTAIL = 55.5;

const fin = { solide: false };
/** Rue du fond : bords de la chaussée, plan des façades, et longueur utile de chaque côté de l'arche. */
const FOND = { x0: 58.7, x1: 65.2, facades: 68, long: 31 };
/** Pierre de bordure et caniveau : [écart, y]. La route est à droite du tracé. */
const BORDURE = [[-0.2, 0.004], [0.03, 0.012], [0.05, -0.004], [0.06, -0.125]];

function sols(c) {
  const { x0, x1, arche } = VIADUC;
  const { chaussee: r, trottoir: t } = RUE;
  // La chaussée passe sous l'arche, puis rejoint la rue du fond.
  c.boite('bitume', (RUE.x1 + x1) / 2, -0.32, 0, x1 - RUE.x1, 0.2, r * 2);
  c.boite('bitume', (x1 + FOND.x1) / 2, -0.32, 0, FOND.x1 - x1, 0.2, FOND.long * 2, fin);
  // Trottoirs, d'une pièce de la rue à la rue du fond. Leurs bords s'écartent pour laisser tourner les voitures.
  const nord = [[RUE.x1, -r], [49, -r], [51.4, -4.17], [x1, -4.52], [54.7, -5], [55.9, -5.8], [57, -7], [57.9, -8.7], [58.5, -11.4], [FOND.x0, -15], [FOND.x0, -FOND.long]];
  const sud = [[RUE.x1, r], ...arc(x1, r + 5.3, 5.3, 90, 0, 9), [FOND.x0, FOND.long]];
  for (const [bord, s] of [[tracer(nord, 1.1), -1], [sud, 1]]) {
    const devant = s * (s < 0 ? 9 : 26);
    c.forme('trottoir', dalle([...bord, [FOND.x0, s * FOND.long], [x1, s * FOND.long], [x1, s * (arche + 0.1)], [x0 + 1, s * (arche + 0.1)], [x0 + 1, devant], [x0 - 1.2, devant], [x0 - 1.2, s * t], [RUE.x1, s * t]], 0.2), 0, 0, 0);
    c.forme('beton', ruban(s < 0 ? bord : bord.slice().reverse(), BORDURE), 0, 0, 0, { teinte: '#d9d4ca' });
    c.mur((RUE.x1 + x0) / 2, -0.2, (s * (r + t)) / 2, x0 - RUE.x1, 0.2, t - r);
    c.mur(x0 - 0.1, -0.2, (s * t + devant) / 2, 2.2, 0.2, Math.abs(devant) - t);
  }
  c.boite('trottoir', (FOND.x1 + 0.2 + FOND.facades) / 2, -0.2, 0, FOND.facades - FOND.x1 - 0.2, 0.2, FOND.long * 2, fin);
  c.boite('beton', FOND.x1 + 0.1, -0.2, 0, 0.2, 0.21, FOND.long * 2, { teinte: '#d9d4ca', ...fin });
  // Marquages : l'axe des deux rues, et la ligne où l'on cède le passage
  const peinture = { teinte: '#e9e6dc', ...fin };
  for (const x of [47.8, 51.2]) c.boite('mat', x, -0.12, -1.12, 1.9, 0.004, 0.12, peinture);
  for (let z = -20; z <= 20; z += 4) if (Math.abs(z) > 5) c.boite('mat', (FOND.x0 + FOND.x1) / 2, -0.12, z, 0.12, 0.004, 2, peinture);
  for (let i = 0; i < 6; i += 1) c.boite('mat', 55.4, -0.12, -0.7 + i * 0.72, 0.2, 0.004, 0.42, peinture);
}

/** Fenêtre qu'on ne voit que de loin : les lignes de celles de la ville, à plat. */
function fenetre(c, x, y, lueur, piece) {
  const [l, h] = [1.15, 1.62];
  const plat = (dy, z, large, haut) => c.panneau('peint', x, y + dy, z, large, haut, { teinte: '#efe9de', silhouette: SANS_OMBRE });
  plat(h / 2, 0.025, l + 0.2, h + 0.16);
  c.forme('interieurs', vitreInterieure(l, h, (piece % 4) * 256 + 2, Math.floor(piece / 4) * 256 + 2, 252, 252), x, y + h / 2, 0.05, { uvMonde: false, teinte: lueur });
  plat(h / 2, 0.075, 0.06, h);
  plat(h * 0.62, 0.075, l, 0.055);
  c.forme('peint', elaguer(new BoxGeometry(l + 0.3, 0.08, 0.2), (nx, ny, nz) => nz > 0.5 || Math.abs(ny) > 0.5), x, y - 0.08, 0.1, { teinte: '#d9d2c6', silhouette: SANS_OMBRE });
}

/** Balcon : une dalle, et la fonte du garde-corps. */
function balcon(c, x, y) {
  c.forme('beton', elaguer(new BoxGeometry(1.8, 0.1, 0.7), (nx, ny, nz) => ny < 0.5 && nz > -0.5), x, y - 0.15, 0.36, { teinte: '#cfc8bd', silhouette: SANS_OMBRE });
  const fonte = { teinte: '#2c3236', uvMonde: false };
  c.panneau('ferronnerie', x, y + 0.33, 0.68, 1.8, 0.86, fonte);
  for (const s of [-1, 1]) c.panneau('ferronnerie', x + s * 0.88, y + 0.33, 0.35, 0.66, 0.86, { ...fonte, ry: (s * Math.PI) / 2 });
}

/** Rangées de fenêtres entre x0 et x1, rez-de-chaussée compris s'il n'a pas de boutique. libre(x, y) : y a-t-il de la place ici ? */
function fenetres(c, x0, x1, etages, graine, { boutique = false, balcons = 0, libre = () => true } = {}) {
  const r = hasard(graine);
  const n = Math.max(2, Math.floor((x1 - x0) / 2.7));
  const pas = (x1 - x0) / n;
  for (let e = boutique ? 0 : -1; e < etages; e += 1) for (let i = 0; i < n; i += 1) {
    const [x, y] = [x0 + pas * (i + 0.5), 3.92 + e * 3];
    const [allume, teinte, piece, orne] = [r() < 0.46, Math.floor(r() * LUEURS.length), Math.floor(r() * 8), r() < balcons];
    if (!libre(x, y)) continue;
    fenetre(c, x, y, allume ? LUEURS[teinte] : '#05060a', piece);
    if (orne && e >= 0) balcon(c, x, y);
  }
}

/** Les façades en face de l'arche, tournées vers la rue. La plus basse, au milieu, laisse voir le ciel derrière la rame. */
function facades(c) {
  const facade = (x0, x1, etages, matiere, teinte, graine, { boutique = null, balcons = 0 } = {}) => {
    const [x, l, h] = [(x0 + x1) / 2, x1 - x0, 3.2 + etages * 3];
    c.boite(matiere, x, 0, -5, l, h, 10, { teinte, ...fin });
    c.boite('beton', x, h, -5, l + 0.24, 0.32, 10.24, { teinte: '#d8d1c6', ...fin });
    c.boite('beton', x, 3.05, 0.06, l + 0.06, 0.18, 0.2, { teinte: '#d8d1c6', ...fin });
    if (boutique) vitrine(c, x0 + 0.4, x1 - 0.4, 0, 1, boutique);
    fenetres(c, x0, x1, etages, graine, { boutique: boutique !== null, balcons });
  };
  c.dansRepere({ x: FOND.facades, ry: -Math.PI / 2 }, () => {
    facade(-FOND.long, -19.6, 5, 'enduit', '#d3cbbb', 81);
    facade(-19.4, -7.2, 5, 'briques', '#ecc9b2', 82, { balcons: 0.25, boutique: { teinte: '#3d4a6b', nom: 'LIBRAIRIE', commerce: 1 } });
    facade(-7, 7.2, 3, 'enduit', '#e6d2b0', 83, { balcons: 0.5, boutique: { teinte: '#7a2f2a', store: '#a8402f', nom: 'LE TERMINUS', commerce: 3 } });
    facade(7.4, 19.8, 4, 'briques', '#e0b8a0', 84, { balcons: 0.25, boutique: { teinte: '#2f5a4a', nom: 'ÉPICERIE', commerce: 0 } });
    facade(20, FOND.long, 5, 'enduit', '#cfd0c6', 85);
  });
}

function mobilier(c) {
  const lampe = (x, z, ry) => c.dansRepere({ x, z, ry }, () => lampadaire(c, 0, 0, 1));
  lampe(65.8, -6.4, -Math.PI / 2);
  lampe(57.6, 13.2, Math.PI / 2);
  arbre(c, 66.6, 5, { graine: 611, taille: 1 });
  arbre(c, 66.6, -13.4, { graine: 647, taille: 1.06 });
  arbre(c, 55.8, 10.4, { graine: 683, taille: 0.96 });
  corbeille(c, 66.2, 1.6);
}

/**
 * Immeuble traversé par le viaduc. Repère : la façade est en z = 0 et regarde +z, la voie passe en x = 0.
 * Le tunnel est assez long pour cacher la rame entière quand elle attend.
 */
function immeublePerce(c, { gauche, droite, etages, matiere, teinte, graine }) {
  const { y: tablier, long } = VIADUC;
  const profond = long - PORTAIL;
  const h = 3.2 + etages * 3;
  const [demi, bas, haut] = [2.62, tablier - 0.5, 12.4];
  const mur = { teinte, ...fin };
  c.boite(matiere, (gauche - demi) / 2, 0, -profond / 2, -demi - gauche, h, profond, mur);
  c.boite(matiere, (droite + demi) / 2, 0, -profond / 2, droite - demi, h, profond, mur);
  c.boite(matiere, 0, haut, -profond / 2, demi * 2, h - haut, profond, mur);
  c.boite('mat', 0, bas, -profond + 0.1, demi * 2, haut - bas, 0.1, { teinte: '#050505', ...fin });
  c.boite('beton', (gauche + droite) / 2, h, -profond / 2, droite - gauche + 0.24, 0.32, profond + 0.24, { teinte: '#d8d1c6', ...fin });
  // Le portail : une arche de pierre dans la façade
  const portail = new Arc({ y: 10.6, a: demi, b: 1.3 });
  appareiller(c, portail, { n: 13, court: 0.5, long: 0.5, clef: 0.8, fond: -1, face: 0.08, teinte: '#f3e6cd', force: 1.42, graine });
  c.forme(matiere, new Briquetage(teinte, () => [1, 1, 1]).surArche(portail, haut + 0.02, { n: 12, z: 0.004, rangs: 1 }).geometrie(), 0, 0, 0, { couleurs: true, uvMonde: false });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i += 1) c.boite('beton', s * (demi + 0.16), bas + i * 0.594, -0.2, i % 2 ? 0.42 : 0.6, 0.58, 0.56, { teinte: '#f3e6cd', force: 1.4, ...fin });
  fenetres(c, gauche, droite, etages, graine, { libre: (x, y) => Math.abs(x) > demi + 1.1 || y > haut + 0.3 });
}

export function construireAbords(c) {
  c.dans('viaduc', 3.4);
  sols(c);
  const { facades: plan, long } = FOND;
  sansOmbres(c, () => facades(c), [10, 18, long - 7.2, plan + 5, 0, -(long + 7.2) / 2], [10, 12, 14.4, plan + 5, 0, 0], [10, 16, long - 7.2, plan + 5, 0, (long + 7.2) / 2]);
  mobilier(c);
  const { x } = VIADUC;
  c.dansRepere({ x, z: -PORTAIL }, () => immeublePerce(c, { gauche: -10.5, droite: 8.5, etages: 6, matiere: 'enduit', teinte: '#dcc7a6', graine: 91 }));
  c.dansRepere({ x, z: PORTAIL, ry: Math.PI }, () => immeublePerce(c, { gauche: -8.5, droite: 10.5, etages: 5, matiere: 'briques', teinte: '#e6c2ab', graine: 92 }));
  // Leurs voisins, qu'on ne voit que de loin
  c.dans('lointain', 0);
  for (const [px, pz, l, h, p, teinte] of [[31.5, -63, 16, 17, 13, '#c3b4a2'], [31, 63, 17, 20, 13, '#b9a896'], [13, 65, 16, 15, 14, '#c3c6cc']]) c.boite('tourLogements', px, -1, pz, l, h, p, { teinte, ...fin });
}
