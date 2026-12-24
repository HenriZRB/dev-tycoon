import { Color, Matrix4 } from '../../../lib/three.js';
import { boule, entre, mixer, surface } from '../../surfaces.js';
import { hasard } from '../commun.js';
import { bruit, melange } from '../fournee.js';
import { brin, dresser, etoile, feuille, poser, TAU, tourner } from './formes.js';

/**
 * Les fleurs, en matière « feuille » (deux faces). Chaque fleur s'ajoute à une fournée, son pied en « m », la tête vers +y.
 * « fin » : la version des bouquets qu'on achète ; sinon celle des seaux.
 */

const c2 = new Color();

/** Corolle en coupe : le rayon et la hauteur suivent un profil, les pétales font des vagues au bord. */
const corolle = (r, h, { cotes, rangs, petales = 3, ouvre = 0.8, dents = 0.24, decale = 0 }) => surface((u, v, s) => {
  const a = u * TAU + decale;
  const onde = Math.abs(Math.cos((a * petales) / 2));
  const q = r * Math.sin(Math.min(1, v * 1.45 + 0.06) * Math.PI * 0.5) ** 0.75 * mixer(1, ouvre, entre(v, 0.45, 1) ** 1.3) * (1 + 0.07 * (1 - onde) * v);
  return s.set(Math.sin(a) * q, h * v * (1 - dents * v * (1 - onde)), Math.cos(a) * q);
}, cotes, rangs);

export function tulipe(f, m, { teinte = '#e0304a', fin = false, graine = 0 } = {}) {
  const [r, h] = [0.0235, 0.056];
  const peindre = (dedans) => (p, n, u, v) => {
    const c = melange('#e9e2a0', teinte, entre(v, 0.02, 0.28));
    // Le bord des pétales prend la lumière, le milieu fonce.
    c.lerp(c2.set('#ffffff'), 0.22 * entre(v, 0.7, 1));
    return c.multiplyScalar((dedans ? 0.62 : 0.86) + 0.14 * Math.cos(u * TAU * 3 + graine));
  };
  f.ajouter(corolle(r, h, { cotes: fin ? 24 : 9, rangs: fin ? 7 : 3, petales: 3, ouvre: 0.72 }), peindre(false), m);
  if (fin) f.ajouter(corolle(r * 0.88, h * 0.97, { cotes: 18, rangs: 5, petales: 3, ouvre: 0.62, decale: Math.PI / 3 }), peindre(true), m.clone().multiply(poser(0, 0.001, 0)));
}

export function rose(f, m, { teinte = '#d3283f', coeur = null, fin = false, graine = 0 } = {}) {
  // Des coupes de plus en plus serrées, chacune tournée d'un cran, comme les pétales d'un bouton qui s'ouvre
  const coupes = fin ? [[0.031, 0.026, 1.28, 5], [0.0275, 0.031, 1.1, 5], [0.022, 0.0345, 0.92, 4], [0.0145, 0.036, 0.78, 3], [0.0065, 0.0355, 0.7, 2]] : [[0.031, 0.028, 1.2, 5], [0.0175, 0.0355, 0.85, 3]];
  coupes.forEach(([r, h, ouvre, petales], k) => {
    const t = k / (coupes.length - 1);
    f.ajouter(corolle(r, h, { cotes: fin ? 16 - k * 2 : 10 - k * 3, rangs: fin ? 4 : 2, petales, ouvre, dents: 0.16, decale: k * 1.1 + graine }), (p, n, u, v) => {
      const c = melange(teinte, coeur ?? teinte, t);
      // Sombre au fond, clair au bord : c'est ce qui dessine la spirale.
      c.multiplyScalar(0.5 + 0.55 * entre(v, 0.25, 1));
      return c.lerp(c2.set('#ffffff'), 0.16 * entre(v, 0.8, 1));
    }, m);
  });
  if (fin) for (let i = 0; i < 5; i += 1) f.ajouter(feuille(0.02, 0.008, { tombe: 0.5, plis: 2 }), '#5d8a3c', m.clone().multiply(poser(0, 0.002, 0, { ry: (i / 5) * TAU + 0.4 })));
}

export function tournesol(f, m, { fin = false, graine = 0 } = {}) {
  const r = 0.036;
  // Deux rangs de pétales pointus, puis le cœur bombé, brun, cerclé d'or
  for (const [k, long, leve] of [[0, 0.05, -0.08], [1, 0.044, 0.22]]) {
    const dore = (t) => melange('#e07c0c', '#ffc516', t).multiplyScalar(k ? 1 : 0.86);
    if (!fin) {
      f.ajouter(etoile(12, r + long, { large: 0.25, creux: -0.05, releve: leve * 0.5 }), (p) => dore(entre(Math.hypot(p.x, p.z), 0.024, 0.06)), m.clone().multiply(poser(0, 0.003 + k * 0.003, 0, { ry: k * 0.26 + graine })));
      continue;
    }
    const n = 15;
    for (let i = 0; i < n; i += 1) {
      const a = ((i + k * 0.5) / n) * TAU + 0.12 * Math.sin(i * 5.1 + graine);
      const l = long * (0.92 + 0.14 * Math.sin(i * 3.7 + graine));
      f.ajouter(feuille(l, l * 0.36, { tombe: 0.16 + 0.12 * Math.sin(i * 2.3), leve, bout: 1.25, creux: 0.22 }), (p, q, u, v) => dore(entre(v, 0, 0.45)), m.clone().multiply(poser(Math.sin(a) * r * 0.86, 0.004 + k * 0.002, Math.cos(a) * r * 0.86, { ry: a })));
    }
  }
  f.ajouter(surface((u, v, s) => {
    const a = u * TAU;
    const d = r * (1 - v);
    return s.set(Math.sin(a) * d, 0.006 + 0.009 * Math.sin((1 - (d / r) ** 2) * 1.5) + (fin ? 0.0012 * Math.sin(a * 13 + v * 34) * (1 - v) : 0), Math.cos(a) * d);
  }, fin ? 26 : 9, fin ? 8 : 2), (p, n, u, v) => {
    const c = melange('#7a4414', '#2c170b', entre(v, 0.05, 0.4));
    return c.lerp(c2.set('#8a5a1e'), 0.5 * entre(v, 0.62, 1) + (fin ? 0.25 * bruit(p.x * 700, 1, p.z * 700) : 0));
  }, m);
  f.ajouter(brin([[0, -0.012, 0], [0, 0.003, 0]], [0.006, 0.026], fin ? 12 : 5), '#5f8a35', m);
}

/** Brin de lavande : une tige et son épi. */
export function lavande(f, m, { fin = false, graine = 0, long = 0.3 } = {}) {
  f.ajouter(brin(fin ? [[0, 0, 0], [0.004 * Math.sin(graine), long * 0.62, 0], [0, long * 0.8, 0.003 * Math.cos(graine)]] : [[0, 0, 0], [0, long * 0.8, 0]], fin ? [0.0016, 0.0013, 0.0011] : 0.0018, 3), '#7f9a63', m);
  const h = long * 0.3;
  const points = [];
  const rayons = [];
  const etage = (t, r, i) => {
    points.push([0.0015 * Math.sin(i + graine), long * 0.72 + h * t, 0]);
    rayons.push(r * (1 - 0.55 * t ** 2));
  };
  if (fin) for (let i = 0; i < 6; i += 1) for (const [d, r] of [[0.08, 0.0035], [0.5, 0.0078]]) etage((i + d) / 6, i ? r : r * 0.75, i);
  else for (const [t, r] of [[0.03, 0.005], [0.3, 0.012], [0.6, 0.0105]]) etage(t, r, 0);
  etage(1.02, 0.0012, 0);
  f.ajouter(brin(points, rayons, fin ? 5 : 3), (p, q, u, v) => melange('#6a4fa3', '#a48bd8', 0.3 + 0.5 * bruit(p.x * 400, p.y * 260 + graine, p.z * 400) + 0.2 * v), m);
}

/** Pivoine : une boule de pétales chiffonnés. */
export function pivoine(f, m, { teinte = '#f29bb7', fin = false, graine = 0 } = {}) {
  f.ajouter(surface((u, v, s) => {
    const a = u * TAU;
    const b = (v - 0.36) * Math.PI * 0.78;
    const r = 0.036 * (1 + 0.13 * Math.sin(a * 5 + v * 9 + graine) * (1 - v) + 0.07 * Math.sin(a * 3 - v * 14));
    return s.set(Math.sin(a) * Math.cos(b) * r, 0.022 + Math.sin(b) * r * 0.86, Math.cos(a) * Math.cos(b) * r);
  }, fin ? 34 : 10, fin ? 20 : 4), (p, n, u, v) => {
    const pli = 0.5 + 0.5 * Math.sin(u * TAU * 5 + v * 9 + graine);
    const c = melange(teinte, '#ffffff', 0.3 * pli);
    return c.multiplyScalar(0.7 + 0.3 * pli);
  }, m);
}

/** Marguerite : douze pétales, un cœur jaune. */
export function marguerite(f, m, { teinte = '#ffffff', graine = 0, fin = false } = {}) {
  const petale = (t) => melange(teinte, '#c9cfdb', 0.5 * (1 - t));
  if (fin) for (let i = 0; i < 14; i += 1) f.ajouter(feuille(0.024, 0.0085, { tombe: 0.22, leve: 0.12, bout: 0.8, creux: 0.1 }), (p, q, u, v) => petale(v), m.clone().multiply(poser(0, 0.002, 0, { ry: (i / 14) * TAU + graine })));
  else f.ajouter(etoile(10, 0.027, { large: 0.3, creux: -0.12, releve: 0.02 }), (p) => petale(entre(Math.hypot(p.x, p.z), 0, 0.02)), m.clone().multiply(poser(0, 0.002, 0, { ry: graine })));
  f.ajouter(boule(0, 0.0025, 0, 0.0085, 0.005, 0.0085, { cotes: fin ? 12 : 5, rangs: fin ? 7 : 2 }), '#f2b41c', m);
}

/** Petites têtes blanches qui remplissent un bouquet : gypsophile. */
function gypsophile(f, m, graine) {
  const r = hasard(graine * 13 + 7);
  for (let i = 0; i < 11; i += 1) {
    const [a, d] = [r() * TAU, 0.012 + r() * 0.03];
    const [x, y, z] = [Math.sin(a) * d, r() * 0.035, Math.cos(a) * d];
    f.ajouter(brin([[0, -0.05, 0], [x, y, z]], 0.0006, 3), '#9ab07c', m);
    f.ajouter(boule(0, 0, 0, 0.0036, 0.003, 0.0036, { cotes: 5, rangs: 2 }), '#fbfbf6', m.clone().multiply(poser(x, y, z)));
  }
}

/** De loin, une masse de feuilles sous les têtes remplit le seau ou le col du vase. gorge : son rayon là où elle sort. */
export const touffe = ({ col, h, r }, { gorge, haut = h - 0.05 }, graine) => tourner([[gorge, col - 0.03], [mixer(gorge, r, 0.5), mixer(col, haut, 0.35)], [r * 0.92, mixer(col, haut, 0.72)], [r * 0.6, haut], [0, haut + 0.012]], {
  cotes: 8, rangs: 3, moduler: (a, t) => 1 + 0.14 * Math.sin(a * 3 + t * 9 + graine) * entre(t, 0.15, 0.6),
});

const VERT = ['#4f8a3c', '#6ba04a', '#3f7535', '#7db05a'];
const TETES = { tulipe, rose, tournesol, pivoine, marguerite };

/**
 * Un bouquet, ses tiges réunies à l'origine, ouvert vers le haut. Les têtes couvrent un dôme.
 * genre : 'tulipe', 'rose'… teintes : à piocher. h : hauteur des têtes du milieu. r : rayon du dôme. col : là où les tiges sont serrées.
 * masse : réglages de la touffe qui remplace les tiges quand on n'est pas de près.
 */
export function bouquet(f, { genre, teintes = ['#e0304a'], n = 12, h = 0.4, r = 0.11, col = 0.2, serre = 0.02, tombe = 0.4, feuilles = 8, fin = false, graine = 3, k = 1, masse = null, garnir = 0, feuillage = { long: 0.15, large: 0.03 } }, base = new Matrix4()) {
  const alea = hasard(graine * 97 + 11);
  const vers = (m) => base.clone().multiply(m);
  if (masse && !fin) f.ajouter(touffe({ col, h, r }, masse, graine), (p) => melange('#1a361b', masse.clair ?? '#47752f', entre(bruit(p.x * 210 + graine, p.y * 170, p.z * 210), 0.25, 0.75)), base);
  for (let i = 0; i < n; i += 1) {
    const d = Math.sqrt((i + 0.35) / n);
    const a = i * 2.39996 + graine;
    const y = h - tombe * r * d * d * 1.6 + (alea() - 0.5) * 0.035;
    const [x, z] = [Math.sin(a) * d * r, Math.cos(a) * d * r];
    const penche = [x * (1.1 + d * 1.6) + (alea() - 0.5) * 0.02, r * 1.25, z * (1.1 + d * 1.6) + (alea() - 0.5) * 0.02];
    const tete = vers(dresser(x, y, z, penche, alea() * TAU, k * (0.93 + alea() * 0.14)));
    if (fin) {
      const l = Math.hypot(...penche);
      f.ajouter(brin([[-Math.sin(a) * serre * d, 0.004, -Math.cos(a) * serre * d], [Math.sin(a) * serre * d, col, Math.cos(a) * serre * d], [x - (penche[0] / l) * 0.05, y - (penche[1] / l) * 0.05, z - (penche[2] / l) * 0.05], [x, y, z]], [0.0026, 0.0026, 0.0024, 0.0022], 5), (p) => melange('#5f8f3f', '#7fae55', p.y / h), base);
    }
    if (genre === 'lavande') lavande(f, vers(dresser(-x * 0.1, col, -z * 0.1, [x * 1.5, r * 2.6, z * 1.5], a, 1)), { fin, graine: i, long: (h - col) * (0.94 + alea() * 0.22) });
    else TETES[genre](f, tete, { teinte: teintes[Math.floor(alea() * teintes.length)], fin, graine: i });
  }
  for (let i = 0; i < feuilles; i += 1) {
    const a = i * 2.1 + graine;
    const l = feuillage.long * (0.85 + alea() * 0.4);
    const y = col + (h - col) * (0.15 + 0.45 * alea());
    const teinte = VERT[Math.floor(alea() * 4)];
    f.ajouter(feuille(l, feuillage.large, { leve: 0.95 + alea() * 0.5, tombe: 0.75, plis: fin ? 5 : 2, creux: 0.26, bout: 1.8 }), (p, q, u, v) => melange(teinte, '#93bb66', 0.35 * v + 0.2 * Math.abs(u - 0.5)), vers(poser(Math.sin(a) * serre * 1.4, y, Math.cos(a) * serre * 1.4, { ry: a })));
  }
  for (let i = 0; i < garnir; i += 1) {
    const a = i * 2.39996 + 1;
    const d = r * (0.35 + 0.6 * Math.sqrt((i + 0.5) / garnir));
    gypsophile(f, vers(dresser(Math.sin(a) * d, h - 0.012 - tombe * d * 0.8, Math.cos(a) * d, [Math.sin(a) * d * 1.6, r * 1.3, Math.cos(a) * d * 1.6])), i + graine);
  }
  return f;
}
