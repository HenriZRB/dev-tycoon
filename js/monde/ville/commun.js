import { BufferGeometry, Color, Float32BufferAttribute, TorusGeometry, Vector3 } from '../../lib/three.js';
import { membre, surface } from '../surfaces.js';
import { imprimesVille } from './imprimes.js';

/** Outils et petit mobilier partagés par les boutiques. */

export const DEMI = Math.PI / 2;
export const TAU = Math.PI * 2;
export const LAITON = '#d9ab58';
/** Décor qui ne bloque pas le joueur. */
export const fin = { solide: false };

/** Suite de nombres toujours la même, de 0 à 1. */
export const hasard = (graine) => {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
};

/** Étiquette imprimée, face vers la rue par défaut. */
export const coller = (c, cle, taille, x, y, z, o = {}) => c.forme(o.matiere ?? 'imprimeVille', imprimesVille().plan(cle, taille), x, y, z, { ry: Math.PI, uvMonde: false, ...o });

/** Sol, plafond et moulures d'une pièce. sol : { matiere, teinte }. */
export function salle(c, { x0, x1, z0, z1, h, plafond = '#faf5ea', moulure: ton = '#f6efe0' }, sol) {
  const [cx, cz, l, p] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  c.boite(sol.matiere, cx, -0.16, cz - 0.08, l + 0.1, 0.16, p + 0.3, { teinte: sol.teinte });
  c.boite('enduit', cx, h, cz, l + 0.2, 0.08, p + 0.3, { teinte: plafond, solide: false });
  // Moulure tout autour du plafond
  const moulure = { ...fin, teinte: ton, arrondi: 0.012 };
  for (const [z, s] of [[z0, 1], [z1, -1]]) {
    c.boite('peint', cx, h - 0.07, z + s * 0.03, l, 0.07, 0.06, moulure);
    c.boite('peint', cx, h - 0.035, z + s * 0.07, l, 0.035, 0.05, moulure);
  }
  for (const [x, s] of [[x0, 1], [x1, -1]]) {
    c.boite('peint', x + s * 0.03, h - 0.07, cz, 0.06, 0.07, p, moulure);
    c.boite('peint', x + s * 0.07, h - 0.035, cz, 0.05, 0.035, p, moulure);
  }
}

/** Boule de buis taillé : des centaines de petites feuilles serrées sur un cœur sombre. dense : 1 vue de tout près, moins au loin. */
export function buis(c, x, y, z, rayon, graine = 5, dense = 1) {
  c.sphere('mat', x, y, z, rayon * 0.9, { teinte: '#1f3a1f', segments: 16 });
  const r = hasard(graine);
  const n = Math.round(5200 * rayon * rayon * dense);
  const [positions, normales, uv, couleurs, indices] = [[], [], [], [], []];
  const [d, u, v, p] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const teinte = new Color();
  for (let i = 0; i < n; i += 1) {
    const h = 1 - (2 * (i + 0.5)) / n;
    const a = i * 2.39996;
    d.set(Math.sqrt(1 - h * h) * Math.cos(a), h, Math.sqrt(1 - h * h) * Math.sin(a));
    p.copy(d).multiplyScalar(rayon * (0.95 + r() * 0.09));
    const penche = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.1).add(d).normalize();
    u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(penche).normalize();
    v.crossVectors(penche, u);
    const [l, e] = [0.026 + r() * 0.012, 0.014 + r() * 0.005].map((k) => k / Math.sqrt(dense));
    teinte.set(['#4f7d3a', '#648f47', '#3d6a30', '#7ba356'][Math.floor(r() * 4)]).multiplyScalar(0.7 + 0.35 * (h * 0.5 + 0.5) + r() * 0.15);
    const base = positions.length / 3;
    // Un losange par feuille
    for (const [a1, b1] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
      positions.push(p.x + u.x * a1 * l + v.x * b1 * e, p.y + u.y * a1 * l + v.y * b1 * e, p.z + u.z * a1 * l + v.z * b1 * e);
      normales.push(d.x, d.y, d.z);
      uv.push(0, 0);
      couleurs.push(teinte.r, teinte.g, teinte.b);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  c.forme('feuille', g, x, y, z, { uvMonde: false, couleurs: true });
}

/** Table ronde de bistrot, plateau de marbre. */
export function gueridon(c, x, z, h = 0.72) {
  c.tour('metalSombre', x, 0, z, [[0.21, 0], [0.21, 0.012], [0.06, 0.05], [0.028, 0.09], [0.026, h - 0.06], [0.07, h - 0.02], [0.07, h]], { teinte: '#1f2327', segments: 24 });
  c.cylindre('marbre', x, h, z, 0.31, 0.025, { ...fin, teinte: '#ffffff', segments: 40 });
  c.forme('metal', new TorusGeometry(0.311, 0.009, 7, 44), x, h + 0.013, z, { rx: DEMI, teinte: LAITON });
  c.mur(x, 0, z, 0.46, h, 0.46);
}

/** Chaise de bistrot en bois courbé. cap : vers où regarde celui qui s'assoit. */
export function chaise(c, x, z, cap, assise = '#2f6470') {
  const [s, k] = [Math.sin(cap), Math.cos(cap)];
  const p = (dx, y, dz) => [x + dx * k + dz * s, y, z - dx * s + dz * k];
  const bois = { teinte: '#8a5a33' };
  const barre = (a, b, r = 0.0125) => c.forme('bois', membre(p(...a), p(...b), [r, r], { cotes: 7, rangs: 2 }), 0, 0, 0, bois);
  for (const [dx, dz] of [[-0.17, 0.16], [0.17, 0.16]]) barre([dx * 1.08, 0.008, dz * 1.12], [dx, 0.44, dz]);
  for (const dx of [-0.165, 0.165]) {
    barre([dx * 1.1, 0.008, -0.2], [dx, 0.45, -0.165]);
    barre([dx, 0.45, -0.165], [dx * 1.06, 0.72, -0.215]);
  }
  c.forme('bois', surface((u, v, q) => {
    const a = Math.PI * u;
    const r = 0.0125;
    const [cx, cy] = [Math.cos(a) * 0.175, 0.72 + Math.sin(a) * 0.15];
    const b = v * TAU;
    const [px, py, pz] = [cx + Math.cos(a) * Math.cos(b) * r, cy + Math.sin(a) * Math.cos(b) * r, -0.215 - (cy - 0.72) * 0.2 + Math.sin(b) * r];
    return q.set(...p(px, py, pz));
  }, 18, 7, { ferme: false }), 0, 0, 0, bois);
  for (const dx of [-0.075, 0, 0.075]) barre([dx * 0.8, 0.46, -0.165], [dx, 0.855 - Math.abs(dx) * 0.3, -0.24], 0.0075);
  c.tour('bois', x, 0.435, z, [[0, 0], [0.2, 0], [0.21, 0.012], [0.2, 0.026], [0, 0.026]], { teinte: '#8a5a33', segments: 26 });
  c.tour('tissu', x, 0.458, z, [[0, 0.03], [0.12, 0.028], [0.18, 0.016], [0.19, 0]], { teinte: assise, segments: 22 });
  c.forme('bois', new TorusGeometry(0.175, 0.009, 6, 26), x, 0.2, z, { rx: DEMI, ...bois });
  c.mur(x, 0, z, 0.36, 0.5, 0.36);
}

/** Tasse de café et sa soucoupe. */
export function tasse(c, x, y, z, teinte = '#f7f4ec') {
  c.tour('peint', x, y, z, [[0, 0.002], [0.045, 0.002], [0.066, 0.01], [0.064, 0.013], [0.04, 0.006], [0, 0.006]], { teinte, segments: 24 });
  c.tour('peint', x, y + 0.006, z, [[0, 0], [0.02, 0], [0.034, 0.022], [0.037, 0.055], [0.034, 0.055], [0.031, 0.024], [0, 0.01]], { teinte, segments: 24 });
  c.cylindre('mat', x, y + 0.05, z, 0.0335, 0.003, { ...fin, teinte: '#4a2a18', segments: 20 });
  c.forme('peint', new TorusGeometry(0.014, 0.0038, 6, 14), x + 0.045, y + 0.035, z, { teinte });
}

