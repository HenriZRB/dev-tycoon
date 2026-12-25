import { ConeGeometry, IcosahedronGeometry, SphereGeometry } from '../../../lib/three.js';
import { hasard } from '../../ville/batiments.js';
import { batteries, cheminU, cheminV, climatiseur, extincteur, gaine, marquages, sortie } from '../outils.js';
import { devanture } from './facades.js';
import { coller } from './imprimes.js';

/** La chambre froide : panneaux isolants blancs, évaporateurs givrés, lanières à l'entrée, lumière de glacier. Et Marcel, qui n'a jamais fondu. */

const BLEU = '#2f86b8';

const portail = ({ porte: { l, h } }) => ({ de: -l / 2, a: l / 2, bas: 0, haut: h });

/** Dehors : panneaux verticaux, large bande bleue, flocon géant. */
export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const trou = portail(h);
  const blanc = { teinte: '#eef2f4' };
  r.largeur('peint', 0.12, 0.24, 0, H + 0.7, l, [trou], blanc);
  r.boite('peint', 0, 0, p - 0.12, l, H + 0.7, 0.24, blanc);
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l / 2 - 0.12), 0, p / 2, 0.24, H + 0.7, p, blanc);
    for (let v = 1.2; v < p; v += 1.2) r.boite('mat', s * (l / 2 + 0.002), 0.3, v, 0.012, H + 0.4, 0.02, { teinte: '#b9c4ca', solide: false });
    r.boite('peint', s * (l / 2 + 0.006), 0.9, p / 2, 0.016, 0.55, p, { teinte: BLEU, solide: false });
  }
  for (let u = -l / 2 + 1.2; u < l / 2 - 0.2; u += 1.2) if (Math.abs(u) > trou.a + 0.5) r.boite('mat', u, 0.3, -0.004, 0.02, H + 0.4, 0.012, { teinte: '#b9c4ca', solide: false });
  for (const s of [-1, 1]) r.boite('peint', s * (l / 2 + trou.a + 0.55) / 2, 0.9, -0.008, l / 2 - trou.a - 0.55, 0.55, 0.016, { teinte: BLEU, solide: false });
  r.boite('peint', 0, H + 0.7, p / 2, l + 0.16, 0.14, p + 0.16, { teinte: BLEU, solide: false });
  r.boite('beton', 0, H + 0.1, p / 2, l - 0.4, 0.2, p - 0.4, { teinte: '#b9bfc2', solide: false });
  // Coussins de quai autour du portail
  for (const s of [-1, 1]) r.boite('mat', s * (trou.a + 0.34), 0, -0.2, 0.42, trou.haut + 0.3, 0.34, { teinte: '#1c1e21', arrondi: 0.1 });
  r.boite('mat', 0, trou.haut + 0.06, -0.2, h.porte.l + 1.1, 0.42, 0.34, { teinte: '#1c1e21', solide: false, arrondi: 0.1 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) r.boite('peint', s * (trou.a + 0.34), 0.25 + i * 0.5, -0.375, 0.4, 0.2, 0.01, { teinte: '#e9b52c', solide: false });
  // Groupes froids sur le toit, et leurs tuyaux givrés
  for (const [u, v] of [[-3.6, 4], [3.6, 4], [-3.6, 10.5], [3.6, 10.5]]) {
    r.boite('peint', u, H + 0.3, v, 3.6, 1.5, 2.2, { teinte: '#cfd8dc', solide: false });
    for (const d of [-0.9, 0.9]) {
      r.cylindre('mat', u + d, H + 1.8, v, 0.72, 0.1, { teinte: '#23282d', solide: false, segments: 20 });
      r.boite('metalSombre', u + d, H + 1.91, v, 1.3, 0.02, 0.05, { teinte: '#8d959c', solide: false });
    }
    r.boite('mat', u, H + 0.5, v - 1.11, 3.3, 1.1, 0.03, { teinte: '#5c6870', solide: false });
  }
  gaine(r, [[l / 2 + 0.25, 0.3, 3], [l / 2 + 0.25, H + 0.9, 3], [3.6, H + 0.9, 3]], 0.13, { teinte: '#f3f8fa', matiere: 'peint', colliers: 1.1 });
  devanture(r, h, lampes, { cadre: null, service: { u: l / 2 - 1.4, teinte: BLEU }, appliques: [[-4.6, 3.0], [4.6, 3.0]], nom: { cle: 'chambreFroide', l: 4.2, y: 1.18, u: -4.95, teinte: '#ffffff' }, numero: [2, 6.5, 4.6, 1.0, BLEU] });
  const [x, y, z] = r.monde(-5.6, 3.7, -0.02);
  coller(r.c, 'flocon', { l: 2.4 }, x, y, z, { teinte: BLEU });
}

export function dedans(r, h) {
  const { l, p, h: H } = h;
  const alea = hasard(17);
  const trou = portail(h);
  r.boite('laque', 0, -0.2, p / 2, l - 0.2, 0.2, p - 0.02, { teinte: '#a9c6d4' });
  const mur = { teinte: '#eaf3f7', solide: false };
  r.largeur('peint', 0.28, 0.08, 0, H, l - 0.48, [trou], mur);
  r.boite('peint', 0, 0, p - 0.28, l - 0.48, H, 0.08, mur);
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l / 2 - 0.28), 0, p / 2, 0.08, H, p - 0.5, mur);
    r.boite('peint', s * (l / 2 - 0.35), 0, p / 2, 0.07, 0.42, p - 0.6, { teinte: '#c3d3da', solide: false });
    for (let v = 1.5; v < p - 0.4; v += 1.2) r.boite('mat', s * (l / 2 - 0.325), 0.42, v, 0.008, H - 0.42, 0.014, { teinte: '#b4c6cf', solide: false });
    r.boite('lumineux', s * (l / 2 - 0.36), H - 0.12, p / 2, 0.06, 0.06, p - 0.9, { teinte: '#9fe0ff', force: 1.5, solide: false });
    r.eclairer(s * (l / 2 - 0.4), H - 0.16, p / 2, 0.06, p - 0.9, { teinte: '#9fe0ff', force: 3.2 });
  }
  for (let u = -l / 2 + 1.5; u < l / 2 - 0.4; u += 1.2) r.boite('mat', u, 0, p - 0.325, 0.014, H, 0.008, { teinte: '#b4c6cf', solide: false });
  r.boite('peint', 0, H - 0.06, p / 2, l - 0.5, 0.06, p - 0.5, { teinte: '#f2f8fa', solide: false });
  // Panneaux lumineux encastrés
  for (const u of [-3.4, 3.4]) for (const v of [3.4, 7.6, 11.8, 15.4]) {
    r.boite('lumineux', u, H - 0.075, v, 1.1, 0.02, 0.5, { teinte: '#e4f6ff', force: 4, solide: false });
    r.eclairer(u, H - 0.1, v, 1.1, 0.5, { teinte: '#dcf3ff', force: 4 });
  }
  // Lanières souples du portail, écartées par le passage
  for (let i = 0; i < 9; i += 1) {
    const u = -trou.a + 0.24 + i * 0.47;
    if (Math.abs(u) < 0.9) continue;
    r.boite('vitre', u, 0.12, 0.62, 0.4, trou.haut - 0.14, 0.012, { solide: false });
  }
  r.boite('metalSombre', 0, trou.haut + 0.02, 0.62, h.porte.l + 0.2, 0.1, 0.1, { teinte: '#8d9aa2', solide: false });
  // Évaporateurs pendus, glaçons dessous
  for (const v of [5.2, 11.4]) {
    r.boite('peint', 0, H - 1.0, v, 4.6, 0.72, 1.0, { teinte: '#dfe9ee', solide: false });
    for (const d of [-1.5, 0, 1.5]) {
      r.cylindre('mat', d, H - 0.98, v - 0.51, 0.31, 0.05, { teinte: '#20262b', solide: false, segments: 20, rx: Math.PI / 2 });
      for (let k = 0; k < 3; k += 1) r.boite('metal', d, H - 0.98 + 0.335, v - 0.545, 0.6, 0.02, 0.012, { teinte: '#c4ced3', solide: false, rz: (k * Math.PI) / 3 });
    }
    r.boite('peint', 0, H - 1.06, v, 4.7, 0.07, 1.1, { teinte: '#ffffff', solide: false });
    for (let i = 0; i < 15; i += 1) {
      const long = 0.12 + alea() * 0.34;
      r.forme('laque', new ConeGeometry(0.03 + alea() * 0.02, long, 6), -2.2 + i * 0.31 + alea() * 0.1, H - 1.06 - long / 2, v - 0.5 + alea() * 0.9, { rx: Math.PI, teinte: '#d8f1fb' });
    }
    for (const d of [-2.1, 2.1]) r.tube('metalSombre', [d, H - 0.3, v], [d, H, v], 0.02, { teinte: '#8d9aa2', segments: 6 });
  }
  gaine(r, [[-1.9, H - 0.35, 5.7], [-1.9, H - 0.35, p - 0.6], [-1.9, 2.3, p - 0.6]], 0.1, { teinte: '#f6fbfd', matiere: 'peint', colliers: 1.4 });
  marquages(r, h, BLEU);
  for (const s of [-1, 1]) cheminV(r, s * 6.67, 3.8, p - 0.6, 2.92, '#c3d3da');
  cheminV(r, 0, 6.2, p - 0.6, 2.92, '#c3d3da');
  cheminU(r, -6.7, 6.7, p - 0.7, 2.92, '#c3d3da');
  climatiseur(r, -5.9, p - 0.95, { teinte: '#e4edf1' });
  climatiseur(r, -4.3, p - 0.95, { teinte: '#e4edf1' });
  batteries(r, 5.6, p - 0.95, 2, 0, '#3a5566');
  marcel(r, -6.0, 2.5);
  // Blocs de glace qui luisent dans le coin
  for (const [u, y, v, s] of [[-5.5, 0, 1.55, 0.5], [-6.1, 0, 1.4, 0.42], [-5.75, 0.46, 1.5, 0.36]]) r.boite('laque', u, y, v, s, s * 0.92, s, { teinte: '#bfe9fa', solide: false, arrondi: 0.05, ry: alea() });
  extincteur(r, l / 2 - 0.46, 3.2, 1);
  sortie(r, 0, h.porte.h + 0.7, 0.36);
  return r.lumiere({ niveau: 0.92, jour: 1, clarte: 0.62 });
}

/** Marcel, le bonhomme de neige de la maison. */
function marcel(r, u, v) {
  const [x, , z] = r.monde(u, 0, v);
  const { c } = r;
  for (const [y, s] of [[0.34, 0.4], [0.86, 0.29], [1.27, 0.2]]) c.forme('enduit', new SphereGeometry(s, 18, 12), x, y, z, { teinte: '#ffffff' });
  for (const s of [-1, 1]) c.forme('laque', new IcosahedronGeometry(0.025, 1), x + 0.12 + s * 0.055, 1.33, z + 0.155 - s * 0.035, { teinte: '#101214' });
  c.forme('peint', new ConeGeometry(0.035, 0.24, 8), x + 0.2, 1.26, z + 0.24, { rx: Math.PI / 2 - 0.1, ry: 0.0, rz: -0.7, teinte: '#ef7a2a' });
  for (const y of [0.78, 0.92]) c.forme('laque', new IcosahedronGeometry(0.028, 1), x + 0.19, y, z + 0.215, { teinte: '#101214' });
  c.forme('tissu', new SphereGeometry(0.225, 16, 5, 0, Math.PI * 2, 1.5, 0.42), x, 1.12, z, { teinte: '#c8342a', sy: 1.5 });
  c.boite('tissu', x + 0.17, 0.72, z + 0.18, 0.12, 0.36, 0.05, { teinte: '#c8342a', solide: false, ry: 0.7 });
  c.cylindre('mat', x, 1.42, z, 0.26, 0.025, { teinte: '#1c1f23', solide: false, segments: 20 });
  c.cylindre('mat', x, 1.44, z, 0.17, 0.27, { teinte: '#1c1f23', solide: false, segments: 20 });
  c.cylindre('tissu', x, 1.45, z, 0.174, 0.06, { teinte: '#c8342a', solide: false, segments: 20 });
  for (const s of [-1, 1]) r.tube('bois', [u + s * 0.22, 0.95, v], [u + s * 0.66, 1.28, v - 0.12], 0.014, { teinte: '#5a4030', segments: 6 });
  r.mur(u, 0, v, 0.75, 1.5, 0.75);
}
