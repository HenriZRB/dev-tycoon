import {
  BoxGeometry, BufferGeometry, CapsuleGeometry, Color, Euler, Float32BufferAttribute, LatheGeometry, Matrix3, Matrix4, Quaternion, RoundedBoxGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from '../../lib/three.js';
import { contour, plaque } from '../pieces/atelier.js';
import { arrondi, cercle } from '../maison/outils.js';
import { avecFinesse, entre, lisse, parts, surface } from '../surfaces.js';

/**
 * Un robot de tôle, comme un jouet à remonter : la tête en grille-pain, des bras et des jambes en tuyau, une clef dans le dos.
 * Debout, le nez vers +z, sa gauche du côté +x, les semelles en y = 0. Mètres.
 * Une seule forme : chaque sommet sait quels os le portent, sa couleur, et de quoi il est fait.
 */

export const OS = ['bassin', 'buste', 'tete', 'antenne', 'clef', 'brasG', 'avantG', 'mainG', 'brasD', 'avantD', 'mainD', 'cuisseG', 'jambeG', 'piedG', 'cuisseD', 'jambeD', 'piedD'];
export const rang = Object.fromEntries(OS.map((nom, i) => [nom, i]));
export const PARENTS = [-1, 0, 1, 2, 1, 1, 5, 6, 1, 8, 9, 0, 11, 12, 0, 14, 15];

/** Articulations au repos. Les membres de droite sont le reflet de ceux de gauche. */
const EPAULE = [0.205, 1.03, 0];
const COUDE = [0.232, 0.815, 0];
const POIGNET = [0.236, 0.61, 0];
const HANCHE = [0.09, 0.63, 0];
const GENOU = [0.096, 0.365, 0.008];
const CHEVILLE = [0.098, 0.105, 0];
const reflet = ([x, y, z]) => [-x, y, z];
export const PIVOTS = [
  [0, 0.67, 0], [0, 0.735, 0], [0, 1.135, 0], [0.055, 1.405, -0.03], [0, 0.93, -0.13],
  EPAULE, COUDE, POIGNET, ...[EPAULE, COUDE, POIGNET].map(reflet),
  HANCHE, GENOU, CHEVILLE, ...[HANCHE, GENOU, CHEVILLE].map(reflet),
];
/** La tête est dessinée à la taille d'un grille-pain, puis un peu grossie autour du cou. */
const GROSSE = 1.15;
const surTete = ([x, y, z]) => [x * GROSSE, PIVOTS[2][1] + (y - PIVOTS[2][1]) * GROSSE, z * GROSSE];
PIVOTS[3] = surTete(PIVOTS[3]);
/** Le plat de l'écran : milieu, demi-largeur, demi-hauteur ; dessiné, puis tel qu'il est une fois la tête grossie. */
const PLAT = { y: 1.282, l: 0.108, h: 0.066 };
export const ECRAN = { y: surTete([0, PLAT.y, 0])[1], l: PLAT.l * GROSSE, h: PLAT.h * GROSSE };

const CREME = '#efe6d2';
const LAITON = '#c89a4a';
const NOIR = '#23252a';
const GOMME = '#2f3136';
const ACIER = '#a9afb4';

/** De quoi c'est fait : rugosité, métal, part de la couleur du robot, lueur. */
const MATIERES = { peinture: [0.34, 0, 1, 0], creme: [0.4, 0, 0, 0], laiton: [0.28, 1, 0, 0], acier: [0.35, 1, 0, 0], gomme: [0.82, 0, 0, 0], noir: [0.5, 0, 0, 0], ecran: [0.08, 0, 0, 2], lampe: [0.3, 0, 0, 1] };

class Tole {
  constructor() {
    Object.assign(this, { p: [], n: [], os: [], c: [], m: [], uv: [], i: [] });
  }

  /** os : un nom, ou une fonction du point donnant [a, b, part de b]. place : { x, y, z, rx, ry, rz, sx, sy, sz }. */
  coudre(g, os, matiere, teinte = '#ffffff', { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, envers = false } = {}) {
    const m = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
    const nm = new Matrix3().getNormalMatrix(m);
    const base = this.p.length / 3;
    const { position, normal, uv } = g.attributes;
    const [p, n, c] = [new Vector3(), new Vector3(), new Color(teinte)];
    const de = typeof os === 'string' ? () => [rang[os], rang[os], 0] : os;
    for (let k = 0; k < position.count; k += 1) {
      p.fromBufferAttribute(position, k).applyMatrix4(m);
      n.fromBufferAttribute(normal, k).applyMatrix3(nm).normalize();
      if (envers) n.negate();
      this.p.push(p.x, p.y, p.z);
      this.n.push(n.x, n.y, n.z);
      this.os.push(...de(p));
      this.c.push(c.r, c.g, c.b);
      this.m.push(...MATIERES[matiere]);
      this.uv.push(uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
    }
    const index = g.index ? [...g.index.array] : Array.from({ length: position.count }, (_, k) => k);
    // Un reflet retourne les faces : on les remet à l'endroit.
    const retourne = envers !== (sx * sy * sz < 0);
    for (let k = 0; k < index.length; k += 3) this.i.push(base + index[k], base + index[k + (retourne ? 2 : 1)], base + index[k + (retourne ? 1 : 2)]);
  }

  /** Applique une transformation à tout ce qui a été cousu depuis ce point. */
  depuis(debut, faire) {
    for (let k = debut; k < this.p.length; k += 3) [this.p[k], this.p[k + 1], this.p[k + 2]] = faire([this.p[k], this.p[k + 1], this.p[k + 2]]);
  }

  finir() {
    const g = new BufferGeometry();
    for (const [nom, valeurs, n] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.uv, 2], ['aOs', this.os, 3], ['aTeinte', this.c, 3], ['aMatiere', this.m, 4]]) g.setAttribute(nom, new Float32BufferAttribute(valeurs, n));
    g.setIndex(this.i);
    return g;
  }
}

const boite = (l, h, p, r, n = 2) => new RoundedBoxGeometry(l, h, p, parts(n, 1), r);
/** Pièce tournée autour de y : profil [[rayon, hauteur]…], du bas vers le haut par l'extérieur. */
const tour = (profil, n = 28) => new LatheGeometry(profil.map(([r, y]) => new Vector2(Math.max(r, 1e-5), y)), parts(n, 8));
const bille = (r, n = 14) => new SphereGeometry(r, parts(n, 5), Math.max(4, Math.round(parts(n, 5) * 0.62)));

/** Un tuyau annelé de a vers b, qui plie au milieu : l'os change autour du joint. */
function tuyau(t, a, b, r, anneaux, os, ou, large) {
  const [p0, p1] = [new Vector3(...a), new Vector3(...b)];
  const axe = p1.clone().sub(p0).normalize();
  const cote = new Vector3(0, 0, 1);
  const autre = new Vector3().crossVectors(axe, cote);
  const pas = parts(anneaux * 3, 8);
  const rangs = Array.from({ length: pas + 1 }, (_, k) => k / pas);
  const g = surface((u, v, s) => {
    const angle = u * Math.PI * 2;
    const rr = r * (0.9 + 0.12 * Math.abs(Math.sin(v * anneaux * Math.PI)) ** 0.7);
    return s.lerpVectors(p0, p1, v).addScaledVector(cote, Math.cos(angle) * rr).addScaledVector(autre, Math.sin(angle) * rr);
  }, 12, rangs.length - 1, { rangs });
  t.coudre(g, (p) => {
    const v = p.clone().sub(p0).dot(axe) / p0.distanceTo(p1);
    return [rang[os[0]], rang[os[1]], lisse(entre(v, ou - large, ou + large))];
  }, 'gomme', GOMME);
}

const rivets = (t, os, points, taille = 0.0052) => { for (const [x, y, z] of points) t.coudre(bille(taille, 6), os, 'laiton', LAITON, { x, y, z, sz: 0.7 }); };

function tete(t) {
  const y = 1.282;
  t.coudre(boite(0.304, 0.25, 0.238, 0.062, 5), 'tete', 'peinture', '#ffffff', { y });
  // Le tour de l'écran, puis l'écran, un peu bombé comme une vieille télé
  t.coudre(plaque(contour(arrondi(0.262, 0.178, 0.045)), 0.016, { biseau: 0.004 }), 'tete', 'creme', CREME, { y, z: 0.1105 });
  t.coudre(surface((u, v, s) => {
    const [x, h] = [(u - 0.5) * 2, (v - 0.5) * 2];
    // Coins arrondis : on resserre les bords en haut et en bas.
    const k = 1 - 0.13 * Math.abs(h) ** 5;
    const q = 1 - 0.13 * Math.abs(x) ** 5;
    return s.set(x * PLAT.l * k, y + h * PLAT.h * q, 0.1275 + 0.0085 * (1 - x * x) * (1 - h * h));
  }, 14, 10, { ferme: false }), 'tete', 'ecran', '#07090b');
  // Deux gros boutons en guise d'oreilles
  for (const s of [-1, 1]) {
    t.coudre(tour([[0.0, 0], [0.05, 0], [0.054, 0.004], [0.054, 0.016], [0.048, 0.021], [0.036, 0.022], [0.034, 0.03], [0.03, 0.033], [0, 0.033]], 30), 'tete', 'laiton', LAITON, { x: s * 0.149, y: y - 0.004, rz: -s * (Math.PI / 2) });
    t.coudre(new BoxGeometry(0.003, 0.04, 0.006), 'tete', 'noir', NOIR, { x: s * 0.1823, y: y - 0.004, rx: 0.5 });
  }
  // Une bande de tôle rivetée sur le dessus, et l'embase de l'antenne
  t.coudre(surface((u, v, q) => {
    const a = (v - 0.5) * 2;
    return q.set((u - 0.5) * 0.034, y + 0.1262 - 0.052 * Math.max(0, Math.abs(a) - 0.42) ** 2 * 5.2, a * 0.112);
  }, 2, 16, { ferme: false, envers: true }), 'tete', 'creme', CREME);
  rivets(t, 'tete', [-0.075, -0.04, 0.035, 0.07].map((z) => [0, y + 0.1265, z]), 0.0046);
  // Aérations et plaque à l'arrière
  for (let k = 0; k < 4; k += 1) t.coudre(boite(0.12, 0.009, 0.006, 0.0028, 2), 'tete', 'noir', NOIR, { y: y - 0.03 - k * 0.019, z: -0.1185 });
  t.coudre(plaque(contour(arrondi(0.09, 0.034, 0.005)), 0.003), 'tete', 'laiton', LAITON, { y: y + 0.04, z: -0.1185, ry: Math.PI });
  // Coins de l'encadrement : quatre vis
  rivets(t, 'tete', [[-0.117, 0.076], [0.117, 0.076], [-0.117, -0.076], [0.117, -0.076]].map(([x, dy]) => [x, y + dy, 0.1262]), 0.0044);

  // Antenne : un ressort et une boule rouge
  const [ax, ay, az] = [0.055, 1.405, -0.03];
  t.coudre(tour([[0.022, -0.004], [0.022, 0.004], [0.014, 0.008], [0.012, 0.016], [0, 0.016]], 18), 'tete', 'laiton', LAITON, { x: ax, y: ay, z: az });
  t.coudre(surface((u, v, s) => {
    const [a, b] = [u * Math.PI * 2, v * Math.PI * 2 * 7];
    const r = 0.0098 - 0.003 * v;
    return s.set(ax + Math.cos(b) * (r + Math.cos(a) * 0.0018), ay + 0.012 + v * 0.085 + Math.sin(a) * 0.0018, az + Math.sin(b) * (r + Math.cos(a) * 0.0018));
  }, 5, 84), 'antenne', 'acier', ACIER);
  t.coudre(bille(0.023, 18), 'antenne', 'lampe', '#e2452f', { x: ax, y: ay + 0.115, z: az });
}

/** Une aile de la clef : un anneau aplati au bout d'un col. */
function arrondiAile() {
  const points = [[0, -0.015], [0.026, -0.018]];
  for (let i = 0; i <= 14; i += 1) {
    const a = -2.35 + (i / 14) * 4.7;
    points.push([0.078 + Math.cos(a) * 0.046, Math.sin(a) * 0.05]);
  }
  return [...points, [0.026, 0.018], [0, 0.015]];
}

function buste(t) {
  // Le cou, en soufflet
  tuyau(t, [0, 1.095, 0], [0, 1.17, 0], 0.062, 4, ['buste', 'tete'], 0.5, 0.45);
  t.coudre(tour([[0.092, 1.09], [0.094, 1.1], [0.082, 1.112], [0.05, 1.114]], 26), 'buste', 'gomme', GOMME, { sz: 0.8 });
  // La caisse : large aux épaules, plus étroite à la taille, les angles ronds
  const profil = [[0.735, 0.118, 0.088], [0.75, 0.14, 0.104], [0.83, 0.158, 0.12], [0.94, 0.176, 0.13], [1.03, 0.18, 0.126], [1.075, 0.166, 0.112], [1.1, 0.128, 0.086], [1.108, 0.07, 0.05]];
  const lire = (v) => {
    const k = v * (profil.length - 1);
    const i = Math.min(profil.length - 2, Math.floor(k));
    const f = lisse(k - i) * 0.4 + (k - i) * 0.6;
    return profil[i].map((a, j) => a + (profil[i + 1][j] - a) * f);
  };
  const carre = (a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const n = 2 / 3.6;
    return [Math.sign(s) * Math.abs(s) ** n, Math.sign(c) * Math.abs(c) ** n];
  };
  const peau = (v, a, gonfle = 0) => {
    const [y, l, p] = lire(v);
    const [cx, cz] = carre(a);
    return [cx * (l + gonfle), y, cz * (p + gonfle)];
  };
  t.coudre(surface((u, v, s) => s.set(...peau(v, u * Math.PI * 2)), 44, 21, { envers: false }), 'buste', 'peinture');
  t.coudre(tour([[0.0, 0.7345], [0.1, 0.7345], [0.112, 0.737]], 24), 'buste', 'noir', NOIR, { sz: 0.78 });
  // Une couture tout autour, à hauteur de poitrine, avec ses rivets
  t.coudre(surface((u, v, s) => s.set(...peau(0.33 + v * 0.03, u * Math.PI * 2, 0.0026)), 44, 1), 'buste', 'creme', CREME);
  rivets(t, 'buste', Array.from({ length: 18 }, (_, k) => peau(0.345, ((k + 0.5) / 18) * Math.PI * 2, 0.0032)));

  // Le tableau : un cadran, deux voyants, une grille
  const z = 0.1235;
  t.coudre(plaque(contour(arrondi(0.216, 0.118, 0.022)), 0.012, { biseau: 0.003 }), 'buste', 'creme', CREME, { y: 0.995, z, rx: -0.03 });
  t.coudre(tour([[0.034, 0], [0.036, 0.004], [0.034, 0.009], [0.029, 0.0095], [0.028, 0.006]], 30), 'buste', 'laiton', LAITON, { x: 0.058, y: 1.004, z: z + 0.011, rx: Math.PI / 2 });
  t.coudre(tour([[0.0285, 0.0052], [0, 0.0056]], 26), 'buste', 'creme', '#f7f2e6', { x: 0.058, y: 1.004, z: z + 0.011, rx: Math.PI / 2 });
  for (let k = 0; k < 7; k += 1) {
    const a = -2.1 + k * 0.7;
    t.coudre(new BoxGeometry(0.0022, 0.006, 0.001), 'buste', 'noir', NOIR, { x: 0.058 + Math.sin(a) * 0.022, y: 1.004 + Math.cos(a) * 0.022, z: z + 0.0168, rz: -a });
  }
  t.coudre(new BoxGeometry(0.0026, 0.026, 0.0014), 'buste', 'noir', '#c23b2a', { x: 0.058 + 0.007, y: 1.004 + 0.008, z: z + 0.018, rz: -0.75 });
  for (const [x, teinte] of [[-0.066, '#7fd46b'], [-0.03, '#ffb43a']]) {
    t.coudre(tour([[0.012, 0], [0.013, 0.004], [0.0105, 0.006]], 18), 'buste', 'laiton', LAITON, { x, y: 1.024, z: z + 0.011, rx: Math.PI / 2 });
    t.coudre(bille(0.0095, 14), 'buste', 'lampe', teinte, { x, y: 1.024, z: z + 0.0155, sz: 0.7 });
  }
  for (let k = 0; k < 4; k += 1) t.coudre(boite(0.07, 0.0052, 0.004, 0.0018, 1), 'buste', 'noir', NOIR, { x: -0.048, y: 0.993 - k * 0.011, z: z + 0.0125, rx: -0.03 });
  rivets(t, 'buste', [[-0.096, 0.045], [0.096, 0.045], [-0.096, -0.047], [0.096, -0.047]].map(([x, dy]) => [x, 0.995 + dy, z + 0.0125]), 0.0036);

  // Dans le dos, la clef de remontage
  const [, ky, kz] = PIVOTS[rang.clef];
  t.coudre(tour([[0.038, 0], [0.038, 0.006], [0.026, 0.01], [0.022, 0.016], [0, 0.016]], 26), 'buste', 'laiton', LAITON, { y: ky, z: kz + 0.006, rx: -Math.PI / 2 });
  t.coudre(tour([[0.0085, 0], [0.0085, 0.06], [0.012, 0.064], [0.012, 0.086], [0, 0.088]], 14), 'clef', 'laiton', LAITON, { y: ky, z: kz, rx: -Math.PI / 2 });
  for (const s of [-1, 1]) {
    const aile = arrondiAile();
    t.coudre(plaque(contour(aile), 0.013, { biseau: 0.004, trous: [cercle(0.078, 0, 0.024, 18)] }), 'clef', 'laiton', LAITON, { y: ky, z: kz - 0.081, rz: s > 0 ? 0 : Math.PI });
  }

  // Bassin
  t.coudre(boite(0.232, 0.1, 0.17, 0.04, 3), 'bassin', 'creme', CREME, { y: 0.665 });
  t.coudre(tour([[0.112, 0.703], [0.12, 0.712], [0.12, 0.728], [0.108, 0.738]], 30), 'bassin', 'gomme', GOMME, { sz: 0.8 });
  t.coudre(tour([[0.02, 0], [0.02, 0.005], [0.014, 0.008], [0, 0.008]], 18), 'bassin', 'laiton', LAITON, { y: 0.668, z: 0.083, rx: Math.PI / 2 });
}

function bras(t, s) {
  const c = s > 0 ? 'G' : 'D';
  const [e, k, w] = [EPAULE, COUDE, POIGNET].map(([x, y, z]) => [x * s, y, z]);
  // L'épaulette tient au buste, la rotule et le tuyau suivent le bras.
  t.coudre(tour([[0.064, -0.03], [0.07, -0.022], [0.066, 0.008], [0.046, 0.032], [0, 0.042]], 26), 'buste', 'peinture', '#ffffff', { x: s * 0.186, y: 1.034, rz: -s * 1.2 });
  t.coudre(bille(0.047, 18), `bras${c}`, 'laiton', LAITON, { x: e[0], y: e[1], z: e[2] });
  tuyau(t, [e[0], e[1] - 0.02, 0], [w[0], w[1] + 0.06, 0], 0.036, 13, [`bras${c}`, `avant${c}`], (e[1] - 0.02 - k[1]) / (e[1] - w[1] - 0.08), 0.24);
  t.coudre(tour([[0.036, 0.088], [0.045, 0.08], [0.056, 0.016], [0.058, 0.008], [0.054, 0], [0.04, 0]].reverse(), 26), `avant${c}`, 'peinture', '#ffffff', { x: w[0], y: w[1] + 0.008, z: 0 });
  t.coudre(tour([[0.0575, 0.012], [0.0615, 0.016], [0.0615, 0.024], [0.057, 0.028]], 26), `avant${c}`, 'creme', CREME, { x: w[0], y: w[1] + 0.008, z: 0 });
  // La main : une moufle à trois gros doigts
  const main = `main${c}`;
  t.coudre(bille(0.03, 12), main, 'laiton', LAITON, { x: w[0], y: w[1], z: 0 });
  t.coudre(boite(0.052, 0.072, 0.08, 0.022, 3), main, 'gomme', GOMME, { x: w[0], y: w[1] - 0.05, z: 0.002 });
  for (const z of [-0.022, 0.024]) {
    t.coudre(new CapsuleGeometry(0.0165, 0.032, 4, 10), main, 'gomme', GOMME, { x: w[0] - s * 0.004, y: w[1] - 0.1, z, rz: -s * 0.16 });
    t.coudre(new TorusGeometry(0.0168, 0.0024, 5, 14), main, 'noir', '#1b1c1f', { x: w[0] - s * 0.001, y: w[1] - 0.09, z, rx: Math.PI / 2 });
  }
  t.coudre(new CapsuleGeometry(0.0165, 0.026, 4, 10), main, 'gomme', GOMME, { x: w[0] - s * 0.034, y: w[1] - 0.066, z: 0.012, rz: -s * 0.62 });
}

function jambe(t, s) {
  const c = s > 0 ? 'G' : 'D';
  const [h, k, a] = [HANCHE, GENOU, CHEVILLE].map(([x, y, z]) => [x * s, y, z]);
  t.coudre(bille(0.05, 16), `cuisse${c}`, 'laiton', LAITON, { x: h[0], y: h[1], z: h[2] });
  tuyau(t, [h[0], h[1] - 0.02, 0], [a[0], a[1] + 0.09, 0], 0.044, 13, [`cuisse${c}`, `jambe${c}`], (h[1] - 0.02 - k[1]) / (h[1] - a[1] - 0.11), 0.22);
  // Le bas de jambe s'évase sur la botte.
  t.coudre(tour([[0.046, 0], [0.062, 0], [0.068, 0.008], [0.064, 0.02], [0.054, 0.098], [0.046, 0.106]], 28), `jambe${c}`, 'peinture', '#ffffff', { x: a[0], y: a[1] + 0.012, z: 0 });
  t.coudre(tour([[0.0655, 0.022], [0.0695, 0.026], [0.0685, 0.036], [0.063, 0.04]], 28), `jambe${c}`, 'creme', CREME, { x: a[0], y: a[1] + 0.012, z: 0 });
  // La botte : une grosse semelle, un bout rond
  const pied = `pied${c}`;
  const semelle = Array.from({ length: 34 }, (_, i) => {
    const u = (i / 34) * Math.PI * 2;
    const large = 0.066 + 0.008 * Math.max(0, Math.cos(u));
    return [Math.sin(u) * large, Math.cos(u) * (Math.cos(u) > 0 ? 0.158 : 0.094)];
  });
  t.coudre(plaque(contour(semelle), 0.03, { biseau: 0.006 }), pied, 'gomme', GOMME, { x: a[0], y: 0.03, z: 0.012, rx: Math.PI / 2 });
  for (let i = 0; i < 5; i += 1) t.coudre(boite(0.116, 0.006, 0.014, 0.002, 1), pied, 'noir', '#1b1c1f', { x: a[0], y: 0.004, z: -0.05 + i * 0.038 });
  t.coudre(surface((u, v, q) => {
    const b = u * Math.PI * 2;
    const f = 1 - (1 - Math.min(1, v * 1.02)) ** 2;
    // Du bord de la semelle jusqu'à la cheville : le devant s'arrondit plus bas que l'arrière.
    const large = 0.063 + 0.007 * Math.max(0, Math.cos(b));
    const long = Math.cos(b) > 0 ? 0.15 : 0.086;
    const t2 = Math.min(1, v);
    const serre = 1 - 0.48 * t2 ** 2.4;
    const avant = Math.cos(b) > 0 ? 1 - 0.68 * t2 ** 1.7 : 1 - 0.4 * t2 ** 2.2;
    return q.set(a[0] + Math.sin(b) * large * serre, 0.028 + f * 0.078, 0.012 * (1 - t2) + Math.cos(b) * long * avant);
  }, 30, 10), pied, 'peinture');
  t.coudre(surface((u, v, q) => {
    const b = (u - 0.5) * 2.3;
    const large = 0.0725;
    return q.set(a[0] + Math.sin(b) * (large + 0.0015), 0.03 + v * 0.03, 0.012 + Math.cos(b) * 0.156 * (1 - 0.05 * v));
  }, 14, 3, { ferme: false }), pied, 'creme', CREME);
  t.coudre(bille(0.036, 12), pied, 'acier', ACIER, { x: a[0], y: a[1], z: 0 });
}

const corps = new Map();
/** Le corps, assemblé une seule fois pour tous les robots. fin : ce qu'on voit de près ; sinon, plus simple. */
export function corpsRobot(fin = true) {
  if (!corps.has(fin)) {
    corps.set(fin, avecFinesse(fin ? 0.8 : 0.42, () => {
      const t = new Tole();
      tete(t);
      t.depuis(0, surTete);
      buste(t);
      for (const s of [1, -1]) {
        bras(t, s);
        jambe(t, s);
      }
      return t.finir();
    }));
  }
  return corps.get(fin);
}
