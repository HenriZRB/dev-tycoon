import { ConeGeometry, CylinderGeometry } from '../../../lib/three.js';
import { hasard } from '../../ville/batiments.js';
import { batteries, cheminU, cheminV, climatiseur, echelle, extincteur, gaine, marquages, sortie } from '../outils.js';
import { devanture } from './facades.js';
import { coller } from './imprimes.js';

/** Le grand silo : quatre tours de béton au-dessus de la porte, et dedans, les entonnoirs qui versaient le blé. */

const BLE = '#d9a63c';
const CUVES = [-9.1, -3.05, 3.05, 9.1];

const portail = ({ porte: { l, h } }) => ({ de: -l / 2, a: l / 2, bas: 0, haut: h });

/** Dehors : le socle, puis quatre cuves de trente mètres et la galerie qui les coiffe. */
export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const alea = hasard(88);
  const trou = portail(h);
  const beton = { teinte: '#cbc5b8' };
  r.largeur('beton', 0.2, 0.4, 0, H, l, [trou], beton);
  r.boite('beton', 0, 0, p - 0.2, l, H, 0.4, beton);
  for (const s of [-1, 1]) r.boite('beton', s * (l / 2 - 0.2), 0, p / 2, 0.4, H, p, beton);
  r.boite('beton', 0, H, p / 2, l + 0.3, 0.5, p + 0.3, { teinte: '#b9b3a6', solide: false });
  const haut = 21;
  for (const u of CUVES) for (const v of [3.6, 9.8]) {
    r.cylindre('beton', u, H + 0.5, v, 3.02, haut, { teinte: v > 5 ? '#c4beb1' : '#d6d0c3', solide: false, segments: 26 });
    for (const y of [5.5, 11, 16.5]) if (v < 5) r.cylindre('beton', u, H + y, v, 3.07, 0.22, { teinte: '#b9b3a6', solide: false, segments: 26 });
  }
  r.boite('beton', 0, H + haut + 0.5, 6.7, l + 0.4, 3.2, 8, { teinte: '#d6d0c3', solide: false });
  for (let u = -11; u <= 11; u += 2.2) r.boite('fenetres', u, H + haut + 1.6, 2.68, 1.1, 1.1, 0.05, { teinte: alea() < 0.5 ? '#ffca80' : '#05060a', solide: false });
  r.boite('peint', 0, H + haut + 3.7, 6.7, l + 1, 0.3, 8.6, { teinte: '#8f3f2c', solide: false });
  // L'élévateur sur le côté, son toit et l'échelle
  r.boite('beton', l / 2 - 1.6, H + haut + 3.9, 7.4, 3.2, 4.4, 3.4, { teinte: '#cbc5b8', solide: false });
  r.boite('peint', l / 2 - 1.6, H + haut + 8.3, 7.4, 3.7, 0.26, 3.9, { teinte: '#8f3f2c', solide: false });
  r.boite('lumineux', l / 2 - 1.6, H + haut + 8.6, 7.4, 0.4, 0.4, 0.4, { teinte: '#ff3b30', force: 1.5, solide: false });
  // Épis et lettres peints sur les cuves, une par lettre
  const [, yp, zp] = r.monde(0, H + 13, 3.6 - 3.04);
  for (const u of CUVES.slice(0, 2)) coller(r.c, 'epi', { h: 6 }, r.monde(u, 0, 0)[0], yp, zp + 0.05, { teinte: BLE });
  coller(r.c, 'silo', { l: 8.4 }, r.monde(6.05, 0, 0)[0], yp + 0.2, zp + 0.62, { teinte: '#8f3f2c' });
  // Auvent, bandeau ocre, trémies de chargement sur le côté
  r.boite('beton', 0, 5.98, -0.9, 9.4, 0.26, 2.2, { teinte: '#b9b3a6', solide: false });
  r.boite('peint', 0, 7.2, -0.012, l + 0.02, 0.6, 0.03, { teinte: BLE, solide: false });
  for (const s of [-1, 1]) for (const u of [6.2, 10]) {
    r.boite('fenetres', s * u, 2.2, -0.01, 1.6, 2.4, 0.04, { teinte: '#ffca80', solide: false });
    for (const d of [-0.4, 0.4]) r.boite('metalSombre', s * u + d, 2.2, -0.03, 0.05, 2.4, 0.04, { teinte: '#33383d', solide: false });
    r.boite('beton', s * u, 2.05, -0.06, 1.9, 0.15, 0.3, { teinte: '#b9b3a6', solide: false });
  }
  gaine(r, [[-l / 2 - 0.5, 0.4, 6], [-l / 2 - 0.5, H + 8, 6], [-l / 2 + 1.4, H + 11.6, 6]], 0.34, { teinte: '#a9b0b4', colliers: 2.6 });
  devanture(r, h, lampes, { cadre: '#8f3f2c', service: { u: -3.9, teinte: '#8f3f2c' }, appliques: [[-3.6, 5.1], [3.6, 5.1], [-9, 5.1], [9, 5.1]], numero: [7, 4.5, 5.0, 1.4, '#8f3f2c'], saillie: 0.02 });
}

export function dedans(r, h) {
  const { l, p, h: H } = h;
  const trou = portail(h);
  r.boite('betonPoli', 0, -0.2, p / 2, l - 0.7, 0.2, p - 0.1, { teinte: '#b5aa98' });
  const mur = { teinte: '#d8d1c3', solide: false };
  r.largeur('beton', 0.44, 0.08, 0, H, l - 0.8, [trou], mur);
  r.boite('beton', 0, 0, p - 0.44, l - 0.8, H, 0.08, mur);
  for (const s of [-1, 1]) {
    r.boite('beton', s * (l / 2 - 0.44), 0, p / 2, 0.08, H, p - 0.8, mur);
    r.boite('peint', s * (l / 2 - 0.485), 0, p / 2, 0.012, 1.3, p - 0.9, { teinte: '#8f3f2c', solide: false });
    r.boite('peint', s * (l / 2 - 0.485), 1.3, p / 2, 0.014, 0.1, p - 0.9, { teinte: BLE, solide: false });
    for (let v = 3.9; v < p - 1; v += 7) r.boite('beton', s * (l / 2 - 0.62), 0, v, 0.32, H, 0.5, { teinte: '#c9c2b4', solide: false });
  }
  r.boite('beton', 0, H - 0.12, p / 2, l - 0.8, 0.12, p - 0.8, { teinte: '#cfc8ba', solide: false });
  // Poteaux ronds et leurs chapiteaux évasés, bagues jaunes et noires
  for (const v of [7.4, 14.4, 21.4]) for (const s of [-1, 1]) {
    r.cylindre('beton', s * 5.6, 0, v, 0.42, H - 1.2, { teinte: '#d2cbbd', solide: false, segments: 22 });
    r.cylindre('beton', s * 5.6, H - 1.2, v, 0.42, 1.1, { haut: 1.25, teinte: '#d2cbbd', solide: false, segments: 22 });
    for (let i = 0; i < 4; i += 1) r.cylindre('peint', s * 5.6, 0.1 + i * 0.28, v, 0.428, 0.28, { teinte: i % 2 ? '#23262a' : '#e9b52c', solide: false, segments: 22 });
    r.mur(s * 5.6, 0, v, 0.84, H, 0.84);
  }
  // Six entonnoirs de tôle au plafond, leur vanne et leur goulotte
  for (const u of [0, -9.2, 9.2]) for (const v of [8.6, 17.6]) {
    const k = u ? 0.86 : 1.1;
    r.forme('metalSombre', new CylinderGeometry(2.35 * k, 0.42, 2.5, 24, 3, true), u, H - 1.36, v, { teinte: '#a8987c' });
    for (const [y, c] of [[H - 0.4, 2.12], [H - 1.4, 1.36], [H - 2.4, 0.6]]) r.forme('metalSombre', new CylinderGeometry(c * k + 0.06, c * k - 0.06, 0.12, 24, 1, true), u, y, v, { teinte: '#7d705a' });
    for (let i = 0; i < 6; i += 1) r.boite('metalSombre', u + Math.cos(i * 1.047) * 1.36 * k, H - 1.45, v + Math.sin(i * 1.047) * 1.36 * k, 0.07, 1.4, 0.07, { teinte: '#7d705a', solide: false, ry: -i * 1.047 });
    r.cylindre('metalSombre', u, H - 3.35, v, 0.44, 0.75, { teinte: '#8f3f2c', solide: false, segments: 18 });
    r.boite('metalSombre', u, H - 3.12, v, 1.5, 0.16, 0.6, { teinte: '#4a5157', solide: false });
    r.cylindre('laque', u + 0.95, H - 3.16, v, 0.24, 0.05, { teinte: '#c8342a', solide: false, segments: 18, rz: Math.PI / 2 });
    r.cylindre('metalSombre', u, H - 4.0, v, 0.27, 0.68, { teinte: '#a8987c', solide: false, segments: 16 });
    // Une couronne de lumière autour de chaque goulotte
    r.boite('lumineux', u, H - 3.42, v, 1.0, 0.03, 0.12, { teinte: '#ffd59a', force: 5, solide: false });
    r.boite('lumineux', u, H - 3.42, v, 0.12, 0.03, 1.0, { teinte: '#ffd59a', force: 5, solide: false });
    r.eclairer(u, H - 3.5, v, 1.1, 1.1, { teinte: '#ffcf92', force: 5 });
  }
  for (const s of [-1, 1]) for (const v of [4, 11, 18, 24.6]) r.neon(s * 8.3, 5.2, v, 2.4, H, { teinte: '#ffe2b8', force: 5, corps: '#8f3f2c' });
  // La passerelle de contrôle, le long du mur de gauche
  r.boite('grille', -11.4, 5.9, p / 2, 1.3, 0.02, p - 1.4, { teinte: '#8d959c', solide: false, uvEchelle: 0.2 });
  for (const d of [-0.62, 0.62]) r.boite('metalSombre', -11.4 + d, 5.82, p / 2, 0.08, 0.16, p - 1.4, { teinte: BLE, solide: false });
  for (let v = 1.2; v < p - 0.7; v += 1.9) r.boite('metalSombre', -10.8, 5.95, v, 0.04, 1.05, 0.04, { teinte: BLE, solide: false });
  for (const y of [6.5, 7.0]) r.boite('metalSombre', -10.8, y, p / 2, 0.04, 0.05, p - 1.4, { teinte: BLE, solide: false });
  echelle(r, -10.7, p - 3.1, 0, 6.9, -1, BLE);
  marquages(r, h, '#e9b52c');
  for (const s of [-1, 1]) cheminV(r, s * 11.6, 3.8, p - 0.9, 2.92, '#a9b0b4');
  cheminV(r, 0, 6, p - 0.9, 2.92, '#a9b0b4');
  cheminU(r, -11.7, 11.7, p - 1, 2.92, '#a9b0b4');
  batteries(r, 8.0, p - 1.05, 2, 0, '#5b4a38');
  climatiseur(r, 9.75, p - 1.05, { teinte: '#d8d1c3' });
  // Le dernier tas de blé, et la pelle plantée dedans
  r.forme('mat', new ConeGeometry(1.5, 0.95, 26, 4), -8.9, 0.47, p - 1.6, { teinte: '#e0b04c' });
  r.forme('mat', new ConeGeometry(0.9, 0.5, 20, 2), -7.6, 0.25, p - 1.45, { teinte: '#d6a440' });
  r.mur(-8.5, 0, p - 1.4, 3.4, 0.7, 1.3);
  r.tube('bois', [-8.6, 0.6, p - 1.75], [-8.2, 1.95, p - 2.05], 0.02, { teinte: '#a9713f', segments: 8 });
  for (let i = 0; i < 5; i += 1) r.boite('tissu', -6.3 + (i % 3) * 0.55 - (i > 2 ? -0.27 : 0), i > 2 ? 0.26 : 0, p - 1.0, 0.52, 0.28, 0.8, { teinte: '#d8c49a', solide: false, arrondi: 0.1 });
  extincteur(r, l / 2 - 0.62, 3.1, 1);
  sortie(r, 0, h.porte.h + 0.7, 0.52);
  return r.lumiere({ niveau: 1.1, jour: 1, clarte: 0.45, surface: 2300 });
}
