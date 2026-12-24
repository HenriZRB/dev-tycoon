import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from '../../lib/three.js';
import { courbe, surface } from '../surfaces.js';

/**
 * Le corps du chat, debout, le nez vers +z, sa gauche du côté +x, les pattes en y = 0. Mètres.
 * Chaque sommet sait quels os le portent, la longueur et le sens de ses poils, et où tombent ses marques.
 */

export const OS = [
  'bassin', 'ventre', 'torse', 'cou', 'tete', 'oreilleG', 'oreilleD', 'paupieres',
  'epauleG', 'avantG', 'patteG', 'epauleD', 'avantD', 'patteD',
  'cuisseG', 'tibiaG', 'piedG', 'cuisseD', 'tibiaD', 'piedD',
  'queue1', 'queue2', 'queue3', 'queue4', 'queue5',
];
export const rang = Object.fromEntries(OS.map((nom, i) => [nom, i]));
export const PARENTS = [-1, 0, 1, 2, 3, 4, 4, 4, 2, 8, 9, 2, 11, 12, 0, 14, 15, 0, 17, 18, 0, 20, 21, 22, 23];

const AVANT = { epaule: [0.035, 0.172, 0.088], coude: [0.037, 0.116, 0.08], poignet: [0.037, 0.034, 0.092] };
const ARRIERE = { hanche: [0.036, 0.186, -0.115], genou: [0.047, 0.112, -0.086], talon: [0.044, 0.062, -0.142] };
const droite = ([x, y, z]) => [-x, y, z];
/** Racine et articulations de la queue. */
const QUEUE = [[0, 0.222, -0.166], [0, 0.25, -0.212], [0, 0.268, -0.258], [0, 0.283, -0.305], [0, 0.3, -0.352]];
const BOUT = [0, 0.318, -0.402];

/** La tête est dessinée à sa taille réelle, puis un peu agrandie et rapprochée des épaules. */
const GROSSIR = 1.13;
const CENTRE = [0, 0.285, 0.186];
const RECUL = [0, -0.009, -0.013];
const surTete = ([x, y, z]) => [x, y, z].map((v, i) => CENTRE[i] + (v - CENTRE[i]) * GROSSIR + RECUL[i]);

/** Point autour duquel tourne chaque os, au repos. */
export const PIVOTS = [
  [0, 0.195, -0.115], [0, 0.192, -0.05], [0, 0.196, 0.04], [0, 0.226, 0.13], [0, 0.262, 0.166], surTete([0.0345, 0.33, 0.2]), surTete([-0.0345, 0.33, 0.2]), surTete([0, 0.3065, 0.2398]),
  AVANT.epaule, AVANT.coude, AVANT.poignet, droite(AVANT.epaule), droite(AVANT.coude), droite(AVANT.poignet),
  ARRIERE.hanche, ARRIERE.genou, ARRIERE.talon, droite(ARRIERE.hanche), droite(ARRIERE.genou), droite(ARRIERE.talon),
  ...QUEUE,
];
/** Le bout de chaque patte sous le poignet ou le talon, et la longueur de la queue entre deux os. */
export const PIEDS = { avant: [0, -0.034, 0.02], arriere: [0, -0.062, 0.03] };

const lisse = (t) => t * t * (3 - 2 * t);
const borner = (t) => Math.min(1, Math.max(0, t));

class Peau {
  constructor() {
    this.p = [];
    this.n = [];
    this.os = [];
    this.poil = [];
    this.peigne = [];
    this.zones = [];
    this.teintes = [];
    this.i = [];
  }

  /**
   * Coud une surface. os(p, uv) : [a, b, part de b]. poil(p, n, uv) : longueur. peigne(p, uv) : sens. zones(p, n, uv) : [blanc, pointe, rayure].
   * teinte : couleur fixe, sans poil. lustre : de 0 à 1. tete : à agrandir avec elle. Le reste se décide sur la forme d'origine.
   */
  coudre(g, { os, poil = () => 0, peigne = () => [0, -0.35, -1], zones = () => [0, 0, 0], teinte = null, lustre = 0, tete: surLaTete = false }) {
    const base = this.p.length / 3;
    const { position, normal, uv } = g.attributes;
    const [p, n, c] = [new Vector3(), new Vector3(), new Color(teinte ?? '#ffffff')];
    for (let k = 0; k < position.count; k += 1) {
      p.fromBufferAttribute(position, k);
      n.fromBufferAttribute(normal, k);
      const t = [uv.getX(k), uv.getY(k)];
      if (surLaTete) this.p.push(...surTete([p.x, p.y, p.z]));
      else this.p.push(p.x, p.y, p.z);
      this.n.push(n.x, n.y, n.z);
      this.os.push(...os(p, t));
      this.poil.push(teinte ? 0 : poil(p, n, t), lustre);
      this.peigne.push(...peigne(p, t));
      this.zones.push(...zones(p, n, t), teinte ? 1 : 0);
      this.teintes.push(c.r, c.g, c.b);
    }
    for (const k of g.index.array) this.i.push(base + k);
  }

  finir() {
    const g = new BufferGeometry();
    for (const [nom, valeurs, n] of [['position', this.p, 3], ['normal', this.n, 3], ['aOs', this.os, 3], ['aPoil', this.poil, 2], ['aPeigne', this.peigne, 3], ['aZones', this.zones, 4], ['aFixe', this.teintes, 3]]) g.setAttribute(nom, new Float32BufferAttribute(valeurs, n));
    g.setIndex(this.i);
    return g;
  }
}

/** Fourreau le long d'une ligne de points [x, y, z, demi-largeur, demi-hauteur] dans un plan x constant ou presque. */
function fourreau(points, cotes, rangs, bouts = 0.05) {
  const c = [0, 1, 2, 3, 4].map((k) => points.map((q) => q[k]));
  const [a, b] = [new Vector3(), new Vector3()];
  const lire = (t, s) => s.set(courbe(c[0], t), courbe(c[1], t), courbe(c[2], t));
  return surface((u, v, s) => {
    const t = borner((v - bouts) / (1 - 2 * bouts));
    // Les deux bouts se referment en demi-boule.
    const k = Math.min(1, Math.min(v, 1 - v) / bouts);
    const r = Math.sqrt(Math.max(0, 1 - (1 - k) ** 2));
    lire(Math.min(1, t + 0.01), a).sub(lire(Math.max(0, t - 0.01), b)).normalize();
    const an = u * Math.PI * 2;
    const [l, h] = [Math.max(1e-5, courbe(c[3], t) * r), Math.max(1e-5, courbe(c[4], t) * r)];
    lire(t, s);
    // Le dessous, vers le ventre : u = 0,5. La largeur suit x, la hauteur est perpendiculaire à la ligne.
    s.x += Math.sin(an) * l;
    s.y += Math.cos(an) * h * a.z;
    s.z += -Math.cos(an) * h * a.y;
    const bout = v < bouts ? -1 : v > 1 - bouts ? 1 : 0;
    if (bout) s.addScaledVector(a, bout * courbe(c[4], t) * (1 - k) * 0.9);
    return s;
  }, cotes, rangs, { envers: true });
}

/** Os le long d'un fourreau. limites : [v où l'on change, demi-largeur du mélange]. */
const chaine = (noms, limites) => (_, [, v]) => {
  for (let k = limites.length - 1; k >= 0; k -= 1) {
    const [ou, large] = limites[k];
    if (v > ou - large) return [rang[noms[k]], rang[noms[k + 1]], lisse(borner((v - ou + large) / (2 * large)))];
  }
  return [rang[noms[0]], rang[noms[0]], 0];
};

function tronc(peau) {
  const g = fourreau([
    [0, 0.206, -0.168, 0.034, 0.036], [0, 0.203, -0.14, 0.058, 0.062], [0, 0.196, -0.1, 0.066, 0.072], [0, 0.189, -0.05, 0.067, 0.075], [0, 0.186, 0, 0.064, 0.074],
    [0, 0.189, 0.05, 0.062, 0.073], [0, 0.2, 0.093, 0.058, 0.069], [0, 0.222, 0.128, 0.05, 0.058], [0, 0.254, 0.156, 0.043, 0.048], [0, 0.285, 0.178, 0.04, 0.042],
  ], 26, 26);
  peau.coudre(g, {
    os: chaine(['bassin', 'ventre', 'torse', 'cou', 'tete'], [[0.29, 0.13], [0.52, 0.13], [0.74, 0.09], [0.9, 0.05]]),
    poil: (p, n, [, v]) => 0.0125 + 0.006 * borner(-n.y) + 0.005 * lisse(borner((v - 0.62) / 0.2)),
    peigne: (p, [, v]) => (v > 0.7 ? [0, -0.9, -0.5] : [0, -0.4, -0.9]),
    zones: (p, n, [, v]) => [Math.max(lisse(borner((-n.y - 0.35) / 0.3)), v > 0.62 ? lisse(borner((n.z * 0.8 - n.y * 0.5 - 0.35) / 0.3)) : 0), 0, v * 7.4 + 0.12 * Math.abs(p.x) * 20],
  });
}

function tete(peau) {
  const c = new Vector3(0, 0.297, 0.206);
  const bosse = (d, [x, y, z], r, h) => {
    const l = Math.hypot(x, y, z);
    const a = Math.acos(Math.min(1, Math.max(-1, (d.x * x + d.y * y + d.z * z) / l)));
    return h * Math.exp(-((a / r) ** 2));
  };
  const d = new Vector3();
  const g = surface((u, v, s) => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    d.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
    let r = 1 / Math.sqrt((d.x / 0.0575) ** 2 + (d.y / 0.0505) ** 2 + (d.z / 0.0535) ** 2);
    const m = Math.abs(d.x);
    // Museau, babines, menton, joues ; le haut du nez se creuse un peu entre les yeux.
    r += bosse(d, [0, -0.32, 1], 0.4, 0.0155);
    r += bosse({ x: m, y: d.y, z: d.z }, [0.24, -0.42, 1], 0.26, 0.0085);
    r += bosse(d, [0, -0.78, 0.8], 0.3, 0.004);
    r += bosse({ x: m, y: d.y, z: d.z }, [1, -0.34, 0.3], 0.5, 0.005);
    r -= bosse({ x: m, y: d.y, z: d.z }, [0.42, 0.12, 1], 0.24, 0.004);
    return s.copy(c).addScaledVector(d, r);
  }, 34, 26);
  peau.coudre(g, {
    tete: true,
    os: () => [rang.tete, rang.tete, 0],
    // Ras autour des yeux et du nez, long sur les joues
    poil: (p, n) => {
      const face = borner((p.z - 0.236) / 0.03);
      const joue = borner((Math.abs(p.x) - 0.034) / 0.02) * borner((0.31 - p.y) / 0.03);
      return 0.0075 - 0.0048 * face + 0.009 * joue * (1 - face * 0.7);
    },
    peigne: (p) => [p.x * 9, -0.25 - (p.y < 0.29 ? 0.4 : 0), -1],
    zones: (p, n) => {
      const museau = lisse(borner((0.302 - p.y + (p.z - 0.25) * 0.5) / 0.016)) * lisse(borner((p.z - 0.222) / 0.018));
      const flamme = p.y > 0.29 ? lisse(borner((0.007 + (0.318 - p.y) * 0.2 - Math.abs(p.x)) / 0.004)) * lisse(borner((p.z - 0.228) / 0.012)) : 0;
      const menton = lisse(borner((0.268 - p.y) / 0.012));
      // Le « M » du front : des rayures qui montent, puis filent sur les côtés.
      return [Math.max(museau, menton, flamme * 0.85), lisse(borner((p.z - 0.218) / 0.03)) * lisse(borner((0.33 - p.y) / 0.02)), p.y > 0.318 ? Math.abs(p.x) * 62 + 0.2 : p.z * 34 + p.y * 10];
    },
  });
}

function oreilles(peau) {
  for (const s of [-1, 1]) {
    const nom = s > 0 ? 'oreilleG' : 'oreilleD';
    const [bx, by, bz] = [s * 0.0345, 0.327, 0.198];
    // Un cornet : le dos bombé, l'intérieur rose en creux
    const g = surface((u, v, q) => {
      const a = u * Math.PI * 2;
      const large = 0.0262 * (1 - v) ** 0.74 + 0.0004;
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      const creux = sz > 0 ? 0.0032 : -0.0105;
      const x = sx * large;
      const z = (sz > 0 ? -creux : creux) * Math.abs(sz) * (1 - v) ** 0.6;
      const y = v * 0.05;
      return q.set(bx + s * (y * 0.3) + x * 0.94 + s * z * -0.15, by + y * 0.95 - Math.abs(x) * 0.12, bz + z + x * s * -0.32 - y * 0.12);
    }, 18, 9);
    const dedans = (n, u) => Math.cos(u * Math.PI * 2) > 0.18 && n.z > 0.1;
    peau.coudre(g, {
      tete: true,
      os: (p, [, v]) => [rang.tete, rang[nom], lisse(borner(v / 0.3))],
      poil: (p, n, [u, v]) => (dedans(n, u) ? 0.0012 : 0.006 * (1 - v * 0.55)),
      peigne: () => [0, 0.9, -0.3],
      zones: (p, n, [u, v]) => [dedans(n, u) ? -1 : 0, 0.6 + 0.4 * v, 0.1],
    });
  }
}

/** Le centre d'un œil et son rayon. La pupille et l'éclat sont peints (voir pelage.js), là où l'œil se trouve une fois la tête agrandie. */
const OEIL = { x: 0.0262, y: 0.3065, z: 0.2398, r: 0.0168 };

const [ox, oy] = surTete([OEIL.x, OEIL.y, OEIL.z]);
export const REGARD = { x: ox, y: oy, r: OEIL.r * GROSSIR };

function yeux(peau) {
  const os = () => [rang.tete, rang.tete, 0];
  const { x, y, z, r } = OEIL;
  for (const s of [-1, 1]) {
    peau.coudre(surface((u, v, q) => {
      const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
      return q.set(s * x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(b) * r * 0.96, z + Math.cos(a) * Math.cos(b) * r);
    }, 20, 16), { tete: true, os, teinte: '#ffffff', lustre: 0.5 });
    // La paupière du haut : un bonnet qui tourne autour de l'œil. Ouverte, elle se cache derrière.
    const g = surface((u, v, q) => {
      const [a, b] = [(u - 0.5) * Math.PI * 1.04, v * 0.96 * Math.PI - 0.04];
      const g2 = r * 1.07;
      return q.set(s * x + Math.sin(a) * g2, y + Math.cos(a) * Math.sin(b) * g2, z + Math.cos(a) * Math.cos(b) * g2);
    }, 14, 10, { ferme: false });
    peau.coudre(g, { tete: true, os: () => [rang.paupieres, rang.paupieres, 0], poil: () => 0.0016, zones: () => [0, 0.8, 0.1] });
  }
  // Truffe, et le trait de la bouche
  peau.coudre(surface((u, v, s) => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI];
    const y = Math.sin(b);
    return s.set(Math.sin(a) * Math.cos(b) * 0.0072 * (0.72 + 0.34 * y), 0.2945 + y * 0.0042, 0.2742 + Math.cos(a) * Math.cos(b) * 0.0042);
  }, 14, 8), { tete: true, os, teinte: '#c9807a', lustre: 0.35 });
  for (const s of [-1, 1]) {
    peau.coudre(surface((u, v, q) => {
      const a = u * Math.PI * 2;
      const x = v * 0.0125;
      return q.set(s * x + Math.cos(a) * 0.0005, 0.2838 - Math.sin(v * Math.PI) * 0.0028 + v * 0.0022 + Math.sin(a) * 0.0007, 0.2752 - x * x * 26);
    }, 5, 7), { tete: true, os, teinte: '#4a2f2c' });
  }
  peau.coudre(surface((u, v, q) => {
    const a = u * Math.PI * 2;
    return q.set(Math.cos(a) * 0.0005, 0.2905 - v * 0.0068, 0.2768 + Math.sin(a) * 0.0006);
  }, 5, 2), { tete: true, os, teinte: '#4a2f2c' });
  // Moustaches
  for (const s of [-1, 1]) for (let k = 0; k < 5; k += 1) {
    const [dy, dz] = [(k - 2) * 0.12, 0.1 - Math.abs(k - 2) * 0.18];
    peau.coudre(surface((u, v, q) => {
      const a = u * Math.PI * 2;
      const r = 0.00042 * (1 - v * 0.8);
      const l = v * (0.062 - Math.abs(k - 2) * 0.006);
      return q.set(s * (0.0125 + l * 0.93), 0.2865 + (k - 2) * 0.0018 + l * dy - l * l * 3.2 + Math.cos(a) * r, 0.2655 + l * dz + Math.sin(a) * r);
    }, 4, 6), { tete: true, os, teinte: '#f7f3ea', lustre: 0.3 });
  }
}

function pattes(peau) {
  for (const s of [-1, 1]) {
    const c = s > 0 ? 'G' : 'D';
    const cote = (liste) => liste.map(([x, y, z, l, h]) => [x * s, y, z, l, h]);
    const avant = fourreau(cote([
      [0.032, 0.206, 0.09, 0.021, 0.03], [0.0355, 0.172, 0.088, 0.0245, 0.029], [0.037, 0.14, 0.083, 0.0205, 0.0235], [0.037, 0.116, 0.081, 0.0165, 0.0185], [0.037, 0.078, 0.087, 0.0138, 0.0145],
      [0.037, 0.04, 0.0915, 0.0136, 0.0138], [0.037, 0.0215, 0.098, 0.0168, 0.0145], [0.037, 0.0148, 0.1125, 0.018, 0.0132], [0.037, 0.0128, 0.1235, 0.0145, 0.0106],
    ]), 14, 20, 0.04);
    peau.coudre(avant, {
      os: chaine(['torse', `epaule${c}`, `avant${c}`, `patte${c}`], [[0.12, 0.09], [0.4, 0.08], [0.7, 0.05]]),
      poil: (p, n, [, v]) => 0.012 - 0.0075 * lisse(borner((v - 0.12) / 0.4)) - (v > 0.93 ? 0.002 : 0),
      peigne: () => [0, -1, -0.2],
      zones: (p, n, [, v]) => [lisse(borner((v - 0.72) / 0.05)), lisse(borner((v - 0.45) / 0.3)), v * 8.5],
    });
    const arriere = fourreau(cote([
      [0.032, 0.212, -0.116, 0.026, 0.045], [0.037, 0.18, -0.114, 0.0325, 0.05], [0.043, 0.145, -0.102, 0.03, 0.04], [0.047, 0.114, -0.09, 0.0215, 0.0265], [0.046, 0.09, -0.112, 0.0158, 0.0185],
      [0.044, 0.063, -0.1385, 0.0125, 0.0138], [0.044, 0.038, -0.137, 0.0125, 0.0128], [0.044, 0.0205, -0.1285, 0.0162, 0.0138], [0.044, 0.0145, -0.112, 0.0178, 0.0128], [0.044, 0.0125, -0.0995, 0.0142, 0.0104],
    ]), 14, 22, 0.04);
    peau.coudre(arriere, {
      os: chaine(['bassin', `cuisse${c}`, `tibia${c}`, `pied${c}`], [[0.1, 0.09], [0.36, 0.08], [0.58, 0.05]]),
      poil: (p, n, [, v]) => 0.0135 - 0.009 * lisse(borner((v - 0.16) / 0.42)) - (v > 0.93 ? 0.002 : 0),
      peigne: () => [0, -1, -0.35],
      zones: (p, n, [, v]) => [lisse(borner((v - 0.78) / 0.05)), lisse(borner((v - 0.45) / 0.3)), v * 8],
    });
  }
}

function queue(peau) {
  const points = [[0, 0.212, -0.15], ...QUEUE, BOUT];
  const g = fourreau(points.map(([x, y, z], i) => [x, y, z, [0.013, 0.0125, 0.0115, 0.0112, 0.0108, 0.0098, 0.007][i], [0.013, 0.0125, 0.0115, 0.0112, 0.0108, 0.0098, 0.007][i]]), 11, 26, 0.04);
  const n = 6;
  peau.coudre(g, {
    os: chaine(['bassin', 'queue1', 'queue2', 'queue3', 'queue4', 'queue5'], [1, 2, 3, 4, 5].map((k) => [0.04 + (0.92 * k) / n, 0.075])),
    poil: (p, _, [, v]) => 0.0115 + 0.004 * v,
    peigne: () => [0, 0.32, -1],
    zones: (p, _, [, v]) => [0, lisse(borner((v - 0.4) / 0.4)), v * 9.2],
  });
}

let corps = null;
/** Le corps, cousu une seule fois. */
export function corpsChat() {
  if (!corps) {
    const peau = new Peau();
    tronc(peau);
    tete(peau);
    oreilles(peau);
    yeux(peau);
    pattes(peau);
    queue(peau);
    corps = peau.finir();
  }
  return corps;
}
