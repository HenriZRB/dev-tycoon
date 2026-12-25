import { BufferGeometry, Float32BufferAttribute } from '../../../lib/three.js';
import { arbre, hasard } from '../../ville/batiments.js';
import { bureau, cheminU, cheminV, climatiseur, extincteur, marquages, sortie } from '../outils.js';
import { devanture } from './facades.js';
import { COMPAGNIES, coller } from './imprimes.js';
import { conteneur } from './quai.js';

/** La halle aux conteneurs : trois étages de boîtes de chaque côté, une toile blanche tendue par-dessus, des guirlandes en travers. */

const E = 2.59;
const COULEURS = ['#c4553a', '#2f6d8f', '#d9a441', '#5f8f6b', '#b9bec2', '#7a4a6a', '#2f5a4c', '#d98a3a'];
/** Flèche de la toile, au-dessus des murs. */
const FLECHE = 2.9;
/** Deux boîtes du premier étage sont ouvertes vers l'intérieur : un salon et une serre. s : côté, e : étage, i : rang vers le fond. */
const ouverte = (s, e, i) => e === 1 && ((s < 0 && i === 1) || (s > 0 && i === 2));

/** La toile, tendue sur sept arceaux. k : combien elle descend. dedans : vue de dessous. */
function toile({ l, p, h: H }, k, dedans) {
  const [positions, uv, indices] = [[], [], []];
  const [n, m] = [14, 20];
  const large = l / 2 - 0.5;
  for (let j = 0; j <= m; j += 1) for (let i = 0; i <= n; i += 1) {
    const a = (i / n) * 2 - 1;
    // Entre deux arceaux, la toile se creuse un peu.
    const creux = 0.24 * Math.sin((j / m) * Math.PI * 6) ** 2 * (1 - a * a);
    positions.push(a * large, H - 0.1 + FLECHE * (1 - a * a) - creux - k, 0.6 - (j / m) * (p + 0.4));
    uv.push(a * large, (j / m) * p);
  }
  for (let j = 0; j < m; j += 1) for (let i = 0; i < n; i += 1) {
    const a = j * (n + 1) + i;
    const b = a + n + 1;
    if (dedans) indices.push(a, b, a + 1, b, b + 1, a + 1);
    else indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Une couleur au hasard, toujours la même suite. */
function palette(graine) {
  const alea = hasard(graine);
  return () => COULEURS[Math.floor(alea() * COULEURS.length)];
}

export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const teinte = palette(205);
  const [x0, , z0] = r.monde(0, 0, 0);
  const bord = l / 2 - 1.22;
  // Les deux murs. Quelques boîtes dépassent, pour rire.
  for (const s of [-1, 1]) for (let e = 0; e < 3; e += 1) for (let i = 0; i < 4; i += 1) {
    const v = 3.2 + i * 6.45;
    const t = teinte();
    const decale = e === 2 && i === (s > 0 ? 1 : 2) ? s * 0.55 : 0;
    if (ouverte(s, e, i)) {
      r.boite('bardage', s * (l / 2 - 0.06), e * E + 0.06, v, 0.1, E - 0.12, 6.1, { teinte: t, solide: false });
      continue;
    }
    conteneur(r.c, x0 + s * bord + decale, e * E, z0 - v, t, Math.PI / 2, true);
    if ((i + e) % 2 === 0) coller(r.c, COMPAGNIES[(i + e * 2 + (s > 0 ? 3 : 0)) % 6], { h: 0.95 }, x0 + s * (l / 2) + decale + s * 0.02, e * E + 1.35, z0 - v, { ry: (s * Math.PI) / 2 });
  }
  // Devant : deux piliers de boîtes debout sur le côté, une passerelle de deux conteneurs par-dessus le portail
  for (const s of [-1, 1]) {
    r.boite('bardage', s * 6.05, 0, 0.5, 6.95, H, 1.0, { teinte: s < 0 ? '#2f6d8f' : '#d9a441' });
    for (const y of [0, E, 2 * E, H - 0.14]) r.boite('metalSombre', s * 6.05, y, -0.02, 6.95, 0.16, 0.08, { teinte: s < 0 ? '#28597a' : '#b58a35', solide: false });
    for (const d of [-3.4, 3.4]) r.boite('metalSombre', s * 6.05 + d, 0, -0.02, 0.18, H, 0.08, { teinte: s < 0 ? '#28597a' : '#b58a35', solide: false });
  }
  r.boite('bardage', 0, h.porte.h + 0.1, 0.5, 5.3, H - h.porte.h - 0.1, 1.0, { teinte: '#c4553a', solide: false });
  r.boite('bardage', 0, 0, p - 0.3, l - 4.8, H, 0.3, { teinte: '#8a9096' });
  r.c.forme('tissu', toile(h, 0, false), x0, 0, z0, { teinte: '#f7f5ee' });
  for (const s of [-1, 1]) r.boite('metalSombre', s * (l / 2 - 0.5), H - 0.12, p / 2, 0.2, 0.2, p + 0.2, { teinte: '#e8e6df', solide: false });
  // Le tympan de toile au-dessus de la façade
  for (let i = 0; i < 7; i += 1) {
    const a = (i + 0.5) / 7 * 2 - 1;
    r.boite('tissu', a * (l / 2 - 0.7), H - 0.1, 0.2, (l - 1.2) / 7, FLECHE * (1 - a * a) - 0.12, 0.05, { teinte: i % 2 ? '#f7f5ee' : '#ece8dc', solide: false });
  }
  devanture(r, h, lampes, { cadre: '#23272c', service: { u: -4.2, teinte: '#e9b52c' }, appliques: [[-3.4, 4.15], [3.4, 4.15]], nom: { cle: 'conteneurs', l: 4.4, y: 6.6, teinte: '#ffffff' }, numero: [5, 6.2, 5.6, 1.9, '#ffffff'], saillie: 0.03 });
}

export function dedans(r, h) {
  const { l, p, h: H } = h;
  const teinte = palette(377);
  const [x0, , z0] = r.monde(0, 0, 0);
  r.boite('betonPoli', 0, -0.2, p / 2, l - 4.7, 0.2, p - 0.2, { teinte: '#c9c6bd' });
  for (const s of [-1, 1]) for (let e = 0; e < 3; e += 1) for (let i = 0; i < 4; i += 1) {
    const v = 3.2 + i * 6.45;
    const u = s * (l / 2 - 2.44);
    if (ouverte(s, e, i)) {
      loge(r, u, e * E, v, s, i === 1);
      continue;
    }
    const t = teinte();
    r.boite('bardage', u + s * 0.05, e * E + 0.1, v, 0.1, E - 0.2, 6.0, { teinte: t, solide: false });
    for (const y of [0, E - 0.15]) r.boite('metalSombre', u, e * E + y, v, 0.14, 0.15, 6.2, { teinte: t, solide: false });
    for (const d of [-3.04, 3.04]) r.boite('metalSombre', u, e * E, v + d, 0.16, E, 0.17, { teinte: t, solide: false });
    if ((i * 2 + e) % 3 === 0) { const [a, b, c] = r.monde(u - s * 0.01, e * E + 1.35, v); coller(r.c, COMPAGNIES[(i + e + (s > 0 ? 2 : 0)) % 6], { h: 0.85 }, a, b, c, { ry: (-s * Math.PI) / 2 }); }
  }
  r.mur(-l / 2 + 1.22, 0, p / 2, 2.44, H, p);
  r.mur(l / 2 - 1.22, 0, p / 2, 2.44, H, p);
  r.boite('bardage', 0, 0, p - 0.48, l - 4.8, H, 0.06, { teinte: '#a9b0b4', solide: false });
  r.largeur('bardage', 1.03, 0.06, 0, H, l - 4.8, [{ de: -h.porte.l / 2, a: h.porte.l / 2, bas: 0, haut: h.porte.h }], { teinte: '#a9b0b4', solide: false });
  // Dessous de la toile : le jour la traverse
  r.c.forme('tissu', toile(h, 0.05, true), x0, 0, z0, { teinte: '#ffffff' });
  for (const a of [-0.55, 0, 0.55]) for (const v of [4.5, 13, 21.5]) r.jour(a * (l / 2 - 1), H + FLECHE * (1 - a * a) - 0.6, v, 4.6, 6.4, [-a * 0.4, -1, 0]);
  const large = l / 2 - 0.5;
  for (let j = 0; j <= 6; j += 1) {
    const v = -0.2 + (j / 6) * (p - 0.2) + 0.3;
    for (let i = 0; i < 12; i += 1) {
      const [a, b] = [(i / 12) * 2 - 1, ((i + 1) / 12) * 2 - 1];
      const [ya, yb] = [a, b].map((k) => H - 0.2 + FLECHE * (1 - k * k));
      r.tube('metalSombre', [a * large, ya, v], [b * large, yb, v], 0.06, { teinte: '#e8e6df', segments: 6 });
    }
    r.tube('metalSombre', [-large + 2, H - 0.2, v], [large - 2, H - 0.2, v], 0.02, { teinte: '#c4c9ce', segments: 5 });
  }
  // Guirlandes d'ampoules, d'un mur à l'autre
  for (const v of [4.6, 9.6, 14.6, 19.6]) {
    let avant = null;
    for (let i = 0; i <= 12; i += 1) {
      const a = (i / 12) * 2 - 1;
      const ici = [a * (l / 2 - 2.5), 6.1 - 0.95 * (1 - a * a), v + a * 0.7];
      if (avant) r.tube('mat', avant, ici, 0.012, { teinte: '#1d2024', segments: 4 });
      avant = ici;
      if (i === 0 || i === 12) continue;
      r.c.sphere('lumineux', ...r.monde(ici[0], ici[1] - 0.1, ici[2]), 0.075, { teinte: '#ffcf86', force: 4, segments: 8 });
    }
    r.eclairer(0, 5.25, v, l - 8, 0.3, { teinte: '#ffcd88', force: 3.2 });
  }
  marquages(r, h, '#e9b52c');
  for (const u of [-3, 3]) r.boite('mat', u, 0, 12, 0.09, 0.0025, 17, { teinte: '#f4f2ea', solide: false });
  for (const s of [-1, 1]) cheminV(r, s * 8.87, 4, p - 0.8, 2.92, '#e9b52c');
  cheminV(r, 0, 6.6, p - 0.8, 2.92, '#e9b52c');
  cheminU(r, -8.9, 8.9, p - 0.9, 2.92, '#e9b52c');
  bureau(r, -6.4, p - 1.35, { l: 3, bois: true });
  climatiseur(r, 6.1, p - 1.1);
  climatiseur(r, 7.7, p - 1.1);
  extincteur(r, 4.6, 1.12, -1);
  sortie(r, 0, h.porte.h + 0.62, 1.12);
  return r.lumiere({ niveau: 0.95, jour: 0.75, clarte: 0.55, surface: 1900 });
}

/** Un conteneur ouvert au premier étage : un salon ou une petite serre, avec sa rambarde. */
function loge(r, u, y, v, s, salon) {
  const fond = u + s * 2.3;
  r.boite('bois', u + s * 1.15, y, v, 2.3, 0.1, 6.1, { teinte: '#c89a62', solide: false });
  r.boite('peint', fond, y, v, 0.05, E, 6.1, { teinte: salon ? '#2f5a4c' : '#e8e2d2', solide: false });
  r.boite('peint', u + s * 1.15, y + E - 0.1, v, 2.3, 0.1, 6.1, { teinte: '#f4f2ea', solide: false });
  for (const d of [-3.02, 3.02]) r.boite('peint', u + s * 1.15, y, v + d, 2.3, E, 0.08, { teinte: '#f4f2ea', solide: false });
  for (let d = -2.9; d <= 2.95; d += 0.58) r.boite('metalSombre', u, y + 0.1, v + d, 0.03, 0.95, 0.03, { teinte: '#23272c', solide: false });
  r.boite('metalSombre', u, y + 1.03, v, 0.05, 0.05, 6.0, { teinte: '#23272c', solide: false });
  r.boite('lumineux', u + s * 1.2, y + E - 0.13, v, 0.12, 0.03, 4.6, { teinte: '#ffe0b0', force: 4, solide: false });
  r.eclairer(u + s * 1.2, y + E - 0.16, v, 0.3, 4.6, { teinte: '#ffdca8', force: 3 });
  if (salon) {
    r.boite('tissu', fond - s * 0.55, y + 0.1, v, 0.85, 0.42, 2.6, { teinte: '#d9803a', solide: false, arrondi: 0.1 });
    r.boite('tissu', fond - s * 0.2, y + 0.4, v, 0.26, 0.6, 2.6, { teinte: '#c8702e', solide: false, arrondi: 0.08 });
    r.boite('bois', u + s * 0.8, y + 0.42, v, 0.6, 0.05, 1.1, { teinte: '#8a5a33', solide: false });
    r.cylindre('metalSombre', u + s * 0.8, y + 0.1, v, 0.05, 0.32, { teinte: '#23272c', solide: false, segments: 8 });
  } else {
    for (const d of [-2.2, -0.7, 0.8, 2.2]) {
      r.boite('peint', fond - s * 0.5, y + 0.1, v + d, 0.6, 0.45, 0.9, { teinte: '#b3603f', solide: false });
      const [a, , b] = r.monde(fond - s * 0.55, 0, v + d);
      r.c.dansRepere({ x: 0, y: y - 0.25, z: 0 }, () => arbre(r.c, a, b, { taille: 0.36, graine: 40 + Math.round(d * 10), fosse: false }));
    }
  }
}
