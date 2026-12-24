import { BufferGeometry, Float32BufferAttribute, Vector3 } from '../lib/three.js';

/** Surfaces souples : corps, vêtements, pains… Tout ce qui ne se fait pas avec des boîtes. */

export const lisse = (t) => t * t * (3 - 2 * t);
export const entre = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
export const mixer = (a, b, t) => a + (b - a) * t;

/** Courbe douce passant par une suite de valeurs, t de 0 à 1. */
export function courbe(valeurs, t) {
  const n = valeurs.length - 1;
  const p = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(p);
  const k = p - i;
  const [a, b, c, d] = [valeurs[Math.max(0, i - 1)], valeurs[i], valeurs[i + 1], valeurs[Math.min(n, i + 2)]];
  return b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
}

/** Finesse des formes : 1 de près, moins pour ce qu'on voit de loin. */
let finesse = 1;
export function avecFinesse(k, action) {
  finesse = k;
  try {
    return action();
  } finally {
    finesse = 1;
  }
}
/** Nombre de facettes, selon la finesse du moment. */
export const parts = (n, min) => Math.max(min, Math.round(n * finesse));

const p0 = new Vector3();
const p1 = new Vector3();
const p2 = new Vector3();
const p3 = new Vector3();

/**
 * Surface donnée par f(u, v, sortie), u et v de 0 à 1. « ferme » : u fait un tour complet.
 * Les normales suivent la surface ; « envers » les retourne. « rangs » : valeurs de v à utiliser.
 */
export function surface(f, nu, nv, { ferme = true, envers = false, rangs = null } = {}) {
  nu = parts(nu, ferme ? 5 : 2);
  nv = parts(nv, 2);
  const vs = rangs ?? Array.from({ length: nv + 1 }, (_, i) => i / nv);
  const colonnes = nu + 1;
  const positions = [];
  const normales = [];
  const uv = [];
  const indices = [];
  const s = envers ? -1 : 1;
  const e = 1e-3;
  for (const v of vs) {
    for (let i = 0; i < colonnes; i += 1) {
      const u = i / nu;
      const q = f(ferme && i === nu ? 0 : u, v, new Vector3());
      f(ferme ? u - e : Math.max(0, u - e), v, p0);
      f(ferme ? u + e : Math.min(1, u + e), v, p1);
      f(u, Math.max(0, v - e), p2);
      f(u, Math.min(1, v + e), p3);
      const n = p1.sub(p0).cross(p3.sub(p2));
      // Aux pôles, tous les points se rejoignent : on regarde juste à côté.
      if (n.lengthSq() < 1e-22) {
        const w = v < 0.5 ? v + 0.02 : v - 0.02;
        f(u - e, w, p0);
        f(u + e, w, p1);
        f(u, w - e, p2);
        f(u, w + e, p3);
        n.copy(p1.sub(p0).cross(p3.sub(p2)));
      }
      n.normalize().multiplyScalar(s);
      positions.push(q.x, q.y, q.z);
      normales.push(n.x, n.y, n.z);
      uv.push(u, v);
    }
  }
  for (let j = 0; j < vs.length - 1; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      const a = j * colonnes + i;
      const [b, c, d] = [a + 1, a + colonnes, a + colonnes + 1];
      if (envers) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  return g;
}

const signe = (x, p) => Math.sign(x) * Math.abs(x) ** p;

/** Point d'un anneau : demi-largeur l, demi-profondeur p, carrure n (2 rond, 4 presque carré). u = 0 devant, puis vers la gauche du corps. */
export function anneau(u, { l, p, x = 0, z = 0, n = 2 }, sortie) {
  const a = u * Math.PI * 2;
  sortie.x = x + signe(Math.sin(a), 2 / n) * l;
  sortie.z = z + signe(Math.cos(a), 2 / n) * p;
  return sortie;
}

/** Anneaux empilés [y, l, p, z, x], reliés en douceur et fermés aux deux bouts. */
export function empiler(anneaux, { cotes = 18, rangs = 14, n = 2.4, bas = true, haut = true } = {}) {
  const c = [0, 1, 2, 3, 4].map((k) => anneaux.map((a) => a[k] ?? 0));
  const f = (u, v, s) => {
    // Un petit bout de chaque côté sert à fermer.
    const [b, h] = [bas ? 0.04 : 0, haut ? 0.04 : 0];
    const t = entre(v, b, 1 - h);
    const k = Math.min(b ? Math.min(1, v / b) : 1, h ? Math.min(1, (1 - v) / h) : 1);
    const r = Math.sqrt(1 - (1 - k) ** 2);
    anneau(u, { l: Math.max(1e-5, courbe(c[1], t) * r), p: Math.max(1e-5, courbe(c[2], t) * r), z: courbe(c[3], t), x: courbe(c[4], t), n }, s);
    s.y = courbe(c[0], t);
    return s;
  };
  const nr = parts(rangs, 3);
  const fin = finesse > 0.6;
  const vs = [...(bas ? (fin ? [0, 0.014] : [0]) : []), ...Array.from({ length: nr + 1 }, (_, i) => mixer(bas ? 0.04 : 0, haut ? 0.96 : 1, i / nr)), ...(haut ? (fin ? [0.986, 1] : [1]) : [])];
  return surface(f, cotes, 0, { rangs: vs });
}

/** Membre arrondi de a vers b, aux rayons donnés le long. aplat : épaisseur par rapport à la largeur. */
export function membre(a, b, rayons, { cotes = 12, rangs = 5, aplat = 1 } = {}) {
  const [de, vers] = [new Vector3(...a), new Vector3(...b)];
  const axe = vers.clone().sub(de);
  const long = axe.length();
  axe.divideScalar(long);
  const cote = Math.abs(axe.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const t = cote.clone().addScaledVector(axe, -cote.dot(axe)).normalize();
  const w = new Vector3().crossVectors(axe, t);
  const [r0, r1] = [rayons[0], rayons.at(-1)];
  const points = [];
  const [bout, nr] = [finesse > 0.6 ? 3 : 2, parts(rangs, 1)];
  for (let i = 0; i <= bout; i += 1) points.push([-r0 * Math.cos((i / bout) * Math.PI / 2), r0 * Math.sin((i / bout) * Math.PI / 2)]);
  for (let i = 1; i < nr; i += 1) points.push([(long * i) / nr, courbe(rayons, i / nr)]);
  for (let i = 0; i <= bout; i += 1) points.push([long + r1 * Math.sin((i / bout) * Math.PI / 2), r1 * Math.cos((i / bout) * Math.PI / 2)]);
  const [ss, rs] = [points.map((q) => q[0]), points.map((q) => q[1])];
  const m = points.length - 1;
  const f = (u, v, s) => {
    const p = Math.min(m - 1e-6, Math.max(0, v * m));
    const i = Math.floor(p);
    const [ou, r] = [mixer(ss[i], ss[i + 1], p - i), Math.max(1e-5, mixer(rs[i], rs[i + 1], p - i))];
    const an = u * Math.PI * 2;
    return s.copy(de).addScaledVector(axe, ou).addScaledVector(t, Math.cos(an) * r).addScaledVector(w, Math.sin(an) * r * aplat);
  };
  return surface(f, cotes, 0, { rangs: points.map((_, i) => i / m) });
}

/** Boule étirée. */
export function boule(x, y, z, rx, ry = rx, rz = rx, { cotes = 12, rangs = 8 } = {}) {
  return surface((u, v, s) => {
    const a = u * Math.PI * 2;
    const b = (v - 0.5) * Math.PI;
    const r = Math.max(1e-6, Math.cos(b));
    return s.set(x + Math.sin(a) * r * rx, y + Math.sin(b) * ry, z + Math.cos(a) * r * rz);
  }, cotes, rangs);
}
