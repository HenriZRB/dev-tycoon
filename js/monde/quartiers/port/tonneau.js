import { BufferGeometry, CylinderGeometry, Float32BufferAttribute } from '../../../lib/three.js';
import { surface } from '../../surfaces.js';
import { bureau, cheminU, cheminV, extincteur, marquages, rayonnage, sortie } from '../outils.js';
import { devanture, facade } from './facades.js';

/** Le tonneau : une grande voûte de tôle ondulée posée par terre, des arceaux orange, et un vieil hydravion jaune pendu au milieu. */

const ORANGE = '#d86a2c';
const N = 26;

const HUBLOTS = [[-5.1, 1.5, 1.5, 1.9, true], [5.1, 1.5, 1.5, 1.9, true]];

/** De quoi tailler la voûte et ses deux bouts. */
function formes({ l, h: H }) {
  /** Une demi-ellipse. a de 0 (à droite) à PI (à gauche). k : retrait vers l'intérieur. */
  const voute = (a, k = 0) => [Math.cos(a) * (l / 2 - k), Math.sin(a) * (H - k)];
  /** La tôle, d'un bout à l'autre. dedans : vue de l'intérieur. */
  const peau = (k, v0, v1, dedans) => {
    const [positions, normales, uv, indices] = [[], [], [], []];
    let long = 0;
    const m = Math.max(1, Math.round((v1 - v0) / 1.8));
    for (let i = 0; i <= N; i += 1) {
      const a = (i / N) * Math.PI;
      const [x, y] = voute(a, k);
      if (i) { const [px, py] = voute(((i - 1) / N) * Math.PI, k); long += Math.hypot(x - px, y - py); }
      const n = [Math.cos(a) / (l / 2), Math.sin(a) / H];
      const d = Math.hypot(...n) * (dedans ? -1 : 1);
      for (let j = 0; j <= m; j += 1) {
        const v = v0 + ((v1 - v0) * j) / m;
        positions.push(x, y, -v);
        normales.push(n[0] / d, n[1] / d, 0);
        // Les ondes courent en travers : la tôle suit l'arc.
        uv.push(v, long);
      }
    }
    for (let i = 0; i < N; i += 1) for (let j = 0; j < m; j += 1) {
      const q = i * (m + 1) + j;
      const t = q + m + 1;
      if (dedans) indices.push(q, t, q + 1, t, t + 1, q + 1);
      else indices.push(q, q + 1, t, t, q + 1, t + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    return g;
  };
  /** Un bout, percé. */
  const demiLune = (k, e, porte, trous) => facade(Array.from({ length: N + 1 }, (_, i) => voute(Math.PI * (1 - i / N), k)), porte, trous, e);
  return { voute, peau, demiLune };
}

export function dehors(r, h, lampes) {
  const { l, p, h: H } = h;
  const { voute, peau, demiLune } = formes(h);
  const [x0, , z0] = r.monde(0, 0, 0);
  const tole = { teinte: '#6f8f86', uvMonde: false };
  r.c.forme('bardage', peau(0, -0.35, p + 0.35, false), x0, 0, z0, tole);
  r.c.forme('peint', peau(0.12, -0.36, 0.06, true), x0, 0, z0, { teinte: ORANGE, uvMonde: false });
  r.forme('bardage', demiLune(0.12, 0.16, h.porte, HUBLOTS), 0, 0, 0.12, { teinte: '#e8e2d2' });
  r.forme('bardage', demiLune(0.12, 0.16, null, []), 0, 0, p - 0.12, { teinte: '#e8e2d2' });
  for (const s of [-1, 1]) r.mur((s * (h.porte.l + l)) / 4, 0, 0.12, (l - h.porte.l) / 2, 5, 0.24);
  r.mur(0, 0, p - 0.1, l, 5, 0.24);
  // La voûte arrête le joueur par paliers, comme elle descend.
  for (const s of [-1, 1]) for (const [d, y] of [[0.3, 0], [0.75, 2.0], [1.4, 3.1], [2.3, 4.1]]) r.mur(s * (l / 2 - d / 2), y, p / 2, d, 1.6, p);
  // Jante rouillée au bord de la voûte, socle de béton
  for (const v of [-0.33, p + 0.33]) for (let i = 0; i < N; i += 1) {
    const [a, b] = [voute((i / N) * Math.PI, -0.03), voute(((i + 1) / N) * Math.PI, -0.03)];
    r.tube('metalSombre', [a[0], a[1], v], [b[0], b[1], v], 0.07, { teinte: '#8a5a3c', segments: 6 });
  }
  for (const s of [-1, 1]) r.boite('beton', s * (l / 2 + 0.05), 0, p / 2, 0.5, 0.42, p + 0.6, { teinte: '#bdb7ab', solide: false });
  for (const [u, bas, large, haut] of HUBLOTS) {
    r.boite('fenetres', u, bas, 0.12, large, haut - bas + 0.72, 0.03, { teinte: '#ffca80', solide: false });
    r.boite('peint', u, bas - 0.1, 0, large + 0.24, 0.1, 0.3, { teinte: ORANGE, solide: false });
    r.boite('peint', u, bas, 0.07, 0.06, haut - bas + 0.72, 0.05, { teinte: ORANGE, solide: false });
    r.boite('peint', u, haut - 0.05, 0.07, large, 0.06, 0.05, { teinte: ORANGE, solide: false });
  }
  for (const v of [6, 15]) {
    r.cylindre('metal', 0, H - 0.05, v, 0.34, 0.5, { teinte: '#a9b2b7', solide: false, segments: 16 });
    r.cylindre('metal', 0, H + 0.45, v, 0.55, 0.22, { teinte: '#c4cbcf', solide: false, haut: 0.12, segments: 16 });
  }
  devanture(r, h, lampes, { cadre: ORANGE, service: { u: -3.55, teinte: '#3f5f58' }, appliques: [[-3.2, 3.35], [3.2, 3.35]], nom: { cle: 'tonneau', l: 2.9, y: 5.62, teinte: '#3f5f58' }, numero: [3, 3.55, 2.5, 1.2, '#3f5f58'], saillie: -0.03 });
}

/** Dedans : tôle claire, un arceau tous les deux mètres. */
export function dedans(r, h) {
  const { l, p } = h;
  const { voute, peau, demiLune } = formes(h);
  const [x0, , z0] = r.monde(0, 0, 0);
  r.boite('betonPoli', 0, -0.2, p / 2, l - 0.4, 0.2, p - 0.1, { teinte: '#c6bfb1' });
  r.c.forme('bardage', peau(0.2, 0.2, p - 0.2, true), x0, 0, z0, { teinte: '#d3d8d4', uvMonde: false });
  r.forme('bardage', demiLune(0.24, 0.04, h.porte, HUBLOTS), 0, 0, 0.24, { teinte: '#ddd9cd' });
  r.forme('bardage', demiLune(0.24, 0.04, null, []), 0, 0, p - 0.24, { teinte: '#ddd9cd' });
  for (let v = 1.1; v < p; v += 2.2) for (let i = 0; i < N; i += 2) {
    const [a, b] = [voute((i / N) * Math.PI, 0.32), voute(((i + 2) / N) * Math.PI, 0.32)];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    r.boite('metalSombre', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.09, v, long + 0.03, 0.18, 0.1, { teinte: ORANGE, rz: Math.atan2(b[1] - a[1], b[0] - a[0]), solide: false });
  }
  for (const k of [0.2, 0.36, 0.64, 0.8]) {
    const [u, y] = voute(k * Math.PI, 0.4);
    r.boite('metalSombre', u, y - 0.04, p / 2, 0.08, 0.08, p - 0.5, { teinte: '#a94f20', solide: false });
  }
  // Grosses lampes cloches le long de l'allée
  for (const s of [-1, 1]) for (const v of [3.3, 8.4, 13.5, 18.6]) {
    r.cylindre('metalSombre', s * 3.1, 4.55, v, 0.01, 1.1, { teinte: '#1d2024', solide: false, segments: 5 });
    r.forme('laque', new CylinderGeometry(0.09, 0.42, 0.32, 22, 1, true), s * 3.1, 4.42, v, { teinte: '#2b3036' });
    r.forme('laque', new CylinderGeometry(0.4, 0.075, 0.3, 22, 1, true), s * 3.1, 4.41, v, { rx: Math.PI, teinte: '#f4f2ea' });
    r.boite('lumineux', s * 3.1, 4.3, v, 0.3, 0.1, 0.3, { teinte: '#ffd08a', force: 5, solide: false });
    r.eclairer(s * 3.1, 4.25, v, 0.75, 0.75, { teinte: '#ffcf90', force: 5 });
  }
  r.jour(0, 1.9, 0.3, h.porte.l, 3, [0, 0, 1]);
  marquages(r, h, ORANGE);
  for (const s of [-1, 1]) cheminV(r, s * 6.0, 3.4, p - 0.6, 2.92, '#a9b2b7');
  cheminU(r, -6.0, 6.0, p - 0.7, 2.92, '#a9b2b7');
  hydravion(r, 0, 4.35, 9.2);
  bureau(r, -4.6, p - 1.1, { l: 2.4, bois: true });
  rayonnage(r, 5.3, p - 0.9, { l: 1.7, h: 2.1, graine: 61, teinte: ORANGE });
  extincteur(r, 4.0, 0.42, -1);
  sortie(r, 0, h.porte.h + 0.62, 0.32);
  return r.lumiere({ niveau: 0.95, jour: 1.5, clarte: 0.5, surface: 900 });
}

/** Un petit hydravion d'autrefois : fuselage rond, deux ailes, deux flotteurs, une hélice. Son nez regarde l'entrée. */
function hydravion(r, u, y, v) {
  const jaune = '#f0b52a';
  const creme = '#f4eedc';
  // Le long du fuselage, t = 0 au nez : rayon et hauteur du milieu
  const fuselage = surface((s, t, q) => {
    const a = s * Math.PI * 2;
    const rayon = t < 0.12 ? 0.3 + 0.1 * Math.sqrt(t / 0.12) : 0.4 - 0.32 * ((t - 0.12) / 0.88) ** 1.3;
    return q.set(Math.cos(a) * rayon * 0.86, Math.sin(a) * rayon + t * t * 0.22, 2.3 - t * 5.0);
  }, 16, 16);
  r.forme('laque', fuselage, u, y, v, { teinte: jaune });
  r.cylindre('metalSombre', u, y - 0.09, v - 2.36, 0.31, 0.18, { teinte: '#2b3036', solide: false, rx: Math.PI / 2, segments: 18 });
  r.cylindre('metal', u, y - 0.09, v - 2.52, 0.09, 0.2, { teinte: '#c9ced2', solide: false, rx: Math.PI / 2, segments: 12 });
  r.boite('bois', u, y - 0.85, v - 2.58, 0.13, 1.7, 0.05, { teinte: '#8a5a33', solide: false, rz: 0.5 });
  // Ailes, haubans, empennage
  for (const [dy, dv, env] of [[0.72, -0.75, 7.2], [-0.22, -0.55, 6.4]]) {
    r.boite('peint', u, y + dy, v + dv, env, 0.075, 1.12, { teinte: creme, solide: false, arrondi: 0.035 });
    for (const s of [-1, 1]) r.boite('peint', u + s * (env / 2 - 0.5), y + dy + 0.002, v + dv, 0.9, 0.08, 1.125, { teinte: jaune, solide: false });
  }
  for (const s of [-1, 1]) {
    for (const d of [-0.95, -0.35]) r.tube('bois', [u + s * 2.5, y - 0.16, v + d], [u + s * 2.6, y + 0.74, v + d], 0.028, { teinte: '#a9713f', segments: 6 });
    r.tube('metalSombre', [u + s * 0.3, y - 0.12, v - 0.65], [u + s * 2.55, y + 0.72, v - 0.65], 0.01, { teinte: '#3b3f45', segments: 4 });
    r.tube('metalSombre', [u + s * 0.3, y + 0.7, v - 0.65], [u + s * 2.5, y - 0.14, v - 0.65], 0.01, { teinte: '#3b3f45', segments: 4 });
    for (const d of [-1.1, 0.2]) r.tube('metalSombre', [u + s * 0.26, y - 0.24, v + d], [u + s * 0.86, y - 0.98, v + d], 0.028, { teinte: '#3b3f45', segments: 6 });
    // Flotteur
    r.forme('laque', surface((a, t, q) => {
      const b = a * Math.PI * 2;
      const k = Math.max(0, 1 - Math.abs(t * 2 - 1) ** 3) ** 0.6;
      return q.set(Math.cos(b) * 0.2 * k, Math.sin(b) * 0.17 * k + (t < 0.25 ? (0.25 - t) * 0.5 : 0), 1.75 - t * 3.3);
    }, 12, 12), u + s * 0.88, y - 1.12, v - 0.2, { teinte: creme });
    r.boite('peint', u + s * 0.62, y + 0.14, v + 2.35, 1.15, 0.05, 0.62, { teinte: creme, solide: false });
  }
  r.boite('peint', u, y + 0.14, v + 2.42, 0.06, 0.95, 0.66, { teinte: jaune, solide: false });
  r.boite('mat', u, y + 0.3, v - 0.1, 0.5, 0.16, 0.75, { teinte: '#3a2a20', solide: false });
  r.boite('vitre', u, y + 0.38, v - 0.5, 0.46, 0.24, 0.02, { solide: false, rx: 0.5 });
  // Quatre câbles au plafond
  for (const s of [-1, 1]) for (const d of [-0.9, -0.4]) r.tube('metalSombre', [u + s * 1.8, y + 0.78, v + d], [u + s * 1.9, 6.0, v + d], 0.008, { teinte: '#2b2f34', segments: 4 });
}
