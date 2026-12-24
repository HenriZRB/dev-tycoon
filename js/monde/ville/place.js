import {
  BufferGeometry, CircleGeometry, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Shape, SphereGeometry, TorusGeometry, Vector2,
} from '../../lib/three.js';
import { arbre, banc, corbeille, hasard, immeuble, lampadaire } from './batiments.js';
import { LAMPES_PLACE, PLACE } from './carte.js';
import { buis } from './commun.js';
import { arc, dalle, ruban, solEnTranches } from './formes.js';
import { membre } from '../surfaces.js';
import { imprimesPlace } from './imprimes-place.js';
import { construireMairie } from './mairie.js';

/** La place au bout de la rue : le rond-point pavé, son jardin et sa fontaine, les immeubles autour. */

const { x: X, z: Z, x0, x1, z0, z1, jardin: R0, anneau: R1 } = PLACE;
const fin = { solide: false };
const rad = (a) => (a * Math.PI) / 180;
const sur = (rayon, a) => [X + Math.cos(rad(a)) * rayon, Z - Math.sin(rad(a)) * rayon];

/** Géométrie à partir de listes de points, normales, couleurs et triangles. */
function geometrieDe({ positions, normales, couleurs, indices }) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  return g;
}

/** Pierre de bordure : [écart, y]. Le côté de la route est à droite du tracé. */
const BORDURE = [[-0.2, 0.004], [0.03, 0.012], [0.05, -0.004], [0.06, -0.125]];

/** Congé entre la rue et le rond-point. */
const CONGE = 3;
const [demi, trottoirEst] = [4, { nord: -43.45, sud: -44.45 }];

/** Bord du trottoir, moitié nord, de la rue vers l'ouest. */
function bordNord() {
  const cz = -(demi + CONGE);
  const cx = X + Math.sqrt((R1 + CONGE) ** 2 - cz * cz);
  const a = (Math.atan2(-cz, cx - X) * 180) / Math.PI;
  return [[x1, -demi], ...arc(cx, cz, CONGE, 270, 180 + a, 7), ...arc(X, Z, R1, a, 180, 30).slice(1)];
}

function sols(c) {
  // Chaussée : l'embouchure de la rue en bitume, l'anneau en pavés
  c.boite('bitume', (x1 + X + R1 - 1.6) / 2, -0.32, 0, x1 - (X + R1 - 1.6), 0.2, demi * 2 + 5, fin);
  c.forme('paves', dalle(arc(X, Z, R1 + 0.02, 0, 360, 72).slice(1), 0.1, [arc(X, Z, R0 - 0.3, 0, 360, 48).slice(1)]), 0, -0.118, 0, { teinte: '#cfc8be' });
  c.mur((x0 + x1) / 2, -0.32, 0, x1 - x0, 0.2, z1 - z0);
  // Trottoirs, deux moitiés
  for (const s of [1, -1]) {
    const bord = bordNord().map(([x, z]) => [x, z * s]);
    const est = s > 0 ? trottoirEst.nord : trottoirEst.sud;
    const contour = [...bord, [x0, 0], [x0, s * z0], [est, s * z0], [est, -7 * s], [x1, -7 * s]];
    c.forme('trottoir', dalle(contour, 0.2), 0, 0, 0);
    c.forme('beton', ruban(s > 0 ? bord : bord.slice().reverse(), BORDURE), 0, 0, 0, { teinte: '#d9d4ca' });
    // Caniveau
    c.forme('beton', ruban(s > 0 ? bord : bord.slice().reverse(), [[0.06, -0.112], [0.42, -0.116]]), 0, 0, 0, { teinte: '#b5afa5' });
  }
  const r1 = (R1 - 0.02) ** 2;
  solEnTranches(c, [x0, X + R1 + 6], [z0, z1], 0, (x, z) => (x - X) ** 2 + z * z > r1 && !(x > X && Math.abs(z) < demi + Math.max(0, X + R1 + 1 - x) * 0.4));
  c.mur((X + R1 + 6 + trottoirEst.nord) / 2, -0.3, (z0 - 7) / 2, trottoirEst.nord - (X + R1 + 6), 0.3, -7 - z0);
  c.mur((X + R1 + 6 + trottoirEst.sud) / 2, -0.3, (z1 + 7) / 2, trottoirEst.sud - (X + R1 + 6), 0.3, z1 - 7);
}

/** Bandes blanches des passages piétons entre le jardin et les trottoirs. */
function passages(c) {
  for (const a of [45, 135, 225, 315]) {
    for (let r = R0 + 0.55; r < R1 - 0.2; r += 0.98) {
      const [x, z] = sur(r, a);
      c.boite('mat', x, -0.118, z, 0.5, 0.006, 2.5, { teinte: '#efece3', ry: rad(a), ...fin });
    }
  }
}

/** Fleurs serrées dans un quartier d'anneau : une tige, deux feuilles, six pétales et un cœur, quatorze triangles chacune. */
function massif(c, rayon0, rayon1, a0, a1, teintes, graine, densite = 38) {
  const r = hasard(graine);
  const n = Math.round(((rad(a1 - a0) * (rayon1 ** 2 - rayon0 ** 2)) / 2) * densite);
  const [positions, normales, couleurs, indices] = [[], [], [], []];
  const t = new Color();
  const point = (x, y, z, nx, ny, nz) => {
    positions.push(x, y, z);
    normales.push(nx, ny, nz);
    couleurs.push(t.r, t.g, t.b);
    return positions.length / 3 - 1;
  };
  for (let i = 0; i < n; i += 1) {
    const [x, z] = sur(Math.sqrt(rayon0 ** 2 + r() * (rayon1 ** 2 - rayon0 ** 2)), a0 + r() * (a1 - a0));
    const h = 0.18 + r() * 0.2;
    const a = r() * 3;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    t.set(r() < 0.5 ? '#567f3a' : '#47702f');
    const e = 0.006;
    const tige = [[-e, 0], [e, 0], [e, h], [-e, h]].map(([d, y]) => point(x + d * ca, y, z + d * sa, -sa, 0.3, ca));
    indices.push(tige[0], tige[1], tige[2], tige[0], tige[2], tige[3]);
    for (const s of [-1, 1]) {
      const [l, y] = [0.075 + r() * 0.04, 0.03 + r() * 0.05];
      indices.push(point(x, y, z, 0, 1, 0), point(x + s * ca * l - sa * 0.02, y + 0.055, z + s * sa * l + ca * 0.02, 0, 1, 0), point(x + s * ca * l * 0.5 + sa * 0.025, y + 0.06, z + s * sa * l * 0.5 - ca * 0.025, 0, 1, 0));
    }
    // La corolle, un peu penchée
    t.set(teintes[Math.floor(r() * teintes.length)]).multiplyScalar(0.88 + r() * 0.2);
    const [rayon, px, pz] = [0.042 + r() * 0.022, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7];
    const bord = (k, m, y) => {
      const [u, v] = [Math.cos(k) * m, Math.sin(k) * m];
      return [x + u, h + y + u * px + v * pz, z + v, -px, 1, -pz];
    };
    const coeur = point(...bord(0, 0, 0));
    const petales = Array.from({ length: 6 }, (_, k) => point(...bord((k / 6) * Math.PI * 2, rayon, 0.016)));
    petales.forEach((q, k) => indices.push(coeur, petales[(k + 1) % 6], q));
    t.set('#f2c14a');
    const jaune = [0, 1, 2, 3].map((k) => point(...bord((k / 4) * Math.PI * 2, rayon * 0.32, 0.012)));
    indices.push(jaune[0], jaune[2], jaune[1], jaune[0], jaune[3], jaune[2]);
  }
  c.forme('feuille', geometrieDe({ positions, normales, couleurs, indices }), 0, 0, 0, { uvMonde: false, couleurs: true });
}

function jardin(c) {
  c.forme('beton', dalle(arc(X, Z, R0 - 0.02, 0, 360, 60).slice(1), 0.12), 0, 0, 0, { teinte: '#e2cfa8' });
  c.forme('beton', ruban(arc(X, Z, R0, 0, 360, 60).slice(1).reverse(), BORDURE.map(([e, y]) => [e, y])), 0, 0, 0, { teinte: '#d9d4ca' });
  solEnTranches(c, [X - R0, X + R0], [-R0, R0], 0, (x, z) => (x - X) ** 2 + z * z < R0 * R0);
  const large = 1.05;
  for (const a of [0, 90, 180, 270]) {
    const [d0, d1] = [4.95, R0 - 0.45].map((r) => (Math.asin(large / r) * 180) / Math.PI);
    const contour = [...arc(X, Z, R0 - 0.45, a - 45 + d1, a + 45 - d1, 12), ...arc(X, Z, 4.95, a + 45 - d0, a - 45 + d0, 9)];
    c.forme('gazon', dalle(contour, 0.1), 0, 0.07, 0, { teinte: '#ffffff' });
    c.forme('beton', ruban([...contour, contour[0]], [[-0.02, 0], [-0.02, 0.095], [0.02, 0.095], [0.02, 0]]), 0, 0, 0, { teinte: '#8a8478' });
    // Des fleurs le long de l'allée centrale, trois buis taillés au bord de la route
    massif(c, 5.0, 5.75, a - 45 + d0 + 1.5, a + 45 - d0 - 1.5, a % 180 ? ['#d8573d', '#e8a33d', '#f0d9b0'] : ['#7d5aa6', '#c94f7c', '#f1ece4'], 11 + a);
    for (const d of [-24, 0, 24]) {
      const [x, z] = sur(7.15, a + d);
      buis(c, x, 0.33, z, 0.3, 5 + a + d + 90, 0.65);
    }
  }
  // Quatre arbres, au nord et au sud : la mairie reste dégagée depuis la rue
  for (const [i, a] of [68, 112, 248, 292].entries()) arbre(c, ...sur(6.35, a), { graine: 521 + i * 31, taille: 1.02 + (i % 2) * 0.08, fosse: false });
  // Un réverbère à chaque entrée du jardin
  for (const a of [45, 135, 225, 315]) reverbere(c, ...sur(R0 - 0.75, a + 10.5));
  for (const a of [0, 90, 180, 270]) {
    const [x, z] = sur(4.35, a);
    banc(c, x, z, rad(a) - Math.PI / 2);
  }
}

/** Réverbère de jardin : fût cannelé, crosse et lanterne de verre. */
function reverbere(c, x, z) {
  const fonte = { teinte: '#23322d', ...fin };
  c.tour('metalSombre', x, 0, z, [[0.17, 0], [0.17, 0.1], [0.12, 0.16], [0.13, 0.42], [0.075, 0.56], [0.055, 0.8], [0.042, 2.35], [0.07, 2.42], [0.05, 2.5], [0.1, 2.62], [0.13, 2.66]], { ...fonte, segments: 14 });
  const lanterne = (y, r0, r1, h, matiere, teinte) => c.forme(matiere, new CylinderGeometry(r1, r0, h, 4, 1), x, y + h / 2, z, { ry: Math.PI / 4, teinte });
  lanterne(2.68, 0.105, 0.175, 0.36, 'enseigne', '#ffdca6');
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    c.forme('metalSombre', membre([x + Math.cos(a) * 0.108, 2.67, z + Math.sin(a) * 0.108], [x + Math.cos(a) * 0.178, 3.05, z + Math.sin(a) * 0.178], [0.011, 0.011], { cotes: 5, rangs: 1 }), 0, 0, 0, fonte);
  }
  lanterne(3.04, 0.21, 0.09, 0.15, 'metalSombre', '#23322d');
  c.forme('metalSombre', new SphereGeometry(0.045, 8, 6), x, 3.22, z, fonte);
  c.mur(x, 0, z, 0.22, 3, 0.22);
}

/** Vasque de pierre : profil tourné, avec l'eau en creux. */
const profil = (points) => new LatheGeometry(points.map(([r, y]) => new Vector2(Math.max(1e-4, r), y)), 48);

function fontaine(c) {
  const pierre = { teinte: '#ddd3c0' };
  const pose = (g, y = 0, o = pierre) => c.forme('beton', g, X, y, Z, o);
  pose(profil([[2.72, 0], [2.72, 0.1], [2.56, 0.14], [2.42, 0.2], [2.4, 0.42], [2.5, 0.48], [2.52, 0.58], [2.46, 0.62], [2.2, 0.62], [2.14, 0.57], [2.12, 0.16], [0, 0.16]]));
  pose(profil([[0.62, 0.16], [0.6, 0.4], [0.44, 0.5], [0.27, 0.7], [0.21, 0.95], [0.27, 1.14], [0.5, 1.24], [0.86, 1.31], [1.16, 1.42], [1.24, 1.5], [1.2, 1.54], [1.12, 1.5], [0.94, 1.42], [0.5, 1.36], [0.24, 1.36]]));
  pose(profil([[0.26, 1.36], [0.17, 1.46], [0.13, 1.68], [0.17, 1.86], [0.34, 1.94], [0.62, 2.08], [0.7, 2.18], [0.67, 2.21], [0.6, 2.17], [0.44, 2.09], [0.12, 2.06]]));
  pose(profil([[0.13, 2.06], [0.08, 2.16], [0.07, 2.28], [0.12, 2.36], [0.1, 2.42], [0, 2.44]]));
  // Godrons sous la grande vasque
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2;
    c.forme('beton', new SphereGeometry(0.12, 7, 5), X + Math.cos(a) * 0.72, 1.3, Z + Math.sin(a) * 0.72, { ...pierre, ry: -a, sx: 2.1, sy: 0.55, sz: 0.85 });
  }
  c.forme('metal', new TorusGeometry(1.2, 0.016, 6, 48), X, 1.5, Z, { rx: Math.PI / 2, teinte: '#b98a4a' });
  // Mascarons de bronze d'où sort l'eau
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    c.forme('metal', new CylinderGeometry(0.022, 0.034, 0.12, 8), X + Math.cos(a) * 1.22, 1.47, Z + Math.sin(a) * 1.22, { rz: -Math.PI / 2, ry: -a, teinte: '#a57a3e' });
  }
  // Huit projecteurs au fond du bassin : la nuit, la pierre s'éclaire par en dessous
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    c.forme('enseigne', new CylinderGeometry(0.075, 0.075, 0.03, 10), X + Math.cos(a) * 1.55, 0.2, Z + Math.sin(a) * 1.55, { teinte: '#ffe2b0' });
  }
  for (const k of [0, 1, 2, 3]) c.mur(X, 0, Z, [5.0, 4.5, 3.4, 1.9][k], 0.62, [1.9, 3.4, 4.5, 5.0][k]);
  c.mur(X, 0, Z, 1.6, 2.4, 1.6);
}

function immeubles(c) {
  const nord = { z: z0, vers: 1 };
  const sud = { z: z1, vers: -1 };
  immeuble(c, { ...nord, x0: x0 + 0.1, x1: -72.3, fond: 11, etages: 5, matiere: 'enduit', teinte: '#e2cfae', graine: 61, balcons: 0.6, boutique: { teinte: '#2f5a4a', store: '#2f6b55', nom: 'PHARMACIE', commerce: 0 } });
  immeuble(c, { ...nord, x0: -72.1, x1: -58.6, fond: 11, etages: 4, matiere: 'briques', teinte: '#e0b9a2', graine: 62, balcons: 0.4, boutique: { teinte: '#23384f', store: '#c8a24a', nom: 'BRASSERIE', commerce: 3 } });
  immeuble(c, { ...nord, x0: -58.4, x1: trottoirEst.nord, fond: 11, etages: 5, matiere: 'enduit', teinte: '#d9ccb9', graine: 63, balcons: 0.5, boutique: { teinte: '#6a2f2f', store: '#8c3b34', nom: 'HÔTEL DE LA PLACE', commerce: 3 } });
  immeuble(c, { ...sud, x0: x0 + 0.1, x1: -71.4, fond: 11, etages: 4, matiere: 'briques', teinte: '#d8b09a', graine: 64, balcons: 0.3, boutique: { teinte: '#3a3f58', store: '#4d5b8c', nom: 'OPTIQUE', commerce: 1 } });
  immeuble(c, { ...sud, x0: -71.2, x1: -58, fond: 11, etages: 5, matiere: 'enduit', teinte: '#cfd3c4', graine: 65, balcons: 0.5, boutique: { teinte: '#7a2a24', store: '#a13a30', nom: 'CINÉMA LUMEN', commerce: 1 } });
  immeuble(c, { ...sud, x0: -57.8, x1: trottoirEst.sud, fond: 11, etages: 4, matiere: 'briques', teinte: '#ecd0b8', graine: 66, balcons: 0.6, boutique: { teinte: '#c08a2e', store: '#e2ab3f', nom: 'FROMAGERIE', commerce: 0 } });
  // À l'ouest, la mairie entre deux immeubles : leurs façades regardent la rue.
  c.dansRepere({ x: x0, z: 0, ry: Math.PI / 2 }, () => {
    construireMairie(c);
    const face = { z: 0, vers: 1, fond: 11 };
    immeuble(c, { ...face, x0: -19, x1: -7.7, etages: 4, matiere: 'enduit', teinte: '#e6d2b4', graine: 67, balcons: 0.4, boutique: { teinte: '#29434a', store: '#3b7a7a', nom: 'COIFFURE', commerce: 1 } });
    immeuble(c, { ...face, x0: 7.7, x1: 19, etages: 4, matiere: 'enduit', teinte: '#dfc3a4', graine: 68, balcons: 0.4, boutique: { teinte: '#5a2f2a', store: '#b2452f', nom: 'TABAC PRESSE', commerce: 1 } });
  });
}

/** Mur peint : un soleil levant sur des collines, en grands aplats. Le mur regarde l'ouest. */
function murPeint(c, x, z0m, z1m, h) {
  const [cz, l] = [(z0m + z1m) / 2, z1m - z0m];
  c.dansRepere({ x, z: cz, ry: -Math.PI / 2 }, () => {
    const aplat = (points, teinte, ecart) => c.forme('peint', new ExtrudeGeometry(new Shape(points.map(([a, b]) => new Vector2(a, b))), { depth: 0.002, bevelEnabled: false }), 0, 0, ecart, { teinte });
    const [g, d] = [-l / 2, l / 2];
    aplat([[g, 0], [d, 0], [d, h], [g, h]], '#e9d9bb', 0.006);
    // Le soleil et ses anneaux, coupés par l'horizon
    const y = 6.4;
    [['#f0b24a', 4.6], ['#e58a3c', 3.7], ['#d9603a', 2.8], ['#c43f34', 1.9]].forEach(([teinte, r], i) => {
      c.forme('peint', new CircleGeometry(r, 40, 0, Math.PI), 0.9, y, 0.012 + i * 0.005, { teinte });
    });
    // Collines
    const colline = (base, creux, phase, teinte, ecart) => {
      const n = 22;
      const crete = Array.from({ length: n + 1 }, (_, i) => [d - (i / n) * l, base + Math.sin((i / n) * 4.4 + phase) * creux]);
      aplat([[g, 0], [d, 0], ...crete], teinte, ecart);
    };
    colline(6.3, 0.55, 0.4, '#5c8f86', 0.036);
    colline(4.7, 0.75, 2.2, '#2f6d6b', 0.042);
    colline(2.9, 0.5, 4.4, '#22464e', 0.048);
    // Trois oiseaux
    for (const [bx, by, t] of [[-2.9, 12.6, 0.62], [-1.7, 13.4, 0.42], [2.6, 13.9, 0.5]]) for (const s of [-1, 1]) aplat([[bx, by], [bx + s * t, by + t * 0.52], [bx + s * t * 1.7, by + t * 0.42], [bx + s * t * 0.85, by + t * 0.3]], '#22464e', 0.02);
  });
}

/** Lierre qui grimpe sur un mur tourné vers l'ouest : des feuilles serrées en bas, éparses en haut. */
function lierre(c, x, z0m, z1m, h, graine) {
  const r = hasard(graine);
  const verts = ['#3f6b34', '#4f7f3e', '#5f8f48', '#335a2c'];
  const [positions, normales, couleurs, indices] = [[], [], [], []];
  const teinte = new Color();
  // Une feuille : pointe, deux lobes, pédoncule
  const feuille = [[0, 1.05], [0.36, 0.34], [0.92, 0.3], [0.5, -0.36], [0, -0.62], [-0.5, -0.36], [-0.92, 0.3], [-0.36, 0.34]];
  for (let i = 0; i < 2600; i += 1) {
    const u = r();
    const sommet = h * (0.42 + 0.34 * Math.sin(u * 5.2 + 1.1) + 0.2 * Math.sin(u * 13 + 0.4));
    const [z, y] = [z0m + u * (z1m - z0m), Math.max(0.05, sommet * r() ** 1.35)];
    const [t, p] = [0.075 + r() * 0.07, 0.02 + r() * 0.1];
    // Elles pendent, chacune un peu de travers.
    const a = Math.PI + (r() - 0.5) * 1.8;
    const [ca, sa, bascule] = [Math.cos(a) * t, Math.sin(a) * t, (r() - 0.5) * 0.08];
    teinte.set(verts[Math.floor(r() * 4)]).multiplyScalar(0.75 + r() * 0.45);
    const base = positions.length / 3;
    for (const [k, m] of feuille) {
      positions.push(x - p + k * bascule, y + k * sa + m * ca, z + k * ca - m * sa);
      normales.push(-0.86, 0.42, k * 0.3);
      couleurs.push(teinte.r, teinte.g, teinte.b);
    }
    for (const [q, v, w] of [[0, 1, 7], [1, 2, 3], [1, 3, 4], [1, 4, 7], [7, 4, 5], [7, 5, 6]]) indices.push(base + q, base + v, base + w);
  }
  c.forme('feuille', geometrieDe({ positions, normales, couleurs, indices }), 0, 0, 0, { uvMonde: false, couleurs: true });
}

/** Colonne d'affiches. */
function colonne(c, x, z) {
  const e = imprimesPlace();
  c.cylindre('metalSombre', x, 0, z, 0.62, 0.36, { teinte: '#24413a', segments: 28 });
  c.cylindre('peint', x, 0.36, z, 0.54, 2.3, { teinte: '#efe7d6', segments: 28, ...fin });
  ['affiche-robot', 'affiche-bal', 'affiche-course'].forEach((cle, i) => {
    c.forme('imprimePlace', e.tube(cle, 0.548, 1.5, { part: 0.305, segments: 12 }), x, 1.5, z, { ry: (i / 3) * Math.PI * 2 + 1.2, uvMonde: false });
  });
  for (const y of [0.42, 2.44]) c.forme('metalSombre', new TorusGeometry(0.56, 0.035, 7, 30), x, y, z, { rx: Math.PI / 2, teinte: '#24413a' });
  c.forme('metalSombre', new LatheGeometry([[0.76, 0], [0.78, 0.07], [0.62, 0.16], [0.5, 0.34], [0.52, 0.42], [0.28, 0.62], [0.08, 0.76], [0.09, 0.84], [0.02, 1.0]].map(([r, y]) => new Vector2(r, y)), 28), x, 2.62, z, { teinte: '#24413a' });
  c.mur(x, 0, z, 1.05, 2.6, 1.05);
}

export function construirePlace(c) {
  sols(c);
  passages(c);
  jardin(c);
  fontaine(c);
  immeubles(c);
  for (const [x, z] of LAMPES_PLACE) {
    // La potence se tourne vers la chaussée.
    const [dx, dz] = [X - x, Z - z];
    c.dansRepere({ x: x - dx * 0.055, z: z - dz * 0.055, ry: Math.atan2(dx, dz) }, () => lampadaire(c, 0, 0, 1));
  }
  // Les murs aveugles des immeubles de la rue
  murPeint(c, -43.6, -18, -7, 17.4);
  lierre(c, -44.6, 7.3, 19, 13.5, 907);
  colonne(c, -53.4, 13.2);
  for (const [i, [x, z]] of [[-53.2, -12.6], [-80.6, 9.6], [-80.6, -9.6]].entries()) arbre(c, x, z, { graine: 701 + i * 43, taille: 1.08 });
  corbeille(c, -55.6, -15.4);
  corbeille(c, -76.2, 14.8);
}
