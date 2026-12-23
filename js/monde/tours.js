import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, RingGeometry, TorusGeometry, TubeGeometry, Vector3 } from '../lib/three.js';
import { CONFIG } from '../config.js';
import { atelier, declarerModele, etiquettes, finir, GX, libre, rotor } from './objets.js';
import { TOUR } from './plan.js';

/**
 * Tours de data center, palettes et cartes montées dessus.
 * Origine au centre du dessous, face avant vers +z.
 */

const CUIVRE = '#c77b4a';
const ACIER = '#c4c9ce';

export const STYLE_TOUR = [
  { cadre: '#22262b', flanc: '#2c3137', accent: '#ffb35c', bandeau: '#17191c' },
  { cadre: '#3a424b', flanc: '#4a535d', accent: '#5fe0ff', bandeau: '#1f252b' },
  { cadre: '#e9ecee', flanc: '#d5dade', accent: '#5dffb0', bandeau: '#22272d' },
];
const STYLE_PALETTE = [
  { socle: '#2a2f35', accent: '#ffb35c' },
  { socle: '#39424c', accent: '#5fe0ff' },
  { socle: '#dfe4e7', accent: '#5dffb0' },
];
const STYLE_PRO = [
  { coque: '#cbb78f', bord: '#8f7848', texte: '#3a2f1c', lueur: '#ffd27a' },
  { coque: '#2f343b', bord: '#d9b45f', texte: '#f0d798', lueur: '#ffc857' },
  { coque: '#e6e9eb', bord: '#33b583', texte: '#1c2a26', lueur: '#5dffc0' },
];

/** Hauteur du bas de chaque palette dans la tour. */
export const etage = (i) => 0.13 + i * 0.475;
export const PALETTE = { l: 1.06, h: 0.42, p: 0.66 };

/** Place d'une carte dans une palette. */
export function placeCarte(niveauPalette, rang) {
  const n = CONFIG.pieces.palette.modeles[niveauPalette].gpu;
  const pas = { 4: 0.236, 6: 0.164, 8: 0.1255 }[n];
  return { x: (rang - (n - 1) / 2) * pas, y: 0.066, z: 0.17 };
}

/* Cartes debout, face vers l'avant */

/** Pales plates, bon marché : on en voit des dizaines à la fois. */
function pales(rayon, nombre) {
  const positions = [];
  const normales = [];
  const indices = [];
  for (let b = 0; b < nombre; b += 1) {
    const a0 = (b / nombre) * Math.PI * 2;
    const large = ((Math.PI * 2) / nombre) * 0.78;
    const k = positions.length / 3;
    for (const [r, da, z] of [[0.3, 0, 0], [0.3, large, 0.004], [0.96, 0.42, 0], [0.96, 0.42 + large, 0.005]]) {
      positions.push(Math.cos(a0 + da) * r * rayon, Math.sin(a0 + da) * r * rayon, z);
      normales.push(Math.sin(a0) * 0.35, -Math.cos(a0) * 0.35, 0.87);
    }
    indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normales, 3));
  g.setIndex(indices);
  return g;
}

/** Carte de joueur posée debout, ventilateurs vers l'avant. */
function carteGamerDebout(niveau) {
  const { nom } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const g = GX[niveau];
  const l = g.p * 0.84;
  const h = g.l * 0.84;
  const p = g.e * 0.84;
  const clair = niveau === 4;
  const c = atelier();
  c.boite('metalSombre', 0, 0.002, -p / 2 + 0.002, l, h - 0.004, 0.004, libre({ teinte: clair ? '#d9dde0' : '#2b2f35' }));
  const lames = 14;
  for (let i = 0; i < lames; i += 1) c.boite('metal', 0, 0.006 + i * ((h - 0.014) / lames), -0.002, l - 0.008, 0.0022, p - 0.016, libre({ teinte: '#aab1b7' }));
  c.boite('plastique', 0, 0, p / 2 - 0.009, l, h, 0.009, libre({ teinte: g.coque }));
  for (const s of [-1, 1]) c.boite('plastique', s * (l / 2 - 0.0025), 0, 0.004, 0.005, h, p * 0.55, libre({ teinte: g.coque }));
  const pas = (h - 0.008) / g.ventilos;
  const r = Math.min(pas * 0.46, l * 0.42);
  for (let i = 0; i < g.ventilos; i += 1) {
    const y = 0.004 + pas * (i + 0.5);
    c.forme('mat', new CylinderGeometry(r, r, 0.001, 22), 0, y, p / 2 + 0.0002, { rx: Math.PI / 2, teinte: '#090a0c' });
    c.forme('pale', pales(r, 9), 0, y, p / 2 + 0.001, { teinte: clair ? '#4a5057' : '#4c535a' });
    c.forme('metal', new CylinderGeometry(r * 0.32, r * 0.32, 0.006, 14), 0, y, p / 2 + 0.003, { rx: Math.PI / 2, teinte: g.accent });
    c.forme('metal', new RingGeometry(r, r * 1.07, 26), 0, y, p / 2 + 0.0012, { teinte: g.accent });
  }
  c.forme('neon', etiquettes().plan(nom, { h: 0.013 }), l / 2 + 0.0006, h * 0.5, 0.004, { ry: Math.PI / 2, rx: 0, uvMonde: false, teinte: g.lueur ?? '#e9eef2' });
  if (g.lueur) for (const s of [-1, 1]) c.boite('lumineux', s * (l / 2 - 0.003), 0.012, p / 2 + 0.0004, 0.0024, h - 0.024, 0.0012, libre({ teinte: g.lueur }));
  return finir(c);
}

function cartePalette(niveau) {
  const { nom, pro } = CONFIG.pieces.carteGraphique.modeles[niveau];
  if (!pro) return carteGamerDebout(niveau);
  const s = STYLE_PRO[niveau - 5];
  const l = 0.112;
  const h = 0.272;
  const p = 0.046;
  const c = atelier();
  c.boite('metal', 0, 0.012, 0, l, h - 0.03, p, libre({ teinte: s.coque, arrondi: 0.006, segments: 1 }));
  c.boite('metalSombre', 0, 0, 0, l - 0.012, 0.014, p - 0.008, libre({ teinte: '#1c1f23' }));
  // Ailettes en haut et sur les flancs
  for (let i = 0; i < 17; i += 1) c.boite('metal', -l / 2 + 0.008 + i * ((l - 0.016) / 16), h - 0.02, 0, 0.0022, 0.02, p - 0.006, libre({ teinte: '#b9c0c6' }));
  c.boite('metalSombre', 0, h - 0.0215, 0, l - 0.004, 0.004, p, libre({ teinte: s.bord }));
  for (const sx of [-1, 1]) for (let i = 0; i < 9; i += 1) c.boite('mat', sx * (l / 2 - 0.0002), 0.045 + i * 0.021, 0, 0.001, 0.0085, p * 0.56, libre({ teinte: '#121417' }));
  // Façade : nom, rainures, vis, barre lumineuse
  c.boite('metalSombre', 0, 0.168, p / 2 - 0.0006, l - 0.018, 0.058, 0.0016, libre({ teinte: s.coque }));
  c.forme('etiquette', etiquettes().plan(nom, { h: 0.034 }), 0, 0.197, p / 2 + 0.0015, { uvMonde: false, teinte: s.texte });
  for (let i = 0; i < 6; i += 1) c.boite('metalSombre', (i - 2.5) * 0.0155, 0.04, p / 2, 0.0038, 0.112, 0.0018, libre({ teinte: s.bord }));
  for (const sx of [-1, 1]) for (const y of [0.024, 0.238]) c.cylindre('metal', sx * (l / 2 - 0.0095), y - 0.001, p / 2, 0.0034, 0.0022, libre({ teinte: ACIER, rx: Math.PI / 2, segments: 6 }));
  c.boite('lumineux', 0, 0.157, p / 2 + 0.0006, l - 0.022, 0.0046, 0.0014, libre({ teinte: s.lueur }));
  // Raccords arrière
  for (const sx of [-1, 1]) c.cylindre('metal', sx * 0.03, 0.21, -p / 2 - 0.008, 0.007, 0.016, libre({ teinte: CUIVRE, rx: Math.PI / 2, segments: 12 }));
  return finir(c);
}

/** Version très légère, pour les tours éloignées. */
function carteLoin(niveau) {
  const { nom, pro } = CONFIG.pieces.carteGraphique.modeles[niveau];
  const c = atelier();
  if (pro) {
    const s = STYLE_PRO[niveau - 5];
    c.boite('metal', 0, 0, 0, 0.112, 0.27, 0.046, libre({ teinte: s.coque }));
    c.forme('etiquette', etiquettes().plan(nom, { h: 0.034 }), 0, 0.197, 0.0245, { uvMonde: false, teinte: s.texte });
    c.boite('lumineux', 0, 0.157, 0.0236, 0.09, 0.005, 0.0014, libre({ teinte: s.lueur }));
    return finir(c);
  }
  const vrai = { x: GX[niveau].p * 0.84, y: GX[niveau].l * 0.84, z: GX[niveau].e * 0.84 };
  const clair = niveau === 4;
  c.boite('plastique', 0, 0, 0, vrai.x * 0.96, vrai.y, vrai.z * 0.8, libre({ teinte: clair ? '#e8eaec' : '#1f2226' }));
  const n = [1, 2, 2, 3, 3][niveau];
  for (let i = 0; i < n; i += 1) c.forme('mat', new CylinderGeometry(vrai.x * 0.4, vrai.x * 0.4, 0.004, 14), 0, (vrai.y * (i + 0.5)) / n, vrai.z * 0.4, { rx: Math.PI / 2, teinte: clair ? '#3a3f46' : '#3b4148' });
  return finir(c);
}

/* Palette : un plateau avec ses connecteurs, ses radiateurs et sa façade */

function palette(niveau, loin) {
  const { nom, gpu } = CONFIG.pieces.palette.modeles[niveau];
  const s = STYLE_PALETTE[niveau];
  const { l, p } = PALETTE;
  const c = atelier();
  // Socle, bords et façade
  const doux = (v) => (loin ? 0 : v);
  c.boite('metalSombre', 0, 0, 0, l, 0.022, p, libre({ teinte: s.socle }));
  c.boite('metalSombre', 0, 0.018, p / 2 - 0.011, l, 0.05, 0.022, libre({ teinte: s.socle, arrondi: doux(0.005) }));
  for (const sx of [-1, 1]) c.boite('metalSombre', sx * (l / 2 - 0.007), 0.018, 0, 0.014, 0.055, p, libre({ teinte: s.socle }));
  c.boite('circuit', 0, 0.036, 0.01, l - 0.05, 0.006, p - 0.08, libre({ teinte: '#ffffff' }));
  c.boite('lumineux', 0, 0.0715, p / 2 - 0.004, l - 0.3, 0.004, 0.004, libre({ teinte: s.accent }));
  c.forme('etiquette', etiquettes().plan(nom, { h: 0.03 }), -l * 0.31, 0.043, p / 2 + 0.0008, { uvMonde: false, teinte: niveau === 2 ? '#22272d' : '#ffffff' });
  // Connecteur de chaque carte
  for (let i = 0; i < gpu; i += 1) {
    const { x, z } = placeCarte(niveau, i);
    c.boite('plastique', x, 0.041, z, 0.1, 0.018, 0.05, libre({ teinte: '#0d0e10' }));
    if (!loin) c.boite('metal', x, 0.0585, z, 0.078, 0.0018, 0.01, libre({ teinte: '#e2b455' }));
  }
  // Mur arrière : radiateur commun, barres de cuivre et ventilateurs
  c.boite('metalSombre', 0, 0.04, -p / 2 + 0.03, l - 0.06, 0.32, 0.02, libre({ teinte: '#191c20' }));
  for (const y of [0.12, 0.3]) c.boite('metal', 0, y, 0.075, l - 0.1, 0.018, 0.006, libre({ teinte: CUIVRE }));
  if (loin) {
    c.boite('metal', 0, 0.045, -0.09, l - 0.16, 0.27, 0.16, libre({ teinte: '#6f777f' }));
    return finir(c);
  }
  for (let i = 0; i < 38; i += 1) c.boite('metal', -l / 2 + 0.09 + i * ((l - 0.18) / 37), 0.045, -0.09, 0.004, 0.29, 0.16, libre({ teinte: '#a5adb4' }));
  c.boite('metal', 0, 0.336, -0.09, l - 0.15, 0.004, 0.166, libre({ teinte: '#c0c7cc' }));
  for (let i = 0; i < 4; i += 1) c.cylindre('metal', 0, 0.09 + i * 0.066 - (l - 0.14) / 2, -0.03, 0.006, l - 0.14, libre({ teinte: CUIVRE, rz: Math.PI / 2, segments: 8 }));
  // Poignées, écran et voyants de façade
  for (const sx of [-1, 1]) {
    c.forme('metal', new TorusGeometry(0.026, 0.0055, 6, 14, Math.PI), sx * (l / 2 - 0.055), 0.043, p / 2 + 0.001, { rx: 0, rz: sx > 0 ? -Math.PI / 2 : Math.PI / 2, teinte: ACIER });
    c.cylindre('metal', sx * (l / 2 - 0.018), 0.035, p / 2 + 0.002, 0.0075, 0.006, libre({ teinte: ACIER, rx: Math.PI / 2, segments: 12 }));
  }
  c.boite('laque', l * 0.27, 0.029, p / 2 + 0.0004, 0.12, 0.03, 0.002, libre({ teinte: '#0b1014' }));
  for (let i = 0; i < 9; i += 1) c.boite('lumineux', l * 0.27 - 0.05 + i * 0.0124, 0.034, p / 2 + 0.0018, 0.006, 0.006 + ((i * 7) % 5) * 0.0035, 0.0008, libre({ teinte: i > 6 ? '#ffcf5a' : s.accent }));
  for (let i = 0; i < 5; i += 1) c.cylindre('lumineux', l * 0.1 + i * 0.016, 0.0435, p / 2 + 0.0012, 0.0028, 0.0016, libre({ teinte: i < 4 ? '#5dffa0' : '#ff6a4a', rx: Math.PI / 2, segments: 8 }));
  // Composants : processeurs, barrettes et condensateurs entre les cartes et la façade
  for (let i = 0; i < 26; i += 1) c.cylindre('metal', -l / 2 + 0.07 + i * ((l - 0.14) / 25), 0.04, 0.272, 0.0062, 0.017 + (i % 3) * 0.002, libre({ teinte: i % 4 ? '#8d969d' : '#c49a5a', segments: 7 }));
  for (let i = 0; i < gpu; i += 1) {
    const { x } = placeCarte(niveau, i);
    c.boite('mat', x, 0.04, 0.236, 0.05, 0.009, 0.026, libre({ teinte: '#1d2024' }));
    c.boite('metal', x, 0.0485, 0.236, 0.036, 0.003, 0.018, libre({ teinte: '#aeb5bb' }));
  }
  // Câbles d'alimentation, du mur arrière aux barres
  for (let i = 0; i < 5; i += 1) {
    const x = -l / 2 + 0.16 + i * ((l - 0.32) / 4);
    const courbe = new CatmullRomCurve3([new Vector3(x, 0.355, -0.2), new Vector3(x + 0.01, 0.385, -0.1), new Vector3(x + 0.012, 0.372, 0.02), new Vector3(x + 0.006, 0.316, 0.074)]);
    c.forme('mat', new TubeGeometry(courbe, 12, 0.0062, 6), 0, 0, 0, { teinte: i % 2 ? '#15171a' : s.accent });
  }
  return finir(c);
}

/* Tour : cadre, rails, barres d'alimentation, ventilateurs de façade */

function tour(niveau, loin) {
  const { nom } = CONFIG.pieces.tour.modeles[niveau];
  const s = STYLE_TOUR[niveau];
  const { l, h, p } = TOUR;
  const c = atelier();
  const m = 0.055;
  const doux = (v) => (loin ? 0 : v);
  // Pieds réglables, socle, montants, toit
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      c.cylindre('mat', sx * (l / 2 - 0.08), 0, sz * (p / 2 - 0.08), 0.034, 0.012, libre({ teinte: '#111214', segments: loin ? 6 : 14 }));
      c.cylindre('metal', sx * (l / 2 - 0.08), 0.01, sz * (p / 2 - 0.08), 0.012, 0.04, libre({ teinte: ACIER, segments: loin ? 5 : 10 }));
      c.boite('metalSombre', sx * (l / 2 - m / 2), 0.04, sz * (p / 2 - m / 2), m, h - 0.04, m, libre({ teinte: s.cadre, arrondi: doux(0.007), segments: 1 }));
    }
  }
  c.boite('metalSombre', 0, 0.04, 0, l - 0.02, 0.055, p - 0.02, libre({ teinte: s.cadre, arrondi: doux(0.006), segments: 1 }));
  c.boite('metalSombre', 0, h - 0.045, 0, l, 0.045, p, libre({ teinte: s.cadre, arrondi: doux(0.008), segments: 1 }));
  // Flancs perforés et nervures
  for (const sx of [-1, 1]) {
    c.boite('grille', sx * (l / 2 - 0.012), 0.1, 0, 0.003, h - 0.16, p - 0.1, libre({ teinte: s.flanc }));
    for (let i = 0; i < 4; i += 1) c.boite('metalSombre', sx * (l / 2 - 0.012), etage(i) + 0.43, 0, 0.014, 0.022, p - 0.1, libre({ teinte: s.cadre }));
    // Filet lumineux vertical
    c.boite('lumineux', sx * (l / 2 - 0.0275), 0.13, p / 2 + 0.0006, 0.006, 1.88, 0.0016, libre({ teinte: s.accent }));
  }
  // Rails de chaque étage
  for (let i = 0; i < 4; i += 1) {
    const y = etage(i);
    for (const sx of [-1, 1]) {
      c.boite('metal', sx * (l / 2 - 0.07), y - 0.014, 0, 0.04, 0.008, p - 0.12, libre({ teinte: '#99a1a8' }));
      c.boite('metal', sx * (l / 2 - 0.054), y - 0.012, 0, 0.004, 0.05, p - 0.12, libre({ teinte: '#868e95' }));
    }
    c.boite('metalSombre', 0, y - 0.03, -p / 2 + 0.03, l - 0.1, 0.018, 0.02, libre({ teinte: s.cadre }));
  }
  // Fond : barres d'alimentation avec prises, chemins de câbles
  c.boite('grille', 0, 0.1, -p / 2 + 0.008, l - 0.08, h - 0.16, 0.003, libre({ teinte: s.flanc }));
  for (const sx of [-1, 1]) {
    c.boite('metalSombre', sx * (l / 2 - 0.1), 0.14, -p / 2 + 0.05, 0.05, h - 0.42, 0.045, libre({ teinte: '#15171a' }));
    if (!loin) for (let i = 0; i < 16; i += 1) c.boite('mat', sx * (l / 2 - 0.1), 0.2 + i * 0.105, -p / 2 + 0.0735, 0.026, 0.034, 0.002, libre({ teinte: i % 4 === 3 ? '#b23a2c' : '#050506' }));
  }
  if (niveau === 1) for (const x of [-0.12, 0, 0.12]) c.boite('metal', x, 0.12, -p / 2 + 0.03, 0.05, h - 0.4, 0.008, libre({ teinte: CUIVRE }));
  if (niveau === 2) {
    // Refroidissement liquide : deux colonnes et un piquage par étage
    for (const [x, teinte] of [[-0.2, '#3aa0ff'], [0.2, '#ff5a4a']]) {
      c.cylindre('laque', x, 0.1, -p / 2 + 0.07, 0.024, h - 0.36, libre({ teinte, segments: loin ? 6 : 14 }));
      for (let i = 0; i < 4 && !loin; i += 1) {
        c.cylindre('metal', x, etage(i) + 0.17, -p / 2 + 0.07, 0.03, 0.05, libre({ teinte: ACIER, segments: 16 }));
        c.cylindre('mat', x, etage(i) + 0.195, -p / 2 + 0.115, 0.01, 0.09, libre({ teinte: '#17191c', rx: Math.PI / 2, segments: 10 }));
      }
    }
  }
  // Bandeau du haut : six ventilateurs, nom et voyants
  const yb = 2.035;
  const hb = 0.215;
  c.boite('metalSombre', 0, yb, p / 2 - 0.05, l - m * 2, hb, 0.06, libre({ teinte: s.bandeau }));
  const g0 = [];
  for (let i = 0; i < 6; i += 1) {
    const x = -0.44 + i * 0.128;
    c.cylindre(loin ? 'plastique' : 'mat', x, yb + 0.128 - 0.002, p / 2 - 0.0215, 0.057, 0.004, libre({ teinte: loin ? s.accent : '#08090a', rx: Math.PI / 2, segments: loin ? 10 : 20 }));
    if (loin) {
      c.cylindre('mat', x, yb + 0.128 - 0.002, p / 2 - 0.0185, 0.05, 0.004, libre({ teinte: '#3a4046', rx: Math.PI / 2, segments: 10 }));
      continue;
    }
    c.forme('metal', new TorusGeometry(0.058, 0.0036, 5, 22), x, yb + 0.128, p / 2 - 0.018, { teinte: s.accent });
    for (let k = 0; k < 2; k += 1) c.boite('metal', x, yb + 0.128 - 0.0015, p / 2 - 0.0125, 0.114, 0.003, 0.002, libre({ teinte: '#5f676e', rz: k * (Math.PI / 2) + 0.78 }));
    g0.push(x);
  }
  c.boite('laque', 0.4, yb + 0.062, p / 2 - 0.0185, 0.2, 0.13, 0.004, libre({ teinte: '#0b1014' }));
  c.forme('neon', etiquettes().plan(nom, { l: 0.17 }), 0.4, yb + 0.158, p / 2 - 0.0155, { uvMonde: false, teinte: s.accent });
  for (let i = 0; i < 14; i += 1) c.boite('lumineux', 0.318 + i * 0.0126, yb + 0.082, p / 2 - 0.016, 0.0075, 0.012 + ((i * 5) % 7) * 0.0048, 0.0012, libre({ teinte: i > 10 ? '#ffcf5a' : s.accent }));
  c.forme('etiquette', etiquettes().plan(nom, { h: 0.034 }), 0, 0.068, p / 2 - 0.0092, { uvMonde: false, teinte: niveau === 2 ? '#22272d' : '#ffffff' });
  const g = finir(c);
  if (loin) return g;
  for (const [i, x] of g0.entries()) {
    const r = rotor(0.055, { nombre: 7, corde: 0.8, teinte: niveau === 2 ? '#c8cfd4' : '#50585f', logo: s.accent });
    r.position.set(x, yb + 0.128, p / 2 - 0.0165);
    r.userData.vitesse = i % 2 ? 12 : -12;
    g.add(r);
  }
  return g;
}

/** Descente de câbles, du chemin de câbles jusqu'au toit de la tour. */
function cablesTour() {
  const c = atelier();
  const { h, p } = TOUR;
  const tuyau = (x, teinte, r) => {
    const courbe = new CatmullRomCurve3([new Vector3(x, h - 0.01, -p / 2 + 0.14), new Vector3(x + 0.01, h + 0.16, -p / 2 + 0.15), new Vector3(x + 0.05, h + 0.36, -p / 2 + 0.2), new Vector3(x + 0.06, h + 0.62, -p / 2 + 0.24)]);
    c.forme('mat', new TubeGeometry(courbe, 14, r, 7), 0, 0, 0, { teinte });
    c.cylindre('plastique', x, h - 0.004, -p / 2 + 0.14, r * 1.9, 0.035, libre({ teinte: '#101214', segments: 12 }));
  };
  tuyau(-0.36, '#17191c', 0.016);
  tuyau(-0.29, '#17191c', 0.016);
  for (let i = 0; i < 4; i += 1) tuyau(0.24 + i * 0.03, '#2f7de0', 0.0062);
  return finir(c);
}

declarerModele('tour', (niveau) => tour(niveau, false));
declarerModele('tourLoin', (niveau) => tour(niveau, true));
declarerModele('palette', (niveau) => palette(niveau, false));
declarerModele('paletteLoin', (niveau) => palette(niveau, true));
declarerModele('cartePalette', cartePalette);
declarerModele('carteLoin', carteLoin);
declarerModele('cablesTour', cablesTour);
