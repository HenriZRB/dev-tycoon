import { ExtrudeGeometry, PlaneGeometry, Shape } from '../lib/three.js';
import { etiquettes } from './objets.js';
import { HANGARS, TOUR } from './plan.js';

/** Les trois hangars : coque, charpente, éclairage, marquages et mobilier fixe. */

export const CHEMIN = 2.92; // hauteur du chemin de câbles au-dessus des tours

/** Constructeur dans le repère d'un hangar : u à droite en entrant, y en haut, v vers le fond. */
function repere(c, h) {
  const X = (u) => h.cx + u * h.vers;
  const Z = (v) => h.zf - h.vers * v;
  const o = (opt = {}) => ({ ...opt, ry: h.base + (opt.ry ?? 0), rx: h.base ? -(opt.rx ?? 0) : opt.rx ?? 0 });
  return {
    dans: (zone, maille) => c.dans(zone, maille),
    boite: (m, u, y, v, l, ht, p, opt) => c.boite(m, X(u), y, Z(v), l, ht, p, o(opt)),
    cylindre: (m, u, y, v, r, ht, opt) => c.cylindre(m, X(u), y, Z(v), r, ht, o(opt)),
    forme: (m, g, u, y, v, opt) => c.forme(m, g, X(u), y, Z(v), o(opt)),
    mur: (u, y, v, l, ht, p) => c.mur(X(u), y, Z(v), l, ht, p),
    /** Mur dans la largeur, percé : ouvertures [{ de, a, bas, haut }] en u. */
    largeur(m, v, ep, y0, y1, l, ouvertures = [], opt = {}) {
      let de = -l / 2;
      const bout = (a, b, bas, haut) => { if (b - a > 0.001 && haut - bas > 0.001) this.boite(m, (a + b) / 2, bas, v, b - a, haut - bas, ep, opt); };
      for (const t of ouvertures) {
        bout(de, t.de, y0, y1);
        bout(t.de, t.a, y0, Math.max(y0, t.bas));
        bout(t.de, t.a, Math.min(y1, Math.max(y0, t.haut)), y1);
        de = t.a;
      }
      bout(de, l / 2, y0, y1);
    },
  };
}

const NOIR = '#1d2024';
const JAUNE = '#f0b429';

/** Profilé en I debout. */
function poteau(r, u, v, h, teinte, t = 0.22) {
  r.boite('metalSombre', u, 0, v, 0.014, h, t * 0.94, { teinte, solide: false });
  for (const s of [-1, 1]) r.boite('metalSombre', u, 0, v + (s * t) / 2, t, h, 0.016, { teinte, solide: false });
  r.boite('metalSombre', u, 0, v, t + 0.12, 0.02, t + 0.12, { teinte: '#8d949b', solide: false });
  for (const a of [-1, 1]) for (const b of [-1, 1]) r.cylindre('metal', u + a * (t / 2 + 0.03), 0.018, v + b * (t / 2 + 0.03), 0.014, 0.03, { teinte: '#aeb4b9', solide: false, segments: 6 });
}

/** Réglette lumineuse suspendue. */
function neon(r, u, y, v, long, plafond, { teinte = '#fff3dc', force = 5, enV = true, corps = '#e8eaea' } = {}) {
  const l = enV ? 0.16 : long;
  const p = enV ? long : 0.16;
  r.boite('peint', u, y, v, l, 0.05, p, { teinte: corps, solide: false });
  r.boite('lumineux', u, y - 0.012, v, enV ? 0.11 : long - 0.06, 0.014, enV ? long - 0.06 : 0.11, { teinte, force, solide: false });
  for (const s of [-1, 1]) {
    const d = (long / 2 - 0.25) * s;
    r.cylindre('metalSombre', u + (enV ? 0 : d), y + 0.05, v + (enV ? d : 0), 0.004, plafond - y - 0.05, { teinte: '#5a6066', solide: false, segments: 5 });
  }
}

/** Chemin de câbles en échelle, le long de v. */
function cheminV(r, u, v0, v1, y, teinte = '#aab1b7', cables = true) {
  const l = 0.42;
  const cv = (v0 + v1) / 2;
  for (const s of [-1, 1]) r.boite('metal', u + (s * l) / 2, y, cv, 0.014, 0.075, v1 - v0, { teinte, solide: false });
  for (let v = v0 + 0.15; v < v1; v += 0.3) r.boite('metal', u, y + 0.006, v, l, 0.012, 0.03, { teinte, solide: false });
  if (cables) {
    for (let i = 0; i < 4; i += 1) r.boite('mat', u - 0.15 + i * 0.05, y + 0.018, cv, 0.034, 0.03, v1 - v0, { teinte: '#17191c', solide: false });
    for (let i = 0; i < 3; i += 1) r.boite('mat', u + 0.08 + i * 0.034, y + 0.018, cv, 0.02, 0.018, v1 - v0, { teinte: '#2f7de0', solide: false });
  }
}

function cheminU(r, u0, u1, v, y, teinte = '#aab1b7') {
  const cu = (u0 + u1) / 2;
  for (const s of [-1, 1]) r.boite('metal', cu, y, v + s * 0.21, u1 - u0, 0.075, 0.014, { teinte, solide: false });
  for (let u = u0 + 0.15; u < u1; u += 0.3) r.boite('metal', u, y + 0.006, v, 0.03, 0.012, 0.42, { teinte, solide: false });
  for (let i = 0; i < 4; i += 1) r.boite('mat', cu, y + 0.018, v - 0.14 + i * 0.06, u1 - u0, 0.03, 0.036, { teinte: i === 3 ? '#2f7de0' : '#17191c', solide: false });
}

/** Marquages au sol : place de chaque tour, allée et zone de livraison. */
function marquages(r, h, teinte = JAUNE) {
  const e = 0.0022;
  for (const [u, v, cap] of h.places) {
    // Une tour tournée d'un quart de tour échange largeur et profondeur.
    const tourne = Math.abs(Math.sin(cap)) > 0.5;
    const l = (tourne ? TOUR.p : TOUR.l) + 0.16;
    const p = (tourne ? TOUR.l : TOUR.p) + 0.16;
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        r.boite('mat', u + a * (l / 2 - 0.11), 0, v + b * (p / 2 - 0.025), 0.22, e, 0.05, { teinte, solide: false });
        r.boite('mat', u + a * (l / 2 - 0.025), 0, v + b * (p / 2 - 0.11), 0.05, e, 0.22, { teinte, solide: false });
      }
    }
  }
  const [lu, lv] = h.livraison;
  const t = 2.3;
  for (const s of [-1, 1]) {
    r.boite('mat', lu + (s * t) / 2, 0, lv, 0.08, e, t, { teinte, solide: false });
    r.boite('mat', lu, 0, lv + (s * t) / 2, t + 0.08, e, 0.08, { teinte, solide: false });
  }
  r.forme('etiquette', etiquettes().plan('livraison', { l: 1.7 }), lu, 0.004, lv + 0.72, { rx: -Math.PI / 2, uvMonde: false, teinte });
}

/** Encadrement du rideau métallique, avec bandes de sécurité. « avance » : saillie de plus devant la façade. */
function cadrePorte(r, h, teinte, avance = 0) {
  const { l, h: hp } = h.porte;
  for (const s of [-1, 1]) {
    r.boite('metalSombre', s * (l / 2 + 0.07), 0, 0.16 - avance / 2, 0.18, hp + 0.12, 0.42 + avance, { teinte });
    for (let i = 0; i < 6; i += 1) r.boite('mat', s * (l / 2 + 0.07), 0.06 + i * 0.22, -0.053 - avance, 0.182, 0.11, 0.006, { teinte: i % 2 ? '#17181a' : JAUNE, solide: false });
    // Borne de protection
    r.cylindre('peint', s * (l / 2 + 0.42), 0, -0.55, 0.075, 0.95, { teinte: JAUNE, segments: 18 });
    r.cylindre('mat', s * (l / 2 + 0.42), 0.6, -0.55, 0.0765, 0.12, { teinte: '#17181a', solide: false, segments: 18 });
  }
  r.boite('metalSombre', 0, hp, 0.16 - avance / 2, l + 0.32, 0.14, 0.42 + avance, { teinte });
  // Coffre du rideau, à l'intérieur
  r.boite('metalSombre', 0, hp + 0.1, 0.5, l + 0.3, 0.46, 0.42, { teinte: '#9aa1a7', solide: false, arrondi: 0.03 });
}

function extincteur(r, u, v, cote) {
  r.cylindre('laque', u, 0.72, v, 0.07, 0.42, { teinte: '#c8281e', solide: false, segments: 18 });
  r.cylindre('metalSombre', u, 1.14, v, 0.022, 0.07, { teinte: NOIR, solide: false, segments: 10 });
  r.boite('mat', u + cote * 0.02, 1.2, v, 0.12, 0.025, 0.03, { teinte: NOIR, solide: false });
  r.boite('mat', u - cote * 0.09, 1.55, v, 0.008, 0.22, 0.22, { teinte: '#c8281e', solide: false });
}

/** Étagère de stockage remplie de cartons. */
function rayonnage(r, u, v, { l = 2.2, h = 2.2, p = 0.55, etages = 4, graine = 5, teinte = '#e2703a' } = {}) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) r.boite('metalSombre', u + (a * l) / 2, 0, v + (b * p) / 2, 0.05, h, 0.05, { teinte: '#2f5f9e', solide: false });
  let s = graine;
  const hasard = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let e = 0; e < etages; e += 1) {
    const y = 0.18 + (e * (h - 0.25)) / (etages - 1);
    r.boite('metalSombre', u, y, v, l + 0.05, 0.05, p, { teinte, solide: false });
    if (e === etages - 1) continue;
    let x = u - l / 2 + 0.08;
    while (x < u + l / 2 - 0.3) {
      const bl = 0.24 + hasard() * 0.28;
      if (hasard() > 0.18) r.boite('carton', x + bl / 2, y + 0.05, v + (hasard() - 0.5) * 0.08, bl, 0.18 + hasard() * 0.24, p * 0.78, { solide: false, arrondi: 0.008, ry: (hasard() - 0.5) * 0.08 });
      x += bl + 0.04;
    }
  }
  r.mur(u, 0, v, l + 0.1, h, p);
}

function palettesBois(r, u, v, n, ry = 0) {
  for (let k = 0; k < n; k += 1) {
    const y = k * 0.145;
    for (let i = 0; i < 7; i += 1) r.boite('bois', u, y + 0.122, v - 0.36 + i * 0.12, 1.1, 0.02, 0.09, { teinte: '#c89a62', solide: false, ry });
    for (const s of [-1, 0, 1]) r.boite('bois', u + s * 0.48, y + 0.02, v, 0.09, 0.1, 0.8, { teinte: '#b98a54', solide: false, ry });
    r.boite('bois', u, y, v, 1.1, 0.02, 0.09, { teinte: '#b98a54', solide: false, ry });
  }
  r.mur(u, 0, v, 1.15, n * 0.145, 0.85);
}

function futs(r, u, v, teinte = '#2f6d8f') {
  for (const [a, b] of [[0, 0], [0.62, 0.08], [0.28, 0.56]]) {
    r.cylindre('laque', u + a, 0, v + b, 0.285, 0.86, { teinte, segments: 26 });
    for (const y of [0.27, 0.56]) r.cylindre('laque', u + a, y, v + b, 0.297, 0.025, { teinte, solide: false, segments: 26 });
    r.cylindre('metalSombre', u + a, 0.86, v + b, 0.27, 0.008, { teinte: '#48545d', solide: false, segments: 26 });
  }
}

function sortie(r, u, y, v) {
  r.boite('lumineux', u, y, v, 0.5, 0.2, 0.04, { teinte: '#37e08a', force: 1.3, solide: false });
  r.boite('mat', u, y + 0.03, v - 0.022, 0.34, 0.035, 0.004, { teinte: '#ffffff', solide: false });
  r.boite('mat', u, y + 0.135, v - 0.022, 0.34, 0.035, 0.004, { teinte: '#ffffff', solide: false });
}

/* Petit hangar : tôle, briques et charpente apparente */

function brut(c, id, h) {
  const r = repere(c, h);
  const { l, p } = h;
  const H = h.h;
  const faite = 1.35;
  const acier = '#c4553a';
  const trou = { de: -h.porte.l / 2, a: h.porte.l / 2, bas: 0, haut: h.porte.h };

  // Extérieur
  r.dans('est', 1.2);
  const tole = { teinte: '#4d8a8c' };
  r.largeur('briques', 0.09, 0.18, 0, 1.0, l, [trou], { teinte: '#e3c3b0' });
  r.largeur('bardage', 0.09, 0.14, 1.0, H, l, [trou], tole);
  r.boite('briques', 0, 0, p - 0.09, l, 1.0, 0.18, { teinte: '#e3c3b0' });
  r.boite('bardage', 0, 1.0, p - 0.09, l, H - 1.0, 0.14, tole);
  for (const s of [-1, 1]) {
    r.boite('briques', s * (l / 2 - 0.09), 0, p / 2, 0.18, 1.0, p, { teinte: '#e3c3b0' });
    r.boite('bardage', s * (l / 2 - 0.09), 1.0, p / 2, 0.14, H - 1.0, p, tole);
    r.cylindre('peint', s * (l / 2 - 0.3), 0, -0.05, 0.05, H, { teinte: '#e8e4da', solide: false, segments: 12 });
  }
  const pignon = new Shape();
  pignon.moveTo(-l / 2, 0);
  pignon.lineTo(l / 2, 0);
  pignon.lineTo(0, faite);
  const triangle = () => new ExtrudeGeometry(pignon, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07);
  for (const v of [0.09, p - 0.09]) r.forme('bardage', triangle(), 0, H, v, tole);
  // Toit : deux pentes, deux bandes vitrées
  const pente = Math.atan2(faite, l / 2);
  const versant = l / 2 / Math.cos(pente) + 0.3;
  const bandes = [[-0.25, 3.6], [4.8, 8.2], [9.4, p + 0.25]];
  const milieu = (versant / 2 - 0.0) * Math.cos(pente);
  const ym = H + faite - (versant / 2) * Math.sin(pente);
  for (const s of [-1, 1]) {
    for (const [a, b] of bandes) r.boite('bardage', s * milieu, ym - 0.04, (a + b) / 2, versant, 0.1, b - a, { teinte: '#7d868c', rz: -s * pente * h.vers * (h.base ? -1 : 1), solide: false });
    for (const [a, b] of [[3.6, 4.8], [8.2, 9.4]]) r.boite('vitre', s * milieu, ym, (a + b) / 2, versant - 0.3, 0.02, b - a, { rz: -s * pente, solide: false });
    r.boite('metalSombre', s * (l / 2 + 0.16), H - 0.13, p / 2, 0.16, 0.14, p + 0.5, { teinte: '#5e666c', solide: false });
  }
  r.boite('metalSombre', 0, H + faite - 0.02, p / 2, 0.4, 0.08, p + 0.5, { teinte: '#5e666c', solide: false });
  for (const v of [2.2, 10.8]) {
    r.cylindre('metal', 2.4, H + faite * 0.55, v, 0.2, 0.5, { teinte: '#b9bfc4', solide: false, segments: 18 });
    r.cylindre('metal', 2.4, H + faite * 0.55 + 0.5, v, 0.3, 0.26, { haut: 0.2, teinte: '#c9ced2', solide: false, segments: 18 });
  }
  cadrePorte(r, h, '#2b2f34');
  // Porte de service et lampe
  r.boite('peint', l / 2 - 1.25, 0, -0.01, 1.0, 2.1, 0.06, { teinte: '#2c5061', solide: false, arrondi: 0.01 });
  r.boite('metal', l / 2 - 1.62, 1.0, -0.06, 0.12, 0.03, 0.04, { teinte: '#d5dadd', solide: false });
  for (const u of [-l / 2 + 1.1, l / 2 - 1.25]) {
    r.boite('metalSombre', u, 2.65, -0.12, 0.34, 0.12, 0.3, { teinte: NOIR, solide: false, arrondi: 0.03 });
    r.boite('enseigne', u, 2.63, -0.12, 0.26, 0.02, 0.22, { teinte: '#ffd9a0', solide: false });
  }

  // Intérieur
  r.dans(id, 0.42);
  r.boite('betonPoli', 0, -0.2, p / 2, l - 0.1, 0.2, p - 0.02, { teinte: '#cfccc6' });
  const socle = { teinte: '#dcd8d0', solide: false };
  const clair = { teinte: '#dfe3e3', solide: false };
  r.largeur('beton', 0.23, 0.1, 0, 1.25, l - 0.3, [trou], socle);
  r.largeur('bardage', 0.2, 0.05, 1.25, H, l - 0.3, [trou], clair);
  r.boite('beton', 0, 0, p - 0.23, l - 0.3, 1.25, 0.1, socle);
  r.boite('bardage', 0, 1.25, p - 0.2, l - 0.3, H - 1.25, 0.05, clair);
  for (const s of [-1, 1]) {
    r.boite('beton', s * (l / 2 - 0.23), 0, p / 2, 0.1, 1.25, p - 0.4, socle);
    r.boite('bardage', s * (l / 2 - 0.2), 1.25, p / 2, 0.05, H - 1.25, p - 0.4, clair);
    r.boite('peint', s * (l / 2 - 0.27), 1.25, p / 2, 0.02, 0.07, p - 0.5, { teinte: acier, solide: false });
    for (const [a, b] of bandes) r.boite('bardage', s * (milieu - 0.1), ym - 0.12, (Math.max(a, 0.16) + Math.min(b, p - 0.16)) / 2, versant - 0.55, 0.03, Math.min(b, p - 0.16) - Math.max(a, 0.16), { teinte: '#c9cecf', rz: -s * pente, solide: false });
  }
  for (const v of [0.24, p - 0.24]) r.forme('bardage', triangle(), 0, H, v, clair);
  // Charpente : poteaux, fermes, pannes
  for (const v of [3.05, 5.65, 8.15, 10.65]) {
    for (const s of [-1, 1]) poteau(r, s * (l / 2 - 0.42), v, H - 0.05, acier);
    r.boite('metalSombre', 0, H - 0.1, v, l - 0.6, 0.1, 0.1, { teinte: acier, solide: false });
    for (const s of [-1, 1]) {
      r.boite('metalSombre', s * milieu * 0.965, ym - 0.24, v, versant - 0.75, 0.1, 0.1, { teinte: acier, rz: -s * pente, solide: false });
      for (const [u, k] of [[1.6, 0.68], [3.3, 0.4]]) {
        r.boite('metalSombre', s * u, H - 0.05, v, 0.05, faite * k, 0.05, { teinte: acier, solide: false });
        r.boite('metalSombre', s * (u - 0.82), H + faite * k * 0.42 - 0.05, v, 1.85, 0.045, 0.045, { teinte: acier, rz: s * 0.55, solide: false });
      }
    }
    r.boite('metalSombre', 0, H - 0.05, v, 0.06, faite - 0.2, 0.06, { teinte: acier, solide: false });
  }
  for (const s of [-1, 1]) for (const k of [0.18, 0.5, 0.82]) {
    const u = (l / 2) * (1 - k);
    r.boite('metalSombre', s * u, H + faite * k - 0.2, p / 2, 0.07, 0.09, p - 0.5, { teinte: '#9a4631', solide: false });
  }
  for (const u of [-2.3, 2.3]) for (const v of [2.6, 6.8, 10.6]) neon(r, u, H - 0.42, v, 2.2, H - 0.05);
  marquages(r, h);
  for (const s of [-1, 1]) {
    cheminV(r, s * (h.places[3][0] + 0.12), 3.3, p - 0.5, CHEMIN);
    for (const v of [4.0, 6.9, 9.8]) for (const d of [-0.18, 0.18]) r.cylindre('metalSombre', s * (h.places[3][0] + 0.12) + d, CHEMIN + 0.07, v, 0.006, H - CHEMIN - 0.1, { teinte: '#6f777d', solide: false, segments: 5 });
  }
  cheminU(r, -h.places[3][0] - 0.1, h.places[3][0] + 0.1, p - 0.62, CHEMIN);
  // Atelier et stockage
  r.boite('bois', -4.4, 0.82, p - 0.72, 2.0, 0.06, 0.7, { teinte: '#b07b48', arrondi: 0.01 });
  for (const a of [-0.9, 0.9]) for (const b of [-0.27, 0.27]) r.boite('metalSombre', -4.4 + a, 0, p - 0.72 + b, 0.06, 0.82, 0.06, { teinte: NOIR, solide: false });
  r.mur(-4.4, 0, p - 0.72, 2.0, 0.88, 0.7);
  r.boite('bois', -4.4, 1.1, p - 0.3, 2.0, 1.0, 0.03, { teinte: '#c79a66', solide: false });
  [['#c8281e', 0.06, 0.34], ['#2f5f9e', 0.05, 0.28], ['#d9a441', 0.09, 0.22], ['#3b3f45', 0.05, 0.4], ['#c8281e', 0.04, 0.3], ['#8d949b', 0.12, 0.16], ['#2f8f5b', 0.05, 0.36], ['#8d949b', 0.05, 0.26]].forEach(([teinte, bl, bh], i) => {
    r.boite('metalSombre', -5.2 + i * 0.23, 1.92 - bh, p - 0.33, bl, bh, 0.03, { teinte, solide: false, arrondi: 0.006 });
  });
  r.boite('laque', -4.9, 0.88, p - 0.7, 0.55, 0.24, 0.3, { teinte: '#c8281e', solide: false, arrondi: 0.02 });
  r.boite('metal', -4.9, 1.12, p - 0.7, 0.3, 0.03, 0.04, { teinte: '#d5dadd', solide: false });
  r.boite('metalSombre', -3.8, 0.88, p - 0.8, 0.14, 0.16, 0.24, { teinte: '#4c6a86', solide: false, arrondi: 0.01 });
  rayonnage(r, 4.7, p - 0.62, { l: 1.9, graine: 41 });
  palettesBois(r, -4.7, 1.5, 6, 0.04);
  futs(r, -5.4, 2.55);
  extincteur(r, l / 2 - 0.42, 2.45, 1);
  sortie(r, 0, h.porte.h + 0.62, 0.3);
}

/* Moyen hangar : bardage blanc, portiques et mur d'écrans */

function pro(c, id, h) {
  const r = repere(c, h);
  const { l, p } = h;
  const H = h.h;
  const trou = { de: -h.porte.l / 2, a: h.porte.l / 2, bas: 0, haut: h.porte.h };
  const bleu = '#2b6ea8';

  r.dans('est', 1.2);
  const blanc = { teinte: '#eceeee' };
  const baies = [{ de: -l / 2 + 0.9, a: -trou.a - 1.2, bas: 3.2, haut: 4.1 }, trou, { de: trou.a + 1.2, a: l / 2 - 0.9, bas: 3.2, haut: 4.1 }];
  r.largeur('bardage', 0.09, 0.16, 0, H, l, baies, blanc);
  for (const b of [baies[0], baies[2]]) {
    r.boite('vitre', (b.de + b.a) / 2, b.bas, 0.09, b.a - b.de, b.haut - b.bas, 0.03, { solide: false });
    for (let i = 0; i <= 4; i += 1) r.boite('metalSombre', b.de + ((b.a - b.de) * i) / 4, b.bas, 0.09, 0.05, b.haut - b.bas, 0.1, { teinte: NOIR, solide: false });
  }
  r.boite('bardage', 0, 0, p - 0.09, l, H, 0.16, blanc);
  for (const s of [-1, 1]) r.boite('bardage', s * (l / 2 - 0.09), 0, p / 2, 0.16, H, p, blanc);
  for (const [v, d] of [[-0.005, -1], [p + 0.005, 1]]) {
    if (d < 0) r.largeur('peint', v, 0.03, 4.55, 4.95, l + 0.02, [], { teinte: bleu, solide: false });
    else r.boite('peint', 0, 4.55, v, l + 0.02, 0.4, 0.03, { teinte: bleu, solide: false });
  }
  for (const s of [-1, 1]) r.boite('peint', s * (l / 2 + 0.005), 4.55, p / 2, 0.03, 0.4, p, { teinte: bleu, solide: false });
  // Toit plat, acrotère, verrières et machines
  const verrieres = [[-5.6, -4.2], [4.2, 5.6]];
  const bandes = [[-l / 2, -5.6], [-4.2, 4.2], [5.6, l / 2]];
  for (const [a, b] of bandes) r.boite('beton', (a + b) / 2, H, p / 2, b - a, 0.2, p, { teinte: '#b9bcbd', solide: false });
  for (const [a, b] of verrieres) {
    for (const [v0, v1] of [[0, 1.4], [p - 1.4, p]]) r.boite('beton', (a + b) / 2, H, (v0 + v1) / 2, b - a, 0.2, v1 - v0, { teinte: '#b9bcbd', solide: false });
    r.boite('vitre', (a + b) / 2, H + 0.12, p / 2, b - a, 0.03, p - 2.8, { solide: false });
    for (let v = 1.4; v <= p - 1.4; v += 1.65) r.boite('metalSombre', (a + b) / 2, H + 0.08, v, b - a, 0.09, 0.06, { teinte: '#dfe3e5', solide: false });
  }
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l / 2 - 0.1), H, p / 2, 0.22, 0.6, p + 0.04, { teinte: '#dfe2e3', solide: false });
    r.boite('peint', 0, H, s > 0 ? p - 0.1 : 0.1, l, 0.6, 0.22, { teinte: '#dfe2e3', solide: false });
  }
  for (const [u, v] of [[-1.8, 5], [1.8, 5], [0, 11]]) {
    r.boite('metalSombre', u, H + 0.2, v, 1.7, 1.0, 1.3, { teinte: '#c3c8cb', solide: false, arrondi: 0.03 });
    r.cylindre('mat', u, H + 1.2, v, 0.5, 0.04, { teinte: '#2a2d31', solide: false, segments: 26 });
  }
  cadrePorte(r, h, bleu);
  r.boite('peint', -l / 2 + 1.5, 0, -0.01, 1.0, 2.15, 0.06, { teinte: '#33424f', solide: false, arrondi: 0.01 });
  for (const u of [-l / 2 + 1.5, l / 2 - 1.5]) {
    r.boite('metalSombre', u, 2.65, -0.12, 0.34, 0.12, 0.3, { teinte: NOIR, solide: false, arrondi: 0.03 });
    r.boite('enseigne', u, 2.63, -0.12, 0.26, 0.02, 0.22, { teinte: '#ffe6c0', solide: false });
  }

  r.dans(id, 0.55);
  r.boite('betonPoli', 0, -0.2, p / 2, l - 0.1, 0.2, p - 0.02, { teinte: '#b7c3cc' });
  const mur = { teinte: '#eef0ef', solide: false };
  r.largeur('peint', 0.21, 0.06, 0, H, l - 0.3, baies, mur);
  r.boite('peint', 0, 0, p - 0.21, l - 0.3, H, 0.06, mur);
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l / 2 - 0.21), 0, p / 2, 0.06, H, p - 0.36, mur);
    r.boite('peint', s * (l / 2 - 0.245), 1.2, p / 2, 0.012, 0.34, p - 0.42, { teinte: bleu, solide: false });
    r.boite('peint', s * (l / 2 - 0.25), 0, p / 2, 0.03, 0.14, p - 0.42, { teinte: '#5c6872', solide: false });
  }
  r.boite('peint', 0, 1.2, p - 0.245, l - 0.42, 0.34, 0.012, { teinte: bleu, solide: false });
  for (const [a, b] of bandes) r.boite('peint', (Math.max(a, -l / 2 + 0.2) + Math.min(b, l / 2 - 0.2)) / 2, H - 0.05, p / 2, Math.min(b, l / 2 - 0.2) - Math.max(a, -l / 2 + 0.2), 0.05, p - 0.4, { teinte: '#e3e6e6', solide: false });
  // Portiques blancs
  for (const v of [3.2, 5.9, 8.5, 11.1, 13.9]) {
    for (const s of [-1, 1]) {
      poteau(r, s * (l / 2 - 0.4), v, H - 0.1, '#f4f5f5', 0.26);
      r.boite('metalSombre', s * (l / 2 - 1.0), H - 0.72, v, 1.3, 0.05, 0.24, { teinte: '#f4f5f5', rz: -s * 0.5, solide: false });
    }
    r.boite('metalSombre', 0, H - 0.42, v, l - 0.6, 0.34, 0.014, { teinte: '#f4f5f5', solide: false });
    for (const y of [H - 0.43, H - 0.09]) r.boite('metalSombre', 0, y, v, l - 0.6, 0.016, 0.22, { teinte: '#f4f5f5', solide: false });
  }
  for (const u of [-6.6, -2.9, 2.9, 6.6]) for (const v of [2.4, 7.2, 12.0]) neon(r, u, H - 0.75, v, 3.0, H - 0.1, { teinte: '#f3f7ff', force: 5 });
  marquages(r, h);
  for (const u of [-4.7, 4.7]) for (const s of [-1, 1]) r.boite('mat', u + s * 1.7, 0, p / 2 - 0.4, 0.08, 0.002, p - 5.2, { teinte: '#f4f5f3', solide: false });
  for (const s of [-1, 1]) cheminV(r, s * (h.places[4][0] + 0.12), 3.5, p - 0.5, CHEMIN);
  cheminV(r, 0, 6.2, p - 0.5, CHEMIN);
  for (const u of [-h.places[4][0] - 0.12, 0, h.places[4][0] + 0.12]) for (const v of [4.6, 7.2, 9.8, 12.4]) for (const d of [-0.18, 0.18]) if (u !== 0 || v > 6) r.cylindre('metalSombre', u + d, CHEMIN + 0.07, v, 0.006, H - CHEMIN - 0.1, { teinte: '#aeb5ba', solide: false, segments: 5 });
  cheminU(r, -h.places[4][0] - 0.1, h.places[4][0] + 0.1, p - 0.62, CHEMIN);
  // Mur d'écrans et pupitre
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const u = -5.9 + i * 1.22;
      const y = 1.35 + j * 0.72;
      r.boite('plastique', u, y, p - 0.3, 1.2, 0.7, 0.05, { teinte: '#111316', solide: false });
      r.forme('neon', etiquettes().plan(`ecran${(i + j * 3) % 4}`, { l: 1.15 }), u, y + 0.35, p - 0.329, { uvMonde: false });
    }
  }
  r.boite('peint', -4.7, 0.72, p - 1.1, 3.2, 0.05, 0.75, { teinte: '#e9edef', arrondi: 0.01 });
  for (const a of [-1.5, 1.5]) r.boite('metalSombre', -4.7 + a, 0, p - 1.1, 0.06, 0.72, 0.65, { teinte: '#33424f', solide: false });
  r.mur(-4.7, 0, p - 1.1, 3.2, 0.78, 0.75);
  for (const a of [-0.9, 0.15]) {
    r.boite('plastique', -4.7 + a, 1.02, p - 1.0, 0.62, 0.37, 0.03, { teinte: '#111316', solide: false });
    r.forme('neon', etiquettes().plan(a < 0 ? 'ecran1' : 'ecran3', { l: 0.59 }), -4.7 + a, 1.205, p - 1.018, { uvMonde: false });
    r.boite('metalSombre', -4.7 + a, 0.77, p - 0.98, 0.05, 0.27, 0.04, { teinte: '#33424f', solide: false });
    r.boite('plastique', -4.7 + a, 0.772, p - 1.28, 0.44, 0.018, 0.14, { teinte: '#1c1f23', solide: false });
  }
  rayonnage(r, 6.6, p - 0.62, { l: 2.4, graine: 77, teinte: '#2b6ea8' });
  palettesBois(r, -6.9, 1.3, 4);
  palettesBois(r, -5.5, 1.35, 7, 0.03);
  extincteur(r, l / 2 - 0.42, 2.7, 1);
  extincteur(r, -l / 2 + 0.42, 2.7, -1);
  sortie(r, 0, h.porte.h + 0.62, 0.3);
}

/* Data center : panneaux sombres, faux plancher blanc et lignes de lumière */

function data(c, id, h) {
  const r = repere(c, h);
  const { l, p } = h;
  const H = h.h;
  const trou = { de: -h.porte.l / 2, a: h.porte.l / 2, bas: 0, haut: h.porte.h };
  const cyan = '#5fe0ff';

  r.dans('est', 1.2);
  const sombre = { teinte: '#3a424a' };
  r.largeur('peint', 0.09, 0.16, 0, H + 0.7, l, [trou], sombre);
  r.boite('peint', 0, 0, p - 0.09, l, H + 0.7, 0.16, sombre);
  for (const s of [-1, 1]) r.boite('peint', s * (l / 2 - 0.09), 0, p / 2, 0.16, H + 0.7, p, sombre);
  // Panneaux en relief et lignes lumineuses en façade
  const pas = (l - 1.54) / 12;
  for (let i = 0; i < 13; i += 1) {
    const u = -l / 2 + 0.77 + i * pas;
    if (Math.abs(u) < trou.a + 0.5) {
      r.boite('peint', u, trou.haut + 0.5, -0.02, 1.42, H - trou.haut + 0.05, 0.06, { teinte: i % 2 ? '#454f59' : '#4d5863', solide: false });
      continue;
    }
    r.boite('peint', u, 0.35, -0.02, 1.42, H + 0.2, 0.06, { teinte: i % 2 ? '#454f59' : '#4d5863', solide: false });
    // Une ligne entre deux panneaux, avec sa lueur sur le mur
    const ligne = u + (u < 0 ? -pas : pas) / 2;
    if (i === 0 || i === 12) continue;
    r.boite('ligne', ligne, 0.35, -0.045, 0.05, H + 0.2, 0.03, { teinte: cyan, solide: false });
    r.forme('aura', new PlaneGeometry(1.5, H + 0.2), ligne, 0.35 + (H + 0.2) / 2, -0.0515, { uvMonde: false, teinte: cyan, force: 0.42 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i += 1) r.boite('peint', s * (l / 2 + 0.005), 0.35, 1.5 + i * 2.5, 0.05, H + 0.2, 2.3, { teinte: i % 2 ? '#454f59' : '#4d5863', solide: false });
  r.boite('beton', 0, H, p / 2, l, 0.2, p, { teinte: '#8f959a', solide: false });
  for (let i = 0; i < 6; i += 1) {
    const u = -6 + (i % 3) * 6;
    const v = 6 + Math.floor(i / 3) * 9;
    r.boite('metalSombre', u, H + 0.2, v, 3.6, 1.5, 2.2, { teinte: '#aeb5bb', solide: false, arrondi: 0.04 });
    for (const a of [-0.9, 0.9]) r.cylindre('mat', u + a, H + 1.7, v, 0.68, 0.06, { teinte: '#23272b', solide: false, segments: 26 });
  }
  cadrePorte(r, h, '#1b1f23', 0.05);
  // Cadre de lumière autour de l'entrée
  const bord = h.porte.l / 2 + 0.185;
  r.boite('enseigne', 0, h.porte.h + 0.16, -0.085, bord * 2 + 0.05, 0.05, 0.05, { teinte: cyan, solide: false });
  for (const s of [-1, 1]) r.boite('ligne', s * bord, 0, -0.085, 0.05, h.porte.h + 0.16, 0.05, { teinte: cyan, solide: false });

  r.dans(id, 0.62);
  // Faux plancher : dalles blanches de 60 cm
  r.boite('laque', 0, -0.2, p / 2, l - 0.1, 0.2, p - 0.02, { teinte: '#c3cad0' });
  for (let u = -9.6; u < 9.7; u += 0.6) r.boite('mat', u, 0, p / 2, 0.008, 0.0012, p - 0.3, { teinte: '#7d868d', solide: false });
  for (let v = 0.6; v < p; v += 0.6) r.boite('mat', 0, 0, v, l - 0.3, 0.0012, 0.008, { teinte: '#7d868d', solide: false });
  const mur = { teinte: '#27303a', solide: false };
  r.largeur('peint', 0.21, 0.06, 0, H, l - 0.3, [trou], mur);
  r.boite('peint', 0, 0, p - 0.21, l - 0.3, H, 0.06, mur);
  for (const s of [-1, 1]) {
    r.boite('peint', s * (l / 2 - 0.21), 0, p / 2, 0.06, H, p - 0.36, mur);
    for (let i = 0; i < 8; i += 1) {
      const v = 4.0 + i * 2.55;
      r.boite('peint', s * (l / 2 - 0.25), 0.25, v - 1.27, 0.04, H - 0.5, 2.36, { teinte: i % 2 ? '#313c47' : '#36424e', solide: false });
      r.boite('lumineux', s * (l / 2 - 0.262), 0.25, v, 0.03, H - 0.5, 0.045, { teinte: cyan, force: 1.6, solide: false });
    }
    r.boite('lumineux', s * (l / 2 - 0.27), 0.05, p / 2, 0.03, 0.03, p - 0.5, { teinte: cyan, force: 1.5, solide: false });
  }
  r.boite('mat', 0, H - 0.05, p / 2, l - 0.4, 0.05, p - 0.4, { teinte: '#15181c', solide: false });
  // Grille de plafond et panneaux lumineux au-dessus des allées
  for (let v = 1.5; v < p; v += 2.5) r.boite('metalSombre', 0, H - 0.28, v, l - 0.5, 0.12, 0.06, { teinte: '#2b3137', solide: false });
  for (const u of [-7.5, -4.8, -2.1, 2.1, 4.8, 7.5]) r.boite('metalSombre', u, H - 0.36, p / 2, 0.06, 0.12, p - 0.5, { teinte: '#2b3137', solide: false });
  for (const u of [-4.8, 4.8]) for (let i = 0; i < 6; i += 1) {
    r.boite('peint', u, H - 0.46, 2.6 + i * 3.6, 1.3, 0.06, 2.4, { teinte: '#e6eaec', solide: false });
    r.boite('lumineux', u, H - 0.472, 2.6 + i * 3.6, 1.16, 0.014, 2.26, { teinte: '#eef6ff', force: 4.2, solide: false });
  }
  marquages(r, h, '#37c7ec');
  for (const s of [-1, 1]) cheminV(r, s * (h.places[5][0] + 0.12), 4.2, p - 0.5, CHEMIN, '#f0c23a');
  cheminV(r, 0, 6.2, p - 0.5, CHEMIN, '#f0c23a');
  for (const u of [-h.places[5][0] - 0.12, 0, h.places[5][0] + 0.12]) for (let v = 5; v < 20; v += 2.8) for (const d of [-0.18, 0.18]) if (u !== 0 || v > 7) r.cylindre('metalSombre', u + d, CHEMIN + 0.07, v, 0.006, H - CHEMIN - 0.4, { teinte: '#5a6268', solide: false, segments: 5 });
  cheminU(r, -h.places[5][0] - 0.1, h.places[5][0] + 0.1, p - 0.62, CHEMIN, '#f0c23a');
  // Armoires de climatisation et grand nom lumineux au fond
  for (const u of [-8.3, -6.6, 7.0, 8.6]) {
    r.boite('peint', u, 0, p - 0.75, 1.5, 2.1, 0.9, { teinte: '#d9dee1', arrondi: 0.02 });
    r.boite('mat', u, 1.25, p - 1.205, 1.2, 0.7, 0.012, { teinte: '#1c2126', solide: false });
    for (let i = 0; i < 9; i += 1) r.boite('metalSombre', u, 1.28 + i * 0.073, p - 1.214, 1.18, 0.03, 0.012, { teinte: '#5c666e', solide: false });
    r.boite('lumineux', u + 0.5, 1.04, p - 1.204, 0.22, 0.09, 0.012, { teinte: '#5dffb0', solide: false });
  }
  r.forme('neon', etiquettes().plan('IA FACTORY', { l: 6.2 }), -4.9, 4.1, p - 0.26, { uvMonde: false, teinte: '#dff8ff' });
  for (let i = 0; i < 4; i += 1) {
    const u = 2.6 + i * 1.72;
    r.boite('plastique', u, 3.45, p - 0.3, 1.68, 1.02, 0.05, { teinte: '#0d1013', solide: false });
    r.forme('neon', etiquettes().plan(`ecran${i}`, { l: 1.6 }), u, 3.96, p - 0.329, { uvMonde: false });
  }
  extincteur(r, l / 2 - 0.42, 2.9, 1);
  extincteur(r, -l / 2 + 0.42, 2.9, -1);
  sortie(r, 0, h.porte.h + 0.62, 0.3);
}

const STYLES = { brut, pro, data };

export function construireHangars(c) {
  for (const [id, h] of Object.entries(HANGARS)) STYLES[h.style](c, id, h);
}
