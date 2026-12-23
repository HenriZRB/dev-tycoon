import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RepeatWrapping, Vector3 } from '../../lib/three.js';
import { avecFinesse, boule, empiler, entre, lisse, membre, mixer, surface } from '../surfaces.js';

/**
 * Pains et pâtisseries, à la vraie taille, posés à plat : y = 0 dessous, le côté qu'on mord vers -x.
 * Une seule matière, cuite et brillante par endroits ; la couleur est dans les sommets.
 */

const CROUTE = { clair: '#eec27e', dore: '#c8803a', brun: '#8f4d20', mie: '#fbe9c4', farine: '#fbf3e2' };
const c1 = new Color();
const c2 = new Color();
const melange = (a, b, t) => c1.set(a).lerp(c2.set(b), Math.min(1, Math.max(0, t)));

/** Petit bruit doux et toujours pareil. */
const bruit = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 1.7 + y * 2.3 + Math.sin(z * 1.9)) + 0.25 * Math.sin(y * 3.1 - x * 1.3 + z * 2.7 + Math.sin(x * 2.1));

/** Assemble plusieurs formes ; peindre(point, normale, uv) rend la couleur d'un sommet. */
class Fournee {
  constructor() {
    Object.assign(this, { positions: [], normales: [], couleurs: [], uv: [], indices: [] });
  }

  ajouter(g, peindre) {
    const base = this.positions.length / 3;
    const { position, normal, uv } = g.attributes;
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i);
      const c = typeof peindre === 'function' ? peindre(p, n, uv?.getX(i) ?? 0, uv?.getY(i) ?? 0) : c1.set(peindre);
      this.positions.push(p.x, p.y, p.z);
      this.normales.push(n.x, n.y, n.z);
      this.couleurs.push(c.r, c.g, c.b);
      // La texture de croûte se pose à plat sur l'objet, à l'échelle du monde.
      this.uv.push((p.x + p.y * 0.7) * 14, (p.z + p.y * 0.7) * 14);
    }
    for (const i of g.index.array) this.indices.push(base + i);
    return this;
  }

  finir() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normales, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.couleurs, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    return g;
  }
}

const TAU = Math.PI * 2;

/** Pain allongé, avec ses coups de lame en biais. */
function painLong({ long, rayon, coups, plat = 0.86, pointe = 0.2, cotes = 20, rangs = 54, farine = 0.3 }) {
  const f = new Fournee();
  const profil = (t) => rayon * Math.min(1, Math.sin(Math.min(1, Math.max(0.0, t / pointe)) * Math.PI / 2) ** 0.62, Math.sin(Math.min(1, Math.max(0.0, (1 - t) / pointe)) * Math.PI / 2) ** 0.62);
  /** Profondeur de l'entaille à cet endroit : 1 au fond du coup de lame. */
  const entaille = (t, a) => {
    if (Math.cos(a) < 0.1) return 0;
    let e = 0;
    for (let i = 0; i < coups; i += 1) {
      const centre = pointe * 0.75 + ((i + 0.5) / coups) * (1 - pointe * 1.5);
      const x = (t - centre) * long;
      const z = Math.sin(a) * rayon;
      // Le long de la lame, puis en travers
      const [u, v] = [x * 0.94 + z * 0.34, -x * 0.34 + z * 0.94];
      const bord = 1 - entre(Math.abs(u), (long / coups) * 0.42, (long / coups) * 0.66);
      e = Math.max(e, bord * Math.exp(-((v / (rayon * 0.3)) ** 2)));
    }
    return e;
  };
  const forme = surface((u, v, s) => {
    const a = u * TAU;
    const e = entaille(v, a);
    const r = profil(v) * (1 - 0.1 * e + 0.09 * Math.exp(-(((e - 0.42) / 0.16) ** 2)) + 0.02 * (bruit(v * long * 60, a * 3, 1) - 0.5));
    s.set((v - 0.5) * long, Math.max(0, rayon * plat + Math.cos(a) * r * plat - rayon * 0.1), Math.sin(a) * r);
    return s;
  }, cotes, rangs);
  f.ajouter(forme, (p, n, u, v) => {
    const a = u * TAU;
    const e = entaille(v, a);
    const cuit = 0.42 + 0.4 * n.y + 0.36 * (bruit(p.x * 70, p.y * 90, p.z * 90) - 0.5) + 0.3 * (1 - entre(Math.min(v, 1 - v), 0, 0.12));
    const c = melange(CROUTE.dore, CROUTE.brun, cuit * 0.72);
    if (n.y < -0.2) c.lerp(c2.set('#a2612c'), 0.6);
    c.lerp(c2.set(CROUTE.clair), entre(e, 0.4, 0.85) * 0.9);
    c.lerp(c2.set(CROUTE.farine), farine * entre(bruit(p.x * 46, p.z * 60, 3), 0.5, 0.86) * Math.max(0, n.y) * (1 - e));
    return c;
  });
  return f.finir();
}

/** Croissant : un rouleau de pâte en arc, dont on voit les tours. */
function croissant() {
  const f = new Fournee();
  const R = 0.052;
  const arc = 3.55;
  const tours = 7;
  const forme = surface((u, v, s) => {
    const t = (v - 0.5) * 2;
    const angle = (t * arc) / 2;
    const base = 0.0045 + 0.0245 * (1 - Math.abs(t) ** 1.9) ** 0.8;
    // Chaque tour de pâte fait un bourrelet qui retombe sur le suivant.
    const vague = ((Math.abs(t) * tours) / 2 + 0.25 + 0.05 * Math.cos(u * TAU)) % 1;
    const r = base * (0.9 + 0.17 * lisse(1 - vague));
    const a = u * TAU;
    const [cx, cz] = [-Math.cos(angle) * R, Math.sin(angle) * R];
    const dehors = Math.sin(a) * r;
    s.set(cx - Math.cos(angle) * dehors, Math.max(0.0004, base * 0.86 + Math.cos(a) * r * 0.92), cz + Math.sin(angle) * dehors);
    s.x += R * 0.62;
    return s;
  }, 18, 66);
  f.ajouter(forme, (p, n, u, v) => {
    const t = Math.abs(v - 0.5) * 2;
    const vague = ((t * tours) / 2 + 0.25 + 0.05 * Math.cos(u * TAU)) % 1;
    const c = melange('#efb457', '#a75a1f', 0.12 + 0.62 * lisse(vague) + 0.26 * (bruit(p.x * 160, p.y * 120, p.z * 160) - 0.5) + 0.24 * t);
    if (n.y < 0) c.lerp(c2.set('#9a5a28'), 0.5);
    return c;
  });
  return f.finir();
}

function painChocolat() {
  const f = new Fournee();
  const [L, P, H] = [0.112, 0.074, 0.044];
  const forme = surface((u, v, s) => {
    const a = u * TAU;
    const bout = Math.sin(Math.min(1, Math.min(v, 1 - v) / 0.07) * Math.PI / 2) ** 0.5;
    const pli = 1 + 0.035 * Math.sin(a * 2 + 0.6) + 0.018 * Math.sin((v - 0.5) * 26 + a);
    const z = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.74 * (P / 2) * bout * pli;
    const y = H / 2 + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * (H / 2) * bout * pli;
    return s.set((v - 0.5) * L, Math.max(0, y - 0.002), z);
  }, 24, 30);
  f.ajouter(forme, (p, n, u, v) => {
    const rayures = 0.5 + 0.5 * Math.sin(p.x * 420 + Math.sin(p.z * 90) * 1.4);
    const c = melange('#eeb65f', '#a65b22', 0.2 + 0.42 * Math.max(0, n.y) * rayures + 0.3 * bruit(p.x * 90, p.y * 100, p.z * 90));
    const bout = 1 - entre(Math.min(v, 1 - v), 0.0, 0.05);
    return c.lerp(c2.set('#f3cf92'), bout * 0.7);
  });
  // Les deux barres de chocolat dépassent à chaque bout, au milieu des feuilles de pâte.
  for (const x of [-1, 1]) for (const z of [-0.013, 0.015]) f.ajouter(membre([x * (L / 2 - 0.012), 0.019, z], [x * (L / 2 + 0.0005), 0.019, z], [0.0062, 0.0058], { cotes: 9, rangs: 2 }), '#3a1d12');
  return f.finir();
}

/** Miche de campagne : ronde, farinée, quadrillée à la lame. */
function campagne() {
  const f = new Fournee();
  const R = 0.125;
  const coupe = (x, z) => {
    let e = 0;
    for (const [a, b] of [[x, z], [z, x]]) for (const d of [-0.036, 0.036]) e = Math.max(e, Math.exp(-(((a - d) / 0.0052) ** 2)) * (1 - entre(Math.abs(b), 0.062, 0.088)));
    return e;
  };
  const levre = (x, z) => Math.exp(-(((coupe(x, z) - 0.4) / 0.2) ** 2)) * (Math.hypot(x, z) < 0.1 ? 1 : 0);
  const forme = surface((u, v, s) => {
    const a = u * TAU;
    const b = (v - 0.36) * Math.PI * 0.78125;
    const r = Math.max(0, Math.cos(b * (b > 0 ? 1 : 1.16))) ** 0.62 * R * (1 + 0.014 * Math.sin(a * 5 + 1));
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    const haut = b > 0 ? Math.sin(b) ** 0.92 * 0.078 : Math.sin(b) * 0.032;
    return s.set(x, Math.max(0, 0.03 + haut - 0.0075 * coupe(x, z) + 0.004 * levre(x, z)), z);
  }, 60, 34);
  f.ajouter(forme, (p, n) => {
    const e = coupe(p.x, p.z) * (n.y > 0 ? 1 : 0);
    const c = melange('#b9712f', '#6f3a18', 0.25 + 0.7 * bruit(p.x * 40, p.y * 40, p.z * 40) - 0.2 * n.y);
    c.lerp(c2.set(CROUTE.farine), Math.max(0, n.y) ** 0.8 * (0.42 + 0.4 * bruit(p.x * 70, 2, p.z * 70)) * (1 - e));
    return c.lerp(c2.set('#d99a52'), e * 0.85);
  });
  return f.finir();
}

function eclair() {
  const f = new Fournee();
  const [L, R] = [0.138, 0.0205];
  const corps = (k, bas, haut) => surface((u, v, s) => {
    const bout = Math.sin(Math.min(1, Math.min(v, 1 - v) / 0.13) * Math.PI / 2) ** 0.6;
    const a = mixer(bas, haut, u);
    const r = R * bout * k * (1 + 0.012 * Math.sin(v * 60) * (k === 1 ? 1 : 0));
    return s.set((v - 0.5) * L * (k === 1 ? 1 : 0.95), Math.max(0, R * 0.86 + Math.cos(a) * r * 0.9), Math.sin(a) * r * 1.12);
  }, 22, 30, { ferme: k === 1 });
  f.ajouter(corps(1, 0, TAU), (p, n) => melange('#e9b469', '#b06a2c', 0.35 + 0.5 * bruit(p.x * 90, p.y * 120, p.z * 100) - 0.2 * n.y));
  // Nappage épais, au bord ondulé
  f.ajouter(surface((u, v, s) => {
    const bout = Math.sin(Math.min(1, Math.min(v, 1 - v) / 0.12) * Math.PI / 2) ** 0.55;
    const large = 1.06 + 0.1 * Math.sin(v * 24) * 0.5 + 0.05 * Math.sin(v * 51 + 1);
    const a = (u - 0.5) * 2 * large;
    const e = 1.075 + 0.05 * (1 - Math.abs(u - 0.5) * 2) ** 0.5;
    const ferme = Math.abs(u - 0.5) > 0.49 ? 0.97 : e;
    return s.set((v - 0.5) * L * 0.955, R * 0.86 + Math.cos(a) * R * bout * ferme * 0.9, Math.sin(a) * R * bout * ferme * 1.12);
  }, 16, 34, { ferme: false }), '#321a10');
  for (let i = 0; i < 9; i += 1) f.ajouter(boule(-0.05 + i * 0.0125, R * 1.93, Math.sin(i * 2.2) * 0.005, 0.0019, 0.0014, 0.0019, { cotes: 6, rangs: 4 }), i % 3 ? '#e8bf5a' : '#fbf6ea');
  return f.finir();
}

function tartelette() {
  const f = new Fournee();
  // Pâte cannelée
  const bord = surface((u, v, s) => {
    const a = u * TAU;
    const cannelure = 1 + 0.028 * Math.cos(a * 22) * entre(v, 0.05, 0.25) * (1 - entre(v, 0.62, 0.72));
    const [r, y] = v < 0.18 ? [mixer(0, 0.034, v / 0.18), 0] : v < 0.62 ? [mixer(0.034, 0.0425, entre(v, 0.18, 0.62)), mixer(0, 0.021, entre(v, 0.18, 0.62))] : [mixer(0.0425, 0.0375, entre(v, 0.62, 0.72)), mixer(0.021, 0.0205, entre(v, 0.62, 0.72)) - 0.006 * entre(v, 0.72, 1)];
    const k = v > 0.72 ? mixer(0.0375, 0.0372, entre(v, 0.72, 1)) : r;
    return s.set(Math.sin(a) * k * cannelure, y, Math.cos(a) * k * cannelure);
  }, 66, 22);
  f.ajouter(bord, (p, n) => melange('#e6ae62', '#b9742f', 0.3 + 0.5 * bruit(p.x * 120, p.y * 160, p.z * 120) + 0.2 * n.y));
  f.ajouter(empiler([[0.012, 0.037, 0.037], [0.0185, 0.0368, 0.0368], [0.0205, 0.028, 0.028]], { cotes: 24, rangs: 4, n: 2, bas: false }), '#fff1cf');
  // Fraises couchées, pointe en l'air, puis un brillant de gelée et de la menthe
  const fraise = (x, z, inclin, cap, k) => {
    const forme = surface((u, v, s) => {
      const a = u * TAU;
      const r = 0.0112 * k * Math.sin(Math.min(1, v * 1.18) * Math.PI * 0.5) ** 0.75 * Math.cos(Math.max(0, v - 0.06) ** 1.5 * Math.PI * 0.5) ** 0.72;
      const y = v * 0.0225 * k;
      const [px, py, pz] = [Math.sin(a) * r, y, Math.cos(a) * r];
      const [c, d] = [Math.cos(inclin), Math.sin(inclin)];
      const [qx, qy] = [px * c + py * d, py * c - px * d];
      return s.set(x + qx * Math.cos(cap) + pz * Math.sin(cap), 0.0195 + qy, z - qx * Math.sin(cap) + pz * Math.cos(cap));
    }, 14, 11);
    f.ajouter(forme, (p, n, u, v) => {
      const grain = Math.sin(u * TAU * 7 + Math.floor(v * 9) * 1.6) > 0.86 && Math.sin(v * 9 * TAU) > 0.3;
      return grain ? c1.set('#e8604a') : melange('#d41f26', '#9b0f1b', 0.2 + 0.5 * (1 - n.y));
    });
  };
  for (let i = 0; i < 6; i += 1) fraise(Math.sin((i / 6) * TAU) * 0.0235, Math.cos((i / 6) * TAU) * 0.0235, -0.34, -(i / 6) * TAU + Math.PI / 2, 1);
  fraise(0, 0, 0, 0, 1.24);
  for (const [a, k] of [[0.7, 1], [2.4, 0.8]]) {
    f.ajouter(surface((u, v, s) => {
      const l = Math.sin(v * Math.PI) * 0.0052 * k * (1 + 0.1 * Math.sin(v * 40));
      const t = (u - 0.5) * 2;
      const d = 0.006 + v * 0.019 * k;
      return s.set(Math.sin(a) * d + Math.cos(a) * t * l, 0.0425 + 0.004 * Math.sin(v * 3) + Math.abs(t) * 0.0015, Math.cos(a) * d - Math.sin(a) * t * l);
    }, 4, 8, { ferme: false, envers: true }), (p) => melange('#5da044', '#2f6b2f', bruit(p.x * 300, 1, p.z * 300)));
  }
  return f.finir();
}

function macaron(teinte, creme) {
  const f = new Fournee();
  const coque = (sens) => surface((u, v, s) => {
    const a = u * TAU;
    // Une base plate, la collerette irrégulière, puis le dôme lisse
    const [r, y] = v < 0.3 ? [mixer(0, 0.0205, v / 0.3), 0] : v < 0.52 ? [0.0205 + 0.0016 * Math.sin(entre(v, 0.3, 0.52) * Math.PI) * (0.75 + 0.5 * bruit(a * 9, v * 30, 2)), mixer(0, 0.0036, entre(v, 0.3, 0.52))] : [0.0206 * Math.cos(entre(v, 0.52, 1) * Math.PI / 2) ** 0.55, 0.0036 + 0.0078 * Math.sin(entre(v, 0.52, 1) * Math.PI / 2)];
    return s.set(Math.sin(a) * r, 0.0152 + sens * (0.0032 + y), Math.cos(a) * r);
  }, 30, 24, { envers: sens < 0 });
  const peindre = (p, n, u, v) => c1.set(teinte).multiplyScalar(v > 0.28 && v < 0.54 ? 0.78 + 0.24 * bruit(p.x * 700, p.y * 900, p.z * 700) : 0.97 + 0.05 * n.y);
  f.ajouter(coque(1), peindre).ajouter(coque(-1), peindre);
  f.ajouter(empiler([[0.0118, 0.0195, 0.0195], [0.0152, 0.0208, 0.0208], [0.0186, 0.0195, 0.0195]], { cotes: 26, rangs: 4, n: 2 }), creme);
  return f.finir();
}

function cookie() {
  const f = new Fournee();
  const R = 0.052;
  const forme = surface((u, v, s) => {
    const a = u * TAU;
    const b = (v - 0.32) * Math.PI * 0.735;
    const r = R * Math.max(0, Math.cos(b * (b > 0 ? 1 : 1.56))) ** 0.45 * (1 + 0.024 * Math.sin(a * 5) + 0.014 * Math.sin(a * 11 + 2));
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    return s.set(x, Math.max(0, 0.0065 + Math.sin(b) * 0.0098 + 0.0022 * (bruit(x * 150, 2, z * 150) - 0.5)), z);
  }, 34, 16);
  f.ajouter(forme, (p) => melange('#d9994c', '#a5642a', 0.2 + 0.8 * bruit(p.x * 110, 3, p.z * 110) * 0.7 + 0.35 * entre(Math.hypot(p.x, p.z), 0.034, 0.052)));
  for (let i = 0; i < 13; i += 1) {
    const [a, d] = [i * 2.4, Math.sqrt((i + 0.4) / 13) * 0.041];
    const r = 0.0052 + 0.0018 * Math.sin(i * 3.7);
    f.ajouter(boule(Math.sin(a) * d, 0.0152 - 0.004 * (d / 0.041), Math.cos(a) * d, r, r * 0.62, r * (0.8 + 0.3 * Math.sin(i)), { cotes: 7, rangs: 5 }), i % 4 === 3 ? '#e9d9b8' : '#3a1f14');
  }
  return f.finir();
}

/** Forme et réglages de chaque gourmandise. mie : la couleur dedans. */
export const GOURMANDISES = {
  baguette: { faire: () => painLong({ long: 0.62, rayon: 0.034, coups: 5 }), mie: CROUTE.mie, dents: 0.031 },
  croissant: { faire: croissant, mie: '#fbe3ad', dents: 0.026 },
  painChocolat: { faire: painChocolat, mie: '#fbe3ad', dents: 0.028 },
  campagne: { faire: campagne, mie: '#f3e2bd', dents: 0.052 },
  eclair: { faire: eclair, mie: '#6a3b22', dents: 0.026 },
  tartelette: { faire: tartelette, mie: '#fbe6bd', dents: 0.028 },
  macaron: { faire: () => macaron('#e58aa8', '#fbe6ee'), mie: '#f7c9d8', dents: 0.019 },
  cookie: { faire: cookie, mie: '#e3b272', dents: 0.028 },
};
export const PARFUMS = { rose: ['#e58aa8', '#fbe6ee'], pistache: ['#a9c178', '#eef3d8'], citron: ['#f0cf5c', '#fff5cf'], cafe: ['#a97a52', '#efe0cc'], violette: ['#a78cc8', '#efe6f8'] };

const reserve = new Map();
/** Géométrie d'une gourmandise entière, partagée. finesse : 1 en main, moins pour garnir une vitrine. */
export function gourmandise(nom, finesse = 1) {
  const cle = finesse === 1 ? nom : `${nom}@${finesse}`;
  if (!reserve.has(cle)) {
    const [genre, parfum] = nom.split('-');
    reserve.set(cle, avecFinesse(finesse, () => (parfum ? macaron(...PARFUMS[parfum]) : GOURMANDISES[genre].faire())));
  }
  return reserve.get(cle);
}

/**
 * La même, entamée : « bouchees » coups de dents du côté -x. Chaque sommet pris dans une bouchée est repoussé
 * au fond du creux, et prend la couleur de la mie.
 */
export function entamee(nom, bouchees) {
  if (!bouchees) return gourmandise(nom);
  const cle = `${nom}/${bouchees}`;
  if (reserve.has(cle)) return reserve.get(cle);
  const g = gourmandise(nom).clone();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const { mie, dents } = GOURMANDISES[nom.split('-')[0]];
  const { position, normal, color } = g.attributes;
  const p = new Vector3();
  const centre = new Vector3();
  const dedans = new Color(mie);
  const long = max.x - min.x;
  for (let b = 0; b < bouchees; b += 1) {
    // Trois arcs de dents côte à côte par bouchée
    const x = min.x + long * [0.04, 0.27, 0.5, 0.74][b] * (long > 0.4 ? 0.55 : 1);
    for (const dz of [-1, 0, 1]) {
      const r = dents * (dz ? 0.82 : 1);
      const large = Math.min(max.z, dents * 1.1);
      centre.set(x - (dz ? dents * 0.3 : 0), (min.y + max.y) / 2, dz * large * 0.72);
      for (let i = 0; i < position.count; i += 1) {
        p.fromBufferAttribute(position, i);
        const avant = p.x < centre.x + r && Math.abs(p.z - centre.z) < r && Math.abs(p.y - centre.y) < r * 1.6;
        if (!avant) continue;
        // Fond du creux : la surface de la sphère, côté gourmandise. Tout ce qui est plus loin devant y revient.
        const h2 = (p.z - centre.z) ** 2 + ((p.y - centre.y) * 0.55) ** 2;
        if (h2 >= r * r) continue;
        const fond = centre.x + Math.sqrt(r * r - h2);
        if (p.x >= fond) continue;
        position.setX(i, fond);
        normal.setXYZ(i, -0.86, 0.38, -(p.z - centre.z) / r * 0.4);
        const k = 0.9 + 0.2 * bruit(p.y * 900, p.z * 900, i);
        color.setXYZ(i, dedans.r * k, dedans.g * k, dedans.b * k);
      }
    }
    // Ce qui restait devant les dents disparaît avec la bouchée.
    for (let i = 0; i < position.count; i += 1) if (position.getX(i) < x) {
      position.setX(i, x + dents * 0.55);
      normal.setXYZ(i, -1, 0.2, 0);
      color.setXYZ(i, dedans.r, dedans.g, dedans.b);
    }
  }
  reserve.set(cle, g);
  return g;
}

/** Longueur, hauteur et profondeur d'une gourmandise posée à plat. */
export function tailleGourmandise(nom) {
  const g = gourmandise(nom);
  if (!g.boundingBox) g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  return [max.x - min.x, max.y - min.y, max.z - min.z];
}

/** Combien de bouchées pour tout manger. */
export const BOUCHEES = 4;

function textureCroute() {
  const t = 256;
  const c = document.createElement('canvas');
  c.width = t;
  c.height = t;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, t, t);
  let a = 77;
  const r = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  for (let i = 0; i < 900; i += 1) {
    const [px, py, d] = [r() * t, r() * t, 1 + r() * 7];
    x.fillStyle = r() < 0.6 ? `rgba(120, 66, 24, ${0.03 + r() * 0.07})` : `rgba(255, 244, 214, ${0.05 + r() * 0.12})`;
    for (const ox of [0, -t, t]) for (const oy of [0, -t, t]) {
      x.beginPath();
      x.ellipse(px + ox, py + oy, d, d * (0.4 + r() * 0.6), r() * 3, 0, 7);
      x.fill();
    }
  }
  const texture = new CanvasTexture(c);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

/** À appeler avec les matières du monde, avant de construire la boulangerie. */
export function preparerGourmandises(matieres) {
  matieres.gourmand = new MeshStandardMaterial({ vertexColors: true, map: textureCroute(), roughness: 0.5 });
  matiere = matieres.gourmand;
}
let matiere = null;

/** Une gourmandise à tenir en main ou à poser quelque part. */
export function modeleGourmandise(nom, bouchees = 0) {
  const g = new Group();
  g.add(new Mesh(entamee(nom, bouchees), matiere));
  return g;
}
