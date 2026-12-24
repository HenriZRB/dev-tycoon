import { Color } from '../../../lib/three.js';
import { entre, surface } from '../../surfaces.js';
import { bruit, Fournee, melange } from '../fournee.js';
import { brin, dresser, etoile, feuille, plume, poser, TAU, tourner } from './formes.js';

/**
 * Légumes des cageots, posés sur y = 0. Deux matières : ce qui est plein va dans « gourmand », les feuillages dans « feuille ».
 * Chaque fonction rend donc { plein, vert }, l'un des deux pouvant manquer.
 */

const c2 = new Color();
const assombrir = (c, h, force = 0.34) => c.multiplyScalar(1 - force * (1 - Math.min(1, Math.max(0, h))) ** 1.4);
const rendre = (plein, vert = null) => ({ plein: plein?.finir() ?? null, vert: vert?.finir() ?? null });

export function tomate({ graine = 0 } = {}) {
  const f = new Fournee();
  const h = 0.06;
  const profil = [[0, 0.001], [0.02, 0], [0.034, 0.009], [0.0408, 0.026], [0.0385, 0.044], [0.0275, 0.057], [0.013, 0.0595], [0.005, 0.0555], [0, 0.0535]];
  f.ajouter(tourner(profil, { cotes: 9, rangs: 4, de: 0.27, moduler: (a, t) => 1 + 0.035 * Math.cos(a * 6 + graine) * entre(t, 0.4, 0.9) }), (p) => {
    const c = melange('#d2200f', '#e8431c', 0.7 * bruit(p.x * 50 + graine, p.y * 40, p.z * 50));
    c.lerp(c2.set('#e8742c'), 0.5 * entre(0.026 - Math.hypot(p.x, p.z), 0, 0.016) * entre(p.y, 0.04, 0.055));
    return assombrir(c, (p.y / h) * 1.2);
  });
  f.ajouter(etoile(5, 0.029, { large: 0.22, creux: 0.06, releve: 0.2 }), (p) => melange('#3f7327', '#6b9c3a', Math.hypot(p.x, p.z) / 0.029), poser(0, 0.058, 0, { ry: graine, rx: 0.08 }));
  f.ajouter(brin([[0, 0.056, 0], [0.004, 0.071, 0.003]], [0.0021, 0.0026], 3), '#5b8a35');
  return rendre(f);
}

const FANES = ['#4f8c33', '#6aa53f', '#3f7a2b', '#7fb54c'];

/** Une fane : une grande plume, et des petites de chaque côté. Elle part vers +z et retombe. */
function fane(f, long, m, graine, paires = 2) {
  const [leve, tombe] = [0.55, 0.45];
  f.ajouter(brin([[0, 0, 0], [0, long * 0.13, long * 0.45]], [0.0019, 0.0011], 3), '#7ea84a', m);
  const peindre = (i) => (p, n, u, v) => melange(FANES[(i + graine) % 4], '#97c763', 0.15 + 0.45 * v);
  f.ajouter(plume(long * 0.72, long * 0.4, 7, { leve: 0.2, tombe: 0.4, tourne: graine }), peindre(0), m.clone().multiply(poser(0, long * 0.13, long * 0.38)));
  for (let i = 0; i < paires; i += 1) for (const s of [-1, 1]) {
    const t = 0.34 + 0.2 * i;
    const l = long * (0.42 - 0.08 * i);
    f.ajouter(plume(l, l * 0.52, 5, { leve: 0.35, tombe: 0.5, tourne: i }), peindre(i * 2 + (s > 0 ? 1 : 0)), m.clone().multiply(poser(0, long * (leve * t - tombe * t * t), long * t, { ry: s * (0.85 - i * 0.12), rz: -s * 0.2 })));
  }
}

/** Botte de carottes couchée, pointes vers +z, fanes vers -z. */
export function carottes({ graine = 0 } = {}) {
  const f = new Fournee();
  const v = new Fournee();
  const n = 7;
  for (let i = 0; i < n; i += 1) {
    const rang = i < 4 ? 0 : 1;
    const x = rang ? (i - 5) * 0.029 : (i - 1.5) * 0.029;
    const long = 0.17 + 0.018 * Math.sin(i * 2.7 + graine);
    const r = 0.0142 + 0.0014 * Math.sin(i * 1.9 + graine);
    const profil = [[0, 0], [r * 0.62, 0.002], [r, 0.012], [r * 0.93, long * 0.35], [r * 0.7, long * 0.66], [r * 0.36, long * 0.88], [r * 0.1, long * 0.97], [0, long]];
    f.ajouter(tourner(profil, { cotes: 5, rangs: 5 }), (p) => {
      const c = melange('#f0761a', '#d95c0f', 0.3 + 0.6 * bruit(p.x * 90, p.y * 190 + i, p.z * 90));
      return c.lerp(c2.set('#a8782e'), 0.5 * entre(p.y, 0.012, 0));
    }, poser(x + 0.004 * Math.sin(i), 0.014 + rang * 0.024, -0.055 + 0.008 * Math.sin(i * 3.3), { rx: Math.PI / 2, ry: 0, rz: -x * 0.9 }));
  }
  f.ajouter(brin(Array.from({ length: 7 }, (_, i) => [Math.sin((i / 6) * TAU) * 0.038, 0.024 + Math.cos((i / 6) * TAU) * 0.025, -0.062]), 0.0022, 3), '#e8dfc6');
  for (let i = 0; i < 5; i += 1) fane(v, 0.155 + 0.03 * Math.sin(i * 1.7 + graine), poser((i - 2) * 0.009, 0.03 + (i % 3) * 0.008, -0.055, { ry: Math.PI + (i - 2) * 0.27, rx: 0.14 * (i % 3) }), i + graine);
  return rendre(f, v);
}

/** Botte de radis : roses, le bout blanc, et leurs feuilles larges. */
export function radis({ graine = 0 } = {}) {
  const f = new Fournee();
  const v = new Fournee();
  for (let i = 0; i < 7; i += 1) {
    const a = i * 2.39996 + graine;
    const d = Math.sqrt((i + 0.4) / 7) * 0.034;
    const h = 0.036;
    f.ajouter(tourner([[0, 0], [0.0008, 0.004], [0.0065, 0.0095], [0.0118, 0.019], [0.011, 0.028], [0.0055, 0.034], [0, h]], { cotes: 6, rangs: 4 }), (p) => melange('#d2245a', '#f7eef0', entre(p.y, 0.0135, 0.0075)), dresser(Math.sin(a) * d, 0.017 + Math.max(0, Math.cos(a)) * 0.02, 0.05 + 0.006 * Math.sin(i * 3), [Math.sin(a) * -0.35, 0.05 + 0.2 * Math.cos(a), -1], i));
  }
  for (let i = 0; i < 7; i += 1) v.ajouter(feuille(0.13 + 0.02 * Math.sin(i * 2.3), 0.046, { plis: 3, leve: 0.5, tombe: 0.62, bout: 2.4 }), (p, n, u, w) => melange('#5c9a38', '#3f7d2c', 0.5 * bruit(p.x * 90, i, p.z * 60) + 0.5 * Math.abs(u - 0.5)), poser((i - 3) * 0.007, 0.022 + (i % 3) * 0.005, 0.03, { ry: Math.PI + (i - 3) * 0.23, rz: 0.2 * Math.sin(i * 2) }));
  return rendre(f, v);
}

/** Laitue : quatre couronnes de feuilles froncées, de plus en plus claires vers le cœur. rouge : feuille de chêne. */
export function salade({ graine = 0, rouge = false } = {}) {
  const v = new Fournee();
  const bord = rouge ? '#7d2b35' : '#5fa233';
  [[7, 0.15, 0.115, 0.35, 0.01], [5, 0.12, 0.112, 1.0, 0.018], [4, 0.092, 0.09, 1.9, 0.024], [3, 0.06, 0.07, 3.1, 0.03]].forEach(([n, long, large, leve, y], k) => {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + k * 0.5 + graine;
      const l = long * (0.92 + 0.12 * Math.sin(i * 2.9 + graine));
      const g = surface((u, t, s) => {
        const x = (u - 0.5) * 2;
        const w = (large / 2) * (0.3 + 0.7 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.5)) * Math.sqrt(1 - 0.72 * t ** 5);
        const fronce = 0.017 * t * (0.35 + Math.abs(x)) * Math.sin(u * 13 + i * 1.7 + t * 4);
        return s.set(x * w, y + leve * l * Math.sin(t * 2.1) * 0.42 + fronce + Math.abs(x) * w * 0.4, 0.006 + l * t * (1 - 0.2 * leve));
      }, 4, 3, { ferme: false, envers: true });
      v.ajouter(g, (p, q, u, t) => {
        const c = melange('#e6eeb4', '#8fc04a', entre(t, 0.05, 0.6));
        c.lerp(c2.set(bord), entre(t + 0.5 * Math.abs(u - 0.5), 0.62, 1.1) * (rouge ? 0.95 : 0.8));
        return c.multiplyScalar(0.76 + 0.07 * k + 0.14 * t);
      }, poser(0, 0, 0, { ry: a }));
    }
  });
  return rendre(null, v);
}

/** Poireau couché, le blanc vers +z. */
export function poireau({ graine = 0 } = {}) {
  const f = new Fournee();
  const v = new Fournee();
  f.ajouter(brin([[0, 0.016, 0.21], [0, 0.017, 0.2], [0, 0.0165, 0.08], [0, 0.017, 0]], [0.012, 0.0165, 0.0145, 0.0155], 6), (p) => melange('#f6f4e6', '#9cc06a', entre(p.z, 0.12, 0)));
  for (let i = 0; i < 5; i += 1) f.ajouter(brin([[Math.sin(i * 1.3) * 0.008, 0.012 + 0.006 * Math.cos(i * 1.3), 0.208], [Math.sin(i * 1.3 + 0.4) * 0.013, 0.008 + 0.01 * Math.cos(i * 1.7), 0.245]], [0.0009, 0.0003], 3), '#e9dfc4');
  for (let i = 0; i < 5; i += 1) v.ajouter(feuille(0.2 + 0.03 * Math.sin(i * 2 + graine), 0.036, { plis: 3, tombe: 0.22 + 0.1 * Math.sin(i), leve: 0.12 + i * 0.05, bout: 0.9, creux: 0.3 }), (p, n, u, t) => melange('#8ab85a', '#2f6a45', entre(t, 0, 0.55)), poser(0, 0.016, 0.02, { ry: Math.PI + (i - 2) * 0.16 + 0.05 * Math.sin(graine) }));
  return rendre(f, v);
}

export function aubergine({ graine = 0 } = {}) {
  const f = new Fournee();
  const h = 0.19;
  f.ajouter(tourner([[0, 0], [0.022, 0.002], [0.0355, 0.018], [0.0385, 0.045], [0.033, 0.085], [0.0245, 0.125], [0.0185, 0.158], [0.012, 0.176], [0, 0.18]], { cotes: 9, rangs: 6 }), (p) => melange('#2c1230', '#5a2c5c', 0.35 * entre(p.y / h, 0.7, 0.95) + 0.3 * bruit(p.x * 40, p.y * 30 + graine, p.z * 40)), poser(0, 0.034, 0.09, { rx: -Math.PI / 2 + 0.09 }));
  f.ajouter(etoile(5, 0.03, { creux: 0.75, releve: -0.35, large: 0.5 }), '#6a8f45', poser(0, 0.044, -0.083, { rx: -Math.PI / 2 }));
  f.ajouter(brin([[0, 0.044, -0.082], [0.002, 0.05, -0.1], [0.008, 0.055, -0.113]], [0.006, 0.0045, 0.0055], 5), '#7d9a4f');
  return rendre(f);
}

export function courgette({ graine = 0 } = {}) {
  const f = new Fournee();
  const h = 0.2;
  f.ajouter(tourner([[0, 0], [0.012, 0.001], [0.0185, 0.012], [0.0205, 0.05], [0.0192, 0.11], [0.0165, 0.165], [0.0115, 0.186], [0.009, h], [0, h + 0.001]], { cotes: 8, rangs: 5 }), (p) => {
    const c = melange('#3f7a30', '#85ad4d', 0.75 * bruit(p.x * 260 + graine, p.y * 45, p.z * 260) - 0.1);
    return c.lerp(c2.set('#a8bf72'), entre(p.y, 0.178, 0.196));
  }, poser(0, 0.0205, 0.1, { rx: -Math.PI / 2 }));
  return rendre(f);
}

const POIVRONS = { rouge: ['#c8161b', '#8e0c14'], jaune: ['#f6bf1c', '#d99410'], vert: ['#3f8f32', '#2a6a26'] };

/** Poivron debout ou couché, à quatre bosses. */
export function poivron({ graine = 0, ton = 'rouge' } = {}) {
  const f = new Fournee();
  const h = 0.09;
  const [clair, sombre] = POIVRONS[ton];
  f.ajouter(tourner([[0.004, 0.006], [0.019, 0], [0.03, 0.01], [0.034, 0.032], [0.039, 0.058], [0.0385, 0.077], [0.027, h], [0.012, 0.084], [0, 0.079]], { cotes: 12, rangs: 4, de: 0.12, moduler: (a, t) => 1 - 0.13 * (0.5 - 0.5 * Math.cos(a * 4 + graine)) * (0.6 + 0.4 * Math.sin(t * 5)) }), (p, n) => {
    const a = Math.atan2(p.x, p.z);
    const c = melange(clair, sombre, 0.62 * (0.5 - 0.5 * Math.cos(a * 4 + graine)) + 0.25 * (1 - n.y) * 0.5);
    return assombrir(c, p.y / h + 0.3, 0.3);
  });
  f.ajouter(brin([[0, 0.079, 0], [0.002, 0.092, 0.001], [0.007, 0.104, 0.004]], [0.0075, 0.0042, 0.0058], 4), '#4f8a35');
  return rendre(f);
}

/** Pastèque : entière, ou coupée en deux, la chair vers +y. */
export function pasteque({ coupee = false, graine = 0 } = {}) {
  const f = new Fournee();
  const R = 0.145;
  const cotes = 28;
  const ecorce = (p) => {
    const a = Math.atan2(p.x, p.z);
    const bande = Math.cos(a * 8 + 0.9 * Math.sin(p.y * 46 + graine) * 0.6);
    return melange('#8fbf57', '#1f5a2c', entre(bande, -0.25, 0.35));
  };
  const profil = [[0, 0], [R * 0.42, R * 0.07], [R * 0.76, R * 0.32], [R * 0.95, R * 0.66], [R, R * 1.02], [R * 0.93, R * 1.4], [R * 0.72, R * 1.74], [R * 0.38, R * 1.96], [0, R * 2.03]];
  if (!coupee) {
    f.ajouter(tourner(profil, { cotes, rangs: 6, de: 0.08 }), (p) => assombrir(ecorce(p), (p.y / (R * 2)) * 1.6, 0.4));
    f.ajouter(brin([[0, R * 2.0, 0], [0.006, R * 2.12, 0.004], [0.03, R * 2.16, 0.012]], [0.006, 0.0038, 0.003], 5), '#8a8f4a');
    return rendre(f);
  }
  const y = R * 1.02;
  f.ajouter(tourner(profil.slice(0, 5), { cotes, rangs: 4, de: 0.1 }), (p) => assombrir(ecorce(p), (p.y / R) * 1.2, 0.4));
  // La tranche : écorce, blanc, puis chair rouge, un peu bombée
  f.ajouter(surface((u, v, s) => {
    const a = u * TAU;
    const r = R * (1 - v) * 0.999;
    return s.set(Math.sin(a) * r, y + 0.002 * Math.sin(v * 3), Math.cos(a) * r);
  }, cotes, 8, { rangs: [0, 0.045, 0.1, 0.18, 0.55, 1] }), (p, n, u, v) => {
    if (v < 0.03) return c2.set('#3d7a3a');
    if (v < 0.07) return c2.set('#dfeac0');
    const c = melange('#f6b9a0', '#dd2436', entre(v, 0.08, 0.19));
    return c.lerp(c2.set('#c71a30'), 0.4 * bruit(p.x * 60, 2, p.z * 60));
  });
  for (let i = 0; i < 24; i += 1) {
    const a = i * 2.39996;
    const r = R * (0.3 + 0.42 * Math.sqrt(((i * 7) % 24) / 24));
    f.ajouter(feuille(0.013, 0.009, { plis: 2, tombe: 0, creux: -0.2 }), '#1d0f0c', poser(Math.sin(a) * r, y + 0.0035, Math.cos(a) * r, { ry: a }));
  }
  return rendre(f);
}

/** Potiron côtelé et sa queue. */
export function potiron({ r = 0.17, ton = '#dd7a22', graine = 0 } = {}) {
  const f = new Fournee();
  const h = r * 1.24;
  const profil = [[0, h * 0.05], [r * 0.45, 0], [r * 0.85, h * 0.14], [r, h * 0.42], [r * 0.95, h * 0.7], [r * 0.7, h * 0.94], [r * 0.32, h], [r * 0.08, h * 0.9], [0, h * 0.86]];
  f.ajouter(tourner(profil, { cotes: 30, rangs: 6, de: 0.12, moduler: (a, t) => 1 - 0.115 * (1 - Math.abs(Math.sin(a * 5))) ** 2.2 * Math.sin(Math.min(1, t * 1.1) * Math.PI) ** 0.4 }), (p) => {
    const a = Math.atan2(p.x, p.z);
    const c = melange(ton, '#8f4312', 0.65 * (1 - Math.abs(Math.sin(a * 5))) ** 2);
    c.lerp(c2.set('#f0a24a'), 0.28 * bruit(p.x * 40, p.y * 40 + graine, p.z * 40));
    return assombrir(c, (p.y / h) * 1.4, 0.42);
  });
  f.ajouter(brin([[0, h * 0.85, 0], [0.004, h * 1.02, 0.002], [r * 0.12, h * 1.16, 0.012]], [r * 0.13, r * 0.085, r * 0.11], 6), (p) => melange('#8a8a4a', '#5f6a34', bruit(p.x * 200, p.y * 60, p.z * 200)));
  return rendre(f);
}

/** Tête d'ail ou oignon, pour les tresses pendues. */
export function bulbe({ oignon = false, graine = 0 } = {}) {
  const f = new Fournee();
  const r = oignon ? 0.031 : 0.026;
  f.ajouter(tourner([[0, 0], [r * 0.7, r * 0.12], [r, r * 0.7], [r * 0.82, r * 1.25], [r * 0.32, r * 1.6], [r * 0.18, r * 1.95], [r * 0.12, r * 2.3]], { cotes: 6, rangs: 4, moduler: (a) => 1 - (oignon ? 0 : 0.07) * (0.5 + 0.5 * Math.cos(a * 6)) }), (p) => {
    const rayure = 0.5 + 0.5 * Math.sin(Math.atan2(p.x, p.z) * 9 + graine);
    const c = oignon ? melange('#c77a35', '#8f4a1d', rayure * 0.8) : melange('#f6f0e6', '#c9a7b4', 0.55 * rayure);
    return assombrir(c, p.y / (r * 1.6), 0.25);
  });
  return rendre(f);
}

