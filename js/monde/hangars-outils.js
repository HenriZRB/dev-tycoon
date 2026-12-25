import { etiquettes } from './objets.js';
import { TOUR } from './hangar.js';

/** De quoi équiper un hangar : poteaux, lampes, chemins de câbles, marquages, rayonnages. Tout se pose dans son repère à lui. */

/** Constructeur dans le repère d'un hangar : u à droite en entrant, y en haut, v vers le fond. */
export function repere(c, h) {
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

export const NOIR = '#1d2024';
export const JAUNE = '#f0b429';

/** Profilé en I debout. */
export function poteau(r, u, v, h, teinte, t = 0.22) {
  r.boite('metalSombre', u, 0, v, 0.014, h, t * 0.94, { teinte, solide: false });
  for (const s of [-1, 1]) r.boite('metalSombre', u, 0, v + (s * t) / 2, t, h, 0.016, { teinte, solide: false });
  r.boite('metalSombre', u, 0, v, t + 0.12, 0.02, t + 0.12, { teinte: '#8d949b', solide: false });
  for (const a of [-1, 1]) for (const b of [-1, 1]) r.cylindre('metal', u + a * (t / 2 + 0.03), 0.018, v + b * (t / 2 + 0.03), 0.014, 0.03, { teinte: '#aeb4b9', solide: false, segments: 6 });
}

/** Réglette lumineuse suspendue. */
export function neon(r, u, y, v, long, plafond, { teinte = '#fff3dc', force = 5, enV = true, corps = '#e8eaea' } = {}) {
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
export function cheminV(r, u, v0, v1, y, teinte = '#aab1b7', cables = true) {
  const l = 0.42;
  const cv = (v0 + v1) / 2;
  for (const s of [-1, 1]) r.boite('metal', u + (s * l) / 2, y, cv, 0.014, 0.075, v1 - v0, { teinte, solide: false });
  for (let v = v0 + 0.15; v < v1; v += 0.3) r.boite('metal', u, y + 0.006, v, l, 0.012, 0.03, { teinte, solide: false });
  if (cables) {
    for (let i = 0; i < 4; i += 1) r.boite('mat', u - 0.15 + i * 0.05, y + 0.018, cv, 0.034, 0.03, v1 - v0, { teinte: '#17191c', solide: false });
    for (let i = 0; i < 3; i += 1) r.boite('mat', u + 0.08 + i * 0.034, y + 0.018, cv, 0.02, 0.018, v1 - v0, { teinte: '#2f7de0', solide: false });
  }
}

export function cheminU(r, u0, u1, v, y, teinte = '#aab1b7') {
  const cu = (u0 + u1) / 2;
  for (const s of [-1, 1]) r.boite('metal', cu, y, v + s * 0.21, u1 - u0, 0.075, 0.014, { teinte, solide: false });
  for (let u = u0 + 0.15; u < u1; u += 0.3) r.boite('metal', u, y + 0.006, v, 0.03, 0.012, 0.42, { teinte, solide: false });
  for (let i = 0; i < 4; i += 1) r.boite('mat', cu, y + 0.018, v - 0.14 + i * 0.06, u1 - u0, 0.03, 0.036, { teinte: i === 3 ? '#2f7de0' : '#17191c', solide: false });
}

/** Marquages au sol : place de chaque tour, allée et zone de livraison. */
export function marquages(r, h, teinte = JAUNE) {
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
export function cadrePorte(r, h, teinte, avance = 0) {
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

export function extincteur(r, u, v, cote) {
  r.cylindre('laque', u, 0.72, v, 0.07, 0.42, { teinte: '#c8281e', solide: false, segments: 18 });
  r.cylindre('metalSombre', u, 1.14, v, 0.022, 0.07, { teinte: NOIR, solide: false, segments: 10 });
  r.boite('mat', u + cote * 0.02, 1.2, v, 0.12, 0.025, 0.03, { teinte: NOIR, solide: false });
  r.boite('mat', u - cote * 0.09, 1.55, v, 0.008, 0.22, 0.22, { teinte: '#c8281e', solide: false });
}

/** Étagère de stockage remplie de cartons. */
export function rayonnage(r, u, v, { l = 2.2, h = 2.2, p = 0.55, etages = 4, graine = 5, teinte = '#e2703a' } = {}) {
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

export function palettesBois(r, u, v, n, ry = 0) {
  for (let k = 0; k < n; k += 1) {
    const y = k * 0.145;
    for (let i = 0; i < 7; i += 1) r.boite('bois', u, y + 0.122, v - 0.36 + i * 0.12, 1.1, 0.02, 0.09, { teinte: '#c89a62', solide: false, ry });
    for (const s of [-1, 0, 1]) r.boite('bois', u + s * 0.48, y + 0.02, v, 0.09, 0.1, 0.8, { teinte: '#b98a54', solide: false, ry });
    r.boite('bois', u, y, v, 1.1, 0.02, 0.09, { teinte: '#b98a54', solide: false, ry });
  }
  r.mur(u, 0, v, 1.15, n * 0.145, 0.85);
}

export function futs(r, u, v, teinte = '#2f6d8f') {
  for (const [a, b] of [[0, 0], [0.62, 0.08], [0.28, 0.56]]) {
    r.cylindre('laque', u + a, 0, v + b, 0.285, 0.86, { teinte, segments: 26 });
    for (const y of [0.27, 0.56]) r.cylindre('laque', u + a, y, v + b, 0.297, 0.025, { teinte, solide: false, segments: 26 });
    r.cylindre('metalSombre', u + a, 0.86, v + b, 0.27, 0.008, { teinte: '#48545d', solide: false, segments: 26 });
  }
}

export function sortie(r, u, y, v) {
  r.boite('lumineux', u, y, v, 0.5, 0.2, 0.04, { teinte: '#37e08a', force: 1.3, solide: false });
  r.boite('mat', u, y + 0.03, v - 0.022, 0.34, 0.035, 0.004, { teinte: '#ffffff', solide: false });
  r.boite('mat', u, y + 0.135, v - 0.022, 0.34, 0.035, 0.004, { teinte: '#ffffff', solide: false });
}
