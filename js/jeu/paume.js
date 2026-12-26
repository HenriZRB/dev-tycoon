import { BufferGeometry, Color, Float32BufferAttribute, mergeGeometries, Vector3 } from '../lib/three.js';
import { lisse, surface } from '../monde/surfaces.js';

/**
 * La main du joueur, ouverte, prête à claquer. Une vraie peau d'une seule pièce : on fond ensemble des os arrondis,
 * puis on tend une surface dessus. Main droite vue de dos : doigts vers +y, paume vers -z, pouce vers -x, poignet en (0, 0, 0). Mètres.
 */

const CASE = 0.0031;
/** La boîte où l'on cherche la surface : du poignet au bout des doigts. */
const COIN = [-0.098, -0.074, -0.043];
const [NX, NY, NZ] = [51, 94, 25];

/** Doigts : base, longueurs des phalanges, grosseur, écart, et de combien plie chaque articulation. */
const DOIGTS = [
  { base: [-0.031, 0.093, 0.001], os: [0.046, 0.027, 0.021], r: 1, ecart: -0.17, plis: [0.1, -0.1, -0.09] },
  { base: [-0.0095, 0.098, 0.003], os: [0.05, 0.031, 0.022], r: 1.02, ecart: -0.035, plis: [0.13, -0.12, -0.1] },
  { base: [0.0125, 0.094, 0.002], os: [0.046, 0.029, 0.021], r: 0.97, ecart: 0.09, plis: [0.1, -0.14, -0.12] },
  { base: [0.032, 0.083, -0.002], os: [0.036, 0.021, 0.019], r: 0.84, ecart: 0.25, plis: [0.06, -0.15, -0.12] },
];
/** Le pouce : ses articulations, et sa grosseur à chacune. */
const POUCE = [[-0.02, 0.018, -0.007, 0.0165], [-0.049, 0.05, -0.013, 0.0128], [-0.068, 0.081, -0.0125, 0.0108], [-0.0805, 0.105, -0.008, 0.0088]];

/** Os arrondis : [ax, ay, az, bx, by, bz, rayon en a, rayon en b, fondu]. Chacun se fond avec ce qui précède sur « k » mètres, ou sur son propre fondu. */
function squelette() {
  const groupes = [];
  const paume = [];
  for (const { base: [x, y, z], r } of DOIGTS) paume.push([x * 0.42, 0.006, -0.001, x, y - 0.004, z - 0.0015, 0.0135, 0.0116 * r]);
  // Le bas du pouce et le bord de la main, bombés côté paume
  paume.push([-0.013, 0.014, -0.008, -0.034, 0.056, -0.0115, 0.0135, 0.0125], [0.017, 0.01, -0.007, 0.0275, 0.058, -0.009, 0.0125, 0.0115]);
  groupes.push({ k: 0.011, os: paume });
  groupes.push({ k: 0.012, os: [[-0.0085, 0.012, 0, -0.0125, -0.09, 0, 0.0152, 0.0205], [0.0085, 0.012, 0, 0.0125, -0.09, 0, 0.0152, 0.0205]] });
  groupes.push({ k: 0.007, os: POUCE.slice(1).map((b, i) => { const a = POUCE[i]; return [a[0], a[1], a[2], b[0], b[1], b[2], a[3], b[3], i ? 0.0014 : 0.007]; }) });
  const ongles = [{ de: POUCE[2], a: POUCE[3], cote: -0.75 }];
  for (const { base: [x, y, z], os, r, ecart, plis } of DOIGTS) {
    let p = [x, y, z];
    let pli = 0;
    const phalanges = [];
    const rayons = [0.0104, 0.0093, 0.0083, 0.0071].map((v) => v * r);
    os.forEach((long, i) => {
      pli += plis[i];
      const suite = [p[0] + Math.sin(ecart) * Math.cos(pli) * long, p[1] + Math.cos(ecart) * Math.cos(pli) * long, p[2] + Math.sin(pli) * long];
      phalanges.push([...p, ...suite, rayons[i], rayons[i + 1], i ? 0.0012 : 0.0055]);
      if (i === 2) ongles.push({ de: p, a: suite, cote: 0 });
      p = suite;
    });
    // Un léger renflement à chaque articulation
    for (const q of phalanges.slice(1)) phalanges.push([q[0], q[1] - 0.002, q[2] + 0.0003, q[0], q[1] + 0.002, q[2] + 0.0003, q[6] * 0.96, q[6] * 0.96, 0.0018]);
    groupes.push({ k: 0.0055, os: phalanges });
  }
  // Les phalanges de la main, sous la peau, côté dos : bosses et tendons
  groupes.push({ k: 0.006, os: DOIGTS.flatMap(({ base: [x, y, z], r }) => [[x, y + 0.001, z + 0.0032, x, y + 0.004, z + 0.003, 0.0098 * r, 0.0098 * r], [x * 0.5, 0.022, 0.0105, x * 0.94, y - 0.008, z + 0.0082, 0.0022, 0.0028]]) });
  return { groupes, ongles };
}

const { groupes: GROUPES, ongles: ONGLES } = squelette();
/** À plat pour aller vite : départ, axe, 1 / longueur², rayon, ce qu'il gagne, fondu. */
const TOUT = Float64Array.from(GROUPES.flatMap(({ k, os }) => os.flatMap((o) => {
  const [dx, dy, dz] = [o[3] - o[0], o[4] - o[1], o[5] - o[2]];
  return [o[0], o[1], o[2], dx, dy, dz, 1 / Math.max(1e-9, dx * dx + dy * dy + dz * dz), o[6], o[7] - o[6], o[8] ?? k];
})));

/** Distance à la peau : négative dedans. */
function peau(x, y, z) {
  let d = 1;
  for (let i = 0; i < TOUT.length; i += 10) {
    const px = x - TOUT[i];
    const py = y - TOUT[i + 1];
    const pz = z - TOUT[i + 2];
    const h = Math.min(1, Math.max(0, (px * TOUT[i + 3] + py * TOUT[i + 4] + pz * TOUT[i + 5]) * TOUT[i + 6]));
    const ex = px - TOUT[i + 3] * h;
    const ey = py - TOUT[i + 4] * h;
    const ez = pz - TOUT[i + 5] * h;
    const e = Math.sqrt(ex * ex + ey * ey + ez * ez) - TOUT[i + 7] - TOUT[i + 8] * h;
    const k = TOUT[i + 9];
    const m = Math.max(0, k - Math.abs(d - e)) / k;
    d = Math.min(d, e) - m * m * k * 0.25;
  }
  return d;
}

/** Vers où monte la distance : la normale, une fois près de la surface. */
function pente(x, y, z, sortie) {
  const e = 0.0006;
  sortie[0] = peau(x + e, y, z) - peau(x - e, y, z);
  sortie[1] = peau(x, y + e, z) - peau(x, y - e, z);
  sortie[2] = peau(x, y, z + e) - peau(x, y, z - e);
  const l = Math.hypot(...sortie) || 1;
  for (let i = 0; i < 3; i += 1) sortie[i] /= l;
  return sortie;
}

let faite = null;
/** La main ouverte. Elle ne se fabrique qu'une fois : ensuite, on rend des copies. */
export const main = () => (faite ??= tendre()).clone();

/** La peau tendue sur les os, avec ses couleurs : un point par case traversée, posé pile sur la surface. */
function tendre(teinte = '#b97f5b') {
  const [sx, sy] = [NX + 1, (NX + 1) * (NY + 1)];
  const champ = new Float32Array(sy * (NZ + 1)).fill(1);
  // Par blocs : loin de la peau, inutile de tout mesurer.
  const B = 6;
  const loin = CASE * B * 0.9;
  for (let k = 0; k <= NZ; k += B) for (let j = 0; j <= NY; j += B) for (let i = 0; i <= NX; i += B) {
    const milieu = peau(COIN[0] + (i + B / 2) * CASE, COIN[1] + (j + B / 2) * CASE, COIN[2] + (k + B / 2) * CASE);
    if (milieu > loin + CASE) continue;
    for (let c = k; c < Math.min(k + B, NZ + 1); c += 1) for (let b = j; b < Math.min(j + B, NY + 1); b += 1) for (let a = i; a < Math.min(i + B, NX + 1); a += 1) {
      champ[a + b * sx + c * sy] = peau(COIN[0] + a * CASE, COIN[1] + b * CASE, COIN[2] + c * CASE);
    }
  }
  const numero = new Int32Array(champ.length).fill(-1);
  const [positions, normales, couleurs, indices] = [[], [], [], []];
  const n = [0, 0, 0];
  const base = new Color(teinte);
  const [rose, clair] = [new Color('#c9705a'), new Color('#dda684')];
  const c0 = new Color();
  const ARETES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < NZ; k += 1) for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) {
    const o = i + j * sx + k * sy;
    const v = [champ[o], champ[o + 1], champ[o + sx], champ[o + sx + 1], champ[o + sy], champ[o + sy + 1], champ[o + sy + sx], champ[o + sy + sx + 1]];
    const signes = v.reduce((s, x) => s + (x < 0 ? 1 : 0), 0);
    if (signes === 0 || signes === 8) continue;
    const p = [0, 0, 0];
    let nombre = 0;
    for (const [a, b] of ARETES) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      for (const [axe, bit] of [[0, 1], [1, 2], [2, 4]]) p[axe] += (a & bit ? 1 : 0) + ((b & bit ? 1 : 0) - (a & bit ? 1 : 0)) * t;
      nombre += 1;
    }
    let [x, y, z] = [COIN[0] + (i + p[0] / nombre) * CASE, COIN[1] + (j + p[1] / nombre) * CASE, COIN[2] + (k + p[2] / nombre) * CASE];
    for (let tour = 0; tour < 2; tour += 1) {
      const d = peau(x, y, z);
      pente(x, y, z, n);
      [x, y, z] = [x - n[0] * d, y - n[1] * d, z - n[2] * d];
    }
    pente(x, y, z, n);
    numero[o] = positions.length / 3;
    positions.push(x, y, z);
    normales.push(...n);
    // Un creux est plus sombre, la paume plus claire, les articulations plus roses.
    const creux = Math.min(1, Math.max(0, peau(x + n[0] * 0.007, y + n[1] * 0.007, z + n[2] * 0.007) / 0.007));
    let articulation = 0;
    for (const { base: [bx, by, bz] } of DOIGTS) articulation = Math.max(articulation, Math.exp(-(((x - bx) ** 2 + (y - by - 0.002) ** 2 + (z - bz - 0.012) ** 2) / 0.00009)));
    for (const { a } of ONGLES) articulation = Math.max(articulation, 0.55 * Math.exp(-(((x - a[0]) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2) / 0.00012)));
    c0.copy(base).lerp(clair, 0.75 * Math.max(0, -n[2]) * (y > -0.01 ? 1 : 0.4)).lerp(rose, 0.3 * articulation).multiplyScalar(0.5 + 0.5 * creux ** 0.7);
    couleurs.push(c0.r, c0.g, c0.b);
  }
  // Une face par arête de la grille qui traverse la peau
  const face = (dedans, a, b, c, d) => { if (dedans) indices.push(a, b, c, a, c, d); else indices.push(a, c, b, a, d, c); };
  for (let k = 1; k < NZ; k += 1) for (let j = 1; j < NY; j += 1) for (let i = 1; i < NX; i += 1) {
    const o = i + j * sx + k * sy;
    const ici = champ[o] < 0;
    if (ici !== champ[o + 1] < 0) face(ici, numero[o - sx - sy], numero[o - sy], numero[o], numero[o - sx]);
    if (ici !== champ[o + sx] < 0) face(ici, numero[o - 1 - sy], numero[o - 1], numero[o], numero[o - sy]);
    if (ici !== champ[o + sy] < 0) face(ici, numero[o - 1 - sx], numero[o - sx], numero[o], numero[o - 1]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((positions.length / 3) * 2), 2));
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  g.setIndex(indices);
  return g;
}

/** Un ongle : un petit bouclier bombé, posé sur le bout du doigt. Renvoie f(u, v, sortie) pour surface(). */
export const ongles = ONGLES.map(({ de, a, cote }) => {
  const long = Math.hypot(a[0] - de[0], a[1] - de[1], a[2] - de[2]);
  const d = [(a[0] - de[0]) / long, (a[1] - de[1]) / long, (a[2] - de[2]) / long];
  // Le dos du doigt : +z, tourné vers le côté pour le pouce
  let h = [Math.sin(cote), 0, Math.cos(cote)];
  const s = h[0] * d[0] + h[1] * d[1] + h[2] * d[2];
  h = h.map((v, i) => v - d[i] * s);
  const l = Math.hypot(...h);
  h = h.map((v) => v / l);
  const t = [h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]];
  return (u, v, sortie) => {
    // En travers, puis de la racine au bord libre, arrondi des deux côtés
    const x = (u - 0.5) * 2;
    const large = 0.92 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * v - 0.86) ** 4 * 0.75));
    const angle = x * large * 0.98;
    const avance = -0.0065 + v * 0.0135 + (1 - x * x) * (v > 0.5 ? 0.0011 : -0.0012);
    const [cx, sx] = [Math.cos(angle), Math.sin(angle)];
    const dir = [0, 1, 2].map((i) => h[i] * cx + t[i] * sx);
    // On descend sur la peau depuis dehors, et l'on s'arrête juste au-dessus ; le bord libre dépasse un peu.
    let q = 0.022;
    const lever = 0.00045 + 0.0006 * Math.max(0, v - 0.7) * 3.3 - 0.0009 * Math.max(0, Math.abs(x) - 0.72) * 3.5;
    const place = (i) => a[i] + d[i] * avance + dir[i] * q;
    for (let tour = 0; tour < 7; tour += 1) q -= peau(place(0), place(1), place(2)) - lever;
    return sortie.set(place(0), place(1), place(2));
  };
});

/** La peau et ses ongles, d'une seule pièce. */
export function mainEntiere() {
  const [peauSeule, vernis] = [main(), new Color('#dba893')];
  const griffes = ongles.map((f) => {
    const g = surface(f, 8, 8, { ferme: false, envers: true });
    g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [vernis.r, vernis.g, vernis.b]).flat(), 3));
    return g;
  });
  return mergeGeometries([peauSeule, ...griffes]);
}

/** Chaque doigt, puis le pouce : ses articulations au repos, et l'axe autour duquel il se plie. */
const RAYONS_DOIGTS = [...DOIGTS.map(({ base, os, ecart, plis }) => {
  const points = [base];
  let pli = 0;
  os.forEach((long, i) => {
    pli += plis[i];
    const p = points[i];
    points.push([p[0] + Math.sin(ecart) * Math.cos(pli) * long, p[1] + Math.cos(ecart) * Math.cos(pli) * long, p[2] + Math.sin(pli) * long]);
  });
  return points;
}), POUCE].map((points) => {
  const p = points.map(([x, y, z]) => new Vector3(x, y, z));
  const os = p.slice(1).map((b, i) => b.clone().sub(p[i]).normalize());
  return { p, os, axe: new Vector3(os[0].y, -os[0].x, 0).normalize() };
});

/** Plie les doigts vers la paume. angles : par doigt puis pour le pouce, en radians à chaque articulation. Change la forme donnée. */
export function plier(g, angles) {
  const { position, normal } = g.attributes;
  const [repos, v, nv, e] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const distance = ({ p, os }) => {
    let d = 1;
    os.forEach((dir, i) => {
      const t = Math.max(0, Math.min(p[i].distanceTo(p[i + 1]), e.copy(repos).sub(p[i]).dot(dir)));
      d = Math.min(d, e.copy(p[i]).addScaledVector(dir, t).distanceTo(repos));
    });
    return d;
  };
  for (let i = 0; i < position.count; i += 1) {
    repos.fromBufferAttribute(position, i);
    if (repos.y < 0.03) continue;
    let [k, mieux] = [0, 1];
    RAYONS_DOIGTS.forEach((r, j) => {
      const d = distance(r);
      if (d < mieux) [k, mieux] = [j, d];
    });
    const { p, os, axe } = RAYONS_DOIGTS[k];
    v.copy(repos);
    nv.fromBufferAttribute(normal, i);
    // Du bout du doigt vers la main : chaque articulation emporte ce qui est après elle.
    for (let j = 2; j >= 0; j -= 1) {
      const large = j ? 0.007 : 0.012;
      const part = lisse(Math.min(1, Math.max(0, (e.copy(repos).sub(p[j]).dot(os[j]) + large) / (2 * large))));
      if (!part) continue;
      const a = -(angles[k][j] ?? angles[k][0]) * part;
      v.sub(p[j]).applyAxisAngle(axe, a).add(p[j]);
      nv.applyAxisAngle(axe, a);
    }
    position.setXYZ(i, v.x, v.y, v.z);
    normal.setXYZ(i, nv.x, nv.y, nv.z);
  }
  return g;
}

/** La main gauche : la droite dans un miroir. */
export function refleter(g) {
  const { position, normal } = g.attributes;
  for (let i = 0; i < position.count; i += 1) {
    position.setX(i, -position.getX(i));
    normal.setX(i, -normal.getX(i));
  }
  const { array } = g.index;
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
  return g;
}
