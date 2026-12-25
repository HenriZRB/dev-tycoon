import { hasard } from '../../ville/batiments.js';
import { lampe } from '../eclairage.js';
import { batteries, bureau, cheminU, cheminV, climatiseur, extincteur, gaine, marquages, sortie } from '../outils.js';
import { devanture } from './facades.js';
import { coller } from './imprimes.js';

/** Le terminal : le plus grand hangar du port, noir et blanc, avec son pont roulant jaune et sa ligne de tri qui ne s'arrête jamais. */

const JAUNE = '#f2b71f';
const NOIR = '#1b1e22';
const BLANC = '#eef0ef';

const portail = ({ porte: { l, h } }) => ({ de: -l / 2, a: l / 2, bas: 0, haut: h });

/** Dehors : panneaux noirs, bandeau vitré, grandes écailles blanches. */
export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const trou = portail(h);
  const noir = { teinte: '#2b3036' };
  r.largeur('peint', 0.12, 0.24, 0, 6.6, l, [trou], noir);
  r.boite('peint', 0, 8.6, 0.12, l, H + 1.0 - 8.6, 0.24, noir);
  r.boite('vitrine', 0, 6.6, 0.12, 28.4, 2, 0.03, { solide: false });
  for (let u = -14.2; u <= 14.21; u += 2.03) r.boite('peint', u, 6.6, 0.1, 0.12, 2, 0.2, { teinte: NOIR, solide: false });
  r.boite('peint', 0, 0, p - 0.12, l, H + 1, 0.24, noir);
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l / 2 - 0.12), 0, p / 2, 0.24, H + 1, p, noir);
    for (let i = 0; i < 8; i += 1) r.boite('peint', s * (l / 2 + 0.16), 0.5, 2.1 + i * 3.95, 0.09, H + 0.1, 2.9, { teinte: BLANC, solide: false, ry: s * 0.09 });
    // Écailles blanches de chaque côté du portail, une ligne de lumière entre chacune
    for (let i = 0; i < 4; i += 1) {
      const u = s * (5.6 + i * 2.35);
      r.boite('peint', u, 0.35, -0.12, 2.0, 5.95, 0.1, { teinte: BLANC, solide: false, ry: s * 0.12 });
      r.boite('ligne', u + s * 1.17, 0.35, -0.03, 0.06, 5.95, 0.04, { teinte: '#ffd08a', solide: false });
    }
    lampes.push(lampe(...r.monde(s * 9, 5.4, -0.9), 8, 0.2, { teinte: '#ffd69a', force: 4.6 }));
  }
  r.boite('beton', 0, H + 0.1, p / 2, l - 0.4, 0.25, p - 0.4, { teinte: '#9aa0a4', solide: false });
  for (let i = 0; i < 3; i += 1) for (const s of [-1, 1]) {
    r.boite('peint', s * 7, H + 0.35, 6.5 + i * 8.5, 5.4, 2.1, 3.6, { teinte: '#c9ced1', solide: false });
    for (const d of [-1.35, 1.35]) r.cylindre('mat', s * 7 + d, H + 2.45, 6.5 + i * 8.5, 1.1, 0.14, { teinte: '#23272b', solide: false, segments: 22 });
  }
  gaine(r, [[-1.8, H + 1.2, 4], [-1.8, H + 1.2, p - 3]], 0.4, { teinte: '#b9c0c5', colliers: 2.4 });
  devanture(r, h, lampes, { cadre: JAUNE, avance: 0.1, nom: { cle: 'terminal', l: 9.6, y: 9.52, teinte: '#ffffff', neon: true }, numero: [8, -3.95, 5.2, 1.5, '#ffffff'], saillie: 0.16 });
}

/** Dedans : sol clair, voies jaunes et noires, portiques blancs. */
export function dedans(r, h) {
  const { l, p, h: H } = h;
  const trou = portail(h);
  r.boite('laque', 0, -0.2, p / 2, l - 0.4, 0.2, p - 0.1, { teinte: '#c9cdce' });
  const mur = { teinte: '#e6e9e9', solide: false };
  r.largeur('peint', 0.29, 0.08, 0, 6.6, l - 0.5, [trou], mur);
  r.boite('peint', 0, 8.6, 0.29, l - 0.5, H - 8.6, 0.08, mur);
  r.boite('peint', 0, 0, p - 0.29, l - 0.5, H, 0.08, mur);
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l / 2 - 0.29), 0, p / 2, 0.08, H, p - 0.5, mur);
    r.boite('peint', s * (l / 2 - 0.335), 0, p / 2, 0.012, 1.5, p - 0.6, { teinte: '#2b3036', solide: false });
    r.boite('peint', s * (l / 2 - 0.335), 1.5, p / 2, 0.014, 0.14, p - 0.6, { teinte: JAUNE, solide: false });
  }
  r.boite('peint', 0, H - 0.08, p / 2, l - 0.5, 0.07, p - 0.5, { teinte: '#dfe3e4', solide: false });
  for (let i = 0; i < 6; i += 1) {
    const v = 2.6 + i * 5.4;
    for (const s of [-1, 1]) {
      r.boite('metalSombre', s * (l / 2 - 0.55), 0, v, 0.42, H, 0.3, { teinte: BLANC, solide: false });
      r.boite('metalSombre', s * (l / 2 - 1.5), H - 1.0, v, 2.1, 0.2, 0.26, { teinte: BLANC, rz: -s * 0.42, solide: false });
    }
    r.boite('metalSombre', 0, H - 0.62, v, l - 0.8, 0.46, 0.24, { teinte: BLANC, solide: false });
  }
  // Longues lignes de lumière, d'un bout à l'autre
  for (const u of [-9.2, -5, 0, 5, 9.2]) for (const v of [5.3, 15.7, 26]) {
    r.boite('peint', u, 7.18, v, 0.3, 0.07, 9.2, { teinte: '#2b3036', solide: false });
    r.boite('lumineux', u, 7.165, v, 0.22, 0.014, 9.1, { teinte: '#f4f8ff', force: 4.4, solide: false });
    r.eclairer(u, 7.12, v, 0.3, 9.1, { teinte: '#f0f5ff', force: 4.4 });
    for (const d of [-3.6, 3.6]) r.cylindre('metalSombre', u, 7.25, v + d, 0.01, H - 7.4, { teinte: '#6f777d', solide: false, segments: 5 });
  }
  r.jour(0, 7.6, 0.4, 28, 2, [0, 0, 1]);
  marquages(r, h, '#23262a');
  for (const u of [-9.2, 9.2, -1.7, 1.7]) r.boite('mat', u, 0, 13, 0.12, 0.0022, 20, { teinte: JAUNE, solide: false });
  for (let i = 0; i < 9; i += 1) r.boite('mat', -3.2 + i * 0.8, 0, 3.3, 0.42, 0.0022, 1.1, { teinte: i % 2 ? '#23262a' : JAUNE, solide: false });
  for (const [k, u] of [[1, -9.2], [2, 0], [3, 9.2]]) { const [x, , z] = r.monde(u, 0, 4.6); coller(r.c, `n${k}`, { h: 1.7 }, x, 0.004, z, { rx: -Math.PI / 2, teinte: '#23262a' }); }
  for (const s of [-1, 1]) cheminV(r, s * 13.47, 4.2, p - 0.8, 2.92, JAUNE);
  for (const u of [-5, 5]) cheminV(r, u, 6, p - 0.8, 2.92, JAUNE);
  cheminU(r, -13.6, 13.6, p - 0.9, 2.92, JAUNE);
  pontRoulant(r, l, H);
  ligneDeTri(r, hasard(404));
  cabine(r, 9.4, 29.6);
  climatiseur(r, 13.0, p - 0.95);
  extincteur(r, l / 2 - 0.5, 3.2, 1);
  extincteur(r, -l / 2 + 0.5, 3.2, -1);
  sortie(r, 0, h.porte.h + 0.7, 0.38);
  return r.lumiere({ niveau: 0.92, jour: 1, clarte: 0.58, surface: 3000 });
}

/** Le pont roulant : deux poutres jaunes d'un mur à l'autre, le treuil, et le crochet qui pend. */
function pontRoulant(r, l, H) {
  const y = H - 1.75;
  for (const s of [-1, 1]) {
    r.boite('metalSombre', s * (l / 2 - 1.0), y - 0.36, 16, 0.3, 0.34, 30, { teinte: '#4a5157', solide: false });
    r.boite('peint', s * (l / 2 - 1.05), y, 19, 0.5, 0.5, 3.4, { teinte: JAUNE, solide: false });
  }
  for (const d of [-0.95, 0.95]) {
    r.boite('peint', 0, y + 0.1, 19 + d, l - 2.2, 0.72, 0.34, { teinte: JAUNE, solide: false });
    for (let i = 0; i < 12; i += 1) r.boite('mat', -11.6 + i * 2.1, y + 0.12, 19 + d * 1.185, 0.5, 0.68, 0.01, { teinte: NOIR, solide: false, rz: 0 });
  }
  r.boite('peint', 3.4, y + 0.82, 19, 1.9, 0.6, 2.4, { teinte: '#c8342a', solide: false });
  r.cylindre('metalSombre', 3.4, y + 0.55, 19, 0.34, 1.5, { teinte: '#33383d', solide: false, segments: 18, rx: Math.PI / 2 });
  for (const s of [-0.16, 0.16]) r.cylindre('mat', 3.4 + s, 4.2, 19, 0.018, y - 3.4, { teinte: NOIR, solide: false, segments: 5 });
  r.boite('peint', 3.4, 3.7, 19, 0.6, 0.55, 0.32, { teinte: JAUNE, solide: false });
  // Le crochet, en cinq morceaux
  for (const [du, dy, l0, rz] of [[0, 3.42, 0.3, 0], [0.09, 3.2, 0.26, 0.5], [0.05, 3.02, 0.24, -0.6], [-0.1, 2.98, 0.22, -1.5], [-0.2, 3.08, 0.18, -2.4]]) r.boite('metalSombre', 3.4 + du, dy, 19, 0.09, l0, 0.09, { teinte: '#33383d', solide: false, rz });
}

/** La ligne de tri : un tapis en U, ses cartons, et deux portiques qui les scannent. */
function ligneDeTri(r, alea) {
  const rouleaux = (u, v, long, enV) => {
    const [a, b] = enV ? [0.86, long] : [long, 0.86];
    r.boite('metalSombre', u, 0.62, v, a, 0.14, b, { teinte: '#4a5157', solide: false });
    r.boite('mat', u, 0.76, v, a - 0.14, 0.02, b - 0.02, { teinte: '#1c1f23', solide: false });
    for (let d = -long / 2 + 0.4; d <= long / 2 - 0.3; d += 1.3) for (const s of [-0.36, 0.36]) r.boite('metalSombre', u + (enV ? s : d), 0, v + (enV ? d : s), 0.07, 0.62, 0.07, { teinte: '#8d959c', solide: false });
    for (const s of [-0.43, 0.43]) r.boite('peint', u + (enV ? s : 0), 0.74, v + (enV ? 0 : s), enV ? 0.05 : long, 0.09, enV ? long : 0.05, { teinte: JAUNE, solide: false });
    for (let d = -long / 2 + 0.6; d < long / 2 - 0.4; d += 0.95 + alea() * 0.6) {
      const [bl, bh] = [0.34 + alea() * 0.24, 0.2 + alea() * 0.26];
      r.boite('carton', u + (enV ? 0 : d), 0.78, v + (enV ? d : 0), bl, bh, bl * 0.85, { solide: false, ry: (alea() - 0.5) * 0.3 });
    }
  };
  rouleaux(-9, 28.3, 5.8, false);
  rouleaux(-9, 30.5, 5.8, false);
  rouleaux(-11.5, 29.4, 1.4, true);
  r.mur(-9, 0, 29.4, 6, 1.0, 3);
  for (const v of [28.3, 30.5]) {
    for (const s of [-0.62, 0.62]) r.boite('peint', -8.2, 0, v + s, 0.5, 1.75, 0.12, { teinte: BLANC, solide: false });
    r.boite('peint', -8.2, 1.7, v, 0.5, 0.22, 1.36, { teinte: BLANC, solide: false });
    r.boite('lumineux', -8.2, 1.68, v, 0.3, 0.02, 1.0, { teinte: '#ff5a4a', force: 2.2, solide: false });
  }
}

/** La cabine de contrôle, sur pilotis, au fond à droite : elle voit tout le hangar. */
function cabine(r, u, v) {
  for (const a of [-2.5, 2.5]) for (const b of [-1.1, 1.1]) r.boite('metalSombre', u + a, 0, v + b, 0.18, 3.2, 0.18, { teinte: '#2b3036', solide: false });
  r.boite('peint', u, 3.2, v, 5.6, 0.18, 2.7, { teinte: JAUNE, solide: false });
  r.boite('peint', u, 3.38, v, 5.5, 0.85, 2.6, { teinte: BLANC, solide: false });
  r.boite('vitrine', u, 4.23, v - 1.29, 5.4, 1.25, 0.03, { solide: false });
  for (const s of [-1, 1]) r.boite('vitrine', u + s * 2.73, 4.23, v, 0.03, 1.25, 2.5, { solide: false });
  for (const a of [-2.7, -0.9, 0.9, 2.7]) r.boite('peint', u + a, 4.23, v - 1.29, 0.09, 1.25, 0.09, { teinte: '#2b3036', solide: false });
  r.boite('peint', u, 5.48, v, 5.8, 0.2, 2.9, { teinte: BLANC, solide: false });
  r.boite('lumineux', u, 5.46, v, 4.6, 0.02, 0.14, { teinte: '#ffe2b4', force: 3.4, solide: false });
  for (const a of [-1.4, 0, 1.4]) {
    r.boite('plastique', u + a, 4.3, v - 0.6, 0.9, 0.5, 0.04, { teinte: '#111316', solide: false });
    r.boite('lumineux', u + a, 4.33, v - 0.578, 0.84, 0.44, 0.006, { teinte: a ? '#5fe0ff' : '#6dffb0', force: 1.1, solide: false });
  }
  batteries(r, u - 1.2, v + 0.5, 2, 0, '#3b4147');
  bureau(r, u + 1.5, v + 0.4, { l: 1.7 });
  r.mur(u, 0, v, 5.6, 6, 2.6);
}
