import { CylinderGeometry, IcosahedronGeometry, LatheGeometry, SphereGeometry, Vector2 } from '../../../lib/three.js';
import { boule, empiler, lisse, membre, surface } from '../../surfaces.js';
import { arbre, hasard } from '../../ville/batiments.js';
import { lampe } from '../eclairage.js';
import { tube } from '../outils.js';
import { bruit } from '../roche.js';

/** Le sol de la Lune autour de la base, et ce qu'on y a laissé. Repère : le milieu du dôme, x à droite en entrant, z vers l'entrée. */

const { abs, cos, exp, hypot, PI, sin } = Math;
const TAU = PI * 2;
const REGOLITHE = '#9b9791';
const BLANC = '#eceeee';
const OR = '#d9a23a';
const fin = { solide: false };

/** Rayon du sol qu'on dessine. Au-delà, le noir. */
const BORD = 200;
/** Cratères : [x, z, rayon, profondeur]. Le grand est au fond, sous la Terre. */
const CRATERES = [[-14, -84, 34, 8], [46, -58, 13, 3.4], [-62, -34, 16, 4], [70, 4, 11, 2.6], [58, 62, 19, 4.6], [-36, 74, 12, 3]];
{
  const r = hasard(1969);
  while (CRATERES.length < 46) {
    const [a, d] = [r() * TAU, 27 + r() ** 0.8 * 120];
    const [x, z, rayon] = [sin(a) * d, cos(a) * d, 1.3 + r() ** 3 * 8];
    // On laisse la piste du rover et l'entrée tranquilles.
    if ((abs(x - 14) < 24 && z > 14 && z < 46) || CRATERES.some(([X, Z, R]) => hypot(x - X, z - Z) < R + rayon + 1)) continue;
    CRATERES.push([x, z, rayon, rayon * 0.24]);
  }
}

/** Hauteur du sol en ce point. Plat près de la base, montagnes au loin. */
export function hauteur(x, z) {
  const d = hypot(x, z);
  let y = -0.3 + (bruit(x / 7, 3, z / 7) - 0.5) * 0.9 * lisse(Math.min(1, Math.max(0, (d - 20) / 16)));
  for (const [cx, cz, r, p] of CRATERES) {
    const q = hypot(x - cx, z - cz) / r;
    if (q > 2) continue;
    if (q < 1) y -= p * (1 - q * q) * (1 - 0.18 * q);
    y += p * 0.42 * exp(-(((q - 1) / 0.26) ** 2));
  }
  const loin = lisse(Math.min(1, Math.max(0, (d - 122) / 66)));
  return y + loin * (4 + 46 * bruit(x / 31 + 5, 8, z / 31) ** 1.8 + 7 * bruit(x / 9, 2, z / 9));
}

function terrain(c) {
  const g = surface((a, t, q) => {
    const [r, b] = [17.4 + (BORD - 17.4) * t ** 1.75, a * TAU];
    const [x, z] = [sin(b) * r, cos(b) * r];
    return q.set(x, hauteur(x, z), z);
  }, 116, 46, { envers: true });
  c.forme('beton', g, 0, 0, 0, { teinte: REGOLITHE, coupee: true });
  const r = hasard(384);
  for (let i = 0; i < 64; i += 1) {
    const [a, d] = [r() * TAU, 22 + r() ** 1.4 * 80];
    const [x, z] = [sin(a) * d, cos(a) * d];
    if (abs(x) < 7 && z > 14) continue;
    const s = 0.16 + r() ** 3 * 1.5;
    c.forme('beton', new IcosahedronGeometry(s, s > 0.7 ? 1 : 0), x, hauteur(x, z) + s * 0.25, z, { rx: r() * 3, ry: r() * 3, sy: 0.75, teinte: ['#7d7a75', '#8d8983', '#a29e97'][i % 3] });
  }
}

/** Les traces de roues : deux rubans sombres, posés sur le sol le long de ce chemin. */
export function traces(c, chemin) {
  for (const s of [-0.62, 0.62]) for (let i = 2; i < chemin.length - 2; i += 3) {
    const [[x0, z0], [x1, z1]] = [chemin[i - 2], chemin[i + 2]];
    const l = hypot(x1 - x0, z1 - z0) || 1;
    const [x, z] = [chemin[i][0] + ((z1 - z0) / l) * s, chemin[i][1] - ((x1 - x0) / l) * s];
    if (hypot(x, z) < 26 && abs(x) < 3.2) continue;
    c.boite('mat', x, hauteur(x, z) - 0.02, z, 0.34, 0.05, 0.86, { ...fin, teinte: i % 2 ? '#6d6a66' : '#64615d', ry: Math.atan2(x1 - x0, z1 - z0) });
  }
}

/** Le vieux module d'atterrissage, sa feuille d'or et ses quatre pattes. */
function module(c, x, z) {
  const y = hauteur(x, z);
  c.dansRepere({ x, y, z, ry: 0.5 }, () => {
    c.forme('metal', new CylinderGeometry(2.1, 2.3, 1.5, 8), 0, 2.1, 0, { teinte: OR });
    c.forme('metal', new CylinderGeometry(1.0, 0.75, 0.7, 14, 1, true), 0, 1.05, 0, { teinte: '#5b5f63' });
    c.forme('peint', new CylinderGeometry(1.25, 1.65, 1.35, 9), 0, 3.5, 0, { teinte: '#c9c9c4' });
    c.forme('peint', new SphereGeometry(0.95, 14, 8), 0, 4.2, 0, { teinte: '#dfe0dc' });
    c.boite('mat', 0, 3.2, 1.42, 0.8, 0.8, 0.2, { ...fin, teinte: '#22262b' });
    for (const s of [-1, 1]) c.boite('laque', s * 0.72, 4.0, 1.12, 0.42, 0.34, 0.1, { ...fin, teinte: '#1a222c', rx: 0.3 });
    for (let i = 0; i < 4; i += 1) {
      const a = PI / 4 + (i * PI) / 2;
      const p = (r, h) => [sin(a) * r, h, cos(a) * r];
      tube(c, 'metal', p(2.0, 2.5), p(3.7, 0.2), 0.075, { teinte: OR, segments: 7 });
      tube(c, 'metal', p(2.0, 1.4), p(3.1, 0.95), 0.045, { teinte: '#b9bdc0', segments: 6 });
      c.cylindre('metal', ...p(3.72, 0.02), 0.42, 0.13, { ...fin, teinte: OR, haut: 0.3, segments: 12 });
    }
    for (let i = 0; i < 7; i += 1) c.boite('metal', 0, 0.45 + i * 0.26, 2.75 - i * 0.07, 0.55, 0.03, 0.05, { ...fin, teinte: '#c9cdd0' });
    tube(c, 'metal', [0.5, 4.9, 0], [0.9, 6.2, -0.2], 0.02, { teinte: '#c9cdd0', segments: 5 });
    c.forme('peint', new LatheGeometry([[0, 0], [0.3, 0.06], [0.55, 0.2]].map(([a, b]) => new Vector2(a, b)), 14), 0.9, 6.2, -0.2, { teinte: BLANC, rx: -0.9 });
  });
}

/** La fusée qui a tout amené : trente mètres d'acier poli. */
function fusee(c, x, z) {
  const y = hauteur(x, z);
  c.dansRepere({ x, y, z, ry: -0.4 }, () => {
    const profil = [[0, 34], [0.5, 33.3], [1.35, 31.4], [2.1, 28.6], [2.6, 25], [2.75, 21], [2.75, 3.2], [2.5, 2.2], [0, 2.2]];
    c.forme('metal', new LatheGeometry(profil.map(([a, b]) => new Vector2(a, b)).reverse(), 26), 0, 0, 0, { teinte: '#d5dade' });
    for (const h of [5.8, 12.4, 19]) c.cylindre('metalSombre', 0, h, 0, 2.78, 0.1, { ...fin, teinte: '#8b9298', segments: 26 });
    c.cylindre('laque', 0, 15, 0, 2.785, 1.5, { ...fin, teinte: '#e2583e', segments: 26 });
    for (let i = 0; i < 3; i += 1) {
      const a = (i * TAU) / 3;
      const p = (r, h) => [sin(a) * r, h, cos(a) * r];
      tube(c, 'metalSombre', p(2.3, 5), p(4.6, 0.3), 0.24, { teinte: '#5d656c', segments: 8 });
      tube(c, 'metalSombre', p(2.5, 2.6), p(4.4, 0.6), 0.12, { teinte: '#8b9298', segments: 6 });
      c.cylindre('metalSombre', ...p(4.65, 0), 0.8, 0.22, { ...fin, teinte: '#5d656c', haut: 0.5, segments: 12 });
      c.boite('metal', ...p(2.9, 25.4), 0.16, 3.4, 1.5, { ...fin, teinte: '#c4cacf', ry: a });
      c.forme('mat', new CylinderGeometry(0.62, 0.9, 1.1, 14, 1, true), ...p(1.2, 1.7), { teinte: '#2b2f34' });
    }
    for (const h of [22, 23.2]) c.boite('laque', 0, h, 2.72, 0.7, 0.6, 0.1, { ...fin, teinte: '#141a22' });
  });
}

/** Des panneaux solaires sur pied, tournés vers le soleil. */
function solaire(c, x, z) {
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2; j += 1) {
    const [px, pz] = [x - j * 7.4, z - i * 6.4];
    const y = hauteur(px, pz);
    c.cylindre('metalSombre', px, y - 0.2, pz, 0.09, 2.2, { ...fin, teinte: '#c4cacf', segments: 8 });
    c.dansRepere({ x: px, y: y + 2, z: pz, ry: 1.18 }, () => {
      c.boite('metalSombre', 0, -0.05, 0, 5.6, 0.08, 3.3, { ...fin, teinte: '#dfe3e5', rx: 1.02 });
      c.boite('laque', 0, -0.045, 0.03, 5.4, 0.08, 3.1, { ...fin, teinte: '#16315f', rx: 1.02 });
      for (let k = -2; k <= 2; k += 1) c.boite('metalSombre', k * 1.08, -0.04, 0.035, 0.035, 0.08, 3.1, { ...fin, teinte: '#9fb0c4', rx: 1.02 });
    });
  }
}

/** La grande oreille, tournée vers la Terre. */
function parabole(c, x, z) {
  const y = hauteur(x, z);
  tube(c, 'metalSombre', [x, y - 0.3, z], [x, y + 4.2, z], 0.34, { teinte: BLANC, segments: 12, haut: 0.22 });
  c.dansRepere({ x, y: y + 4.6, z, ry: PI + 0.42, rx: 0 }, () => {
    c.forme('peint', surface((a, t, q) => q.set(sin(a * TAU) * t * 3.7, t * t * 1.25, cos(a * TAU) * t * 3.7), 26, 6), 0, 0, 0, { teinte: BLANC, rx: 1.05 });
    c.forme('peint', surface((a, t, q) => q.set(sin(a * TAU) * t * 3.72, t * t * 1.25 - 0.05, cos(a * TAU) * t * 3.72), 26, 6, { envers: true }), 0, 0, 0, { teinte: '#b9bfc4', rx: 1.05 });
    for (let i = 0; i < 3; i += 1) { const a = (i * TAU) / 3; tube(c, 'metalSombre', [sin(a) * 2.6, 0.5 + cos(a) * -1.9, 1.2 + cos(a) * 1.3], [0, 1.3, 2.4], 0.035, { teinte: '#8b9298', segments: 5 }); }
    c.boite('metal', 0, 1.15, 2.35, 0.34, 0.34, 0.4, { ...fin, teinte: '#c4cacf' });
  });
}

/** Le drapeau, tenu par une barre : ici, pas de vent. */
function drapeau(c, x, z) {
  const y = hauteur(x, z);
  c.cylindre('metal', x, y - 0.2, z, 0.022, 3.1, { ...fin, teinte: '#d5dade', segments: 7 });
  c.cylindre('metal', x + 0.72, y + 2.86, z, 0.014, 1.45, { ...fin, teinte: '#d5dade', segments: 6, rz: PI / 2 });
  const voile = (de, a, teinte) => c.forme('tissu', surface((s, t, q) => { const u = de + (a - de) * s; return q.set(u * 1.42, -0.92 * t, sin(u * 9 + t * 1.5) * 0.045); }, 6, 4, { ferme: false }), x + 0.02, y + 2.86, z, { teinte });
  for (const [i, teinte] of ['#2b59a8', '#f4f2ea', '#d8402f'].entries()) {
    voile(i / 3, (i + 1) / 3, teinte);
    c.boite('tissu', x + 0.02 + ((i + 0.5) / 3) * 1.42, y + 1.95, z - 0.055, 0.46, 0.9, 0.004, { ...fin, teinte });
  }
}

/** Quelqu'un s'est ennuyé : un bonhomme en poussière de Lune, son casque et ses bras en antenne. */
function bonhomme(c, x, z) {
  const y = hauteur(x, z) - 0.12;
  c.dansRepere({ x, y, z, ry: PI + 0.35 }, () => {
    for (const [h, r] of [[0.55, 0.72], [1.5, 0.52]]) c.forme('beton', boule(0, h, 0, r, r * 0.92, r, { cotes: 16, rangs: 11 }), 0, 0, 0, { teinte: '#b1ada6' });
    c.forme('beton', boule(0, 2.18, 0, 0.35, 0.34, 0.35, { cotes: 14, rangs: 10 }), 0, 0, 0, { teinte: '#b8b4ad' });
    for (const s of [-1, 1]) {
      c.forme('mat', boule(s * 0.12, 2.25, 0.32, 0.045, 0.045, 0.03, { cotes: 8, rangs: 6 }), 0, 0, 0, { teinte: '#1a1c1f' });
      tube(c, 'metal', [s * 0.45, 1.6, 0], [s * 1.15, 1.95 + s * 0.12, 0.1], 0.022, { teinte: '#c9cdd0', segments: 6 });
    }
    c.forme('laque', new CylinderGeometry(0.001, 0.055, 0.34, 9), 0, 2.15, 0.48, { teinte: '#ef7a2a', rx: PI / 2 });
    for (const h of [1.3, 1.55, 1.78]) c.forme('mat', boule(0, h, 0.5 - (h - 1.3) * 0.12, 0.045, 0.045, 0.03, { cotes: 8, rangs: 5 }), 0, 0, 0, { teinte: '#c8342a' });
    c.forme('vitre', boule(0, 2.24, 0, 0.5, 0.5, 0.5, { cotes: 18, rangs: 12 }), 0, 0, 0, {});
    c.cylindre('peint', 0, 1.76, 0, 0.42, 0.09, { ...fin, teinte: '#e2583e', segments: 18 });
  });
}

/** La serre, sous sa petite bulle : trois arbres et des lampes roses. */
function serre(c, x, z, lampes) {
  const y = hauteur(x, z);
  c.cylindre('peint', x, y - 0.4, z, 6.4, 0.9, { ...fin, teinte: BLANC, segments: 30 });
  c.cylindre('mat', x, y + 0.45, z, 5.9, 0.08, { ...fin, teinte: '#3b2c22', segments: 24 });
  c.forme('vitre', surface((a, t, q) => { const b = (t * PI) / 2; return q.set(sin(a * TAU) * cos(b) * 6, sin(b) * 5.4, cos(a * TAU) * cos(b) * 6); }, 28, 7), x, y + 0.5, z, {});
  for (let i = 0; i < 5; i += 1) for (let k = 0; k < 7; k += 1) {
    const p = (t) => { const [a, b] = [(i * TAU) / 5, (t * PI) / 14]; return [x + sin(a) * cos(b) * 6.02, y + 0.5 + sin(b) * 5.42, z + cos(a) * cos(b) * 6.02]; };
    tube(c, 'peint', p(k), p(k + 1), 0.07, { teinte: BLANC, segments: 5 });
  }
  for (const [i, [dx, dz]] of [[-2.2, 0.8], [1.9, 1.7], [0.4, -2.4]].entries()) c.dansRepere({ y: y + 0.45 }, () => arbre(c, x + dx, z + dz, { taille: 0.82 + i * 0.09, graine: 11 + i * 7, fosse: false }));
  for (const s of [-1, 1]) c.boite('lumineux', x + s * 1.6, y + 4.7, z, 0.16, 0.05, 4.6, { ...fin, teinte: '#ff7ad9', force: 3 });
  lampes.push(lampe(x, y + 4.5, z, 3.4, 4.6, { teinte: '#ff8fe0', force: 9, partout: true }));
  // Le tunnel qui la relie à la base
  const [d, a] = [hypot(x, z), Math.atan2(x, z)];
  tube(c, 'peint', [sin(a) * 16.6, 0.6, cos(a) * 16.6], [sin(a) * (d - 5.6), y + 1.3, cos(a) * (d - 5.6)], 1.25, { teinte: '#dfe2e3', segments: 16 });
  for (let k = 19; k < d - 6; k += 2.2) c.dansRepere({ x: sin(a) * k, y: 0.75, z: cos(a) * k, ry: a }, () => c.cylindre('peint', 0, -0.14, 0, 1.36, 0.28, { ...fin, teinte: '#b9bfc4', rx: PI / 2, segments: 16 }));
}

/** Une combinaison vide, pendue ou debout. (x, y, z) : entre les pieds. */
export function combinaison(c, x, y, z, ry, accent) {
  const blanc = { teinte: '#e9ebea' };
  const gris = { teinte: '#9aa2a8' };
  c.dansRepere({ x, y, z, ry }, () => {
    c.forme('tissu', empiler([[0.78, 0.21, 0.16], [0.98, 0.24, 0.17], [1.2, 0.27, 0.19], [1.4, 0.25, 0.17], [1.47, 0.15, 0.13]], { cotes: 16, rangs: 9 }), 0, 0, 0, blanc);
    for (const s of [-1, 1]) {
      c.forme('tissu', membre([s * 0.12, 0.84, 0], [s * 0.14, 0.1, 0.01], [0.115, 0.11, 0.1, 0.1], { cotes: 12 }), 0, 0, 0, blanc);
      c.forme('tissu', membre([s * 0.27, 1.36, 0], [s * 0.36, 0.86, 0.06], [0.1, 0.09, 0.075], { cotes: 11 }), 0, 0, 0, blanc);
      c.forme('mat', boule(s * 0.37, 0.8, 0.075, 0.07, 0.085, 0.07, { cotes: 10, rangs: 7 }), 0, 0, 0, gris);
      c.boite('mat', s * 0.14, 0, 0.05, 0.17, 0.13, 0.3, { ...fin, teinte: '#5d656c' });
      for (const [h, k] of [[0.52, 0.112], [0.2, 0.108]]) c.cylindre('mat', s * 0.13, h, 0.005, k, 0.035, { ...fin, teinte: accent, segments: 14 });
    }
    c.boite('peint', 0, 0.92, -0.25, 0.4, 0.58, 0.2, { ...fin, teinte: '#dfe2e2' });
    c.boite('plastique', 0, 1.12, 0.19, 0.24, 0.16, 0.07, { ...fin, teinte: '#c4cacf' });
    for (const [i, t] of ['#c8342a', '#2f7de0', '#e9b52c'].entries()) c.boite('laque', -0.07 + i * 0.07, 1.17, 0.228, 0.035, 0.035, 0.01, { ...fin, teinte: t });
    c.forme('laque', boule(0, 1.63, 0, 0.185, 0.19, 0.19, { cotes: 18, rangs: 12 }), 0, 0, 0, { teinte: '#f1f2f1' });
    c.forme('metal', boule(0, 1.63, 0.055, 0.155, 0.135, 0.155, { cotes: 16, rangs: 10 }), 0, 0, 0, { teinte: '#e0a63c' });
    c.cylindre('metalSombre', 0, 1.45, 0, 0.15, 0.04, { ...fin, teinte: '#8b9298', segments: 18 });
  });
}

/** Tout ce qu'on voit à travers le dôme. chemin : la piste du rover. Renvoie les lampes du dehors. */
export function construireSol(c, chemin) {
  const lampes = [];
  terrain(c);
  traces(c, chemin);
  module(c, 34, 26);
  fusee(c, -64, 44);
  fusee(c, 88, -66);
  solaire(c, -29, 12);
  parabole(c, 33, -17);
  drapeau(c, 24.5, 15);
  bonhomme(c, 7.5, -22.6);
  serre(c, -21, -23, lampes);
  return lampes;
}
