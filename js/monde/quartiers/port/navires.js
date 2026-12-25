import { BufferGeometry, Color, Float32BufferAttribute } from '../../../lib/three.js';
import { barre } from '../../ville.js';
import { hasard } from '../../ville/batiments.js';
import { tube } from '../outils.js';
import { CARGO, PORTIQUES, QUAI, RAILS } from '../plan.js';
import { COMPAGNIES, coller } from './imprimes.js';
import { conteneur } from './quai.js';

/** Ce qui domine le port : les deux portiques à conteneurs et le cargo amarré. */

const fin = { solide: false };
/** Hauteur de la poutre d'un portique, et ses deux bouts au-dessus du quai et de l'eau. */
export const POUTRE = { y: 21, z0: 3, z1: 54 };

/** Un portique : quatre jambes sur les rails, une grande poutre au-dessus du bateau, un mât et ses haubans. */
export function portique(c, x, teinte, numero) {
  const [a, b] = RAILS;
  const { y, z0, z1 } = POUTRE;
  const L = 6.4;
  const p = (de, vers, e = 0.55, t = teinte) => barre(c, 'peint', de, vers, e, t);
  for (const s of [-1, 1]) {
    const px = x + s * L;
    for (const z of [a, b]) {
      p([px, 1.1, z], [px, y, z], 0.8);
      // Le chariot de roulement, ses roues, son avertisseur
      c.boite('metalSombre', px, 0.42, z, 3.6, 0.7, 0.62, { teinte: '#33383d' });
      for (const d of [-1.3, -0.5, 0.5, 1.3]) c.cylindre('metal', px + d, 0.02, z, 0.3, 0.26, { ...fin, rx: Math.PI / 2, teinte: '#8d959c', segments: 14 });
      c.boite('peint', px, 0.16, z, 3.9, 0.12, 0.2, { ...fin, teinte: '#e9b52c' });
      c.boite('enseigne', px + 1.55, 1.12, z, 0.18, 0.16, 0.18, { ...fin, teinte: '#ffb35c' });
    }
    // Côtés : traverse, croisillons
    p([px, 8.5, a], [px, 8.5, b], 0.6);
    p([px, 8.8, a], [px, y - 0.4, b], 0.34);
    p([px, y, a - 1], [px, y, b + 1], 0.7);
    // Les deux poutres jumelles, et leur treillis
    const pz = x + s * 1.9;
    p([pz, y + 0.7, z0], [pz, y + 0.7, z1], 0.66);
    p([pz, y + 2.5, z0 + 5], [pz, y + 2.5, z1 - 2], 0.24);
    for (let z = z0 + 5; z < z1 - 4; z += 4.4) {
      p([pz, y + 0.9, z], [pz, y + 2.5, z + 2.2], 0.16);
      p([pz, y + 2.5, z + 2.2], [pz, y + 0.9, z + 4.4], 0.16);
    }
    // Mât et haubans
    p([px, y, b], [x + s * 0.8, y + 13, b - 1], 0.5);
    p([px, y, a], [x + s * 0.8, y + 13, b - 1], 0.34);
    for (const z of [z1 - 4, z1 - 16]) p([x + s * 0.8, y + 12.8, b - 1], [pz, y + 2.4, z], 0.16, '#4a5158');
    p([x + s * 0.8, y + 12.8, b - 1], [pz, y + 1, z0 + 3], 0.16, '#4a5158');
  }
  for (const z of [a, b]) p([x - L, y + 0.2, z], [x + L, y + 0.2, z], 0.75);
  p([x - 0.9, y + 13, b - 1], [x + 0.9, y + 13, b - 1], 0.5);
  for (const z of [z0 + 0.3, z1 - 0.3]) p([x - 2, y + 0.7, z], [x + 2, y + 0.7, z], 0.5);
  // Salle des machines à l'arrière, passerelle et escalier
  c.boite('peint', x, y + 1.1, z0 + 5.6, 5.4, 3, 6.2, { ...fin, teinte: '#e8e6df' });
  c.boite('fenetres', x + 2.72, y + 2.3, z0 + 5.6, 0.03, 0.9, 4.4, { ...fin, teinte: '#ffca80' });
  c.boite('fenetres', x - 2.72, y + 2.3, z0 + 5.6, 0.03, 0.9, 4.4, { ...fin, teinte: '#ffca80' });
  for (let i = 0; i < 5; i += 1) {
    const [h0, h1] = [1 + i * 3.8, 1 + (i + 1) * 3.8];
    const s = i % 2 ? -1 : 1;
    barre(c, 'metalSombre', [x + L + 0.9, h0, a + 1.6 - s * 1.2], [x + L + 0.9, h1, a + 1.6 + s * 1.2], 0.2, '#6f777d');
    c.boite('metalSombre', x + L + 0.9, h1, a + 1.6 + s * 1.5, 1, 0.08, 0.9, { ...fin, teinte: '#6f777d' });
  }
  // Son numéro et ce qu'il soulève, sur la traverse
  for (const s of [-1, 1]) {
    c.boite('peint', x, y - 1.5, (s < 0 ? a : b) + s * 0.34, 3.4, 1.7, 0.08, { ...fin, teinte: '#1d2a36' });
    coller(c, '40T', { h: 1.2 }, x + 0.4, y - 0.65, (s < 0 ? a : b) + s * 0.39, { ry: s < 0 ? Math.PI : 0 });
    coller(c, `n${numero}`, { h: 1.2 }, x - s * 1.15, y - 0.65, (s < 0 ? a : b) + s * 0.39, { ry: s < 0 ? Math.PI : 0, teinte: '#ffcf5a' });
  }
  for (const [px, py, pz] of [[x, y + 13.4, b - 1], [x, y + 1.2, z1]]) c.boite('lumineux', px, py, pz, 0.34, 0.34, 0.34, { ...fin, teinte: '#ff3b30', force: 1.5 });
}

/** La coque : une suite de sections, plus fines à l'avant, qui s'évasent vers le pont. */
function coque() {
  const { x, z, long, large, pont } = CARGO;
  const { eau } = QUAI;
  const [nu, nv] = [38, 10];
  const fond = eau - 2.4;
  const teintes = { bas: new Color('#8f2f24'), ligne: new Color('#e8e6df'), haut: new Color('#1f4460') };
  const point = (i, j) => {
    const t = i / nu;
    const k = j / nv;
    // Le pont se relève à l'avant, l'étrave part vers l'avant en montant.
    const releve = pont + 2.4 * Math.max(0, (t - 0.8) / 0.2) ** 1.6;
    const y = fond + (releve - fond) * k;
    const avant = 3.4 * Math.max(0, (t - 0.72) / 0.28) ** 1.7 * (k - 0.35);
    const plein = Math.min(1, (t / 0.07) ** 0.5) * (t > 0.68 ? Math.max(0, 1 - ((t - 0.68) / 0.32) ** (1.5 + k * 1.3)) : 1);
    const flanc = plein * (0.72 + 0.28 * Math.min(1, k * 2.6)) * (large / 2);
    return [x - long / 2 + t * long + avant, y, flanc];
  };
  // Trois bandes de couleur franches : le bas, la ligne de flottaison, le bordé
  const [positions, couleurs, indices] = [[], [], []];
  const aHauteur = (i, y) => {
    let j = nv - 1;
    while (j > 0 && point(i, j)[1] > y) j -= 1;
    const [a, b] = [point(i, j), point(i, j + 1)];
    const k = (y - a[1]) / (b[1] - a[1]);
    return a.map((v, n) => v + (b[n] - v) * k);
  };
  const [ligne, bande] = [eau + 0.45, eau + 0.8];
  const flottaison = (i) => aHauteur(i, ligne);
  const rangs = [
    [teintes.bas, [(i) => point(i, 0), (i) => aHauteur(i, eau - 0.8), flottaison]],
    [teintes.ligne, [flottaison, (i) => aHauteur(i, bande)]],
    [teintes.haut, [(i) => aHauteur(i, bande), ...[0.55, 0.7, 0.85, 1].map((k) => (i) => aHauteur(i, bande + (point(i, nv)[1] - bande) * ((k - 0.4) / 0.6) - 1e-4))]],
  ];
  for (const s of [-1, 1]) for (const [teinte, lignes] of rangs) {
    const base = positions.length / 3;
    for (const lire of lignes) for (let i = 0; i <= nu; i += 1) {
      const [px, py, d] = lire(i);
      positions.push(px, py, z + s * d);
      couleurs.push(teinte.r, teinte.g, teinte.b);
    }
    for (let j = 0; j < lignes.length - 1; j += 1) for (let i = 0; i < nu; i += 1) {
      const a = base + j * (nu + 1) + i;
      const b = a + nu + 1;
      if (s > 0) indices.push(a, a + 1, b, b, a + 1, b + 1);
      else indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setAttribute('uv', new Float32BufferAttribute(positions.flatMap((v, i) => (i % 3 === 2 ? [] : [v])), 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return { g, point };
}

export function cargo(c) {
  const { x, z, long, large, pont } = CARGO;
  const { g, point } = coque();
  const r = hasard(5);
  c.forme('peint', g, 0, 0, 0, { couleurs: true, uvMonde: false });
  // Le pont, en tranches qui suivent la coque, et son garde-corps
  const n = 30;
  for (let i = 1; i < n; i += 1) {
    const [px, py, d] = point(Math.round((i / n) * 38), 10);
    const l = long / n + 0.35;
    // À l'avant, là où la coque s'affine, plus de pont droit : on n'en voit que le garde-corps.
    if (i > n - 5) continue;
    c.boite('peint', px, py - 0.5, z, l, 0.12, d * 2 - 0.12, { ...fin, teinte: '#7d4a3a' });
    for (const s of [-1, 1]) {
      c.boite('peint', px, py - 0.4, z + s * (d - 0.06), l, 0.42, 0.1, { ...fin, teinte: '#1f4460' });
      c.boite('metalSombre', px, py + 0.02, z + s * (d - 0.06), 0.05, 0.75, 0.05, { ...fin, teinte: '#e8e6df' });
      for (const h of [0.38, 0.75]) c.boite('metalSombre', px, py + h, z + s * (d - 0.06), l, 0.04, 0.04, { ...fin, teinte: '#e8e6df' });
    }
  }
  // Le château, à l'arrière : cinq étages, la passerelle, la cheminée
  const xc = x - long / 2 + 9.5;
  for (let e = 0; e < 4; e += 1) {
    c.boite('peint', xc, pont - 0.45 + e * 2.7, z, 9.4 - e * 0.5, 2.7, large - 1.4 - e * 0.5, { ...fin, teinte: '#eeece4' });
    c.boite('peint', xc, pont + 2.18 + e * 2.7, z, 9.9 - e * 0.5, 0.12, large - 0.7 - e * 0.5, { ...fin, teinte: '#d5d2c8' });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i += 1) c.boite('fenetres', xc - 3.2 + i * 1.6, pont + 0.65 + e * 2.7, z + s * ((large - 1.4 - e * 0.5) / 2 + 0.01), 0.7, 0.72, 0.03, { ...fin, teinte: r() < 0.5 ? '#ffca80' : '#05060a' });
    for (let i = 0; i < 6; i += 1) c.boite('fenetres', xc + (9.4 - e * 0.5) / 2 + 0.01, pont + 0.65 + e * 2.7, z - 3.6 + i * 1.44, 0.03, 0.72, 0.62, { ...fin, teinte: r() < 0.5 ? '#ffca80' : '#05060a' });
  }
  const yp = pont - 0.45 + 4 * 2.7;
  c.boite('peint', xc + 0.4, yp, z, 7, 2.6, large + 1.6, { ...fin, teinte: '#f4f2ea' });
  c.boite('fenetres', xc + 3.92, yp + 1.1, z, 0.04, 0.95, large + 1.2, { ...fin, teinte: '#bcd6ff' });
  for (const s of [-1, 1]) c.boite('fenetres', xc + 0.4, yp + 1.1, z + s * (large / 2 + 0.81), 6.4, 0.95, 0.04, { ...fin, teinte: '#bcd6ff' });
  c.boite('peint', xc + 0.4, yp + 2.6, z, 7.4, 0.16, large + 2, { ...fin, teinte: '#c8342a' });
  tube(c, 'metalSombre', [xc + 0.8, yp + 2.7, z], [xc + 0.8, yp + 8.4, z], 0.14, { teinte: '#e8e6df' });
  c.boite('metalSombre', xc + 0.8, yp + 5.4, z, 0.2, 0.2, 4.2, { ...fin, teinte: '#e8e6df' });
  c.boite('lumineux', xc + 0.8, yp + 8.4, z, 0.26, 0.26, 0.26, { ...fin, teinte: '#ff3b30', force: 1.4 });
  c.boite('peint', xc - 6.6, pont - 0.45, z, 3, 11.6, 4.4, { ...fin, teinte: '#1f4460' });
  for (const [y, t] of [[8.6, '#c8342a'], [9.7, '#f4f2ea']]) c.boite('peint', xc - 6.6, pont + y, z, 3.06, 0.9, 4.46, { ...fin, teinte: t });
  c.cylindre('mat', xc - 6.6, pont + 11.1, z, 0.9, 1.1, { ...fin, teinte: '#1c1f23', segments: 14 });
  // Canots orange de chaque côté
  for (const s of [-1, 1]) c.forme('laque', capsule(), xc - 1.6, pont + 3.6, z + s * (large / 2 + 0.2), { teinte: '#e8622c' });
  // Sa cargaison
  const couleurs = ['#c4553a', '#2f6d8f', '#d9a441', '#5f8f6b', '#8a9096', '#b9bec2', '#7a4a6a'];
  for (let i = 0; i < 6; i += 1) for (let j = 0; j < 4; j += 1) {
    const [px, pz] = [x - long / 2 + 23 + i * 6.6, z - 3.75 + j * 2.5];
    const haut = i === 5 ? 1 : 1 + Math.floor(r() * 2.7);
    for (let e = 0; e < haut; e += 1) conteneur(c, px, pont - 0.3 + e * 2.59, pz, couleurs[Math.floor(r() * 7)], 0, e < haut - 1 || j > 0);
    if (j === 0 && i !== 3) coller(c, COMPAGNIES[(i * 5 + 1) % 6], { h: 0.95 }, px, pont + 0.95, pz - 1.18, { ry: Math.PI });
  }
  // Le nom, à l'avant côté quai, puis à la poupe avec son port d'attache
  const [ax, ay, ad] = point(31, 8);
  coller(c, 'cargo', { l: 8.4 }, ax - 3.6, ay - 0.2, z - ad - 0.72, { ry: Math.PI + 0.1 });
  coller(c, 'cargo', { l: 5 }, x - long / 2 - 0.05, pont - 1.5, z, { ry: -Math.PI / 2 });
  coller(c, 'valmont', { l: 2.4 }, x - long / 2 - 0.05, pont - 2.4, z, { ry: -Math.PI / 2 });
  coller(c, 'ancre', { h: 1.5 }, ax + 1.6, ay - 0.6, z - point(33, 7)[2] - 0.25, { ry: Math.PI + 0.42 });
  // Amarres, du pont aux bittes
  for (const [t, bx] of [[2, QUAI.x0 + 32.8], [5, QUAI.x0 + 45.2], [29, QUAI.x0 + 94.8], [33, QUAI.x0 + 107.2]]) {
    const [px, py, d] = point(t, 10);
    const [de, a] = [[px, py - 0.2, z - d], [bx, 0.4, QUAI.z1 - 1.1]];
    const creux = [(de[0] + a[0]) / 2, (de[1] + a[1]) / 2 - 0.5, (de[2] + a[2]) / 2];
    tube(c, 'tissu', de, creux, 0.045, { teinte: '#d8c8a4', segments: 6 });
    tube(c, 'tissu', creux, a, 0.045, { teinte: '#d8c8a4', segments: 6 });
  }
  // La passerelle d'embarquement
  barre(c, 'metalSombre', [x - 18, 0.1, QUAI.z1 - 1.4], [x - 18, pont - 0.3, z - large / 2 + 0.4], 0.12, '#c4c9ce');
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8;
    c.boite('metalSombre', x - 17.4, 0.1 + (pont - 0.4) * t, QUAI.z1 - 1.4 + (z - large / 2 + 1.8 - QUAI.z1) * t, 1.1, 0.06, 0.34, { ...fin, teinte: '#aab1b7' });
    for (const d of [0, 1.15]) c.boite('metalSombre', x - 17.97 + d, 0.1 + (pont - 0.4) * t, QUAI.z1 - 1.4 + (z - large / 2 + 1.8 - QUAI.z1) * t, 0.04, 0.95, 0.04, { ...fin, teinte: '#e8e6df' });
  }
}

/** Un canot couvert : un cylindre aux bouts arrondis, couché le long du bord. */
function capsule() {
  const [positions, indices] = [[], []];
  const [nu, nv] = [12, 12];
  for (let i = 0; i <= nu; i += 1) for (let j = 0; j <= nv; j += 1) {
    const t = (i / nu) * 2 - 1;
    const rayon = 0.95 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 3.2));
    const a = (j / nv) * Math.PI * 2;
    positions.push(t * 2.9, Math.cos(a) * rayon * 1.05, Math.sin(a) * rayon);
  }
  for (let i = 0; i < nu; i += 1) for (let j = 0; j < nv; j += 1) {
    const a = i * (nv + 1) + j;
    indices.push(a, a + 1, a + nv + 1, a + nv + 1, a + 1, a + nv + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function construireNavires(c) {
  portique(c, PORTIQUES[0], '#d8562f', 1);
  portique(c, PORTIQUES[1], '#2f6d9a', 2);
  cargo(c);
}
