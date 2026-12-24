import { BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, PlaneGeometry, Quaternion, Vector3 } from '../../lib/three.js';
import { etiquettes } from '../objets.js';
import { imprimesPlace } from './imprimes-place.js';

/** Immeubles, vitrines, arbres et lampadaires : ce qui se répète dans toute la ville. */

export const LUEURS = ['#ffca80', '#ffdca8', '#ffb768', '#ffe9c9', '#bcd6ff', '#9fc2ff'];

export function hasard(graine) {
  let a = graine;
  return () => {
    a = (a * 16807) % 2147483647;
    return (a - 1) / 2147483646;
  };
}

/** Panneau dont la texture montre un morceau de l'atlas des intérieurs (coordonnées en pixels). */
export function vitreInterieure(l, h, px, py, pl, ph) {
  const g = new PlaneGeometry(l, h);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (px + uv.getX(i) * pl) / 1024, 1 - (py + (1 - uv.getY(i)) * ph) / 1024);
  return g;
}

const piece = hasard(77);

/** Une fenêtre de façade. « vers » : +1 si la façade regarde le sud, -1 le nord. */
export function fenetreFacade(c, x, y, z, l, h, vers, lueur, cadre = '#efe9de', balcon = false) {
  const devant = z + vers * 0.01;
  const n = Math.floor(piece() * 8);
  c.boite('peint', x, y - 0.05, devant + vers * 0.03, l + 0.16, h + 0.1, 0.05, { teinte: cadre, solide: false });
  c.forme('interieurs', vitreInterieure(l, h, (n % 4) * 256 + 2, Math.floor(n / 4) * 256 + 2, 252, 252), x, y + h / 2, devant + vers * 0.061, { ry: vers > 0 ? 0 : Math.PI, uvMonde: false, teinte: lueur });
  c.boite('peint', x, y, devant + vers * 0.065, 0.045, h, 0.02, { teinte: cadre, solide: false });
  c.boite('peint', x, y + h * 0.6, devant + vers * 0.065, l, 0.04, 0.02, { teinte: cadre, solide: false });
  c.boite('peint', x, y - 0.11, devant + vers * 0.09, l + 0.26, 0.07, 0.2, { teinte: '#d9d2c6', solide: false });
  if (balcon) {
    c.boite('beton', x, y - 0.2, devant + vers * 0.42, l + 0.7, 0.1, 0.8, { teinte: '#cfc8bd', solide: false });
    for (let i = 0; i <= 12; i += 1) c.boite('metalSombre', x - (l + 0.62) / 2 + ((l + 0.62) / 12) * i, y - 0.1, devant + vers * 0.8, 0.018, 0.85, 0.018, { teinte: '#25282d', solide: false });
    c.boite('metalSombre', x, y + 0.74, devant + vers * 0.8, l + 0.68, 0.04, 0.045, { teinte: '#25282d', solide: false });
    for (const s of [-1, 1]) c.boite('metalSombre', x + s * (l + 0.66) / 2, y + 0.74, devant + vers * 0.42, 0.035, 0.04, 0.8, { teinte: '#25282d', solide: false });
  }
}

/** Vitrine de commerce au rez-de-chaussée. « commerce » : 0 boulangerie, 1 librairie, 2 fleuriste, 3 café. */
export function vitrine(c, x0, x1, z, vers, { teinte, store, nom, commerce = 0 }) {
  const l = x1 - x0;
  const cx = (x0 + x1) / 2;
  const d = z + vers * 0.02;
  const ry = vers > 0 ? 0 : Math.PI;
  c.boite('peint', cx, 0, d + vers * 0.05, l, 3.0, 0.12, { teinte, solide: false });
  const n = Math.max(2, Math.round(l / 1.7));
  const pas = (l - 0.3) / n;
  const [ax, ay] = [(commerce % 2) * 512, 512 + Math.floor(commerce / 2) * 256];
  for (let i = 0; i < n; i += 1) {
    const px = x0 + 0.15 + pas * (i + 0.5);
    const porte = i === Math.floor(n / 2);
    const [bas, h] = porte ? [0.06, 2.24] : [0.55, 1.75];
    // La boutique continue d'une vitre à l'autre.
    const rang = vers > 0 ? i : n - 1 - i;
    c.forme('interieurs', vitreInterieure(pas - 0.16, h, ax + 4 + (rang * 504) / n, porte ? ay + 2 : ay + 20, 504 / n, porte ? 250 : 200), px, bas + h / 2, d + vers * 0.125, { ry, uvMonde: false, teinte: '#fff0d8' });
    c.boite('peint', px, bas - 0.05, d + vers * 0.13, pas - 0.1, 0.05, 0.06, { teinte: '#1f2328', solide: false });
    if (porte) c.boite('metal', px + pas * 0.3, 1.0, d + vers * 0.16, 0.03, 0.3, 0.04, { teinte: '#d8b56a', solide: false });
    else c.boite('peint', px, 0.08, d + vers * 0.13, pas - 0.2, 0.36, 0.03, { teinte: '#ffffff', solide: false, force: 0.12 });
  }
  c.boite('peint', cx, 2.42, d + vers * 0.14, l - 0.1, 0.5, 0.1, { teinte: '#1f2328', solide: false });
  if (nom) {
    const place = imprimesPlace().connait(nom);
    c.forme(place ? 'enseignePlace' : 'neon', (place ? imprimesPlace() : etiquettes()).plan(nom, { h: 0.34 }), cx, 2.67, d + vers * 0.193, { ry, uvMonde: false, teinte: '#ffe9c6' });
  }
  if (store) {
    const bandes = Math.round(l / 0.34);
    for (let i = 0; i < bandes; i += 1) {
      c.boite('tissu', x0 + (l / bandes) * (i + 0.5), 2.24, d + vers * 0.62, l / bandes, 0.02, 1.0, { teinte: i % 2 ? '#f4eee2' : store, solide: false, rx: vers * 0.28 });
    }
  }
}

/** Immeuble d'habitation. */
export function immeuble(c, { x0, x1, fond, z, vers, etages, matiere, teinte, graine, boutique, etage = 3.0, balcons = 0.3, cadre, creux = 0 }) {
  const r = hasard(graine);
  const l = x1 - x0;
  const h = 3.2 + etages * etage;
  const cz = z - vers * fond / 2;
  if (creux) {
    // Rez-de-chaussée où l'on entre : les étages au-dessus, deux murs de côté, et le reste derrière.
    c.boite(matiere, (x0 + x1) / 2, 3.1, cz, l, h - 3.1, fond, { teinte });
    for (const [x, s] of [[x0, 1], [x1, -1]]) c.boite(matiere, x + s * 0.1, 0, z - vers * (creux / 2), 0.2, 3.1, creux, { teinte });
    c.boite(matiere, (x0 + x1) / 2, 0, z - vers * (creux + fond) / 2, l, 3.1, fond - creux, { teinte });
  } else c.boite(matiere, (x0 + x1) / 2, 0, cz, l, h, fond, { teinte });
  c.boite('beton', (x0 + x1) / 2, h, cz, l + 0.24, 0.32, fond + 0.24, { teinte: '#d8d1c6', solide: false });
  c.boite('beton', (x0 + x1) / 2, 3.05, z + vers * 0.06, l + 0.06, 0.18, 0.2, { teinte: '#d8d1c6', solide: false });
  const n = Math.max(2, Math.floor(l / 2.7));
  const pas = l / n;
  for (let e = 0; e < etages; e += 1) {
    for (let i = 0; i < n; i += 1) {
      const allume = r() < 0.46;
      const lueur = allume ? LUEURS[Math.floor(r() * LUEURS.length)] : '#05060a';
      fenetreFacade(c, x0 + pas * (i + 0.5), 3.2 + e * etage + 0.72, z, 1.15, 1.62, vers, lueur, cadre, r() < balcons);
    }
  }
  if (boutique) vitrine(c, x0 + 0.4, x1 - 0.4, z, vers, boutique);
  else if (!creux) {
    for (let i = 0; i < n; i += 1) fenetreFacade(c, x0 + pas * (i + 0.5), 0.95, z, 1.15, 1.6, vers, r() < 0.4 ? LUEURS[0] : '#05060a', cadre);
  }
  // Toiture : cheminées, climatisations, antenne
  for (let i = 0; i < 3; i += 1) {
    const px = x0 + 1 + r() * (l - 2);
    c.boite('metalSombre', px, h + 0.32, cz + (r() - 0.5) * fond * 0.5, 0.9 + r() * 0.8, 0.7 + r() * 0.5, 0.9, { teinte: '#8b9096', solide: false, arrondi: 0.03 });
  }
  c.cylindre('metalSombre', x0 + 1.2 + r() * 2, h + 0.3, cz, 0.03, 2.6, { teinte: '#3b3f45', solide: false, segments: 6 });
}

/** Arbre de rue : un tronc, des branches et des bouquets de feuilles peints sur des cartes. */
export function arbre(c, x, z, { taille = 1, graine = 3, verts = ['#7fae5e', '#6b9c50', '#93bd6c', '#5f8f4a'], fosse = true } = {}) {
  const r = hasard(graine);
  // En ville, un carré de terre bordé de pierre ; dans l'herbe, rien.
  if (fosse) {
    c.boite('beton', x, 0, z, 1.2, 0.06, 1.2, { teinte: '#b8b1a5', solide: false });
    c.boite('mat', x, 0.03, z, 1.04, 0.04, 1.04, { teinte: '#4b382b', solide: false });
  }
  c.cylindre('mat', x, 0, z, 0.14 * taille, 2.6 * taille, { haut: 0.085 * taille, teinte: '#6f5846', segments: 9 });
  const cime = new Vector3(x, 3.65 * taille, z);
  const bouquets = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + r() * 0.7;
    const d = (i === 0 ? 0 : 0.55 + r() * 0.6) * taille;
    bouquets.push([Math.cos(a) * d, ((i === 0 ? 0.62 : -0.35 + r() * 0.75)) * taille, Math.sin(a) * d, (0.66 + r() * 0.3) * taille]);
  }
  // Branches, du haut du tronc vers les bouquets
  for (const [bx, by, bz] of bouquets.slice(1, 6)) {
    const de = new Vector3(x, 2.35 * taille, z);
    const vers = new Vector3(cime.x + bx * 0.8, cime.y + by, cime.z + bz * 0.8).sub(de);
    const g = new CylinderGeometry(0.022 * taille, 0.05 * taille, vers.length(), 5);
    const e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vers.clone().normalize()));
    const m = de.addScaledVector(vers, 0.5);
    c.forme('mat', g, m.x, m.y, m.z, { rx: e.x, ry: e.y, rz: e.z, teinte: '#6f5846' });
  }
  const positions = [];
  const normales = [];
  const uv = [];
  const couleurs = [];
  const indices = [];
  const n = new Vector3();
  const u = new Vector3();
  const v = new Vector3();
  const p = new Vector3();
  for (const [bx, by, bz, rayon] of bouquets) {
    for (let i = 0; i < 27; i += 1) {
      // Points répartis sur la boule du bouquet
      const h = 1 - (2 * (i + 0.5)) / 27;
      const a = i * 2.39996 + r();
      n.set(Math.sqrt(1 - h * h) * Math.cos(a), h, Math.sqrt(1 - h * h) * Math.sin(a));
      p.copy(n).multiplyScalar(rayon * (0.55 + r() * 0.42)).add(new Vector3(cime.x + bx, cime.y + by, cime.z + bz));
      const incline = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.5).add(n).normalize();
      u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(incline).normalize();
      v.crossVectors(incline, u);
      const t = (0.36 + r() * 0.17) * taille;
      const base = positions.length / 3;
      const teinte = new Color(verts[Math.floor(r() * verts.length)]).multiplyScalar(0.72 + 0.42 * Math.max(0, (p.y - cime.y) / taille + 0.5) + r() * 0.12);
      const lisse = p.clone().sub(cime).normalize().multiplyScalar(0.8).add(new Vector3(0, 0.35, 0)).normalize();
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        positions.push(p.x + u.x * su * t + v.x * sv * t, p.y + u.y * su * t + v.y * sv * t, p.z + u.z * su * t + v.z * sv * t);
        normales.push(lisse.x, lisse.y, lisse.z);
        uv.push((su + 1) / 2, (sv + 1) / 2);
        couleurs.push(teinte.r, teinte.g, teinte.b);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  c.forme('feuillage', g, 0, 0, 0, { uvMonde: false, couleurs: true });
}

export function lampadaire(c, x, z, vers) {
  c.cylindre('metalSombre', x, 0, z, 0.1, 0.35, { teinte: '#25282d', solide: false, segments: 12 });
  c.cylindre('metalSombre', x, 0, z, 0.05, 4.7, { teinte: '#25282d', segments: 10 });
  c.boite('metalSombre', x, 4.66, z + vers * 0.55, 0.06, 0.06, 1.2, { teinte: '#25282d', solide: false });
  c.boite('metalSombre', x, 4.62, z + vers * 1.1, 0.24, 0.09, 0.6, { teinte: '#25282d', solide: false, arrondi: 0.03 });
  c.boite('enseigne', x, 4.6, z + vers * 1.1, 0.18, 0.03, 0.5, { teinte: '#ffd9a0', solide: false });
}

/** Banc public à lattes. cap : vers où regarde celui qui s'assoit, 0 vers le sud. */
export function banc(c, x, z, cap) {
  c.dansRepere({ x, z, ry: cap }, () => {
    for (let i = 0; i < 4; i += 1) c.boite('bois', 0, 0.42, -0.2 + i * 0.12, 1.7, 0.035, 0.1, { teinte: '#a8713f', solide: false });
    for (let i = 0; i < 3; i += 1) c.boite('bois', 0, 0.55 + i * 0.14, -0.29, 1.7, 0.11, 0.035, { teinte: '#a8713f', solide: false });
    for (const s of [-0.7, 0.7]) {
      c.boite('metalSombre', s, 0, -0.24, 0.05, 0.92, 0.06, { teinte: '#25282d', solide: false });
      c.boite('metalSombre', s, 0.385, -0.02, 0.05, 0.035, 0.46, { teinte: '#25282d', solide: false });
      c.boite('metalSombre', s, 0, 0.16, 0.05, 0.4, 0.05, { teinte: '#25282d', solide: false });
    }
    c.mur(0, 0, -0.02, 1.7, 0.5, 0.55);
  });
}

/** Corbeille de rue. */
export function corbeille(c, x, z) {
  c.cylindre('metalSombre', x, 0, z, 0.2, 0.75, { teinte: '#33463c', segments: 18 });
  c.cylindre('metalSombre', x, 0.75, z, 0.215, 0.03, { teinte: '#25282d', solide: false, segments: 18 });
}
