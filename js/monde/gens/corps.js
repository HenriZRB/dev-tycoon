import { BufferGeometry, Color, Float32BufferAttribute, TorusGeometry, Vector3 } from '../../lib/three.js';
import { anneau, avecFinesse, boule, courbe, empiler, entre, membre, mixer, parts, surface } from '../surfaces.js';

/**
 * Le corps des habitants : un seul maillage pour tout le monde. Chaque sommet sait quel os le porte,
 * quelle couleur de la personne le peint, et de quel vêtement ou coiffure il fait partie.
 * Mètres, pieds en y = 0, le visage vers +z. La gauche du corps est du côté +x.
 */

export const OS = ['racine', 'buste', 'tete', 'brasG', 'avantG', 'brasD', 'avantD', 'cuisseG', 'jambeG', 'cuisseD', 'jambeD', 'yeux'];
/** Os qui porte chacun, et point autour duquel il tourne. */
export const PARENTS = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 2];
export const PIVOTS = [
  [0, 0.9, 0], [0, 0.95, 0], [0, 1.42, -0.005], [0.188, 1.312, 0], [0.222, 1.055, -0.004], [-0.188, 1.312, 0], [-0.222, 1.055, -0.004],
  [0.08, 0.86, 0], [0.084, 0.47, 0.004], [-0.08, 0.86, 0], [-0.084, 0.47, 0.004], [0, 1.552, 0.1],
];
/** Couleurs propres à chacun. « fixe » : la même pour tous. */
export const TEINTES = ['fixe', 'peau', 'haut', 'manche', 'bas', 'jambe', 'cheveux', 'chaussures', 'accent'];
/** Ce qu'on peut porter. */
export const OPTIONS = ['court', 'long', 'chignon', 'boucles', 'calot', 'casquette', 'bonnet', 'lunettes', 'moustache', 'barbe', 'tablier', 'veste', 'sac', 'jupe', 'echarpe'];

const tore = (rayon, epais, cotes, tours, arc) => new TorusGeometry(rayon, epais, parts(cotes, 3), parts(tours, 7), arc);

/** Tour de tête selon la hauteur : [y, demi-largeur, demi-profondeur, décalage]. */
const CRANE = [[1.424, 0.036, 0.04, 0.026], [1.442, 0.066, 0.072, 0.014], [1.475, 0.09, 0.098, 0.006], [1.525, 0.105, 0.112, 0.002], [1.58, 0.111, 0.117, -0.001], [1.63, 0.107, 0.115, -0.004], [1.668, 0.088, 0.098, -0.007], [1.692, 0.056, 0.066, -0.009], [1.703, 0.02, 0.026, -0.01]];
const [CL, CP, CZ] = [1, 2, 3].map((k) => CRANE.map((r) => r[k]));

/** Mesures du crâne à une hauteur donnée. */
function crane(y) {
  let i = 0;
  while (i < CRANE.length - 2 && CRANE[i + 1][0] < y) i += 1;
  const t = (i + entre(y, CRANE[i][0], CRANE[i + 1][0])) / (CRANE.length - 1);
  return { l: courbe(CL, t), p: courbe(CP, t), z: courbe(CZ, t) };
}

class Couture {
  /** detail : ce qui est plus petit que cela ne se verrait pas, on ne le coud pas. */
  constructor(detail = 0) {
    Object.assign(this, { detail, positions: [], normales: [], couleurs: [], os: [], teintes: [], options: [], indices: [] });
    this.tenue = 0;
  }

  /** Ce qui suit ne se voit que sur ceux qui portent cette option. */
  porter(option) {
    this.tenue = option ? OPTIONS.indexOf(option) + 1 : 0;
    return this;
  }

  /** os et teinte : noms, ou fonction du point. ombre : éclaircit ou fonce selon le point. */
  coudre(g, os, teinte = 'fixe', { couleur = '#ffffff', ombre = null } = {}) {
    if (this.detail) {
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      if (Math.max(max.x - min.x, max.y - min.y, max.z - min.z) < this.detail) return this;
    }
    const base = this.positions.length / 3;
    const { position, normal } = g.attributes;
    const c = new Color(couleur);
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      this.positions.push(p.x, p.y, p.z);
      this.normales.push(n.x, n.y, n.z);
      const k = ombre ? ombre(p, n) : 1;
      this.couleurs.push(c.r * k, c.g * k, c.b * k);
      this.os.push(OS.indexOf(typeof os === 'function' ? os(p) : os));
      this.teintes.push(TEINTES.indexOf(teinte));
      this.options.push(this.tenue);
    }
    for (const i of g.index.array) this.indices.push(base + i);
    return this;
  }

  finir() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normales, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.couleurs, 3));
    g.setAttribute('aOs', new Float32BufferAttribute(this.os, 1));
    g.setAttribute('aTeinte', new Float32BufferAttribute(this.teintes, 1));
    g.setAttribute('aOption', new Float32BufferAttribute(this.options, 1));
    g.setIndex(this.indices);
    return g;
  }
}

/** Buste : [y, demi-largeur, demi-profondeur, décalage]. Les vêtements en suivent la forme. */
const BUSTE = [[0.885, 0.156, 0.112, 0.002], [0.95, 0.15, 0.106, 0.002], [1.03, 0.142, 0.1, 0.004], [1.12, 0.152, 0.106, 0.006], [1.21, 0.168, 0.112, 0.006], [1.285, 0.172, 0.108, 0.002], [1.335, 0.152, 0.092, -0.003], [1.368, 0.104, 0.074, -0.007], [1.388, 0.06, 0.058, -0.008]];
const [BL, BP, BZ] = [1, 2, 3].map((k) => BUSTE.map((r) => r[k]));
function buste(y) {
  let i = 0;
  while (i < BUSTE.length - 2 && BUSTE[i + 1][0] < y) i += 1;
  const t = (i + entre(y, BUSTE[i][0], BUSTE[i + 1][0])) / (BUSTE.length - 1);
  return { l: courbe(BL, t), p: courbe(BP, t), z: courbe(BZ, t) };
}
const CARRURE = 2.7;

/** Point sur le devant du buste, à une distance donnée du tissu. x : de -1 (sa droite) à 1. */
function devant(x, y, ecart, s) {
  const b = buste(Math.max(0.885, y));
  const u = x * 0.25;
  anneau(u, { l: b.l + ecart, p: b.p + ecart, z: b.z, n: CARRURE }, s);
  s.y = y;
  return s;
}

function tete(c) {
  const ombre = (p) => (p.y < 1.46 && p.z < 0.05 ? 0.86 : 1);
  c.coudre(empiler(CRANE.map(([y, l, p, z]) => [y, l, p, z]), { cotes: 22, rangs: 14, n: 2.25 }), 'tete', 'peau', { ombre });
  // Cou, oreilles, nez
  c.coudre(membre([0, 1.34, -0.012], [0, 1.45, -0.004], [0.052, 0.05]), 'buste', 'peau', { ombre: () => 0.86 });
  for (const s of [-1, 1]) {
    c.coudre(boule(s * 0.112, 1.535, -0.006, 0.013, 0.028, 0.019, { cotes: 9, rangs: 6 }), 'tete', 'peau', { ombre: () => 0.94 });
    // Yeux en amande sombre avec un éclat, sourcils
    c.coudre(boule(s * 0.044, 1.552, 0.1065, 0.0128, 0.0188, 0.0075, { cotes: 12, rangs: 8 }), 'yeux', 'fixe', { couleur: '#15171b' });
    c.coudre(boule(s * 0.044 + 0.0042, 1.5588, 0.1128, 0.0036, 0.0044, 0.0022, { cotes: 7, rangs: 4 }), 'yeux', 'fixe', { couleur: '#ffffff' });
    c.coudre(membre([s * 0.026, 1.5955, 0.1108], [s * 0.062, 1.5915, 0.0995], [0.0042, 0.0056, 0.0034], { cotes: 7, rangs: 3 }), 'tete', 'cheveux', { ombre: () => 0.82 });
  }
  c.coudre(boule(0, 1.519, 0.1165, 0.0135, 0.013, 0.0125, { cotes: 10, rangs: 6 }), 'tete', 'peau', { ombre: () => 0.95 });
  // Sourire
  const bouche = tore(0.033, 0.0034, 5, 12, 1.9);
  bouche.rotateZ(-Math.PI / 2 - 0.95);
  bouche.scale(1, 0.82, 1);
  bouche.translate(0, 1.512, 0.1035);
  c.coudre(bouche, 'tete', 'fixe', { couleur: '#7d3a34' });
}

/** Coque de cheveux : du bord (une hauteur par angle) jusqu'au sommet. */
function coque(bord, { epais = 0.016, sommet = 1.722, gonfle = 0 } = {}) {
  return surface((u, v, s) => {
    const y0 = bord(u);
    const y = mixer(y0, sommet, Math.sin((v * Math.PI) / 2) ** 0.92);
    const k = crane(Math.min(1.703, Math.max(1.43, y)));
    const e = (0.0035 + epais * Math.min(1, v * 5) ** 0.6) * (1 + gonfle * Math.sin(u * Math.PI * 14 + v * 4) * 0.12);
    const fin = Math.sqrt(Math.max(0, 1 - entre(y, 1.655, sommet) ** 2.4));
    anneau(u, { l: Math.max(1e-5, (Math.max(k.l, 0.082) + e) * fin), p: Math.max(1e-5, (Math.max(k.p, 0.092) + e) * fin), z: k.z, n: 2.25 }, s);
    s.y = y;
    return s;
  }, 28, 10);
}

/** Écart à l'avant du visage : 0 devant, 1 derrière. */
const arriere = (u) => 1 - Math.abs(2 * (((u % 1) + 1) % 1) - 1);

function coiffures(c) {
  const naissance = (u) => {
    const a = arriere(u);
    // Front, tempes, puis nuque
    return a < 0.34 ? mixer(1.648 + 0.008 * Math.sin(u * 40), 1.6, entre(a, 0.16, 0.34)) : mixer(1.6, 1.468, entre(a, 0.4, 0.62));
  };
  const meche = (p) => 0.86 + 0.24 * (0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.z) * 26 + p.y * 30));
  c.porter('court').coudre(coque(naissance, { gonfle: 1 }), 'tete', 'cheveux', { ombre: meche });
  c.coudre(boule(0.02, 1.688, 0.066, 0.07, 0.026, 0.05, { cotes: 12, rangs: 6 }), 'tete', 'cheveux', { ombre: meche });

  c.porter('long').coudre(coque(naissance), 'tete', 'cheveux', { ombre: meche });
  // Le voile de cheveux qui descend dans le dos et devant les oreilles
  const long = surface((u, v, s) => {
    const x = (u - 0.5) * 2;
    const angle = Math.PI + x * 1.92;
    const y = mixer(1.66, 1.27 + 0.05 * x * x, v);
    const k = crane(Math.max(1.5, y));
    const e = 0.02 + 0.012 * Math.sin(v * 3);
    const serre = 1 - 0.1 * entre(y, 1.42, 1.28);
    s.set(Math.sin(angle) * (k.l + e) * serre, y, Math.cos(angle) * (k.p + e) * serre + k.z - 0.012 * v);
    return s;
  }, 26, 10, { ferme: false });
  c.coudre(long, (p) => (p.y > 1.36 ? 'tete' : 'tete'), 'cheveux', { ombre: meche });
  const dedans = long.clone();
  dedans.setIndex([...long.index.array].reverse());
  dedans.attributes.normal = long.attributes.normal.clone();
  for (let i = 0; i < dedans.attributes.normal.array.length; i += 1) dedans.attributes.normal.array[i] *= -1;
  c.coudre(dedans, 'tete', 'cheveux', { ombre: () => 0.55 });

  c.porter('chignon').coudre(coque(naissance, { epais: 0.01 }), 'tete', 'cheveux', { ombre: meche });
  c.coudre(boule(0, 1.69, -0.092, 0.05, 0.046, 0.046, { cotes: 16, rangs: 10 }), 'tete', 'cheveux', { ombre: (p) => 0.84 + 0.26 * (0.5 + 0.5 * Math.sin(p.x * 160 + p.y * 90)) });
  const elastique = tore(0.032, 0.008, 6, 16);
  elastique.rotateX(0.9);
  elastique.translate(0, 1.672, -0.082);
  c.coudre(elastique, 'tete', 'accent');

  c.porter('boucles').coudre(coque(naissance, { epais: 0.012 }), 'tete', 'cheveux', { ombre: () => 0.7 });
  for (let i = 0; i < 46; i += 1) {
    const h = 1 - (i + 0.5) / 46;
    const a = i * 2.39996;
    const y = mixer(1.5, 1.715, h ** 0.9);
    const u = (((a / (Math.PI * 2)) % 1) + 1) % 1;
    if (y < naissance(u) + 0.006) continue;
    const k = crane(Math.min(1.69, y));
    const r = 0.027 + 0.006 * Math.sin(i * 5.3);
    c.coudre(boule(Math.sin(a) * (k.l + 0.012), y, Math.cos(a) * (k.p + 0.012) + k.z, r, r * 0.92, r, { cotes: 8, rangs: 5 }), 'tete', 'cheveux', { ombre: () => 0.84 + 0.22 * Math.abs(Math.sin(i * 7.1)) });
  }

  // Calot de boulanger, casquette, bonnet
  c.porter('calot').coudre(empiler([[1.648, 0.108, 0.115, -0.006], [1.66, 0.117, 0.124, -0.006], [1.7, 0.119, 0.127, -0.008], [1.745, 0.121, 0.129, -0.012], [1.762, 0.113, 0.12, -0.013]], { cotes: 24, rangs: 6, n: 2.2 }), 'tete', 'fixe', { couleur: '#fbfaf6', ombre: (p) => (p.y < 1.664 ? 0.82 : 1) });
  c.coudre(empiler([[1.6, 0.1, 0.106, -0.012], [1.66, 0.112, 0.118, -0.006]], { cotes: 22, rangs: 3, n: 2.2 }), 'tete', 'cheveux', { ombre: (p) => (p.z > 0.02 ? 0 : 0.8) });

  c.porter('casquette').coudre(coque(() => 1.622, { epais: 0.02, sommet: 1.738 }), 'tete', 'accent');
  c.coudre(surface((u, v, s) => {
    const a = (u - 0.5) * 2.1;
    const r = mixer(0.1, 0.188, v);
    return s.set(Math.sin(a) * (0.112 + 0.02 * v), 1.63 - 0.016 * v * v + 0.012 * Math.cos(a) * v - 0.02 * Math.abs(Math.sin(a)) * v, Math.cos(a) * r + 0.004);
  }, 16, 4, { ferme: false, envers: true }), 'tete', 'accent', { ombre: () => 0.9 });
  c.coudre(surface((u, v, s) => {
    const a = (u - 0.5) * 2.1;
    const r = mixer(0.1, 0.188, v);
    return s.set(Math.sin(a) * (0.112 + 0.02 * v), 1.625 - 0.016 * v * v + 0.012 * Math.cos(a) * v - 0.02 * Math.abs(Math.sin(a)) * v, Math.cos(a) * r + 0.004);
  }, 16, 4, { ferme: false }), 'tete', 'accent', { ombre: () => 0.5 });
  c.coudre(boule(0, 1.737, -0.008, 0.009, 0.005, 0.009, { cotes: 8, rangs: 4 }), 'tete', 'accent', { ombre: () => 0.8 });
  c.coudre(empiler([[1.5, 0.092, 0.098, -0.014], [1.63, 0.111, 0.118, -0.006]], { cotes: 22, rangs: 4, n: 2.2 }), 'tete', 'cheveux', { ombre: (p) => (p.z > 0.0 ? 0 : 0.85) });

  const cotes = (p) => 0.84 + 0.2 * (0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.z) * 34));
  c.porter('bonnet').coudre(coque(() => 1.618, { epais: 0.022, sommet: 1.772 }), 'tete', 'accent', { ombre: cotes });
  c.coudre(empiler([[1.598, 0.114, 0.12, -0.003], [1.606, 0.126, 0.132, -0.003], [1.64, 0.127, 0.134, -0.004], [1.65, 0.118, 0.125, -0.005]], { cotes: 28, rangs: 5, n: 2.25 }), 'tete', 'accent', { ombre: (p) => cotes(p) * 0.88 });
  c.coudre(boule(0, 1.79, -0.008, 0.03, 0.028, 0.03, { cotes: 10, rangs: 7 }), 'tete', 'fixe', { couleur: '#f4efe4' });

  c.porter('lunettes');
  for (const s of [-1, 1]) {
    const verre = tore(0.026, 0.0028, 6, 22);
    verre.rotateY(s * 0.3);
    verre.translate(s * 0.045, 1.552, 0.117);
    c.coudre(verre, 'tete', 'fixe', { couleur: '#1c1e22' });
    c.coudre(membre([s * 0.071, 1.557, 0.108], [s * 0.114, 1.555, 0.0], [0.0022, 0.0022], { cotes: 6, rangs: 2 }), 'tete', 'fixe', { couleur: '#1c1e22' });
  }
  c.coudre(membre([-0.02, 1.558, 0.1225], [0.02, 1.558, 0.1225], [0.0024, 0.0024], { cotes: 6, rangs: 2 }), 'tete', 'fixe', { couleur: '#1c1e22' });

  c.porter('moustache');
  for (const s of [-1, 1]) c.coudre(membre([s * 0.004, 1.5035, 0.1185], [s * 0.042, 1.4975, 0.103], [0.0092, 0.0098, 0.0035], { cotes: 9, rangs: 4, aplat: 0.8 }), 'tete', 'cheveux');

  c.porter('barbe').coudre(surface((u, v, s) => {
    const a = (u - 0.5) * 3.5;
    const cote = Math.abs(a) / 1.75;
    const y = mixer(1.4, mixer(1.488, 1.57, cote ** 2.2), v);
    const k = crane(Math.max(1.436, y));
    const e = 0.0105 * Math.min(1, (1 - v) * 4) * Math.min(1, (1 - cote) * 6) + 0.002;
    const r = y < 1.436 ? Math.max(0.1, 1 - ((1.436 - y) / 0.036) ** 2) : 1;
    anneau(a / (Math.PI * 2), { l: (k.l + e) * r, p: (k.p + e) * r, z: k.z, n: 2.25 }, s);
    s.y = y;
    return s;
  }, 22, 8, { ferme: false }), 'tete', 'cheveux', { ombre: (p) => 0.86 + 0.14 * Math.sin(p.x * 300 + p.y * 120) });
  c.porter(null);
}

function habits(c) {
  c.coudre(empiler(BUSTE.map((r) => [...r]), { cotes: 24, rangs: 14, n: CARRURE }), 'buste', 'haut', {
    ombre: (p) => 1 - 0.2 * entre(Math.abs(p.x), 0.12, 0.16) * entre(p.y, 1.3, 1.14) - 0.12 * entre(p.y, 0.95, 0.885),
  });
  // Encolure
  const col = tore(0.057, 0.0095, 7, 22);
  col.rotateX(Math.PI / 2 - 0.16);
  col.translate(0, 1.383, -0.006);
  c.coudre(col, 'buste', 'haut', { ombre: () => 0.88 });
  c.coudre(empiler([[0.775, 0.1, 0.088, 0], [0.82, 0.14, 0.104, 0], [0.88, 0.143, 0.1, 0.001], [0.94, 0.128, 0.088, 0.002]], { cotes: 22, rangs: 6, n: 2.6 }), 'racine', 'bas');

  for (const [s, cote] of [[1, 'G'], [-1, 'D']]) {
    const [ep, co, po] = [[s * 0.18, 1.307, 0], [s * 0.222, 1.055, -0.004], [s * 0.238, 0.832, 0.016]];
    const dessous = (p, n) => 1 - 0.16 * Math.max(0, -n.x * s);
    c.coudre(membre(ep, co, [0.056, 0.05, 0.043]), `bras${cote}`, 'haut', { ombre: dessous });
    c.coudre(membre(co, po, [0.0425, 0.042, 0.032]), `avant${cote}`, 'manche', { ombre: dessous });
    // Main : paume, doigts serrés et pouce
    c.coudre(boule(s * 0.241, 0.782, 0.022, 0.0185, 0.042, 0.032, { cotes: 12, rangs: 8 }), `avant${cote}`, 'peau');
    c.coudre(membre([s * 0.24, 0.768, 0.02], [s * 0.232, 0.718, 0.026], [0.02, 0.0225, 0.0165], { cotes: 10, rangs: 4, aplat: 1.25 }), `avant${cote}`, 'peau', { ombre: () => 0.97 });
    c.coudre(membre([s * 0.233, 0.796, 0.042], [s * 0.224, 0.756, 0.058], [0.0105, 0.0088], { cotes: 7, rangs: 2 }), `avant${cote}`, 'peau');

    const [ha, ge, ch] = [[s * 0.078, 0.855, 0], [s * 0.084, 0.47, 0.004], [s * 0.086, 0.1, -0.012]];
    const interieur = (p, n) => 1 - 0.18 * Math.max(0, -n.x * s) * entre(p.y, 0.5, 0.8);
    c.coudre(membre(ha, ge, [0.084, 0.078, 0.064]), `cuisse${cote}`, 'bas', { ombre: interieur });
    c.coudre(membre(ge, ch, [0.062, 0.06, 0.047, 0.044]), `jambe${cote}`, 'jambe');
    // Chaussure et semelle
    const pied = (o) => empiler(o.map(([y, l, p, z]) => [y, l, p, z, s * 0.087]), { cotes: 18, rangs: 6, n: 2.5 });
    c.coudre(pied([[0.014, 0.042, 0.118, 0.04], [0.035, 0.045, 0.121, 0.04], [0.058, 0.042, 0.104, 0.027], [0.082, 0.04, 0.07, 0.0], [0.108, 0.043, 0.052, -0.012], [0.122, 0.043, 0.05, -0.014]]), `jambe${cote}`, 'chaussures');
    c.coudre(pied([[0.0, 0.044, 0.122, 0.04], [0.012, 0.047, 0.126, 0.04], [0.022, 0.0465, 0.125, 0.04]]), `jambe${cote}`, 'fixe', { couleur: '#efece4' });
  }

  /* Vêtements par-dessus */

  const pan = (gauche, droite, bas, haut, ecart, nu = 12, nv = 10) => surface((u, v, s) => {
    const y = mixer(bas, haut, v);
    return devant(mixer(gauche(y), droite(y), u), y, ecart, s);
  }, nu, nv, { ferme: false });

  c.porter('tablier');
  const large = (y) => (y > 1.05 ? mixer(0.94, 0.52, entre(y, 1.05, 1.13)) : 1.06);
  c.coudre(pan((y) => -large(y), large, 0.885, 1.235, 0.011, 16, 10), 'buste', 'accent');
  // Le bas tombe tout droit, un peu évasé
  c.coudre(surface((u, v, s) => {
    const x = (u - 0.5) * 2;
    return s.set(x * 0.166, mixer(0.52, 0.892, v), 0.128 - 0.055 * x * x + 0.012 * (1 - v) + 0.004 * Math.sin(x * 9 + 1));
  }, 16, 6, { ferme: false }), 'racine', 'accent', { ombre: (p) => 0.95 + 0.05 * Math.sin(p.x * 60) });
  c.coudre(surface((u, v, s) => {
    const x = (u - 0.5) * 2;
    return s.set(x * 0.075, mixer(0.72, 0.84, v), 0.138 - 0.012 * x * x);
  }, 8, 3, { ferme: false }), 'racine', 'accent', { ombre: () => 0.88 });
  for (const s of [-1, 1]) c.coudre(membre([s * 0.078, 1.228, 0.112], [s * 0.05, 1.385, 0.03], [0.007, 0.007], { cotes: 6, rangs: 4, aplat: 0.5 }), 'buste', 'accent', { ombre: () => 0.9 });
  const taille = empiler([[0.955, 0.153, 0.109, 0.002], [0.99, 0.151, 0.108, 0.003]], { cotes: 24, rangs: 2, n: CARRURE });
  c.coudre(taille, 'buste', 'accent', { ombre: () => 0.86 });

  // Veste de costume : chemise et cravate au milieu, revers, boutons, pan qui descend
  c.porter('veste');
  const v0 = 1.05;
  const ouverture = (y) => 0.02 + 0.36 * entre(y, v0, 1.36);
  c.coudre(pan((y) => -ouverture(y), ouverture, v0, 1.372, 0.0025, 8, 9), 'buste', 'fixe', { couleur: '#f7f6f2' });
  for (const s of [-1, 1]) {
    c.coudre(pan((y) => (s > 0 ? ouverture(y) - 0.015 : -ouverture(y) - 0.2 * entre(y, v0, 1.27) - 0.03), (y) => (s > 0 ? ouverture(y) + 0.2 * entre(y, v0, 1.27) + 0.03 : -ouverture(y) + 0.015), v0, 1.365, 0.0085, 6, 9), 'buste', 'haut', { ombre: () => 0.8 });
    c.coudre(membre([s * 0.012, 1.372, 0.052], [s * 0.052, 1.356, 0.05], [0.013, 0.012, 0.007], { cotes: 7, rangs: 3, aplat: 0.45 }), 'buste', 'fixe', { couleur: '#f7f6f2' });
  }
  for (const y of [1.03, 0.965]) c.coudre(boule(0.006, y, 0.118, 0.0085, 0.0085, 0.004, { cotes: 9, rangs: 4 }), 'buste', 'fixe', { couleur: '#1a1c20' });
  c.coudre(empiler([[0.815, 0.163, 0.122, 0.0], [0.87, 0.16, 0.118, 0.001], [0.93, 0.154, 0.11, 0.002]], { cotes: 24, rangs: 4, n: 2.6 }), 'racine', 'haut', { ombre: () => 0.95 });
  c.coudre(surface((u, v, s) => {
    const x = (u - 0.5) * 2;
    const y = mixer(1.07, 1.352, v);
    devant(0, y, 0.0125, s);
    s.x = x * mixer(0.026, 0.012, v);
    s.z -= 0.006 * x * x;
    return s;
  }, 6, 8, { ferme: false }), 'buste', 'accent');
  c.coudre(boule(0, 1.36, 0.063, 0.0145, 0.012, 0.009, { cotes: 9, rangs: 5 }), 'buste', 'accent', { ombre: () => 0.85 });

  c.porter('sac');
  c.coudre(empiler([[1.0, 0.115, 0.05, -0.158], [1.02, 0.128, 0.06, -0.16], [1.15, 0.13, 0.066, -0.164], [1.28, 0.118, 0.056, -0.156], [1.315, 0.09, 0.036, -0.146]], { cotes: 20, rangs: 9, n: 3.4 }), 'buste', 'accent');
  c.coudre(empiler([[1.03, 0.09, 0.02, -0.226], [1.09, 0.094, 0.022, -0.228], [1.13, 0.088, 0.018, -0.226]], { cotes: 16, rangs: 4, n: 3.4 }), 'buste', 'accent', { ombre: () => 0.82 });
  for (const s of [-1, 1]) for (const [a, b] of [[[s * 0.1, 1.31, -0.1], [s * 0.112, 1.345, 0.01]], [[s * 0.112, 1.345, 0.01], [s * 0.13, 1.25, 0.1]], [[s * 0.13, 1.25, 0.1], [s * 0.15, 1.08, 0.05]]]) c.coudre(membre(a, b, [0.015, 0.015], { cotes: 7, rangs: 3, aplat: 0.45 }), 'buste', 'accent', { ombre: () => 0.75 });

  c.porter('jupe').coudre(empiler([[0.5, 0.215, 0.18, 0], [0.62, 0.198, 0.162, 0], [0.78, 0.18, 0.138, 0], [0.9, 0.166, 0.121, 0.001], [0.985, 0.156, 0.112, 0.002]], { cotes: 30, rangs: 8, n: 2.5 }), 'racine', 'bas', { ombre: (p) => 0.9 + 0.12 * Math.sin(Math.atan2(p.x, p.z) * 16) });

  c.porter('echarpe');
  const tourDeCou = tore(0.066, 0.026, 9, 24);
  tourDeCou.rotateX(Math.PI / 2 - 0.12);
  tourDeCou.translate(0, 1.392, 0.0);
  c.coudre(tourDeCou, 'buste', 'accent', { ombre: (p) => 0.86 + 0.16 * Math.sin(Math.atan2(p.x, p.z) * 22) });
  c.coudre(membre([0.04, 1.37, 0.082], [0.062, 1.16, 0.122], [0.026, 0.028, 0.026], { cotes: 9, rangs: 5, aplat: 0.4 }), 'buste', 'accent', { ombre: (p) => 0.86 + 0.14 * Math.sin(p.y * 160) });
  c.porter(null);
}

/** Le maillage commun à tous les habitants. finesse : 1 tout près, moins pour les passants au loin. detail : taille du plus petit détail gardé. */
export const corps = (finesse = 1, detail = 0) => avecFinesse(finesse, () => {
  const c = new Couture(detail);
  tete(c);
  coiffures(c);
  habits(c);
  return c.finir();
});

