import { Color } from '../../../lib/three.js';
import { boule, courbe, entre, mixer, surface } from '../../surfaces.js';
import { bruit, Fournee, melange } from '../fournee.js';
import { brin, dresser, etoile, feuille, poser, TAU, tourner } from './formes.js';

/**
 * Les fruits du marché, à la vraie taille, posés sur y = 0. « fin » : la version qu'on tient en main ;
 * sinon celle des cageots, sans dessous, dix fois plus légère. « graine » change un peu chaque fruit.
 */

const c2 = new Color();
/** Le bas d'un fruit reçoit moins de ciel : on l'assombrit un peu. */
const assombrir = (c, h, force = 0.34) => c.multiplyScalar(1 - force * (1 - Math.min(1, Math.max(0, h))) ** 1.4);

const queue = (f, a, b, rayon, teinte, fin) => f.ajouter(brin(fin ? [a, a.map((v, k) => mixer(v, b[k], 0.55) + (k === 0 ? 0.002 : 0)), b] : [a, b], fin ? [rayon, rayon * 0.8, rayon * 1.35] : rayon, fin ? 7 : 3), teinte);

const POMMES = {
  rouge: { fond: '#dfa63e', peau: '#c0141d', ombre: '#8f0d1c', part: 0.78 },
  doree: { fond: '#e6cf4f', peau: '#dc8a34', ombre: '#c9a52c', part: 0.2 },
  verte: { fond: '#a9cc45', peau: '#86b52f', ombre: '#5f9327', part: 0.35 },
};
const PROFIL_POMME = [[0, 0.0085], [0.012, 0.003], [0.023, 0.0004], [0.0335, 0.0065], [0.0402, 0.0215], [0.042, 0.038], [0.0388, 0.0535], [0.0298, 0.065], [0.018, 0.0685], [0.0085, 0.0645], [0, 0.0565]];
const HAUT_POMME = 0.0685;

/** Couleur de la peau d'une pomme. a : angle autour du trognon. h : hauteur, de 0 à 1. creux : 1 au départ de la queue. */
function peauPomme(ton, a, h, creux, graine) {
  const { fond, peau, ombre, part } = POMMES[ton];
  // Un côté a vu le soleil ; de fines rayures descendent de la queue.
  const soleil = 0.5 + 0.5 * Math.cos(a - graine * 2.1);
  const rayures = 0.5 + 0.5 * Math.sin(a * 21 + 2.4 * Math.sin(a * 6 + graine));
  const rouge = part + 0.42 * (soleil - 0.5) + 0.16 * (rayures - 0.5) + 0.2 * (bruit(Math.sin(a) * 4, h * 6, Math.cos(a) * 4 + graine) - 0.5);
  const c = melange(fond, peau, entre(rouge, 0.18, 0.78));
  c.lerp(c2.set(ombre), 0.5 * entre(rouge, 0.75, 1.1));
  // Le creux de la queue reste vert.
  c.lerp(c2.set('#9aa045'), 0.8 * creux);
  return assombrir(c, h * 1.25);
}

export function pomme({ fin = false, graine = 0, ton = 'rouge' } = {}) {
  const f = new Fournee();
  const de = fin ? 0 : 0.27;
  const forme = tourner(PROFIL_POMME, { cotes: fin ? 56 : 9, rangs: fin ? 34 : 4, de, moduler: (a, t) => 1 + 0.03 * Math.cos(a * 5 + graine) * entre(t, 0.45, 0) + 0.014 * Math.cos(a * 2 + graine) });
  f.ajouter(forme, (p, n, u, v) => peauPomme(ton, u * TAU, p.y / HAUT_POMME, entre(mixer(de, 1, v), 0.82, 0.93), graine));
  queue(f, [0, 0.055, 0], [0.004 + 0.002 * Math.sin(graine), fin ? 0.083 : 0.08, 0.002], 0.0015, '#5b3a20', fin);
  if (fin || graine % 3 === 1) f.ajouter(feuille(fin ? 0.036 : 0.03, 0.017, { tombe: 0.5, leve: 0.35, plis: fin ? 7 : 2 }), (p, n, u, v) => melange('#3f7a2c', '#6fa443', v * 0.6 + 0.2), poser(0.001, 0.068, 0.002, { ry: 1.1 + graine }));
  return f.finir();
}

/** Coups de dents dans une pomme : [angle, hauteur], du premier au dernier. Ils tournent autour du trognon. */
const DENTS = [[[-0.27, 0.043], [0.27, 0.043], [0, 0.029]], [[-0.98, 0.044], [-0.72, 0.026], [0.98, 0.044], [0.72, 0.026], [0, 0.036]], [[-1.72, 0.043], [-1.45, 0.026], [1.72, 0.043], [1.45, 0.026], [-2.2, 0.034], [2.2, 0.034]]];

/** La même pomme, croquée tout autour jusqu'au trognon. */
export function pommeEntamee(bouchees) {
  const [rayon, loin, trognon] = [0.0205, 0.0445, 0.0125];
  // Le premier coup de dents est du côté -x.
  const creux = DENTS.slice(0, bouchees).flat().map(([a, y]) => ({ x: Math.sin(a - Math.PI / 2) * loin, y, z: Math.cos(a - Math.PI / 2) * loin }));
  const [rayons, hauteurs] = [0, 1].map((k) => PROFIL_POMME.map((q) => q[k]));
  const peau = (a, t) => Math.max(1e-5, courbe(rayons, t)) * (1 + 0.03 * Math.cos(a * 5) * entre(t, 0.45, 0) + 0.014 * Math.cos(a * 2));
  const f = new Fournee();
  f.ajouter(surface((u, v, s) => {
    const a = u * TAU;
    const [dx, dz, y] = [Math.sin(a), Math.cos(a), courbe(hauteurs, v)];
    let r = peau(a, v);
    for (const c of creux) {
      const m = c.x * dx + c.z * dz;
      const h2 = c.x * c.x + c.z * c.z - m * m + (y - c.y) ** 2;
      if (m > 0 && h2 < rayon * rayon) r = Math.min(r, Math.max(trognon + 0.3 * Math.abs(y - 0.035), m - Math.sqrt(rayon * rayon - h2)));
    }
    return s.set(dx * r, y, dz * r);
  }, 84, 52), (p, n, u, v) => {
    const a = u * TAU;
    const reste = Math.hypot(p.x, p.z) / peau(a, v);
    if (reste > 0.985) return peauPomme('rouge', a, p.y / HAUT_POMME, entre(v, 0.82, 0.93), 0);
    return melange('#fff4c6', '#ecd592', 0.35 * bruit(p.x * 190, p.y * 240, p.z * 190) + 0.45 * entre(Math.hypot(p.x, p.z), 0.017, 0.012));
  });
  queue(f, [0, 0.055, 0], [0.004, 0.083, 0.002], 0.0015, '#5b3a20', true);
  // Au bout de deux bouchées, on voit les pépins.
  if (bouchees > 1) for (const [a, y] of [[-0.35, 0.036], [0.3, 0.033], [-1.1, 0.0345]]) f.ajouter(boule(0, 0, 0, 0.0021, 0.0042, 0.0014, { cotes: 8, rangs: 6 }), '#3a1c0f', poser(Math.sin(a - Math.PI / 2) * (trognon + 0.0008), y, Math.cos(a - Math.PI / 2) * (trognon + 0.0008), { ry: a - Math.PI / 2 }));
  return f.finir();
}

const PROFIL_ROND = (r, h) => [[0, 0], [r * 0.34, h * 0.02], [r * 0.68, h * 0.12], [r * 0.93, h * 0.31], [r, h * 0.5], [r * 0.94, h * 0.69], [r * 0.7, h * 0.88], [r * 0.36, h * 0.975], [0, h * 0.995]];

export function orange({ graine = 0 } = {}) {
  const f = new Fournee();
  const h = 0.074;
  f.ajouter(tourner(PROFIL_ROND(0.039, h), { cotes: 9, rangs: 3, de: 0.3 }), (p) => {
    const c = melange('#ff9a14', '#f56f02', 0.1 + 0.9 * bruit(p.x * 60 + graine, p.y * 50, p.z * 60));
    return assombrir(c, (p.y / h) * 1.2);
  });
  f.ajouter(etoile(5, 0.006, { creux: 0.1 }), '#6d8a3a', poser(0, h * 0.999, 0, { ry: graine }));
  return f.finir();
}

/** Citron couché, ses deux bouts pointus le long de x. */
export function citron({ graine = 0 } = {}) {
  const f = new Fournee();
  const long = 0.092;
  const profil = [[0, 0], [0.0055, 0.004], [0.0095, 0.0105], [0.021, 0.023], [0.0278, 0.041], [0.0268, 0.058], [0.0185, 0.074], [0.0075, 0.084], [0.005, 0.0885], [0, long]];
  f.ajouter(tourner(profil, { cotes: 8, rangs: 5 }), (p) => {
    const bout = entre(Math.abs(p.y / long - 0.5), 0.34, 0.5);
    const c = melange('#ffdf2e', '#f5c60a', bruit(p.x * 60, p.y * 40 + graine, p.z * 60));
    c.lerp(c2.set('#b9b63a'), bout * 0.6);
    return assombrir(c, 0.5 + p.z / 0.054, 0.3);
  }, poser(-long / 2, 0.0272, 0, { rx: -Math.PI / 2, ry: 0, rz: -Math.PI / 2 }));
  return f.finir();
}

/** Fraise, la pointe en bas. En main, ses petits grains dépassent vraiment. */
export function fraise({ fin = false, graine = 0, k = 1 } = {}, f = new Fournee(), matrice = poser(0, 0, 0)) {
  const h = 0.036 * k;
  const profil = [[0, 0], [0.0048, 0.0016], [0.0088, 0.0072], [0.0126, 0.0165], [0.0146, 0.0252], [0.0132, 0.0318], [0.0072, 0.0348], [0, 0.0338]].map(([r, y]) => [r * k, y * k]);
  const forme = tourner(profil, { cotes: fin ? 18 : 6, rangs: fin ? 13 : 4, moduler: (a) => 1 + 0.045 * Math.cos(a * 2 + graine) + 0.02 * Math.cos(a * 3 + graine * 2) });
  f.ajouter(forme, (p) => {
    const t = p.y / h;
    const c = melange('#d3161f', '#a30b1a', bruit(p.x * 150 + graine, p.y * 90, p.z * 150));
    return c.lerp(c2.set('#ef7d63'), 0.6 * entre(t, 0.86, 1));
  }, matrice);
  if (fin) {
    const n = 34;
    for (let i = 0; i < n; i += 1) {
      const t = 0.1 + 0.72 * ((i + 0.5) / n);
      const a = i * 2.39996;
      const r = profil.reduce((q, [rr, y], j) => (j && y >= t * h && profil[j - 1][1] < t * h ? mixer(profil[j - 1][0], rr, entre(t * h, profil[j - 1][1], y)) : q), 0);
      const m = matrice.clone().multiply(dresser(Math.sin(a) * r * 1.03, t * h, Math.cos(a) * r * 1.03, [Math.sin(a), 0.9 * (t - 0.62), Math.cos(a)], a, k));
      f.ajouter(etoile(3, 0.0013, { large: 0.8, creux: 0.5 }), i % 4 ? '#f7d066' : '#eab04a', m);
    }
  }
  // Collerette verte, un peu relevée, et bout de queue
  if (fin) {
    for (let i = 0; i < 8; i += 1) f.ajouter(feuille(0.0165 * k, 0.0072 * k, { tombe: 0.5, leve: 0.42 }), (p, n, u, v) => melange('#4a8a2e', '#7fb848', 0.2 + v * 0.7), matrice.clone().multiply(poser(0, 0.0338 * k, 0, { ry: (i / 8) * TAU + graine })));
    f.ajouter(brin([[0, 0.034 * k, 0], [0.002, 0.043 * k, 0.001]], 0.0011 * k, 5), '#7fae4a', matrice);
  } else f.ajouter(etoile(5, 0.0155 * k, { creux: 0.1, releve: 0.2, large: 0.5 }), (p) => melange('#4a8a2e', '#7fb848', Math.hypot(p.x, p.z) / 0.015), matrice.clone().multiply(poser(0, 0.0355 * k, 0, { ry: graine })));
  return f;
}

/** Barquette de carton pleine de fraises. reste : combien il en reste, dans la main. */
export function barquette({ fin = false, reste = 13, graine = 0 } = {}) {
  const f = new Fournee();
  const [l, p, h, e] = [0.142, 0.106, 0.047, 0.0022];
  const carton = (q, n) => melange('#d9b27a', '#b98d55', 0.25 + 0.4 * bruit(q.x * 90, q.y * 130, q.z * 90) - 0.2 * n.y);
  /** Bord évasé, vu du dehors puis du dedans. */
  const paroi = (dedans) => surface((u, v, s) => {
    const a = u * TAU;
    const t = 0.82 + 0.18 * v;
    const n = 7;
    const carre = (w) => Math.sign(w) * Math.abs(w) ** (2 / n);
    return s.set(carre(Math.sin(a)) * (l / 2) * t - (dedans ? Math.sign(Math.sin(a)) * e : 0), 0.001 + v * h, carre(Math.cos(a)) * (p / 2) * t - (dedans ? Math.sign(Math.cos(a)) * e : 0));
  }, fin ? 40 : 12, fin ? 3 : 1, { envers: dedans, rangs: fin ? null : [0, 1] });
  f.ajouter(paroi(false), carton).ajouter(paroi(true), (q, n) => carton(q, n).multiplyScalar(0.72));
  f.ajouter(tourner([[0.062, 0], [0, 0.0005]], { cotes: 8, rangs: 2 }), '#7a5230', poser(0, 0.004, 0, { ry: Math.PI / 8, kx: 1.08, kz: 0.8 }));
  // Dans la main, deux couches, les plus belles dessus ; au cageot, seulement ce qu'on voit, en plus gros.
  const places = fin
    ? [...Array.from({ length: 8 }, (_, i) => [((i % 4) - 1.5) * 0.029, 0.016, (Math.floor(i / 4) - 0.5) * 0.041]), ...[[-0.034, 0.037, 0.008], [0.002, 0.041, -0.012], [0.036, 0.038, 0.012], [0.004, 0.039, 0.024], [-0.028, 0.038, -0.024]]].slice(0, reste)
    : [[-0.046, 0.024, -0.024], [-0.004, 0.027, -0.028], [0.043, 0.024, -0.02], [-0.04, 0.026, 0.022], [0.004, 0.029, 0.018], [0.046, 0.025, 0.024], [0.008, 0.044, -0.003]];
  for (const [i, [x, y, z]] of places.entries()) {
    const a = i * 2.4 + graine;
    const penche = 1.1 + 0.3 * Math.sin(i * 1.7 + graine);
    const k = (fin ? 1.16 : 1.36) + 0.08 * Math.sin(i * 2.9);
    // Couchées, la pointe vers le dehors, la collerette en l'air. (x, z) : le milieu de la fraise.
    const [sx, sy, sz] = [-Math.sin(a) * Math.sin(penche), Math.cos(penche), -Math.cos(a) * Math.sin(penche)];
    fraise({ fin, graine: i + graine, k }, f, dresser(x - sx * 0.019 * k, y - sy * 0.019 * k + 0.004, z - sz * 0.019 * k, [sx, sy, sz], i));
  }
  return f.finir();
}
