import { SphereGeometry } from '../../../lib/three.js';
import { arbre } from '../../ville/batiments.js';
import { lampe } from '../eclairage.js';
import { batteries, bureau, cheminU, cheminV, extincteur, gaine, marquages, sortie } from '../outils.js';
import { devanture } from './facades.js';

/** Le cube de verre : une charpente de béton clair, trois façades vitrées, une mezzanine au fond et des arbres dedans. */

const ACIER = '#23282d';
const BETON = '#d6d2c8';

/** Dehors : dalle de toit épaisse, poteaux fins, verre partout sauf au fond. */
export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const D = h.porte.l / 2;
  const travees = [-l / 2 + 0.25, -7.2, -D - 0.45, D + 0.45, 7.2, l / 2 - 0.25];
  r.boite('beton', 0, H, p / 2, l + 1.6, 0.55, p + 1.6, { teinte: BETON, solide: false });
  r.boite('beton', 0, H + 0.55, p / 2, l - 2, 0.35, p - 2, { teinte: '#b9b5aa', solide: false });
  for (const u of travees) r.boite('beton', u, 0, 0.12, 0.42, H, 0.5, { teinte: BETON });
  for (const s of [-1, 1]) {
    for (let v = 0.2; v < p; v += 4.5) r.boite('beton', s * (l / 2 - 0.22), 0, v, 0.44, H, 0.42, { teinte: BETON });
    r.boite('vitrine', s * (l / 2 - 0.1), 0.3, p / 2, 0.03, H - 0.3, p - 0.4, { solide: false });
    r.boite('beton', s * (l / 2 - 0.12), 0, p / 2, 0.3, 0.32, p, { teinte: '#b9b5aa', solide: false });
    r.mur(s * (l / 2 - 0.12), 0, p / 2, 0.24, H, p);
    for (const y of [2.5, 4.95]) r.boite('metalSombre', s * (l / 2 - 0.1), y, p / 2, 0.09, 0.09, p - 0.3, { teinte: ACIER, solide: false });
    for (let v = 1.7; v < p; v += 1.5) r.boite('metalSombre', s * (l / 2 - 0.1), 0.3, v, 0.08, H - 0.3, 0.05, { teinte: ACIER, solide: false });
  }
  r.boite('beton', 0, 0, p - 0.15, l, H, 0.3, { teinte: '#c4bfb3' });
  for (const s of [-1, 1]) {
    const [a, b] = [s * (D + 0.45), s * (l / 2 - 0.25)];
    r.boite('vitrine', (a + b) / 2, 0.3, 0.08, Math.abs(b - a), H - 0.3, 0.03, { solide: false });
    r.boite('beton', (a + b) / 2, 0, 0.1, Math.abs(b - a), 0.32, 0.3, { teinte: '#b9b5aa', solide: false });
    r.mur((a + b) / 2, 0, 0.1, Math.abs(b - a), H, 0.3);
    for (const y of [2.5, 4.95]) r.boite('metalSombre', (a + b) / 2, y, 0.08, Math.abs(b - a), 0.09, 0.09, { teinte: ACIER, solide: false });
    for (let u = D + 1.95; u < l / 2 - 0.5; u += 1.5) r.boite('metalSombre', s * u, 0.3, 0.08, 0.05, H - 0.3, 0.08, { teinte: ACIER, solide: false });
  }
  r.boite('vitrine', 0, 5.5, 0.08, h.porte.l + 0.6, H - 5.5, 0.03, { solide: false });
  r.boite('metalSombre', 0, 4.35, 0.1, h.porte.l + 0.7, 1.2, 0.18, { teinte: ACIER, solide: false });
  // Un liseré de lumière sous le débord du toit
  for (const s of [-1, 1]) r.boite('ligne', s * (l / 2 + 0.6), H - 0.03, p / 2, 0.06, 0.04, p + 1, { teinte: '#ffe2b0', solide: false });
  r.boite('ligne', 0, H - 0.03, -0.62, l + 1, 0.04, 0.06, { teinte: '#ffe2b0', solide: false });
  lampes.push(...[-7, 0, 7].map((u) => lampe(...r.monde(u, H - 0.1, -0.5), 4, 0.3, { teinte: '#ffdca8', force: 4.4 })));
  devanture(r, h, lampes, { cadre: ACIER, nom: { cle: 'verriere', l: 1.7, y: 6.35, teinte: '#ffffff', neon: true }, numero: [6, -4.7, 1.55, 1.1, '#ffffff'], saillie: 0.02 });
}

/** Dedans : béton poli sombre, dalle nervurée au plafond, mezzanine. */
export function dedans(r, h) {
  const { l, p, h: H } = h;
  r.boite('betonPoli', 0, -0.2, p / 2, l - 0.4, 0.2, p - 0.1, { teinte: '#8f9498' });
  r.boite('beton', 0, H - 0.08, p / 2, l - 0.4, 0.07, p - 0.3, { teinte: '#e6e2d8', solide: false });
  for (let u = -l / 2 + 1.9; u < l / 2 - 1; u += 1.9) r.boite('beton', u, H - 0.5, p / 2, 0.2, 0.43, p - 0.4, { teinte: '#dcd8ce', solide: false });
  for (const v of [5.6, 11.2, 16.8]) r.boite('beton', 0, H - 0.62, v, l - 0.4, 0.2, 0.34, { teinte: '#d2cec3', solide: false });
  r.boite('beton', 0, 0, p - 0.34, l - 0.4, H, 0.08, { teinte: '#dcd7cb', solide: false });
  // Le jour entre par les trois côtés
  for (const y of [2.0, 5.2]) {
    for (const u of [-7, 7]) r.jour(u, y, 0.2, 7.4, 3, [0, 0, 1]);
    for (const v of [4, 10, 16]) for (const s of [-1, 1]) r.jour(s * (l / 2 - 0.3), y, v, 5.6, 3, [-s, 0, 0]);
  }
  mezzanine(r, l, p);
  // Globes de verre pendus à des hauteurs différentes
  for (const [i, u, v] of [[0, -8.4, 3.4], [1, 0, 3.2], [2, 8.4, 3.4], [3, -1.7, 8.2], [4, 1.8, 11.4], [5, -8.6, 12.6], [6, 8.6, 12.6], [7, 0, 15]]) {
    const y = 4.1 + ((i * 7) % 4) * 0.34;
    r.cylindre('metalSombre', u, y + 0.3, v, 0.008, H - y - 0.8, { teinte: ACIER, solide: false, segments: 5 });
    r.c.forme('lumineux', new SphereGeometry(0.29, 16, 12), ...r.monde(u, y, v), { teinte: '#ffe9c8', force: 2.4 });
    r.eclairer(u, y - 0.3, v, 0.62, 0.62, { teinte: '#ffe2b4', force: 4, partout: true });
  }
  for (const u of [-4.9, 4.9]) for (const v of [5.6, 9.7, 13.8]) r.neon(u, 4.6, v, 2.6, H - 0.5, { teinte: '#f3f7ff', force: 4.5, corps: ACIER });
  marquages(r, h, '#e8e4da');
  for (const u of [-4.9, 4.9]) cheminV(r, u, 4.4, p - 0.8, 2.92, '#3b4147');
  cheminU(r, -5.1, 5.1, p - 0.9, 2.92, '#3b4147');
  // Des arbres dans de grands bacs, le long des vitres
  for (const s of [-1, 1]) {
    r.boite('peint', s * 10.3, 0, 8, 1.1, 0.62, 8.8, { teinte: '#e8e4da', solide: false });
    r.boite('mat', s * 10.3, 0.6, 8, 0.96, 0.06, 8.6, { teinte: '#4b382b', solide: false });
    r.mur(s * 10.3, 0, 8, 1.1, 0.66, 8.8);
    for (const [i, v] of [4.6, 8.1, 11.4].entries()) {
      const [x, , z] = r.monde(s * 10.3, 0, v);
      r.c.dansRepere({ y: 0.5 }, () => arbre(r.c, x, z, { taille: 0.92 + i * 0.07, graine: 71 + i * 13 + (s > 0 ? 5 : 0), fosse: false }));
    }
  }
  extincteur(r, -l / 2 + 0.75, p - 3.2, -1);
  sortie(r, 0, h.porte.h + 0.16, 0.32);
  return r.lumiere({ niveau: 0.85, jour: 0.8, clarte: 0.5, surface: 1900 });
}

/** Au fond, une dalle en l'air, son garde-corps de verre et son escalier ; dessous, un coin pour travailler. */
function mezzanine(r, l, p) {
  const y = 3.42;
  const v0 = 17.2;
  r.boite('beton', 0, y, (v0 + p - 0.4) / 2, l - 0.6, 0.3, p - 0.4 - v0, { teinte: '#dcd7cb', solide: false });
  r.mur(0, y, (v0 + p - 0.4) / 2, l - 0.6, 0.3, p - 0.4 - v0);
  r.boite('parquet', 0, y + 0.3, (v0 + p - 0.4) / 2, l - 0.7, 0.012, p - 0.5 - v0, { teinte: '#d9b68c', solide: false });
  for (const u of [-2.9, 2.9]) r.cylindre('beton', u, 0, 17.4, 0.2, y, { teinte: '#cfcabf', segments: 18 });
  for (const u of [-8.6, 8.6]) r.cylindre('beton', u, 0, p - 1.4, 0.2, y, { teinte: '#cfcabf', solide: false, segments: 18 });
  r.boite('vitre', 0, y + 0.36, v0 + 0.06, l - 0.9, 0.98, 0.02, { solide: false });
  r.boite('metalSombre', 0, y + 1.34, v0 + 0.06, l - 0.9, 0.05, 0.06, { teinte: ACIER, solide: false });
  r.mur(0, y + 0.3, v0 + 0.06, l - 0.9, 1.1, 0.1);
  // Là-haut : canapé, bibliothèque, deux lampadaires
  r.boite('tissu', -6, y + 0.31, p - 1.5, 3, 0.42, 0.95, { teinte: '#3f6f73', solide: false, arrondi: 0.1 });
  r.boite('tissu', -6, y + 0.6, p - 1.08, 3, 0.6, 0.28, { teinte: '#376166', solide: false, arrondi: 0.08 });
  for (let i = 0; i < 4; i += 1) {
    r.boite('bois', 5.4, y + 0.31 + i * 0.48, p - 0.6, 4.4, 0.05, 0.34, { teinte: '#b98a54', solide: false });
    if (i < 3) for (let k = 0; k < 15; k += 1) if ((k * 7 + i * 3) % 5) r.boite('mat', 3.45 + k * 0.28, y + 0.36 + i * 0.48, p - 0.6, 0.09 + (k % 3) * 0.05, 0.26 + (k % 4) * 0.035, 0.22, { teinte: ['#c4553a', '#2f6d8f', '#e8e2d2', '#d9a441', '#3f6f5c'][(k + i) % 5], solide: false });
  }
  for (const u of [3.2, 7.6]) r.boite('bois', u, y + 0.31, p - 0.6, 0.05, 1.5, 0.34, { teinte: '#b98a54', solide: false });
  // Dessous : la table de réunion et les batteries
  bureau(r, -8.4, 20.6, { l: 3.4, bois: true, ecrans: 3 });
  batteries(r, 8.2, p - 0.95, 3, 0, '#3b4147');
  for (const u of [-7, 0, 7]) {
    r.boite('lumineux', u, y - 0.03, 20, 3.4, 0.02, 0.1, { teinte: '#ffeacb', force: 4.5, solide: false });
    r.eclairer(u, y - 0.06, 20, 3.4, 0.16, { teinte: '#ffe6c0', force: 4.5 });
  }
  gaine(r, [[-l / 2 + 1, 6.1, 16.6], [l / 2 - 1, 6.1, 16.6]], 0.26, { bouches: 3.4 });
}
